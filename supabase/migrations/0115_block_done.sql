-- Mark a planned block done (Aaron, 2026-12-07): "Under today's plan allow
-- me to mark off each block like a checkbox when I'm done with it."
--
-- One nullable stamp on the block itself. Purely additive: existing blocks
-- stay unmarked, and the "own time chunks" policy already covers updates.
alter table public.time_chunks add column if not exists done_at timestamptz;
