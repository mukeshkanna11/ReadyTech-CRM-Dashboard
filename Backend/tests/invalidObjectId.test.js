// Regression: malformed ids in CRM routes return a safe 400
// { success:false, message:"Invalid record ID" } instead of a CastError 500;
// valid ids still reach the handler (so its 404 is preserved).
// DB-free: auth is bypassed by mounting a stub user; handlers never run for bad ids.
// Run: node --test tests/*.test.js
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import express from "express";

// Dummy values only; services/email.service.js throws at import without them.
process.env.JWT_SECRET ||= "test-jwt";
process.env.RESEND_API_KEY ||= "test-resend";
process.env.RESEND_FROM_EMAIL ||= "noreply@example.com";
process.env.COMPANY_EMAIL ||= "company@example.com";

const validateObjectId = (await import("../middlewares/validateObjectId.js")).default;
const auth = (await import("../middlewares/auth.js")).default;
const routers = {
  leads: (await import("../routes/leads.routes.js")).default,
  clients: (await import("../routes/clients.routes.js")).default,
  opportunities: (await import("../routes/opportunities.routes.js")).default,
  activities: (await import("../routes/activities.routes.js")).default,
};

const VALID = "64c000000000000000000001";
const SAFE = { success: false, message: "Invalid record ID" };

const run = (params) => {
  let status = 200;
  let body;
  let nextCalled = false;
  const res = { status: (s) => ((status = s), res), json: (j) => ((body = j), res) };
  validateObjectId({ params }, res, () => (nextCalled = true));
  return { status, body, nextCalled };
};

test("middleware: malformed ids → 400 safe body; valid ids pass through", () => {
  for (const bad of ["abc", "123", "64c00000000000000000000z", "' OR 1=1", "{$ne:null}"]) {
    const r = run({ id: bad });
    assert.equal(r.status, 400, bad);
    assert.deepEqual(r.body, SAFE);
    assert.equal(r.nextCalled, false);
  }
  assert.equal(run({ id: VALID }).nextCalled, true);
  assert.equal(run({ id: VALID, followUpId: "nope" }).status, 400);
  assert.equal(run({ id: VALID, followUpId: VALID }).nextCalled, true);
  assert.equal(run({}).nextCalled, true);
});

const ID_ROUTES = {
  leads: [["get", "/:id"], ["put", "/:id"], ["delete", "/:id"], ["post", "/:id/convert"], ["get", "/:id/timeline"], ["post", "/:id/message"]],
  clients: [["get", "/:id"], ["put", "/:id"], ["delete", "/:id"]],
  opportunities: [["get", "/:id"], ["put", "/:id"], ["delete", "/:id"], ["post", "/:id/followups"], ["get", "/:id/followups"], ["put", "/:id/followups/:followUpId"], ["delete", "/:id/followups/:followUpId"]],
  activities: [["get", "/:id"], ["put", "/:id"], ["patch", "/:id/complete"], ["delete", "/:id"], ["get", "/lead/:leadId/timeline"]],
};

test("every CRM id route validates ids after auth and before any handler/guard", () => {
  for (const [name, routes] of Object.entries(ID_ROUTES)) {
    for (const [m, p] of routes) {
      const layer = routers[name].stack.find((l) => l.route?.path === p && l.route.methods[m]);
      assert.ok(layer, `${name} ${m} ${p} missing`);
      const handles = layer.route.stack.map((s) => s.handle);
      const vi = handles.indexOf(validateObjectId);
      assert.ok(vi > 0, `${name} ${m} ${p} has no id validation`);
      assert.equal(handles[0], auth, `${name} ${m} ${p} auth must stay first`);
      assert.ok(vi < handles.length - 1, `${name} ${m} ${p} validation must precede the handler`);
    }
  }
});

/* HTTP: bypass auth with a stub so the real middleware chain after auth runs. */
let server;
let base;
before(async () => {
  const app = express();
  app.use(express.json());
  for (const [name, router] of Object.entries(routers)) {
    const clone = express.Router();
    for (const layer of router.stack) {
      if (!layer.route) continue;
      const m = Object.keys(layer.route.methods)[0];
      const handles = layer.route.stack.map((s) => s.handle);
      const vi = handles.indexOf(validateObjectId);
      if (vi < 0) continue;
      // validation onward, then a sentinel instead of the DB-backed handler
      clone[m](layer.route.path, (req, _res, next) => { req.user = { _id: VALID, role: "admin", isActive: true }; next(); },
        validateObjectId, (_req, res) => res.status(404).json({ success: false, message: "Not found" }));
    }
    app.use(`/api/${name}`, clone);
  }
  await new Promise((r) => (server = app.listen(0, "127.0.0.1", r)));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server?.close());

test("HTTP: /api/<module>/abc → 400 safe body; valid id → handler (404 preserved)", async () => {
  const calls = [
    ["GET", "/leads/abc"], ["PUT", "/leads/abc"], ["POST", "/leads/abc/convert"],
    ["GET", "/clients/abc"], ["DELETE", "/clients/abc"],
    ["GET", "/opportunities/abc"], ["PUT", `/opportunities/${VALID}/followups/abc`],
    ["GET", "/activities/abc"], ["PATCH", "/activities/abc/complete"], ["GET", "/activities/lead/abc/timeline"],
  ];
  for (const [method, path] of calls) {
    const r = await fetch(base + path, { method, headers: { "content-type": "application/json" }, body: method === "GET" ? undefined : "{}" });
    const text = await r.text();
    assert.equal(r.status, 400, `${method} ${path}`);
    assert.deepEqual(JSON.parse(text), SAFE);
    assert.ok(!/Cast|ObjectId|stack|mongoose/i.test(text), `${method} ${path} leaks internals`);
  }
  const ok = await fetch(`${base}/leads/${VALID}`);
  assert.equal(ok.status, 404);
});
