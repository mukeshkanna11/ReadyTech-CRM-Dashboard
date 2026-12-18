// Regression: employees only reach Leads / Opportunities / Activities they
// own or are assigned to; admins keep workspace-wide access.
// DB-free: model lookups are stubbed. Run: node --test tests/*.test.js
import { test, after } from "node:test";
import assert from "node:assert/strict";

// Dummy values only; services/email.service.js throws at import without them.
process.env.JWT_SECRET ||= "test-jwt";
process.env.RESEND_API_KEY ||= "test-resend";
process.env.RESEND_FROM_EMAIL ||= "noreply@example.com";
process.env.COMPANY_EMAIL ||= "company@example.com";

const Lead = (await import("../models/Lead.js")).default;
const Opportunity = (await import("../models/Opportunity.js")).default;
const Activity = (await import("../models/Activity.js")).default;
const access = await import("../utils/recordAccess.js");
const leadRoutes = (await import("../routes/leads.routes.js")).default;
const oppRoutes = (await import("../routes/opportunities.routes.js")).default;
const activityRoutes = (await import("../routes/activities.routes.js")).default;

const ME = "64b000000000000000000001";
const OTHER = "64b000000000000000000002";
const LEAD_MINE = "64c000000000000000000001";
const LEAD_OTHER = "64c000000000000000000002";
const DOC = "64d000000000000000000001";

const employee = { _id: ME, role: "employee", isActive: true };
const admin = { _id: OTHER, role: "admin", isActive: true };

const leads = {
  [LEAD_MINE]: { _id: LEAD_MINE, owner: OTHER, assignedTo: ME },
  [LEAD_OTHER]: { _id: LEAD_OTHER, owner: OTHER, assignedTo: "" },
};
let record = null;
const chain = (v) => ({ select: () => ({ lean: async () => v }) });

const orig = { lead: Lead.findById, opp: Opportunity.findById, act: Activity.findById };
Lead.findById = (id) => chain(leads[String(id)] ?? null);
Opportunity.findById = () => chain(record);
Activity.findById = () => chain(record);
after(() => {
  Lead.findById = orig.lead;
  Opportunity.findById = orig.opp;
  Activity.findById = orig.act;
});

const run = async (mw, user, params = { id: DOC }) => {
  let status = 200;
  let nextCalled = false;
  const res = { status: (s) => ((status = s), res), json: () => res };
  await mw({ user, params }, res, () => (nextCalled = true));
  return nextCalled ? "next" : status;
};

test("lead guard: employee denied on others' leads, allowed as owner/assignee; admin allowed", async () => {
  const mw = access.leadAccess();
  assert.equal(await run(mw, employee, { id: LEAD_OTHER }), 403);
  assert.equal(await run(mw, employee, { id: LEAD_MINE }), "next");
  leads.ownedLead = { owner: ME, assignedTo: "" };
  Lead.findById = (id) => chain(id === "64c000000000000000000003" ? leads.ownedLead : leads[String(id)] ?? null);
  assert.equal(await run(mw, employee, { id: "64c000000000000000000003" }), "next");
  assert.equal(await run(mw, admin, { id: LEAD_OTHER }), "next");
  // invalid / missing ids fall through to the handler's own 400/404
  assert.equal(await run(mw, employee, { id: "abc" }), "next");
  assert.equal(await run(mw, employee, { id: "64c00000000000000000dead" }), "next");
});

test("opportunity guard: other employee's deal 403; own, assigned or via own lead allowed", async () => {
  const mw = access.opportunityAccess();
  record = { createdBy: OTHER, assignedTo: OTHER, lead: LEAD_OTHER };
  assert.equal(await run(mw, employee), 403);
  assert.equal(await run(mw, admin), "next");
  record = { createdBy: ME, assignedTo: null, lead: null };
  assert.equal(await run(mw, employee), "next");
  record = { createdBy: null, assignedTo: ME, lead: null };
  assert.equal(await run(mw, employee), "next");
  record = { createdBy: null, assignedTo: null, lead: LEAD_MINE }; // converted from my lead
  assert.equal(await run(mw, employee), "next");
});

test("activity guard: other employee's task 403; creator or assignee allowed; admin allowed", async () => {
  const mw = access.activityAccess();
  record = { createdBy: OTHER, assignedTo: OTHER };
  assert.equal(await run(mw, employee), 403);
  assert.equal(await run(mw, admin), "next");
  record = { createdBy: OTHER, assignedTo: ME };
  assert.equal(await run(mw, employee), "next");
  record = { createdBy: ME, assignedTo: null };
  assert.equal(await run(mw, employee), "next");
});

test("list filters: admin unrestricted, employee limited to own/assigned, existing $or preserved", () => {
  assert.deepEqual(access.leadAccessFilter(admin), {});
  assert.deepEqual(access.leadAccessFilter(employee), { $or: [{ owner: ME }, { assignedTo: ME }] });
  assert.deepEqual(access.activityAccessFilter(employee), { $or: [{ createdBy: ME }, { assignedTo: ME }] });
  const search = { $or: [{ title: /x/ }] };
  assert.equal(access.withAccess(search, {}), search);
  assert.deepEqual(access.withAccess(search, access.activityAccessFilter(employee)), {
    $and: [search, { $or: [{ createdBy: ME }, { assignedTo: ME }] }],
  });
});

test("guards are wired on every employee-reachable record route (employee 403 on others' record)", async () => {
  const guardAt = (router, method, path, index) => {
    const layer = router.stack.find((l) => l.route?.path === path && l.route.methods[method]);
    assert.ok(layer, `${method} ${path} missing`);
    return layer.route.stack[index].handle;
  };
  record = { createdBy: OTHER, assignedTo: OTHER, lead: LEAD_OTHER };
  // leads: [auth, staff, validateObjectId, guard, handler]
  for (const [m, p] of [["get", "/:id"], ["put", "/:id"], ["post", "/:id/convert"], ["get", "/:id/timeline"], ["post", "/:id/message"]]) {
    const g = guardAt(leadRoutes, m, p, 3);
    assert.equal(await run(g, employee, { id: LEAD_OTHER }), 403, `lead ${m} ${p}`);
    assert.equal(await run(g, admin, { id: LEAD_OTHER }), "next", `lead ${m} ${p} admin`);
  }
  // activities: [auth, validateObjectId, guard, handler]
  for (const [m, p] of [["get", "/:id"], ["put", "/:id"], ["patch", "/:id/complete"]]) {
    const g = guardAt(activityRoutes, m, p, 2);
    assert.equal(await run(g, employee), 403, `activity ${m} ${p}`);
    assert.equal(await run(g, admin), "next", `activity ${m} ${p} admin`);
  }
  const t = guardAt(activityRoutes, "get", "/lead/:leadId/timeline", 2);
  assert.equal(await run(t, employee, { leadId: LEAD_OTHER }), 403, "activity lead timeline");
  assert.equal(await run(t, employee, { leadId: LEAD_MINE }), "next");
  // opportunities: [auth, validateObjectId, guard, handler]
  for (const [m, p] of [["get", "/:id"], ["put", "/:id"], ["post", "/:id/followups"], ["get", "/:id/followups"], ["put", "/:id/followups/:followUpId"], ["delete", "/:id/followups/:followUpId"]]) {
    const g = guardAt(oppRoutes, m, p, 2);
    assert.equal(await run(g, employee), 403, `opp ${m} ${p}`);
    assert.equal(await run(g, admin), "next", `opp ${m} ${p} admin`);
  }
});
