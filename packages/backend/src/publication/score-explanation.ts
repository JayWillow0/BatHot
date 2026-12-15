import { SELECTION } from "@aihot/industry/selection";
import type { ItemSummary, ScoreVote } from "@aihot/contracts/site";
import { AxesSchema, normalizedScore } from "../editorial/score.ts";

/** Explain only a stored judgement reproducible under the same version. Never forward analysis JSON. */
export function explainVotes(item: Pick<ItemSummary, "score" | "evidence">, axes: unknown, scores: unknown): ScoreVote[] | undefined {
  const { evidence, score } = item;
  if (SELECTION.scoringMode !== "axes" || evidence?.scoreVersion !== SELECTION.scoringVersion ||
      (evidence.level !== "abstract" && evidence.level !== "body") || score === null ||
      !Array.isArray(axes) || axes.length < 1 || axes.length > 2 ||
      !Array.isArray(scores) || scores.length !== axes.length) return;
  const votes: ScoreVote[] = [];
  for (const [i, raw] of axes.entries()) {
    const parsed = AxesSchema.safeParse(raw);
    if (!parsed.success) return;
    const a = parsed.data;
    const weights = SELECTION.weights[a.itemType]!;
    const value = normalizedScore(a, weights);
    if (value !== scores[i]) return;
    votes.push({ type: a.itemType, score: value, weights, values: [a.sig, a.nov, a.cred, a.reson, a.act] });
  }
  if (Math.floor(votes.reduce((sum, vote) => sum + vote.score, 0) / votes.length) !== score) return;
  return votes;
}
