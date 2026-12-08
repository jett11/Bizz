-- CRM lead pipeline: track prospects before they become a real customer row,
-- shared across every business type (every vertical has people who haven't
-- bought yet). Separate from `customers` on purpose — a lead is unqualified
-- and often incomplete; converting creates a real customer row explicitly.

create type lead_stage as enum ('new', 'contacted', 'qualified', 'won', 'lost');

create table leads (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  phone text,
  email text,
  source text,
  stage lead_stage not null default 'new',
  notes text,
  assigned_to uuid references profiles (id) on delete set null,
  converted_customer_id uuid references customers (id) on delete set null,
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index leads_business_id_idx on leads (business_id);
create index leads_business_id_stage_idx on leads (business_id, stage);

create trigger leads_set_updated_at
  before update on leads
  for each row execute function set_updated_at();

alter table leads enable row level security;

create policy leads_select on leads
  for select
  using (is_business_member(business_id));

create policy leads_insert on leads
  for insert
  with check (is_business_manager_or_above(business_id));

create policy leads_update on leads
  for update
  using (is_business_manager_or_above(business_id))
  with check (is_business_manager_or_above(business_id));

create policy leads_delete on leads
  for delete
  using (is_business_manager_or_above(business_id));

insert into industry_modules (key, business_type, label, description, is_core, sort_order)
select 'leads', bt, 'Leads', 'Prospects, pipeline stages and conversion to customers', false, 7
from unnest(enum_range(null::business_type)) as bt;
