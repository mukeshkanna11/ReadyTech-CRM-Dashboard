import { test, afterEach } from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET ||= "test-jwt";
process.env.RESEND_API_KEY ||= "re_test";
process.env.RESEND_FROM_EMAIL ||= "ReadyTech <noreply@test.dev>";
process.env.COMPANY_EMAIL ||= "support@test.dev";

await import("../utils/workspaceScope.js");

const ctx = await import("../utils/workspaceContext.js");

const { default: Lead } = await import("../models/Lead.js");
const { default: Opportunity } = await import("../models/Opportunity.js");
const { default: Activity } = await import("../models/Activity.js");
const { default: User } = await import("../models/User.js");
const { default: Automation } = await import("../models/Automation.js");
const { default: AutomationExecution } =
  await import("../models/AutomationExecution.js");

const { executeAction } =
  await import("../services/automation/actionExecutor.js");

const { processAutomationEvent } =
  await import("../services/automation/automationEngine.js");

const WORKSPACE = "64b000000000000000000001";
const ACTOR = "64b000000000000000000002";
const ASSIGNEE = "64b000000000000000000003";
const RECORD = "64b000000000000000000004";
const AUTOMATION_ID = "64b000000000000000000005";

ctx.setDefaultWorkspaceId(WORKSPACE);

const originals = [];

function stub(object, method, replacement) {
  originals.push([object, method, object[method]]);
  object[method] = replacement;
}

afterEach(() => {
  while (originals.length) {
    const [object, method, original] = originals.pop();
    object[method] = original;
  }
});

const query = (value) => ({
  select() {
    return this;
  },
  lean: async () => value,
});

const workspaceUser = (id) => ({
  _id: id,
});

test("changeStatus updates Lead status and appends statusHistory", async () => {
  let captured;

  stub(Lead, "findOneAndUpdate", async (...args) => {
    captured = args;
    return { _id: RECORD, status: "Qualified" };
  });

  const result = await ctx.runWithWorkspace(WORKSPACE, () =>
    executeAction({
      action: {
        type: "changeStatus",
        config: { status: "Qualified" },
      },
      module: "Lead",
      recordId: RECORD,
      userId: ACTOR,
    })
  );

  assert.equal(captured[0]._id, RECORD);
  assert.equal(captured[1].$set.status, "Qualified");
  assert.equal(captured[1].$push.statusHistory.status, "Qualified");
  assert.equal(captured[1].$push.statusHistory.changedBy, ACTOR);
  assert.equal(captured[2].runValidators, true);
  assert.equal(result.success, true);
});

test("changeStatus rejects invalid Lead status", async () => {
  await assert.rejects(
    executeAction({
      action: {
        type: "changeStatus",
        config: { status: "InvalidStatus" },
      },
      module: "Lead",
      recordId: RECORD,
      userId: ACTOR,
    }),
    /Invalid Lead status/
  );
});

test("changeStage updates Opportunity stage", async () => {
  let captured;

  stub(Opportunity, "findOneAndUpdate", async (...args) => {
    captured = args;
    return { _id: RECORD, stage: "Negotiation" };
  });

  const result = await executeAction({
    action: {
      type: "changeStage",
      config: { stage: "Negotiation" },
    },
    module: "Opportunity",
    recordId: RECORD,
    userId: ACTOR,
  });

  assert.equal(captured[0]._id, RECORD);
  assert.equal(captured[1].$set.stage, "Negotiation");
  assert.equal(captured[2].runValidators, true);
  assert.equal(result.success, true);
});

test("assignOwner updates Lead owner and assignedTo using workspace user", async () => {
  let userFilter;
  let recordUpdate;

  stub(User, "findOne", (filter) => {
    userFilter = filter;
    return query(workspaceUser(ASSIGNEE));
  });

  stub(Lead, "findOneAndUpdate", async (...args) => {
    recordUpdate = args;
    return { _id: RECORD, owner: ASSIGNEE };
  });

  await ctx.runWithWorkspace(WORKSPACE, () =>
    executeAction({
      action: {
        type: "assignOwner",
        config: { userId: ASSIGNEE },
      },
      module: "Lead",
      recordId: RECORD,
      userId: ACTOR,
    })
  );

  assert.deepEqual(userFilter, {
    $or: [
      { _id: WORKSPACE },
      { workspace: WORKSPACE },
      { workspace: null, role: { $ne: "admin" } },
    ],
    _id: ASSIGNEE,
  });

  assert.equal(String(recordUpdate[1].$set.owner), ASSIGNEE);
  assert.equal(recordUpdate[1].$set.assignedTo, ASSIGNEE);
});

test("assignOwner rejects a user outside the active workspace", async () => {
  let recordUpdated = false;

  stub(User, "findOne", () => query(null));

  stub(Lead, "findOneAndUpdate", async () => {
    recordUpdated = true;
    return null;
  });

  await assert.rejects(
    ctx.runWithWorkspace(WORKSPACE, () =>
      executeAction({
        action: {
          type: "assignOwner",
          config: { userId: ASSIGNEE },
        },
        module: "Lead",
        recordId: RECORD,
        userId: ACTOR,
      })
    ),
    /does not belong to the active workspace/
  );

  assert.equal(recordUpdated, false);
});

test("createTask creates an Activity linked to its Lead", async () => {
  let parentFilter;
  let activityData;
  let userCalls = 0;

  stub(Lead, "findById", (id) => {
    parentFilter = id;
    return query({ _id: id });
  });

  stub(User, "findOne", () => {
    userCalls++;
    return query(workspaceUser(userCalls === 1 ? ACTOR : ASSIGNEE));
  });

  stub(Activity, "create", async (data) => {
    activityData = data;
    return { _id: "64b000000000000000000006", ...data };
  });

  const result = await ctx.runWithWorkspace(WORKSPACE, () =>
    executeAction({
      action: {
        type: "createTask",
        config: {
          title: "Follow up with customer",
          dueInDays: 2,
          assignedTo: ASSIGNEE,
        },
      },
      module: "Lead",
      recordId: RECORD,
      userId: ACTOR,
    })
  );

  assert.equal(parentFilter, RECORD);
  assert.equal(activityData.type, "Task");
  assert.equal(activityData.lead, RECORD);
  assert.equal(activityData.opportunity, null);
  assert.equal(String(activityData.createdBy), ACTOR);
  assert.equal(String(activityData.assignedTo), ASSIGNEE);
  assert.equal(activityData.notes, "Follow up with customer");
  assert.equal(activityData.done, false);
  assert.equal(result.success, true);
});

test("updateField persists an allowed Lead field", async () => {
  let captured;

  stub(Lead, "findOneAndUpdate", async (...args) => {
    captured = args;
    return { _id: RECORD, company: "ReadyTech" };
  });

  const result = await executeAction({
    action: {
      type: "updateField",
      config: {
        field: "company",
        value: "ReadyTech",
      },
    },
    module: "Lead",
    recordId: RECORD,
    userId: ACTOR,
  });

  assert.equal(captured[0]._id, RECORD);
  assert.equal(captured[1].$set.company, "ReadyTech");
  assert.equal(captured[2].runValidators, true);
  assert.equal(result.success, true);
});

test("updateField rejects protected status and nested paths", async () => {
  let databaseCalled = false;

  stub(Lead, "findOneAndUpdate", async () => {
    databaseCalled = true;
    return null;
  });

  for (const field of ["status", "owner", "workspace", "statusHistory", "company.name"]) {
    await assert.rejects(
      executeAction({
        action: {
          type: "updateField",
          config: { field, value: "test" },
        },
        module: "Lead",
        recordId: RECORD,
        userId: ACTOR,
      }),
      /Invalid or protected field/
    );
  }

  assert.equal(databaseCalled, false);
});

test("unsupported sendEmail action rejects instead of reporting success", async () => {
  await assert.rejects(
    executeAction({
      action: {
        type: "sendEmail",
        config: { to: "customer@example.test", subject: "Follow-up" },
      },
      module: "Lead",
      recordId: RECORD,
      userId: ACTOR,
    }),
    /email body\/template/
  );
});

test("automation engine records unsupported action as failed", async () => {
  const automation = {
    _id: AUTOMATION_ID,
    version: 1,
    conditions: [],
    conditionLogic: "AND",
    actions: [
      {
        type: "sendEmail",
        config: { to: "customer@example.test", subject: "Test" },
      },
    ],
  };

  let savedExecution;
  let counters;

  stub(Automation, "find", () => ({
    lean: async () => [automation],
  }));

  stub(AutomationExecution, "create", async (data) => {
    savedExecution = {
      ...data,
      actions: data.actions.map((item) => ({ ...item })),
      save: async function () {},
    };
    return savedExecution;
  });

  stub(Automation, "findByIdAndUpdate", async (...args) => {
    counters = args;
    return {};
  });

  const result = await ctx.runWithWorkspace(WORKSPACE, () =>
    processAutomationEvent({
      module: "Lead",
      event: "created",
      record: {},
      recordId: RECORD,
      userId: ACTOR,
    })
  );

  assert.equal(result.matched, 1);
  assert.equal(result.executed, 0);
  assert.equal(savedExecution.status, "failed");
  assert.equal(savedExecution.actions[0].status, "failed");
  assert.match(savedExecution.actions[0].message, /email body\/template/);
  assert.equal(counters[1].$inc.failureCount, 1);
  assert.equal(counters[1].$inc.successCount, undefined);
});
