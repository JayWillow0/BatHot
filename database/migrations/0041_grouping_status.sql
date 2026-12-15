-- Upstream 0046, minimal form: grouping health per article. A missing identity result is a state,
-- not an absence: 'pending' (queued or waiting), 'complete' (a decision was recorded),
-- 'failed' (grouping errored out; the queue retries, and the residue stays queryable).
-- The full upstream machinery (selection_adds_value, candidate exclusion from the public selected
-- set) is deliberately not taken this round.
ALTER TABLE articles ADD COLUMN grouping_status text NOT NULL DEFAULT 'pending'
  CHECK (grouping_status IN ('pending', 'complete', 'failed'));
ALTER TABLE articles ADD COLUMN grouping_error text;

-- Already-released history and explicit decisions count as complete; repair only unfinished work.
UPDATE articles SET grouping_status = 'complete' WHERE grouped_at IS NOT NULL;
