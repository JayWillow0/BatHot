-- BatHot conservative circuit breakers (LiuYang, 2026-09-30).
-- Upstream defaults in 0036 (300/min, 6000/h, 40000/day) are sized for the AIHOT main site.
-- BatHot first import is <600 calls per site; steady state 300-900 calls/day per site.
-- These caps complete the first import with headroom and stop runaway loops fast.
UPDATE budgets SET per_minute = 60, per_hour = 1200, per_day = 3000,
  note = '模型调用熔断（BatHot 保守值）' WHERE service = 'llm';
UPDATE budgets SET per_minute = 30, per_hour = 600, per_day = 1500,
  note = '向量调用熔断（BatHot 保守值）' WHERE service = 'embedding';
