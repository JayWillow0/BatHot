// Circuit-breaker state transitions for model providers (upstream AIHOT lib/circuit.ts, model part
// only: the keyed/byte-budget circuits serve upstream's Jina/SocialData quotas and are not used here).
// The state itself lives in settings (model.circuit.<service>) so every worker and restart shares it.

export type ModelCircuit = {
  failures: number;
  firstFailureAt: number;
  openUntil: number;
  probe: string | null;
  probeUntil: number;
};

export const closedModelCircuit = (): ModelCircuit => ({
  failures: 0,
  firstFailureAt: 0,
  openUntil: 0,
  probe: null,
  probeUntil: 0,
});

export function nextModelCircuitFailure(
  state: ModelCircuit,
  opts: { probe: boolean; windowMs: number; limit: number; openMs: number; now?: number },
): ModelCircuit {
  const now = opts.now ?? Date.now();
  const expired = !state.firstFailureAt || now - state.firstFailureAt > opts.windowMs;
  const firstFailureAt = expired ? now : state.firstFailureAt;
  const failures = (expired ? 0 : state.failures) + 1;
  const openUntil = opts.probe || failures >= opts.limit ? now + opts.openMs : state.openUntil;
  return { failures, firstFailureAt, openUntil, probe: null, probeUntil: 0 };
}
