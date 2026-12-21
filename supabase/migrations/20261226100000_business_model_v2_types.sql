-- Business model v2 (RFC-006 alignment). New values go in their own migration: PostgreSQL does not
-- allow using them in the transaction that adds them.
alter type public.activity_kind add value 'presentation';
alter type public.activity_kind add value 'qualification';

-- Who brought the buyer. Nobody but a person decides it: «pending» is the starting point.
create type public.sale_attribution as enum ('pending', 'tlv', 'owner');
-- What the team understood from the conversation. It is not a check of solvency.
create type public.buyer_qualification as enum ('unreviewed', 'qualified', 'not_qualified');
create type public.purchase_timeframe as enum ('now', 'this_month', 'this_quarter', 'later', 'unknown');
