// The model circuit (providers/circuit.ts behind llm.ts): a storm of transport failures opens the
// circuit, later calls fail fast without reaching the provider, and a successful probe closes it.
// Refusals (the provider answering "no") never count against availability.
import { Reply, stub, tag } from "./setup.ts";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { closeDb, sql } from "@aihot/backend/db";
import { chatJson } from "@aihot/backend/providers/llm";
import { z } from "zod";

const T = tag();
const SCHEMA = z.object({ ok: z.boolean() });
// One stub per phase: broken, then healed.
let broken = await stub(() => new Reply(503, { error: "transport storm" }));
let healed: Awaited<ReturnType<typeof stub>> | null = null;
process.env.DEEPSEEK_BASE_URL = `${broken.url}/v1`;
process.env.DEEPSEEK_API_KEY = "test-key";

let hits = 0;
const call = async () =>
  chatJson({ model: "deepseek-flash", purpose: `circuit-test-${T}`, subject: `circuit:${T}:${hits}`, promptVersion: "t", system: "s", user: `u ${hits++}`, schema: SCHEMA });

const circuitState = async () =>
  (await sql<{ value: { failures: number; openUntil: number } | null }[]>`SELECT value FROM settings WHERE key = 'model.circuit.deepseek'`)[0]?.value ?? null;

before(async () => {
  await sql`DELETE FROM settings WHERE key = 'model.circuit.deepseek'`;
});
after(async () => {
  await broken.close();
  await healed?.close();
  await closeDb();
});

test("a transport storm opens the circuit; fail-fast beats more attempts; a probe closes it", async () => {
  // The window holds 10 failures (FAILURE_LIMIT): every call must reach the stub, all rejected retryable.
  for (let i = 0; i < 10; i++) await assert.rejects(call(), /HTTP 503/);
  assert.equal(((await circuitState())?.failures ?? 0) >= 10, true, "failures recorded in settings");
  // The 11th never reaches the provider: the circuit is open and fails fast, retryable.
  const before = broken.hits();
  await assert.rejects(call(), /temporarily paused/);
  assert.equal(broken.hits(), before, "no provider attempt while open");
  // Rewind the open window so the next admission is the recovery probe.
  await sql`UPDATE settings SET value = jsonb_set(value, '{openUntil}', to_jsonb((extract(epoch from now()) * 1000 - 1000)::bigint)) WHERE key = 'model.circuit.deepseek'`;
  healed = await stub(() => ({ id: "stub", choices: [{ message: { content: JSON.stringify({ ok: true }) } }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }));
  process.env.DEEPSEEK_BASE_URL = `${healed!.url}/v1`;
  const recovered = await call();
  assert.equal(recovered.data.ok, true, "the probe succeeds and the circuit closes");
  assert.deepEqual(await circuitState(), { failures: 0, firstFailureAt: 0, openUntil: 0, probe: null, probeUntil: 0 });
});

test("a plain refusal does not count against availability", async () => {
  await sql`DELETE FROM settings WHERE key = 'model.circuit.deepseek'`;
  await broken.close();
  broken = await stub(() => new Reply(401, { error: "bad key" }));
  process.env.DEEPSEEK_BASE_URL = `${broken.url}/v1`;
  for (let i = 0; i < 3; i++) await assert.rejects(call(), /HTTP 401/);
  const state = await circuitState();
  assert.deepEqual([state?.failures ?? 0, state?.openUntil ?? 0], [0, 0], "refusals leave the circuit closed");
});
