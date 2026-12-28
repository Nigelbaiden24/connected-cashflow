-- Lets a member delete their own account (required by both app stores). Called only by the delete-account function, never by a browser.
-- Many older tables point at auth.users without saying what happens when the user goes, which would block the deletion. This finds them all:
-- rows that merely record who made something lose the name, and rows that belong to the member are removed. Payments are kept for tax law.
-- A paid order has to outlive the account, so it may lose its owner.
DO $$ BEGIN
  IF to_regclass('public.premium_report_orders') IS NOT NULL THEN ALTER TABLE public.premium_report_orders ALTER COLUMN user_id DROP NOT NULL; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.erase_member(_uid uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  r record; pass int; left_over int; n bigint; removed bigint := 0; cleared bigint := 0; mail text;
  kept text[] := ARRAY['subscriptions', 'report_purchases', 'premium_report_orders'];
BEGIN
  SELECT email INTO mail FROM auth.users WHERE id = _uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'No such account'; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role::text = 'admin') THEN
    RAISE EXCEPTION 'Administrator accounts are not deleted this way';
  END IF;

  -- Payment records stay, without the link to the account.
  UPDATE public.report_purchases SET user_id = NULL WHERE user_id = _uid;
  IF to_regclass('public.premium_report_orders') IS NOT NULL THEN
    EXECUTE 'UPDATE public.premium_report_orders SET user_id = NULL WHERE user_id = $1' USING _uid;
  END IF;

  -- Several passes, because one member table can depend on another.
  FOR pass IN 1..6 LOOP
    left_over := 0;
    FOR r IN
      SELECT c.conrelid::regclass AS tbl, a.attname AS col, NOT a.attnotnull AS clearable
      FROM pg_catalog.pg_constraint c JOIN pg_catalog.pg_class t ON t.oid = c.conrelid JOIN pg_catalog.pg_namespace s ON s.oid = t.relnamespace
      JOIN pg_catalog.pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
      WHERE c.contype = 'f' AND c.confrelid = 'auth.users'::regclass AND c.confdeltype IN ('a', 'r') AND s.nspname = 'public' AND t.relname <> ALL (kept)
      UNION
      SELECT t.oid::regclass, a.attname, false
      FROM pg_catalog.pg_class t JOIN pg_catalog.pg_namespace s ON s.oid = t.relnamespace JOIN pg_catalog.pg_attribute a ON a.attrelid = t.oid
      WHERE s.nspname = 'public' AND t.relkind IN ('r', 'p') AND NOT a.attisdropped AND a.attname = 'user_id' AND t.relname <> ALL (kept)
    LOOP
      BEGIN
        IF r.clearable AND r.col <> 'user_id' THEN
          EXECUTE format('UPDATE %s SET %I = NULL WHERE %I::text = $1', r.tbl, r.col, r.col) USING _uid::text;
          GET DIAGNOSTICS n = ROW_COUNT; cleared := cleared + n;
        ELSE
          EXECUTE format('DELETE FROM %s WHERE %I::text = $1', r.tbl, r.col) USING _uid::text;
          GET DIAGNOSTICS n = ROW_COUNT; removed := removed + n;
        END IF;
      EXCEPTION WHEN foreign_key_violation OR check_violation OR not_null_violation THEN left_over := left_over + 1;
      END;
    END LOOP;
    EXIT WHEN left_over = 0;
  END LOOP;
  IF left_over > 0 THEN RAISE EXCEPTION 'Some records could not be removed'; END IF;

  -- The sign-in itself, in the same step, so an account is never left half deleted.
  DELETE FROM auth.users WHERE id = _uid;
  DELETE FROM public.contact_submissions WHERE mail IS NOT NULL AND lower(email) = lower(mail);
  RETURN jsonb_build_object('removed', removed, 'cleared', cleared);
END $$;
REVOKE ALL ON FUNCTION public.erase_member(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.erase_member(uuid) TO service_role;

-- Files the member uploaded. The function removes them through the storage service, which is the only way that also removes the file itself.
CREATE OR REPLACE FUNCTION public.member_files(_uid uuid)
RETURNS TABLE (bucket text, name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT o.bucket_id, o.name FROM storage.objects o WHERE o.owner_id = _uid::text LIMIT 5000
$$;
REVOKE ALL ON FUNCTION public.member_files(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.member_files(uuid) TO service_role;
