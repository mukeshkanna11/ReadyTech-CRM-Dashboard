// Regression: public POST /api/auth/register must not create staff/admin
// accounts, must ignore a client-supplied isActive and must not hand out a
// token. Admin-provisioned users (POST /api/admin/users) are unaffected.
// DB-free: User.findOne / User#save are stubbed. Run: node --test tests/*.test.js
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";

// Dummy values only; services/email.service.js throws at import without them.
process.env.JWT_SECRET ||= "test-jwt";
process.env.RESEND_API_KEY ||= "test-resend";
process.env.RESEND_FROM_EMAIL ||= "noreply@example.com";
process.env.COMPANY_EMAIL ||= "company@example.com";

const User = (await import("../models/User.js")).default;
const authRoutes = (await import("../routes/auth.routes.js")).default;
const { createUser } = await import("../controllers/admin.controller.js");

const orig = { findOne: User.findOne, save: User.prototype.save };
let saved = [];
let server;
let base;

before(async () => {
  User.findOne = async () => null; // no existing user
  User.prototype.save = async function () {
    await this.validate();
    saved.push(this.toObject());
    return this;
  };
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoutes);
  await new Promise((r) => (server = app.listen(0, "127.0.0.1", r)));
  base = `http://127.0.0.1:${server.address().port}/api/auth`;
});

after(() => {
  User.findOne = orig.findOne;
  User.prototype.save = orig.save;
  server?.close();
});

beforeEach(() => {
  saved = [];
});

const body = (extra = {}) => ({
  name: "Mallory",
  email: `m${Math.random().toString(36).slice(2)}@example.com`,
  password: "Secret123!",
  department: "Other",
  designation: "Other",
  ...extra,
});

const register = async (payload) => {
  const r = await fetch(`${base}/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  return { status: r.status, json: await r.json() };
};

for (const role of ["employee", "admin", "superadmin", "ADMIN"]) {
  test(`public register rejects self-assigned role "${role}" and creates nothing`, async () => {
    const { status, json } = await register(body({ role, isActive: true }));
    assert.equal(status, 403);
    assert.equal(json.success, false);
    assert.equal(json.token, undefined);
    assert.equal(saved.length, 0);
  });
}

test("public register creates an inactive client, ignores isActive:true, returns no token", async () => {
  const { status, json } = await register(body({ role: "client", isActive: true }));
  assert.equal(status, 201);
  assert.equal(json.token, undefined);
  assert.equal(json.user.role, "client");
  assert.equal(json.user.isActive, false);
  assert.equal(json.user.passwordHash, undefined);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].role, "client");
  assert.equal(saved[0].isActive, false);
});

test("public register without a role defaults to an inactive client", async () => {
  const { status, json } = await register(body());
  assert.equal(status, 201);
  assert.equal(json.token, undefined);
  assert.equal(saved[0].role, "client");
  assert.equal(saved[0].isActive, false);
});

test("pending self-registered client cannot sign in via /user-login", async () => {
  const prev = User.findOne;
  User.findOne = async () => ({ _id: "u1", role: "client", isActive: false, comparePassword: async () => true });
  try {
    const r = await fetch(`${base}/user-login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "m@example.com", password: "Secret123!" }),
    });
    const json = await r.json();
    assert.equal(r.status, 403);
    assert.equal(json.token, undefined);
  } finally {
    User.findOne = prev;
  }
});

test("admin-provisioned employee creation is unchanged (role + isActive honoured)", async () => {
  let status;
  let payload;
  const res = {
    status: (s) => ((status = s), res),
    json: (j) => ((payload = j), res),
  };
  const req = {
    workspace: "698c286f0abdcd27b456f764",
    user: { _id: "698c286f0abdcd27b456f764", role: "admin" },
    body: body({ role: "employee", isActive: true, designation: "Sales Executive" }),
  };
  await createUser(req, res);
  assert.equal(status, 201);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].role, "employee");
  assert.equal(saved[0].isActive, true);
  assert.equal(String(saved[0].workspace), req.workspace);
  assert.equal(payload.success, true);
});
