-- 0009: repair the showcase deployment row pinned at block 0.
--
-- The showcase multisig's deployment row was created by an early smoke run that
-- sent no startBlock, which decoded to 0. The row is shared by every account and
-- the first writer fixes its start block, so every later create that sent the
-- real deployment block got 0 back and the indexer was pointed at block 0.
--
-- The API now refuses a create that omits startBlock, so the value cannot be
-- pinned this way again. This repairs the one row already pinned.
UPDATE contracts
SET start_block = 11831568, updated_at = NOW()
WHERE chain_id = 11155111
  AND address = '0x5b324f41e5889cf94cba8e909089683a1a97c318'
  AND start_block = 0;

-- A checkpoint that was never used still points at the old start block; the
-- reward path below restarts it at the repaired value. Anything already indexed
-- is left alone, because its rows are anchored to the blocks they arrived in.
UPDATE indexer_checkpoints cp
SET next_block = c.start_block, updated_at = NOW()
FROM contracts c
WHERE cp.contract_id = c.id
  AND c.chain_id = 11155111
  AND c.address = '0x5b324f41e5889cf94cba8e909089683a1a97c318'
  AND cp.last_indexed_block IS NULL
  AND cp.next_block = 0;
