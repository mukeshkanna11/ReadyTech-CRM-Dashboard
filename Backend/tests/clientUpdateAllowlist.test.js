// Regression: PUT /api/clients/:id never passes raw req.body to Mongoose;
// only the Clients-form fields are applied, protected/system fields are dropped.
// DB-free: Client.findByIdAndUpdate is stubbed. Run: node --test tests/*.test.js
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET ||= "test-jwt";

const Client = (await import("../models/Client.js")).default;
const { updateClient, pickClientUpdate, CLIENT_UPDATABLE_FIELDS } = await import("../controllers/clients.controller.js");

const ID = "64c000000000000000000001";
const orig = Client.findByIdAndUpdate;
afterEach(() => { Client.findByIdAndUpdate = orig; });

const call = async (body, found = true) => {
  let captured;
  Client.findByIdAndUpdate = async (id, update, opts) => {
    captured = { id, update, opts };
    return found ? { _id: id, ...update.$set } : null;
  };
  let status = 200;
  let json;
  const res = { status: (s) => ((status = s), res), json: (j) => ((json = j), res) };
  await updateClient({ params: { id: ID }, body }, res); // no req.user → audit log skipped
  return { captured, status, json };
};

const allowed = {
  companyName: "Acme", contactPerson: "Jo", email: "jo@acme.test", phone: "123",
  website: "acme.test", gstNumber: "G1", panNumber: "P1",
  billingAddress: { city: "Chennai" }, shippingAddress: { city: "Pune" },
  clientType: "Partner", status: "Inactive", notes: "n",
};

test("allowed Clients-form fields are applied via $set", async () => {
  const { captured, status, json } = await call(allowed);
  assert.equal(status, 200);
  assert.deepEqual(Object.keys(captured.update), ["$set"]);
  assert.deepEqual(captured.update.$set, allowed);
  assert.equal(captured.opts.new, true);
  assert.equal(json.companyName, "Acme"); // raw client object response unchanged
});

test("protected, system, operator and unknown fields are dropped", async () => {
  const { captured } = await call({
    companyName: "Acme",
    _id: "64c0000000000000000000ff",
    workspace: "64a000000000000000000002",
    createdAt: "2020-01-01", updatedAt: "2020-01-01", __v: 9,
    createdBy: "x", owner: "x", role: "admin", isActive: false,
    currentPlan: "Enterprise", subscriptionStatus: "Active",
    subscriptionStartDate: "2020-01-01", subscriptionEndDate: "2099-01-01",
    $set: { workspace: "64a000000000000000000002" },
    $unset: { companyName: 1 },
    $rename: { email: "x" },
    "billingAddress.city": "dotted path",
    unknownField: "x",
  });
  assert.deepEqual(captured.update, { $set: { companyName: "Acme" } });
});

test("full frontend payload (form echo incl. _id/__v/subscription) keeps only editable fields", async () => {
  const { captured } = await call({ ...allowed, _id: ID, __v: 0, createdAt: "x", updatedAt: "y", currentPlan: "Basic", subscriptionStatus: "Trial" });
  assert.deepEqual(captured.update.$set, allowed);
});

test("missing client still 404s; empty/invalid bodies apply nothing", async () => {
  const r = await call({ companyName: "Acme" }, false);
  assert.equal(r.status, 404);
  assert.deepEqual(r.json, { message: "Client not found" });
  for (const body of [undefined, null, "str", {}]) assert.deepEqual(pickClientUpdate(body), {});
});

test("allowlist covers only real Client schema paths", () => {
  for (const f of CLIENT_UPDATABLE_FIELDS) assert.ok(Client.schema.path(f) || Client.schema.nested[f], f);
  for (const f of ["_id", "workspace", "createdAt", "updatedAt", "__v", "currentPlan", "subscriptionStatus"])
    assert.ok(!CLIENT_UPDATABLE_FIELDS.includes(f), f);
});
