CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE public.app_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  position_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX app_accounts_email_key ON public.app_accounts (lower(email));

GRANT ALL ON public.app_accounts TO service_role;

ALTER TABLE public.app_accounts ENABLE ROW LEVEL SECURITY;

-- No policies on purpose: reachable only through server-side code (service role).

CREATE OR REPLACE FUNCTION public.app_account_login(p_email TEXT, p_password TEXT)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT to_jsonb(x) FROM (
    SELECT a.id, a.name, a.email, a.position_name, a.created_at
    FROM public.app_accounts a
    WHERE lower(a.email) = lower(trim(p_email))
      AND a.password_hash = crypt(p_password, a.password_hash)
    LIMIT 1
  ) x;
$$;

CREATE OR REPLACE FUNCTION public.app_account_create(p_name TEXT, p_email TEXT, p_password TEXT, p_position TEXT)
RETURNS jsonb
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  WITH ins AS (
    INSERT INTO public.app_accounts (name, email, position_name, password_hash)
    VALUES (trim(p_name), lower(trim(p_email)), p_position, crypt(p_password, gen_salt('bf')))
    RETURNING id, name, email, position_name, created_at
  )
  SELECT to_jsonb(ins) FROM ins;
$$;

REVOKE ALL ON FUNCTION public.app_account_login(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.app_account_create(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.app_account_login(TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.app_account_create(TEXT, TEXT, TEXT, TEXT) TO service_role;

INSERT INTO public.app_accounts (name, email, position_name, password_hash) VALUES
  ('CS - Rina', 'rina@magpie.id', 'Customer Service', extensions.crypt('provio123', extensions.gen_salt('bf'))),
  ('Gudang - Andi', 'andi@magpie.id', 'Admin Fulfillment', extensions.crypt('provio123', extensions.gen_salt('bf'))),
  ('Koordinator', 'koordinator@magpie.id', 'Koordinator', extensions.crypt('provio123', extensions.gen_salt('bf')));
