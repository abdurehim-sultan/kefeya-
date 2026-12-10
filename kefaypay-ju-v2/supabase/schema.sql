create extension if not exists pgcrypto;

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  merchant_name text not null check (char_length(merchant_name) between 2 and 100),
  description text not null check (char_length(description) between 2 and 180),
  amount numeric(14,2) not null check (amount > 0),
  asset_code text not null default 'ETB',
  asset_scale smallint not null default 2,
  status text not null default 'pending' check (status in ('pending','authorizing','processing','completed','failed','expired')),
  payment_mode text not null default 'mock',
  incoming_payment_url text,
  quote_url text,
  outgoing_payment_url text,
  provider_status text,
  verified_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists payments_created_at_idx on public.payments(created_at desc);
create index if not exists payments_status_idx on public.payments(status);

alter table public.payments enable row level security;

drop policy if exists "Users can view own campus payment records" on public.payments;
create policy "Users can view own campus payment records" on public.payments for select to authenticated using (auth.uid() = created_by);

drop policy if exists "Users can create campus payment records" on public.payments;
create policy "Users can create campus payment records" on public.payments for insert to authenticated with check (auth.uid() = created_by);

drop policy if exists "Users can view public campus payment requests" on public.payments;
create policy "Users can view public campus payment requests" on public.payments for select to anon using (true);
