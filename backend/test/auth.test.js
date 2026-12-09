const test = require("node:test");
const assert = require("node:assert/strict");
const { ethers } = require("ethers");

const admin = ethers.Wallet.createRandom();
const other = ethers.Wallet.createRandom();

// Stub the chain: the contract's admin() is `admin`.
const svcPath = require.resolve("../src/services/blockchainService");
require.cache[svcPath] = {
  id: svcPath, filename: svcPath, loaded: true,
  exports: { getContract: () => ({ admin: async () => admin.address }) },
};
const requireAdmin = require("../src/middleware/auth");

function run(headers) {
  return new Promise((resolve) => {
    const res = { status: (code) => ({ json: () => resolve(code) }) };
    requireAdmin({ header: (k) => headers[k] }, res, () => resolve(200));
  });
}

async function signed(wallet, ts = Date.now()) {
  const message = requireAdmin.buildAdminAuthMessage(wallet.address, ts);
  return {
    "x-admin-address": wallet.address,
    "x-admin-timestamp": String(ts),
    "x-admin-signature": await wallet.signMessage(message),
  };
}

test("accepts a fresh signature from the on-chain admin", async () => {
  assert.equal(await run(await signed(admin)), 200);
});

test("rejects a bare address header", async () => {
  assert.equal(await run({ "x-admin-address": admin.address }), 401);
});

test("rejects a signature from a non-admin wallet", async () => {
  assert.equal(await run(await signed(other)), 403);
});

test("rejects a forged address", async () => {
  const headers = await signed(other);
  headers["x-admin-address"] = admin.address;
  assert.equal(await run(headers), 401);
});

test("rejects an expired signature", async () => {
  assert.equal(await run(await signed(admin, Date.now() - 31 * 60 * 1000)), 401);
});
