import assert from "node:assert/strict";
import { test } from "node:test";
import { highlightParts, queryTerms } from "@aihot/contracts/search";

test("visible matches keep case and handle overlaps and literal punctuation", () => {
  assert.deepEqual(highlightParts("A LFP 热失控", "lfp 热失 失控"), ["A ", "LFP", " ", "热失控", ""]);
  assert.deepEqual(highlightParts("a+b [x] 30%_ .*", "a+b [x] 30%_ .*"), ["", "a+b", " ", "[x]", " ", "30%_", " ", ".*", ""]);
  assert.deepEqual(highlightParts("<img> (Li)", "<img>"), ["", "<img>", " (Li)"]);
  assert.deepEqual(highlightParts("LFP", "   "), ["LFP"]);
  assert.deepEqual(highlightParts("隐藏字段命中", "BMS"), ["隐藏字段命中"]);
  assert.deepEqual(queryTerms(" A B C D E F G"), ["a","b","c","d","e","f"]);
  assert.deepEqual(highlightParts("G", " A B C D E F G"), ["G"]);
});
