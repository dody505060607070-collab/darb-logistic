DO $$ DECLARE t text; BEGIN
FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname LIKE 'petro\_%' AND c.relkind IN ('r','v') LOOP
EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
END LOOP; END $$;