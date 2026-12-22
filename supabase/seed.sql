-- =============================================================================
-- SYNTHETIC DEVELOPMENT SEED — local only. No real people, assets or prices.
-- Applied by `supabase db reset` (and scripts/db/local-postgres.sh reset).
--
-- Accounts (password for all: see README §Cuentas sintéticas; local only):
--   personal.demo@tlv.test     staff (granted below with private.grant_staff), second factor enrolled
--   personal.nuevo@tlv.test    staff without a second factor yet (enrolment, RFC-005)
--   propietaria.a@tlv.test     owner A
--   propietario.b@tlv.test     owner B
--   sin.permisos@tlv.test      authenticated user without assets or staff role
--
-- The data is produced through the real workflow functions, acting as each user,
-- so the seed exercises the same rules as the application.
-- =============================================================================

-- Fixed ids keep the seed reproducible (database tests and README refer to them).
-- users
--   00000000-0000-4000-8000-0000000000a1  staff
--   00000000-0000-4000-8000-0000000000a2  staff without second factor
--   00000000-0000-4000-8000-0000000000b1  owner A
--   00000000-0000-4000-8000-0000000000b2  owner B
--   00000000-0000-4000-8000-0000000000c1  no permissions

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
  ('00000000-0000-4000-8000-0000000000a1'::uuid, 'personal.demo@tlv.test', 'Personal demo (sintético)'),
  ('00000000-0000-4000-8000-0000000000a2'::uuid, 'personal.nuevo@tlv.test', 'Personal sin segundo factor (sintético)'),
  ('00000000-0000-4000-8000-0000000000b1'::uuid, 'propietaria.a@tlv.test', 'Propietaria A (sintética)'),
  ('00000000-0000-4000-8000-0000000000b2'::uuid, 'propietario.b@tlv.test', 'Propietario B (sintético)'),
  ('00000000-0000-4000-8000-0000000000c1'::uuid, 'sin.permisos@tlv.test', 'Usuario sin permisos (sintético)')
) as u (id, email, display_name);

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like '%@tlv.test';

-- Closed by default in every environment (RFC-005.1); open here because this database is synthetic.
select private.set_feature('owner_portal', true, 'seed: synthetic local data');
select private.set_feature('buyer_inquiries', true, 'seed: synthetic local data');
select private.set_feature('manual_contacts', true, 'seed: synthetic local data');
select private.set_feature('seller_requests', true, 'seed: synthetic local data');
select private.set_feature('commissions', true, 'seed: synthetic local data');
select private.set_feature('owner_acquisition', true, 'seed: synthetic local data');

-- Staff membership: privileged path only (not reachable through the API).
select private.grant_staff('00000000-0000-4000-8000-0000000000a1', 'seed: synthetic local staff');
select private.grant_staff('00000000-0000-4000-8000-0000000000a2', 'seed: synthetic local staff');

-- Second factor of the demo staff account. The secret is public on purpose: it only exists in local
-- databases created by this seed. Add it to an authenticator app to use the panel (README).
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, secret, created_at, updated_at)
values ('00000000-0000-4000-8000-00000000fa01', '00000000-0000-4000-8000-0000000000a1',
        'Demo local', 'totp', 'verified', 'TLVLOCALDEMOSECRETNOTREAL234567A', now(), now());

-- Helper to act as a user inside this seed (session-level, reset at the end).
create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  -- aal2 + a recent code, as the Auth server issues after the second factor. Harmless for owners.
  select set_config('request.jwt.claims', json_build_object(
    'sub', p_user, 'role', 'authenticated', 'aal', 'aal2',
    'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint))
  )::text, false);
$$;

-- These listings predate the photo requirement of RFC-005 (the seed has no image files), so they are
-- sent with the content rules only. API roles cannot execute this function.
create function pg_temp.submit(p_revision uuid) returns void language sql as $$
  select private.mark_submitted(r, private.missing_content(r)) from public.asset_revisions r where r.id = p_revision;
$$;

-- -----------------------------------------------------------------------------
-- Asset 1 · owner A · machinery · PUBLISHED (rev 1) + pending draft (rev 2)
-- -----------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b1');

insert into public.assets (id, kind, category_code, owner_id) values
  ('10000000-0000-4000-8000-000000000001', 'machinery', 'excavadoras-orugas', '00000000-0000-4000-8000-0000000000b1'),
  ('10000000-0000-4000-8000-000000000003', 'machinery', 'retroexcavadoras', '00000000-0000-4000-8000-0000000000b1');

insert into public.asset_private_details (asset_id, serial_or_vin, private_address) values
  ('10000000-0000-4000-8000-000000000001', 'SINTETICO-0001', 'Dirección sintética de prueba 1');

insert into public.asset_revisions (
  id, asset_id, kind, title, description, brand, model, year, condition,
  location_department, location_city, asking_price_cop, price_visibility
) values
  ('20000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000001', 'machinery',
   '[Sintético] Excavadora sobre orugas de ejemplo',
   'Activo ficticio para desarrollo local. No está en venta.',
   'Marca de ejemplo', 'Modelo demo 200', 2018, 'good', 'Antioquia', 'Medellín', 385000000, 'shown'),
  ('20000000-0000-4000-8000-000000000031', '10000000-0000-4000-8000-000000000003', 'machinery',
   '[Sintético] Retroexcavadora aprobada sin autorización comercial',
   'Activo ficticio: aprobado en moderación pero sin autorización comercial; no debe ser público.',
   'Marca de ejemplo', 'Modelo demo 3', 2016, 'fair', 'Cundinamarca', 'Mosquera', 210000000, 'on_request');

insert into public.machinery_specs (revision_id, hours_used, operating_weight_kg) values
  ('20000000-0000-4000-8000-000000000011', 8450, 20000),
  ('20000000-0000-4000-8000-000000000031', 6100, null);

select pg_temp.submit('20000000-0000-4000-8000-000000000011');
select pg_temp.submit('20000000-0000-4000-8000-000000000031');

-- -----------------------------------------------------------------------------
-- Assets 2 and 4 · owner B · vehicles
-- -----------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');

insert into public.assets (id, kind, category_code, owner_id) values
  ('10000000-0000-4000-8000-000000000002', 'vehicle', 'camionetas', '00000000-0000-4000-8000-0000000000b2'),
  ('10000000-0000-4000-8000-000000000004', 'vehicle', 'carros', '00000000-0000-4000-8000-0000000000b2');

insert into public.asset_private_details (asset_id, plate) values
  ('10000000-0000-4000-8000-000000000002', 'SIN000');

insert into public.asset_revisions (
  id, asset_id, kind, title, description, brand, model, year, condition,
  location_department, location_city, asking_price_cop, price_visibility
) values
  ('20000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000002', 'vehicle',
   '[Sintético] Camioneta doble cabina en revisión',
   'Activo ficticio enviado a moderación.', 'Marca de ejemplo', 'Pickup demo', 2021, 'excellent',
   'Valle del Cauca', 'Cali', 142000000, 'shown'),
  ('20000000-0000-4000-8000-000000000041', '10000000-0000-4000-8000-000000000004', 'vehicle',
   '[Sintético] Carro con cambios solicitados',
   'Activo ficticio: el equipo pidió correcciones.', 'Marca de ejemplo', 'Sedán demo', 2019, 'good',
   'Bogotá D. C.', 'Bogotá', 61000000, 'on_request');

insert into public.vehicle_specs (revision_id, mileage_km, transmission, fuel, documents_up_to_date) values
  ('20000000-0000-4000-8000-000000000021', 38000, 'automatic', 'diesel', true),
  ('20000000-0000-4000-8000-000000000041', 72000, 'manual', 'gasoline', null);

select pg_temp.submit('20000000-0000-4000-8000-000000000021');
select pg_temp.submit('20000000-0000-4000-8000-000000000041');

-- -----------------------------------------------------------------------------
-- Staff decisions
-- -----------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');

select public.approve_revision('20000000-0000-4000-8000-000000000011', 'Nota interna sintética: fotos revisadas.');
select public.approve_revision('20000000-0000-4000-8000-000000000031');
select public.request_listing_corrections(
  '20000000-0000-4000-8000-000000000041',
  '[{"kind": "photo", "target": "vehicle.dashboard", "message": "Falta la foto del tablero con el kilometraje visible."}]',
  'Falta la foto del tablero con el kilometraje visible.',
  'Nota interna sintética: confirmar documentos antes de aprobar.'
);
select public.record_commercial_authorization('10000000-0000-4000-8000-000000000001', 'ACUERDO-SINTETICO-0001');
select public.publish_revision('20000000-0000-4000-8000-000000000011');

-- -----------------------------------------------------------------------------
-- Owner A proposes a change to the published asset (rev 2 stays a draft;
-- the public listing keeps showing rev 1).
-- -----------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b1');
select public.create_revision_from_latest('10000000-0000-4000-8000-000000000001');
update public.asset_revisions
set asking_price_cop = 359000000, title = '[Sintético] Excavadora sobre orugas de ejemplo (precio nuevo)'
where asset_id = '10000000-0000-4000-8000-000000000001' and status = 'draft';

select set_config('request.jwt.claims', '', false);
