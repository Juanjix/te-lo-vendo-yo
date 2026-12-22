-- =============================================================================
-- DEMO ACCOUNTS (RFC-005.1) — local database only. One owner, one team member.
-- Applied by scripts/demo/reset.sh after `supabase db reset --no-seed`.
-- One statement on purpose: the Supabase CLI runs it as a prepared one.
-- Everything else in the demo (vehicle, backhoe loader, inquiry) is created through the app.
-- =============================================================================
do $$
begin
  -- A database with real people in it is not a demo database.
  if exists (select 1 from auth.users where email not like '%@tlv.test') or exists (select 1 from public.assets) then
    raise exception 'refusing: this database already has accounts or listings';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  )
  select
    '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
    extensions.crypt('TlvLocal-2026-Demo', extensions.gen_salt('bf', 10)), now(),
    '{"provider": "email", "providers": ["email"]}'::jsonb,
    jsonb_build_object('display_name', u.display_name), now(), now(), '', '', '', ''
  from (values
    ('00000000-0000-4000-8000-00000000de01'::uuid, 'equipo.demo@tlv.test', 'Equipo Demo'),
    ('00000000-0000-4000-8000-00000000de02'::uuid, 'propietaria.demo@tlv.test', 'Propietaria Demo')
  ) as u (id, email, display_name);

  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select u.id::text, u.id, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
         'email', now(), now(), now()
  from auth.users u;

  update public.profiles
  set surname = 'De Ejemplo', phone_e164 = '+573000000100', location_department = 'Antioquia', location_city = 'Medellín'
  where id = '00000000-0000-4000-8000-00000000de02';

  perform private.set_feature('owner_portal', true, 'demo: local database');
  perform private.set_feature('buyer_inquiries', true, 'demo: local database');
  perform private.set_feature('manual_contacts', true, 'demo: local database');
  perform private.set_feature('seller_requests', true, 'demo: local database');
  perform private.set_feature('commissions', true, 'demo: local database');
  perform private.set_feature('owner_acquisition', true, 'demo: local database');
  perform private.grant_staff('00000000-0000-4000-8000-00000000de01', 'demo: local team member');

  -- Same public, local-only secret as supabase/seed.sql.
  insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, secret, created_at, updated_at)
  values ('00000000-0000-4000-8000-00000000fade', '00000000-0000-4000-8000-00000000de01',
          'Demo local', 'totp', 'verified', 'TLVLOCALDEMOSECRETNOTREAL234567A', now(), now());
end $$;
