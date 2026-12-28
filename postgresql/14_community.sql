-- Additive extension after 01–06 and 13. Run as database owner.
BEGIN;
CREATE SCHEMA IF NOT EXISTS community;
CREATE TABLE IF NOT EXISTS community.session (
  token_hash text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES public.app_user ON DELETE CASCADE,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days'
);
CREATE INDEX IF NOT EXISTS session_expiry ON community.session(expires_at);
CREATE TABLE IF NOT EXISTS community.profile (
  user_id integer PRIMARY KEY REFERENCES public.app_user ON DELETE CASCADE,
  region varchar(100) NOT NULL DEFAULT '',
  preference varchar(10) NOT NULL DEFAULT 'Any' CHECK (preference IN ('Any','Indoor','Outdoor','Both'))
);
CREATE TABLE IF NOT EXISTS community.activity (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES public.app_user ON DELETE CASCADE,
  game_id integer REFERENCES public.game ON DELETE CASCADE,
  score integer, total integer,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((game_id IS NOT NULL AND score IS NULL AND total IS NULL) OR
         (game_id IS NULL AND total IS NOT NULL AND score IS NOT NULL AND total BETWEEN 2 AND 5 AND score BETWEEN 0 AND total))
);
CREATE INDEX IF NOT EXISTS activity_by_member ON community.activity(user_id,id DESC);
CREATE TABLE IF NOT EXISTS community.contribution (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES public.app_user ON DELETE CASCADE,
  game_id integer NOT NULL REFERENCES public.game ON DELETE CASCADE,
  region varchar(100) NOT NULL CHECK (btrim(region)<>''),
  kind varchar(32) NOT NULL CHECK (kind IN ('Local name','Rule variation','Equipment','Childhood memory')),
  story varchar(1600) NOT NULL CHECK (btrim(story)<>''),
  reference varchar(500) NOT NULL DEFAULT '',
  status varchar(12) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id,game_id,kind,region,story)
);
CREATE INDEX IF NOT EXISTS contribution_queue ON community.contribution(status, id DESC);
GRANT USAGE ON SCHEMA community TO bharat_editor;
GRANT SELECT, INSERT, DELETE ON community.session TO bharat_editor;
GRANT SELECT, INSERT, UPDATE ON community.profile TO bharat_editor;
GRANT SELECT, INSERT ON community.activity, community.contribution TO bharat_editor;
GRANT UPDATE(status) ON community.contribution TO bharat_editor;
GRANT SELECT, INSERT, DELETE ON public.favorite TO bharat_editor;
GRANT EXECUTE ON FUNCTION public.fn_register_user(text,text,text), public.fn_verify_login(text,text) TO bharat_editor;
COMMIT;
