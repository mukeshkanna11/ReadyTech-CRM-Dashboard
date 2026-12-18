// Regression: the business inbox (WhatsApp/Instagram/Messenger conversations,
// email mailbox, email-a-customer) is staff-only. `client` logins get 403;
// admin/employee pass; public webhooks and OAuth callbacks stay unauthenticated.
// DB-free: only User.findById is stubbed. Run: node --test tests/*.test.js
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";

// Dummy values only; services/email.service.js throws at import without them.
process.env.JWT_SECRET ||= "test-jwt";
process.env.RESEND_API_KEY ||= "test-resend";
process.env.RESEND_FROM_EMAIL ||= "noreply@example.com";
process.env.COMPANY_EMAIL ||= "company@example.com";

const User = (await import("../models/User.js")).default;
const auth = (await import("../middlewares/auth.js")).default;
const whatsappRoutes = (await import("../routes/whatsapp.routes.js")).default;
const emailRoutes = (await import("../routes/email.routes.js")).default;
const mailboxRoutes = (await import("../routes/mailbox.routes.js")).default;
const metaRoutes = (await import("../routes/meta.routes.js")).default;

const ID = "698c286f0abdcd27b456f764";

/* ---- route-stack helpers ---- */
const routeHandles = (router, method, path) => {
  const layer = router.stack.find((l) => l.route?.path === path && l.route.methods[method]);
  assert.ok(layer, `${method.toUpperCase()} ${path} not found`);
  return layer.route.stack.map((s) => s.handle);
};
const runGuard = (guard, role) => {
  let status = 200;
  let nextCalled = false;
  const res = { status: (s) => ((status = s), res), json: () => res };
  guard({ user: { _id: ID, role, isActive: true } }, res, () => (nextCalled = true));
  return nextCalled ? "next" : status;
};

const WHATSAPP_INBOX = [
  ["get", "/conversations"],
  ["get", "/conversations/:id/messages"],
  ["post", "/conversations/:id/messages"],
  ["patch", "/conversations/:id/read"],
  ["patch", "/conversations/:id"],
  ["post", "/conversations/:id/notes"],
  ["post", "/conversations/:id/lead"],
  ["get", "/conversations/:id/messages/:messageId/media"],
  ["get", "/assignees"],
];

test("WhatsApp/Meta inbox routes: auth then staff guard (client 403, admin/employee allowed)", () => {
  for (const [m, p] of WHATSAPP_INBOX) {
    const [first, guard] = routeHandles(whatsappRoutes, m, p);
    assert.equal(first, auth, `${m} ${p} must start with auth`);
    assert.equal(runGuard(guard, "client"), 403, `${m} ${p} client`);
    assert.equal(runGuard(guard, "admin"), "next", `${m} ${p} admin`);
    assert.equal(runGuard(guard, "employee"), "next", `${m} ${p} employee`);
  }
});

test("Email mailbox router: auth then staff guard for every mailbox route", () => {
  const [authLayer, guardLayer] = mailboxRoutes.stack;
  assert.equal(authLayer.handle, auth);
  assert.equal(guardLayer.route, undefined, "guard must be router-level (covers all routes)");
  assert.equal(runGuard(guardLayer.handle, "client"), 403);
  assert.equal(runGuard(guardLayer.handle, "admin"), "next");
  assert.equal(runGuard(guardLayer.handle, "employee"), "next");
});

test("Email a customer (POST /api/email/customers/:id): client 403, staff allowed", () => {
  const [first, guard] = routeHandles(emailRoutes, "post", "/customers/:id");
  assert.equal(first, auth);
  assert.equal(runGuard(guard, "client"), 403);
  assert.equal(runGuard(guard, "admin"), "next");
  assert.equal(runGuard(guard, "employee"), "next");
});

test("public webhooks and OAuth callbacks remain unauthenticated", () => {
  const publicRoutes = [
    [whatsappRoutes, "get", "/webhook"],
    [whatsappRoutes, "post", "/webhook"],
    [metaRoutes, "get", "/webhook"],
    [metaRoutes, "post", "/webhook"],
    [metaRoutes, "get", "/instagram/webhook"],
    [metaRoutes, "post", "/instagram/webhook"],
    [metaRoutes, "get", "/oauth/callback"],
    [metaRoutes, "get", "/instagram/oauth/callback"],
    [emailRoutes, "get", "/oauth/:provider/callback"],
  ];
  for (const [router, m, p] of publicRoutes) {
    const handles = routeHandles(router, m, p);
    assert.ok(!handles.includes(auth), `${m} ${p} must stay public`);
  }
});

/* ---- end-to-end through the real auth middleware (client never reaches a handler) ---- */
let server;
let base;
const origFindById = User.findById;

before(async () => {
  User.findById = () => ({
    select: () => ({ lean: async () => ({ _id: ID, role: "client", isActive: true, workspace: ID }) }),
  });
  const app = express();
  app.use(express.json());
  app.use("/api/whatsapp", whatsappRoutes);
  app.use("/api/email", emailRoutes);
  await new Promise((r) => (server = app.listen(0, "127.0.0.1", r)));
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(() => {
  User.findById = origFindById;
  server?.close();
});

test("client JWT gets 403 on inbox list, send and reply over HTTP", async () => {
  const token = jwt.sign({ id: ID, role: "client" }, process.env.JWT_SECRET);
  const calls = [
    ["GET", "/whatsapp/conversations"],
    ["POST", `/whatsapp/conversations/${ID}/messages`],
    ["GET", "/email/mailbox/messages"],
    ["POST", "/email/mailbox/send"],
    ["POST", `/email/customers/${ID}`],
  ];
  for (const [method, path] of calls) {
    const r = await fetch(base + path, {
      method,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: method === "GET" ? undefined : JSON.stringify({ text: "hi", subject: "s", message: "m" }),
    });
    assert.equal(r.status, 403, `${method} ${path}`);
  }
});
