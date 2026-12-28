-- Run once as the owner, after 01-06. Safe to repeat. No seed or data replacement.
BEGIN;
ALTER TABLE public.game
  ADD COLUMN IF NOT EXISTS native_name varchar(100),
  ADD COLUMN IF NOT EXISTS artwork_key varchar(64),
  ADD COLUMN IF NOT EXISTS accent_color varchar(7),
  ADD COLUMN IF NOT EXISTS player_label varchar(80),
  ADD COLUMN IF NOT EXISTS display_category varchar(60);
COMMIT;
