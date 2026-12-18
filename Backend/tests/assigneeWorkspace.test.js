// Regression: CRM assignedTo must be a user of the active workspace, and a
// cross-workspace assignee is never populated (name/email not exposed).
// DB-free: User.exists is stubbed against an in-memory user list.
// Run: node --test tests/*.test.js
import { test, after } from "node:test";
import assert from "node:assert/strict";

// Dummy values only; services/email.service.js throws at import without them.
process.env.JWT_SECRET ||= "test-jwt";
process.env.RESEND_API_KEY ||= "test-resend";
process.env.RESEND_FROM_EMAIL ||= "noreply@example.com";
process.env.COMPANY_EMAIL ||= "company@example.com";

const User = (await import("../models/User.js")).default;
const ctx = await import("../utils/workspaceContext.js");
const { isWorkspaceAssignee, assigneePopulate, ASSIGNEE_ERROR } = await import("../utils/workspaceAssignee.js");
const { createLead } = await import("../controllers/leads.controller.js");
const { createActivity } = await import("../controllers/activity.controller.js");
const oppRoutes = (await import("../routes/opportunities.routes.js")).default;

const WS_A = "64a000000000000000000001"; // admin A = workspace A
const WS_B = "64a000000000000000000002"; // admin B = workspace B
const EMP_A = "64e000000000000000000001";
const EMP_B = "64e000000000000000000002";
const LEAD = "64c000000000000000000001";
ctx.setDefaultWorkspaceId(WS_A);

const users = [
  { _id: WS_A, role: "admin", workspace: null },
  { _id: WS_B, role: "admin", workspace: null },
  { _id: EMP_A, role: "employee", workspace: WS_A },
  { _id: EMP_B, role: "employee", workspace: WS_B },
];
// Minimal matcher for the filters userWorkspaceFilter emits
const matches = (u, f) => {
  if (f.$and) return f.$and.every((c) => matches(u, c));
  if (f.$or) return f.$or.some((c) => matches(u, c));
  return Object.entries(f).every(([k, v]) =>
    v && v.$ne !== undefined ? u[k] !== v.$ne : String(u[k] ?? null) === String(v ?? null));
};
const origExists = User.exists;
User.exists = async (q) => (users.some((u) => matches(u, q)) ? { _id: "x" } : null);
after(() => { User.exists = origExists; });

const inWs = (ws, fn) => new Promise((resolve, reject) =>
  ctx.runWithWorkspace(ws, () => Promise.resolve().then(fn).then(resolve, reject)));

const call = async (handler, req) => {
  let status = 200;
  let body;
  const res = { status: (s) => ((status = s), res), json: (j) => ((body = j), res) };
  await handler(req, res);
  return { status, body };
};

test("isWorkspaceAssignee: same-workspace allowed, other workspace / bad id rejected, empty allowed", async () => {
  await inWs(WS_A, async () => {
    assert.equal(await isWorkspaceAssignee(EMP_A), true);
    assert.equal(await isWorkspaceAssignee(WS_A), true); // the admin themself
    assert.equal(await isWorkspaceAssignee({ _id: EMP_A }), true); // populated object echoed back
    assert.equal(await isWorkspaceAssignee(EMP_B), false);
    assert.equal(await isWorkspaceAssignee(WS_B), false);
    assert.equal(await isWorkspaceAssignee("John Smith"), false); // string field, non-id
    for (const empty of [undefined, null, "", "  "]) assert.equal(await isWorkspaceAssignee(empty), true);
  });
  await inWs(WS_B, async () => {
    assert.equal(await isWorkspaceAssignee(EMP_B), true);
    assert.equal(await isWorkspaceAssignee(EMP_A), false);
  });
});

test("assigneePopulate: match only admits users of the active workspace", async () => {
  await inWs(WS_B, () => {
    const opt = assigneePopulate("name email");
    assert.equal(opt.path, "assignedTo");
    assert.equal(opt.select, "name email");
    const visible = users.filter((u) => matches(u, opt.match)).map((u) => u._id);
    assert.deepEqual(visible.sort(), [WS_B, EMP_B].sort());
  });
  // no request binding → existing fallback to the default workspace (never workspace B)
  const fallback = users.filter((u) => matches(u, assigneePopulate("name").match)).map((u) => u._id);
  assert.ok(!fallback.includes(EMP_B) && !fallback.includes(WS_B));
});

test("createLead (String assignedTo): cross-workspace user id → 400 before saving", async () => {
  const r = await inWs(WS_A, () => call(createLead, {
    user: { _id: WS_A, role: "admin" },
    body: { name: "Acme", assignedTo: EMP_B },
  }));
  assert.equal(r.status, 400);
  assert.deepEqual(r.body, ASSIGNEE_ERROR);
});

test("createActivity (ObjectId assignedTo): cross-workspace user → 400", async () => {
  const r = await inWs(WS_A, () => call(createActivity, {
    user: { _id: EMP_A, role: "employee" },
    body: { type: "Task", title: "Call", lead: LEAD, assignedTo: EMP_B },
  }));
  assert.equal(r.status, 400);
  assert.deepEqual(r.body, ASSIGNEE_ERROR);
});

test("POST /api/opportunities: cross-workspace assignedTo → 400", async () => {
  const layer = oppRoutes.stack.find((l) => l.route?.path === "/" && l.route.methods.post);
  const handler = layer.route.stack.at(-1).handle;
  const r = await inWs(WS_A, () => call(handler, {
    user: { _id: WS_A, role: "admin" },
    body: { title: "Deal", lead: LEAD, assignedTo: EMP_B },
  }));
  assert.equal(r.status, 400);
  assert.deepEqual(r.body, ASSIGNEE_ERROR);
});
