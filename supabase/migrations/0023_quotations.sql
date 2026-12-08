-- Phase 6 (revenue-facing): quotations as a first-class object for Service and
-- Wholesale (and anyone else who wants to quote before committing), separate
-- from `service_jobs.quoted_amount` which was just a single number on a job.
-- A quotation holds its own freeform line items (not tied to the product/service
-- catalog, since quoted prices are often negotiated) and converts into a real
-- order once accepted, without re-running catalog pricing.

create type quotation_status as enum ('draft', 'sent', 'accepted', 'rejected', 'converted');

create table quotations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  customer_id uuid references customers (id) on delete set null,
  quote_number text not null,
  title text not null default '',
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(12, 2) not null default 0,
  discount numeric(12, 2) not null default 0,
  tax numeric(12, 2) not null default 0,
  total numeric(12, 2) not null default 0,
  status quotation_status not null default 'draft',
  valid_until date,
  notes text,
  order_id uuid references orders (id) on delete set null,
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quotations_unique_number unique (business_id, quote_number)
);

create index quotations_business_id_idx on quotations (business_id);

create trigger quotations_set_updated_at
  before update on quotations
  for each row execute function set_updated_at();

alter table quotations enable row level security;

create policy quotations_select on quotations
  for select
  using (is_business_member(business_id));

create policy quotations_insert on quotations
  for insert
  with check (is_business_manager_or_above(business_id));

create policy quotations_update on quotations
  for update
  using (is_business_manager_or_above(business_id))
  with check (is_business_manager_or_above(business_id));

create policy quotations_delete on quotations
  for delete
  using (is_business_manager_or_above(business_id));

-- create_quotation(): computes totals from the given line items server-side
-- (never trusts a client-supplied total) and assigns the next QUO-##### number.
create function create_quotation(
  p_business_id uuid,
  p_customer_id uuid,
  p_title text,
  p_items jsonb,
  p_discount numeric default 0,
  p_tax numeric default 0,
  p_valid_until date default null,
  p_notes text default null
)
returns quotations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_quotation quotations;
  v_item jsonb;
  v_subtotal numeric := 0;
  v_next_seq int;
  v_quote_number text;
begin
  if not is_business_manager_or_above(p_business_id) then
    raise exception 'not authorized';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'a quotation needs at least one item';
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_subtotal := v_subtotal
      + (v_item ->> 'quantity')::numeric * (v_item ->> 'unit_price')::numeric;
  end loop;

  select count(*) + 1 into v_next_seq from quotations where business_id = p_business_id;
  v_quote_number := 'QUO-' || lpad(v_next_seq::text, 5, '0');

  insert into quotations (
    business_id, customer_id, quote_number, title, items,
    subtotal, discount, tax, total, valid_until, notes, created_by
  ) values (
    p_business_id, p_customer_id, v_quote_number, p_title, p_items,
    v_subtotal, p_discount, p_tax, v_subtotal - p_discount + p_tax, p_valid_until, p_notes, auth.uid()
  )
  returning * into v_quotation;

  return v_quotation;
end;
$$;

grant execute on function create_quotation to authenticated;

-- convert_quotation_to_order(): turns an accepted quotation into a real order,
-- copying its line items and amounts exactly (no catalog re-pricing, since a
-- quote's whole point is a negotiated price). Does not touch stock — quotation
-- line items are freeform text, not catalog product references.
create function convert_quotation_to_order(p_quotation_id uuid)
returns orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_quotation quotations;
  v_order orders;
  v_item jsonb;
  v_next_seq int;
  v_order_number text;
begin
  select * into v_quotation from quotations where id = p_quotation_id;
  if v_quotation.id is null then
    raise exception 'quotation not found';
  end if;
  if not is_business_manager_or_above(v_quotation.business_id) then
    raise exception 'not authorized';
  end if;
  if v_quotation.status = 'converted' then
    raise exception 'quotation already converted';
  end if;

  select count(*) + 1 into v_next_seq from orders where business_id = v_quotation.business_id;
  v_order_number := 'ORD-' || lpad(v_next_seq::text, 5, '0');

  insert into orders (
    business_id, customer_id, order_number, status, payment_status,
    subtotal, discount, tax, total, notes, order_type
  ) values (
    v_quotation.business_id, v_quotation.customer_id, v_order_number, 'pending', 'unpaid',
    v_quotation.subtotal, v_quotation.discount, v_quotation.tax, v_quotation.total,
    v_quotation.notes, 'retail'
  )
  returning * into v_order;

  for v_item in select * from jsonb_array_elements(v_quotation.items)
  loop
    insert into order_items (order_id, product_name, unit_price, quantity, line_total)
    values (
      v_order.id,
      v_item ->> 'description',
      (v_item ->> 'unit_price')::numeric,
      (v_item ->> 'quantity')::integer,
      (v_item ->> 'quantity')::numeric * (v_item ->> 'unit_price')::numeric
    );
  end loop;

  update quotations set status = 'converted', order_id = v_order.id where id = p_quotation_id;

  return v_order;
end;
$$;

grant execute on function convert_quotation_to_order to authenticated;

-- seed: 'quotations' module, enabled by default for Service and Wholesale only
-- (the two verticals that explicitly asked for this), opt-in elsewhere.
insert into industry_modules (key, business_type, label, description, is_core, sort_order)
values
  ('quotations', 'service', 'Quotations', 'Quotes, acceptance and conversion to orders', true, 9),
  ('quotations', 'wholesale', 'Quotations', 'Quotes, acceptance and conversion to orders', true, 9),
  ('quotations', 'retail', 'Quotations', 'Quotes, acceptance and conversion to orders', false, 9),
  ('quotations', 'restaurant', 'Quotations', 'Quotes, acceptance and conversion to orders', false, 9),
  ('quotations', 'gym', 'Quotations', 'Quotes, acceptance and conversion to orders', false, 9),
  ('quotations', 'salon', 'Quotations', 'Quotes, acceptance and conversion to orders', false, 9),
  ('quotations', 'coaching', 'Quotations', 'Quotes, acceptance and conversion to orders', false, 9),
  ('quotations', 'other', 'Quotations', 'Quotes, acceptance and conversion to orders', false, 9);

update business_settings bs
set enabled_modules = array_append(enabled_modules, 'quotations')
from businesses b
where b.id = bs.business_id
  and b.business_type in ('service', 'wholesale')
  and not ('quotations' = any(bs.enabled_modules));
