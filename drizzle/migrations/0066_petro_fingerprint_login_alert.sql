ALTER TABLE public.petro_settings ADD COLUMN IF NOT EXISTS fingerprint text;
CREATE OR REPLACE FUNCTION public.petro_login_alert(p_body text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r record; n int := 0;
BEGIN
  IF EXISTS (SELECT 1 FROM whatsapp_outbox WHERE event='petro_login' AND created_at > now()-interval '12 hours') THEN RETURN 0; END IF;
  FOR r IN SELECT DISTINCT p.phone FROM profiles p JOIN user_roles ur ON ur.user_id=p.id
           WHERE ur.role IN ('owner','ops_manager') AND nullif(trim(p.phone),'') IS NOT NULL LOOP
    PERFORM wa_enqueue(r.phone, p_body, 'petro_login', NULL); n := n+1;
  END LOOP;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.petro_login_alert(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.petro_login_alert(text) TO service_role;