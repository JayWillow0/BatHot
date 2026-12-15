import { tag } from "./setup.ts";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { SELECTION } from "@aihot/industry/selection";
import { explainVotes } from "@aihot/backend/publication/score-explanation";
import { closeDb, sql } from "@aihot/backend/db";
import { upsertMaterial } from "@aihot/backend/content/materials";
import { publishArticle } from "@aihot/backend/publication/publish";
import { loadItemDetail } from "@aihot/backend/publication/detail";

const evidence = { level: "body", scoreVersion: "academic-axes-v1", sourceDate: null, sourceDateKind: "unknown" } as const;
const paper = { itemType: "research_paper", sig: 9, nov: 8, cred: 6, reson: 5, act: 1 };
const tool = { ...paper, itemType: "tool_release" };
const acad = { skip: SELECTION.scoringMode !== "axes" };
after(closeDb);

test("score explanations reject weak, historical, incomplete or inconsistent records", () => {
  const item = { evidence, score: 72 };
  for (const level of ["title_only", "unconfirmed"] as const) {
    assert.equal(explainVotes({ ...item, evidence: { ...evidence, level } }, [paper], [72]), undefined);
  }
  assert.equal(explainVotes({ ...item, evidence: { ...evidence, scoreVersion: "old" } }, [paper], [72]), undefined);
  assert.equal(explainVotes(item, [{ ...paper, act: 99 }], [72]), undefined);
  assert.equal(explainVotes(item, [paper, tool], [72]), undefined);
  assert.equal(explainVotes(item, [paper], [71]), undefined);
  assert.equal(explainVotes({ ...item, score: 70 }, [paper], [72]), undefined);
  if (SELECTION.scoringMode === "scalar") assert.equal(explainVotes(item, [paper], [72]), undefined);
});

test("round votes separately with the actual type and floor the combined score", acad, () => {
  const pair = explainVotes({ evidence, score: 62 }, [paper, tool], [72, 53]);
  assert.deepEqual(pair?.map((vote) => vote.weights[4]), [1, 4]);
  assert.equal(explainVotes({ evidence, score: 63 }, [paper, tool], [72, 53]), undefined);
});

test("detail uses the published analysis and hides even equal manual overrides", acad, async () => {
  const source = "axes-" + tag();
  await sql`INSERT INTO sources (id,name,kind,tier,participation_mode) VALUES (${source},'评分测试','rss','T1','editorial')`;
  const { articleId } = await upsertMaterial({ sourceId: source, url: "https://example.org/" + source,
    title: "研究论文", via: "fetch", bodyStatus: "ok", bodyText: "电池在不同温度下的循环寿命。".repeat(12) });
  const output = { scoreVersion: evidence.scoreVersion, scoreAxes: [paper], scores: [72], privateNote: "never-public" };
  await sql`INSERT INTO analyses (article_id,input_revision,origin,relevance,category,title_zh,summary_zh,score,selected,output)
    VALUES (${articleId},1,'model','pass','paper','研究论文','研究结果',72,true,${sql.json(output)})`;
  await publishArticle(articleId, { releasedAt: new Date() });
  const read = async () => {
    const r = await loadItemDetail(articleId);
    assert.ok(r.kind === "found");
    assert.ok(!JSON.stringify(r.detail).includes("never-public"));
    return r.detail.scoreVotes;
  };
  assert.equal((await read())?.[0]?.score, 72);
  await sql`INSERT INTO editorial_overrides (article_id, fields) VALUES (${articleId},'{"score":72}')`;
  assert.equal(await read(), undefined);
});
