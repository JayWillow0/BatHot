import { DISCOVERY } from "@aihot/industry/discovery";

export const directions = [...DISCOVERY.coreTags, ...DISCOVERY.relatedTags];
export const researchCategories = [...DISCOVERY.workCategories, ...DISCOVERY.resourceCategories];
export const materials = ["body", "abstract"] as const;
export type ResearchFilters = { direction?: string; category?: string; material?: string };

export function researchFilters(input: ResearchFilters): ResearchFilters | null {
  const result: ResearchFilters = {};
  for (const [key, allowed] of [
    ["direction", directions], ["category", researchCategories], ["material", materials],
  ] as const) {
    const value = input[key];
    if (!value) continue;
    if (typeof value !== "string" || !(allowed as readonly string[]).includes(value)) return null;
    result[key] = value;
  }
  return result;
}
