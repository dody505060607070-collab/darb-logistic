CREATE OR REPLACE VIEW public.petro_status AS
SELECT (SELECT max(r.finished_at) FROM public.petro_sync_runs r WHERE r.ok) AS last_successful_sync,
       (SELECT r.ok FROM public.petro_sync_runs r WHERE r.finished_at IS NOT NULL ORDER BY r.id DESC LIMIT 1) AS last_run_ok,
       (SELECT s.expires_at FROM public.petro_settings s WHERE s.id = 1) AS token_expires_at;

-- PetroApp data is now pushed by the browser extension; the server never contacts PetroApp and sends no login reminders.
CREATE OR REPLACE FUNCTION public.petro_login_alert(p_body text)
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$ SELECT 0 $$;
REVOKE ALL ON FUNCTION public.petro_login_alert(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.petro_login_alert(text) TO service_role;

COMMENT ON COLUMN public.petro_settings.token IS 'DEPRECATED: PetroApp tokens are no longer sent to or stored on the server';
COMMENT ON COLUMN public.petro_settings.fingerprint IS 'DEPRECATED: server no longer contacts PetroApp';
COMMENT ON FUNCTION public.petro_login_alert(text) IS 'DEPRECATED: no-op; PetroApp login reminders are shown in the app, never sent by WhatsApp';