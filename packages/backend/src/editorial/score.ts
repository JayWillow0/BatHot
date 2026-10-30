import { z } from "zod";
import { SELECTION } from "@aihot/industry/selection";

const axis = z.number().int().min(0).max(10);
export const AxesSchema = z.object({
  itemType: z.string().refine((key) => Object.hasOwn(SELECTION.weights, key), "unsupported score type"),
  sig: axis, nov: axis, cred: axis, reson: axis, act: axis,
}).strict();
export type AxesScore = z.infer<typeof AxesSchema>;

/** Preserve relative weights while putting every type on the same 0–100 scale. */
export function normalizedScore(axes: Omit<AxesScore, "itemType">, weights: readonly number[]): number {
  const values = [axes.sig, axes.nov, axes.cred, axes.reson, axes.act];
  if (weights.length !== 5 || weights.some((w) => !Number.isFinite(w) || w < 0) || weights.reduce((a, b) => a + b, 0) <= 0 || values.some((v) => !Number.isInteger(v) || v < 0 || v > 10)) throw new Error("invalid score axes/weights");
  return Math.round(10 * values.reduce((sum, v, i) => sum + v * weights[i]!, 0) / weights.reduce((a, b) => a + b, 0));
}
