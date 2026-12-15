-- Upstream 0042: sibling deduplication should seek a subject, not scan the target's entire delivery history.
CREATE INDEX IF NOT EXISTS deliveries_subject_idx ON deliveries (target_key, subject_kind, subject_id)
  WHERE status IN ('pending', 'sending', 'sent', 'unknown');
