-- anon and authenticated never need TRUNCATE, TRIGGER or REFERENCES: PostgREST cannot
-- issue them, and TRUNCATE skips row level security. Supabase's default grants gave them
-- on every public table, so take them back here and for tables created later.

revoke truncate, trigger, references on all tables in schema public from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke truncate, trigger, references on tables from anon, authenticated;
