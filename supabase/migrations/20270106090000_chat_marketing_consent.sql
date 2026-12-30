-- Website chat: when a visitor ticked the optional box to receive educational emails (2026-12-30). Empty means they didn't.
ALTER TABLE public.site_chat_sessions ADD COLUMN IF NOT EXISTS marketing_consent_at timestamptz;
NOTIFY pgrst, 'reload schema';
