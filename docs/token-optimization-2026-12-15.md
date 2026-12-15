# Token 消耗优化方案与实施记录（2026-12-15）

目标：不增加资源、不牺牲功能/正确性/稳定性/可维护性的前提下，降低 DeepSeek API 消耗。
本文档为方案存档 + 实施记录；数据全部来自生产库 receipts/articles/analyses（近 30 天，
2026-11-15 ~ 12-15），调研方法与证据见文末。

## 0. 账本基线（30 天，两站合计）

| 站 | 调用 | prompt | 缓存命中 | 输出 | 计费当量* |
|---|---:|---:|---:|---:|---:|
| acad | 29836 | 57.5M | 36.7M | 2.72M | 24.4M |
| ind | ~1650 | 3.15M | 2.12M | 118K | 1.28M |

*计费当量 = miss + 0.1×hit + completion（DeepSeek 缓存价 ≈ 1/10）。

acad 按环节占比：prefilter 19.9%、group 19.7%、score 19.6%、structure 7.8%、
understand 7.0%、digest 5.9%、summarize 4.3%。漏斗：8638 篇分析 → 804 精选（9.3%），
55% 在 prefilter 被拦；**每篇精选摊 71.5K prompt token**（ind 22.5K）。

## 1. 结构性发现

1. **期刊全表流把 LLM 当过滤器**：47 源全部未配 `ingestNoiseFilter`；IJHE 444 篇
   98.4% block 0 精选、Nat. Commun. 97% block、Renewable Energy/ECM/CES/AIChE 92-97% block。
2. **title_only 材料全链白烧**：1048 篇题录走完 prefilter+score×2+structure 后全部
   unknown；`Math.min(30, score)` 封顶决定题录永远进不了门槛（T1=48），score 调用纯仪式。
3. **ACS 系 6 源零产出**（582 篇 block=0 selected=0，全流程只产出非精选列表条目）。
4. **group_article 输出失控**：输出 p50 495 tok/次（其他步骤 18-200），1.01M completion/月。
5. **digest 每篇新报道重写一次**（2893 次/30 天）。

上游 AIHOT 对照：已有 score 单枪早停（门槛 ±12 带外停）与头尾截断，本地 fork 时缺失；
上游同样没有规则前置过滤（其场景信源少而精）。receipts 幂等/预算熔断/连发吃缓存/
digest 增量 hash 本地已具备。

## 2. 措施与收益（acad 计费当量口径）

| 层 | 措施 | 预期节省 | 说明 |
|---|---|---:|---|
| L0-1 | ISSN 全表流配 ingestNoiseFilter 关键词规则 | 7.2M（-30%） | 纯后台配置，机制已存在 |
| L0-2 | 题录（title_only）短路：不 score/writing/structure | 2.2M | ~20 行代码 |
| L0-3 | ACS 系 6 源关键词收窄（不关源） | 0.4M | 保功能的保守选项 |
| L1-1 | score 单枪早停（±12 带外停，对齐上游） | 1.4M | cherry-pick 语义 |
| L2-1 | structure 并入 understand/summarize | 1.2M | 少一次 system+往返 |
| L2-2 | group 规则先并（cosine 阈值）+ 输出瘦身 | 2.0M | LLM 只判模糊带 |
| L2-3 | digest 按需重写（新增≥2 或进 hot 才重写） | 1.0M | 单篇新增读侧拼装 |
| 合计 | | ≈ -61% | |

物理下限论证：804 篇精选最小必要链 ≈ 9.9K/篇 ≈ 8.0M + 事件层 2.5M ≈ 10.5M（现状
43%）——纯 token 降 8 成不可达；金额口径需再叠加错峰调度（预计账单再半，见 §4）。

## 3. 验证方法（每项上线前后）

- 规则过滤器：30 天历史回放，**误杀 selected 必须 = 0**（红线），漏放率仅示浪费；
  gold.jsonl 复核。
- 早停：SelectBench 对 gold 集单枪 vs 双枪，门槛附近翻转条目人工裁决。
- structure 合并：同批文章合并前后 category/tags/subjects 一致率 + 30 条人工抽检。
- group 收紧：30 天 grouping_decisions 回放，分歧样本人工裁决。
- 通用：receipts 按天趋势、check-both、双站 smoke、tests/ 全绿。

## 4. 未拍板项与本次默认决策

| 项 | 选项 | 本次决策 |
|---|---|---|
| ACS 系 6 源 | 关源 / 收窄 / 维持 | **维持**（实测 0 block＝没有规则可拦的无关内容，"收窄"无抓手；关源牺牲功能） |
| understand 收窄到 selected | 收窄 / 维持 | **维持**（收窄牺牲 near 文章推荐理由） |
| L2-1 understand 吸收 structure | 做 / 不做 | **跳过**（实测收益缩水至 ~0.7M/月＝2.9%，一次输出 10 字段有注意力稀释风险，性价比不足） |
| 错峰调度 L3-1 | acad 全错峰 / ind 仅 backfill | **暂不实施**（时段价格需本人在 DeepSeek 后台确认；时效取舍需拍板，留待后续） |
| ISSN 检索式流 | 检索式 / noiseFilter | **noiseFilter**（零代码可回放；检索式留作二期） |

## 5. 实施记录（2026-12-15 当日完成并部署）

### 收益测算修正（诚实口径）

方案阶段的 §2 表把「漏斗顶部 -45%」错误传导到下游环节。实测数据纠正：规则拦掉的
1553 篇/月几乎全是 LLM 也会判 block 的文章，**它们本来就不进 score/writing**，只省
prefilter 一步。各项实测/重估收益：

| 措施 | 方案估算 | 修正后（acad 当量/月） | 依据 |
|---|---:|---:|---|
| L0-1 规则前置（1553 篇/月拦截） | 7.2M | **0.45M** | 拦截×prefilter 单步 270 当量 |
| L0-2 题录短路 | 2.2M | **2.2M** | 1048 篇×(2×1023 score 当量)；structure 保留 |
| L1-1 单枪早停 | 1.4M | **0.9M** | 带外第二枪 4072×0.8×280（acad avg 22 分，约 80% 带外） |
| L2-2 group 瘦身 | 2.0M | **1.3~1.6M** | query 复述删除（~250 tok 输出/次）+摘要 360→200+note 收窄 |
| L2-3 digest 按需 | 1.0M | **0.7~1.0M** | v2 翻新 2435 次/月中 settled 单篇的跳过 |
| L2-1 structure 合并 | 1.2M | 跳过 | — |
| **合计** | -61% | **约 -22%~-25% 当量** | 错峰再叠加账单 -50%（金额口径约 -61%~-63%） |

纯 token/当量口径的「8 成」在保功能约束下不可达（§2 物理下限论证仍成立）。
二期候选项（需拍板，合计另有 -20%+ 空间）：prefilter+score 合并单次调用（~14%，需
gold 重校准）、acad 关闭 group 的 LLM 判断（89% 调用结论是"新事件"；研究发现去重实际
由 DOI/URL 承担；但文章详情页与 /story 链路依赖 story 层，功能影响需评估）、错峰调度。

### 改动明细

1. **L0-1（纯生产库配置，无代码）**：acad 20 个 block 率 ≥40% 的源配置
   `ingestNoiseFilter`（`scripts/noise-filter-rules-acad.json` 为规则正本）。
   回放验证（`scripts/replay-noise-filter.ts`，30 天 8642 篇）：**误杀 selected=0**（红线），
   误杀 pass 10 篇（0.24%），拦截 1553 篇（37%）。词表排除子串陷阱（ore/gene/led/fusion）
   与电池相关词（coating/cement/mining/flame/porous carbon/hydrogel）。Zenodo/GitHub/
   arXiv eess.SY 实测不适配已移除。规则回写生产库（`/tmp/bathot-rollout.sql` 留档于
   本节 SQL），立即生效。
2. **L1-1 早停**（`editorial/analyze.ts`）：第一枪落在门槛 ±12（`SCORE_CRITICAL_BAND`）
   带外即单枪定夺；带内补第二枪（连发吃缓存不变）。单枪带内缺第二枪=判定不完整不精选
   （`completeScores`）。bench（eval-selection）传 `allVotes` 保持校准口径。
3. **L0-2 题录短路**（`editorial/analyze.ts`）：`materialLevel=title_only && missingEvidence`
   （X 帖子的材料在 xPost.text，materialLevel 不读它，用 missingEvidence 对齐口径）在
   prefilter 后直接返回——题录永不 selected（axes 模式 Math.min(30,·) 封顶）且前端对
   clue 级材料本就不显示分数/精选徽章，零读者影响。normalizeAnalysis 的 relevance 对
   「无 writing」修正为 unknown（上游同语义）。
4. **L2-2 group 瘦身**（`events/relate.ts`、`events/group.ts`、两站 `group-batch.md`/
   `group-method.md`）：删 BatchSchema 的 `query` 复述字段（生产代码零消费方，纯输出
   浪费 ~250 tok/次）；候选摘要 360→200 字符；note 仅对关联/可疑候选输出；
   maxTokens 200+90n→140+55n。**未动**召回（词法召回判别力弱——实测被判关联的胜出
   候选最低词法相似度 0.252，提高阈值/砍 top 会漏归组，数据不支持）。
5. **L2-3 digest 按需**（`events/digest.ts`）：settled 故事 + 单篇新增 → 跳过重写；
   第二篇/活跃故事/编辑更正照常。修出并顺手修复一个既有 bug：composeStoryDigest 的
   SELECT 未查 latest_at（storyStatusFor 恒收 undefined）。生产语义核实：report 加入
   fact 不更新 latest_at（仅 signal 与建事件时更新），settled 判定成立。
6. **测试**：`tests/analyze.test.ts`（早停/单枪/题录断言更新，RESCUE 带内双枪显式
   断言）、`tests/analyze-shutdown.test.ts` + `tests/default-model.test.ts`（stub 分数
   80→45 带内，保留双枪时序测试意图）、新增 `tests/story-digest.test.ts`（2 用例）。
   全量 161 pass / 0 fail / 3 skip（干净库 bathot_ci），check-both 双配置通过。

### 部署后观察

- 预期 receipts 日趋势：acad 调用 ~1000/天 → ~550-650/天；group_article 输出均值
  ~470 → ~200；story_digest 触发下降 ~60-70%；score_article 调用接近腰斩（早停+题录）。
- 一周后复核：`SELECT date_trunc('day', created_at), count(*), sum((usage->>'prompt_tokens')::bigint) FROM receipts WHERE status='completed' GROUP BY 1 ORDER BY 1 DESC LIMIT 7;`
- 若研究发现/热点榜内容量异常下滑，优先检查 noiseFilter 误杀（回放脚本可复验）。

## 附：调研证据 SQL（acad 示例）

- 按 purpose 聚合：`receipts WHERE created_at > now()-interval '30 days' AND status='completed'`
  取 `usage->>'prompt_tokens' / 'completion_tokens' / 'prompt_cache_hit_tokens'`。
- 漏斗：`analyses`（DISTINCT ON article_id 取最新）relevance × selected 计数。
- 材料 × 结局交叉：`output->>'materialLevel'` × relevance（title_only 1043/1048 落 unknown）。
- 信源质量：`articles JOIN sources` 按源统计 block/selected 率。
- DOI 重复：30 天 doi.org URL 无重复组（采集去重干净）。
