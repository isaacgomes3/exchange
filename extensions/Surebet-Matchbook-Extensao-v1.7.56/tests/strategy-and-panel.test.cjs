const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
global.self = global;
require(path.join(root, "worker.js"));
const worker = global.__SUREBET_MATCHBOOK_TEST__;

function futureEvent(leadMs, now = 2_000_000_000_000) {
  return {
    status: "open",
    start: new Date(now + leadMs).toISOString(),
    markets: []
  };
}

test("novas entradas param exatamente nos vinte minutos finais", () => {
  const now = 2_000_000_000_000;
  assert.equal(worker.evaluatePreliveEligibility(futureEvent(20 * 60_000 + 1, now), null, now).ok, true);
  assert.equal(worker.evaluatePreliveEligibility(futureEvent(20 * 60_000, now), null, now).ok, false);
  assert.equal(worker.evaluatePreliveEligibility(futureEvent(20 * 60_000 - 1, now), null, now).ok, false);
});

test("proteção forçada começa exatamente nos quinze minutos finais", () => {
  const exposed = { matchedCount: 1, legs: [{ matched: true, matchedStake: 1 }] };
  const empty = { matchedCount: 0, legs: [{ matched: false, matchedStake: 0 }] };
  assert.equal(worker.pendingRepriceMode(exposed, { ok: true, leadMs: 15 * 60_000 + 1 }), "safe");
  assert.equal(worker.pendingRepriceMode(exposed, { ok: true, leadMs: 15 * 60_000 }), "force");
  assert.equal(worker.pendingRepriceMode(exposed, { ok: true, leadMs: 1 }), "force");
  assert.equal(worker.pendingRepriceMode(empty, { ok: true, leadMs: 15 * 60_000 }), "blocked");
  assert.equal(worker.pendingRepriceMode(exposed, { ok: false, leadMs: 15 * 60_000 }), "blocked");
});

test("painel compacto tem um único seletor e prioriza saldo e operações", () => {
  const panel = fs.readFileSync(path.join(root, "content", "panel.js"), "utf8");
  const checkboxes = panel.match(/type="checkbox"/g) || [];
  assert.equal(checkboxes.length, 1);
  assert.match(panel, /data-enabled/);
  assert.match(panel, /Saldo executável/);
  assert.match(panel, />Operações</);
  assert.doesNotMatch(panel, /data-prelive/);
  assert.doesNotMatch(panel, /data-balance-via/);
  assert.doesNotMatch(panel, /Fonte:/);
  assert.doesNotMatch(panel, /smb-hint/);
});

test("manifesto e documentação identificam a v1.7.56", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  const readme = fs.readFileSync(path.join(root, "README.txt"), "utf8");
  assert.equal(manifest.version, "1.7.56");
  assert.match(readme, /EXTENSÃO v1\.7\.56/);
  assert.match(readme, /20 minutos finais/);
  assert.match(readme, /quinze minutos finais/);
});

test("produto Matchbook está isolado da BetEspecial", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  const config = fs.readFileSync(path.join(root, "config.js"), "utf8");
  const panel = fs.readFileSync(path.join(root, "content", "panel.js"), "utf8");
  const workerSource = fs.readFileSync(path.join(root, "worker.js"), "utf8");
  const combined = `${JSON.stringify(manifest)}\n${config}\n${panel}\n${workerSource}`;

  assert.equal(manifest.name, "Surebet Matchbook");
  assert.match(config, /product:\s*"surebet-matchbook"/);
  assert.match(config, /https:\/\/mexchange-api\.matchbook\.bet\.br\/api/);
  assert.match(panel, /SMB_GET_STATE/);
  assert.doesNotMatch(combined, /betespecial/i);
});

test("autenticação usa account info do frame e comissão da conta", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  const workerSource = fs.readFileSync(path.join(root, "worker.js"), "utf8");

  assert.equal(worker.authenticatedAccountInfo({ accountId: "12345" }), true);
  assert.equal(worker.authenticatedAccountInfo({ accountId: "" }), false);
  assert.equal(worker.normalizeAccountCommission(4.5), 4.5);
  assert.equal(worker.normalizeAccountCommission(0.028), 2.8);
  assert.equal(worker.normalizeAccountCommission("inválida"), 4.5);
  assert.match(workerSource, /pageRequest\(`\$\{config\.api\}\/account\/info`\)/);
  assert.doesNotMatch(workerSource, /chrome\.cookies/);
  assert.equal(manifest.permissions.includes("cookies"), false);
});
