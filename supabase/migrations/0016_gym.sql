-- Bizloom Phase 5: Gym vertical.
--
-- Same unified-orders template as Restaurant (0013-0015): membership plans
-- are a per-industry catalog table, sold through the SAME orders/order_items
-- pipeline as everything else (order_items gains membership_plan_id
-- alongside product_id/menu_item_id). Finance/Reports/Dashboard revenue
-- aggregation needs zero changes to pick up gym membership sales.
--
-- Gym's unique mechanic (parallel to Restaurant's table/kitchen board):
-- buying a membership plan through create_order() also creates or renews a
-- customer_memberships row, so Attendance can show whether a member's
-- membership is currently active. "Expired" is computed from ends_on at
-- read time rather than a status flag a background job would need to flip
-- (no cron infra in this project) — status only tracks a manual 'cancelled'.

create table membership_plans (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  description text,
  duration_days integer not null check (duration_days > 0),
  price numeric(12, 2) not null default 0 check (price >= 0),
  is_active boolean not null default true,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index membership_plans_business_id_idx on membership_plans (business_id);
create index membership_plans_business_id_active_idx on membership_plans (business_id) where archived_at is null;

create trigger membership_plans_set_updated_at
  before update on membership_plans
  for each row execute function set_updated_at();

create table customer_memberships (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  customer_id uuid not null references customers (id) on delete cascade,
  membership_plan_id uuid references membership_plans (id) on delete set null,
  plan_name text not null,
  starts_on date not null default current_date,
  ends_on date not null,
  status text not null default 'active' check (status in ('active', 'cancelled')),
  order_id uuid references orders (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index customer_memberships_business_id_idx on customer_memberships (business_id);
create index customer_memberships_customer_id_idx on customer_memberships (customer_id);
create index customer_memberships_business_ends_idx on customer_memberships (business_id, ends_on);

create trigger customer_memberships_set_updated_at
  before update on customer_memberships
  for each row execute function set_updated_at();

create table attendance_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  customer_id uuid not null references customers (id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  checked_in_by uuid references profiles (id),
  created_at timestamptz not null default now()
);

create index attendance_logs_business_id_idx on attendance_logs (business_id);
create index attendance_logs_business_checked_in_idx on attendance_logs (business_id, checked_in_at desc);

alter table membership_plans enable row level security;
alter table customer_memberships enable row level security;
alter table attendance_logs enable row level security;

create policy membership_plans_select on membership_plans
  for select using (is_business_member(business_id));
create policy membership_plans_insert on membership_plans
  for insert with check (is_business_manager_or_above(business_id));
create policy membership_plans_update on membership_plans
  for update using (is_business_manager_or_above(business_id)) with check (is_business_manager_or_above(business_id));

create policy customer_memberships_select on customer_memberships
  for select using (is_business_member(business_id));
create policy customer_memberships_update on customer_memberships
  for update using (is_business_manager_or_above(business_id)) with check (is_business_manager_or_above(business_id));

create policy attendance_logs_select on attendance_logs
  for select using (is_business_member(business_id));
create policy attendance_logs_insert on attendance_logs
  for insert with check (is_business_member(business_id));

-- ---------------------------------------------------------------------------
-- Extend order_items for membership-plan-based line items
-- ---------------------------------------------------------------------------
alter table order_items add column membership_plan_id uuid references membership_plans (id) on delete set null;

alter table order_items drop constraint order_items_one_catalog_source;
alter table order_items add constraint order_items_one_catalog_source check (
  (case when product_id is not null then 1 else 0 end) +
  (case when menu_item_id is not null then 1 else 0 end) +
  (case when membership_plan_id is not null then 1 else 0 end) = 1
);

-- ---------------------------------------------------------------------------
-- Extend create_order() with a membership_plan_id branch. Signature is
-- unchanged from 0014 (still 8 params) so CREATE OR REPLACE genuinely
-- replaces it in place — no stale-overload cleanup needed this time.
-- ---------------------------------------------------------------------------
create or replace function create_order(
  p_business_id uuid,
  p_items jsonb,
  p_customer_id uuid default null,
  p_discount numeric default 0,
  p_tax numeric default 0,
  p_notes text default null,
  p_order_type text default 'retail',
  p_table_id uuid default null
)
returns orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order orders;
  v_item jsonb;
  v_product products;
  v_menu_item menu_items;
  v_plan membership_plans;
  v_existing_membership customer_memberships;
  v_starts_on date;
  v_ends_on date;
  v_quantity integer;
  v_subtotal numeric := 0;
  v_line_total numeric;
  v_next_seq int;
  v_order_number text;
  v_new_stock integer;
begin
  if not is_business_manager_or_above(p_business_id) then
    raise exception 'not authorized';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'an order needs at least one item';
  end if;

  select count(*) + 1 into v_next_seq from orders where business_id = p_business_id;
  v_order_number := 'ORD-' || lpad(v_next_seq::text, 5, '0');

  insert into orders (business_id, customer_id, order_number, discount, tax, notes, order_type, table_id)
  values (p_business_id, p_customer_id, v_order_number, p_discount, p_tax, p_notes, p_order_type, p_table_id)
  returning * into v_order;

  if p_table_id is not null then
    update restaurant_tables set status = 'occupied' where id = p_table_id and business_id = p_business_id;
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_quantity := (v_item ->> 'quantity')::int;
    if v_quantity <= 0 then
      raise exception 'quantity must be positive';
    end if;

    if v_item ? 'menu_item_id' then
      select * into v_menu_item
      from menu_items
      where id = (v_item ->> 'menu_item_id')::uuid
        and business_id = p_business_id
        and archived_at is null
      for update;

      if v_menu_item.id is null then
        raise exception 'menu item % not found', v_item ->> 'menu_item_id';
      end if;

      v_line_total := v_menu_item.price * v_quantity;
      v_subtotal := v_subtotal + v_line_total;

      insert into order_items (order_id, menu_item_id, product_name, unit_price, quantity, line_total)
      values (v_order.id, v_menu_item.id, v_menu_item.name, v_menu_item.price, v_quantity, v_line_total);
    elsif v_item ? 'membership_plan_id' then
      if p_customer_id is null then
        raise exception 'a membership sale needs a member selected';
      end if;

      select * into v_plan
      from membership_plans
      where id = (v_item ->> 'membership_plan_id')::uuid
        and business_id = p_business_id
        and archived_at is null
      for update;

      if v_plan.id is null then
        raise exception 'membership plan % not found', v_item ->> 'membership_plan_id';
      end if;

      v_line_total := v_plan.price * v_quantity;
      v_subtotal := v_subtotal + v_line_total;

      insert into order_items (order_id, membership_plan_id, product_name, unit_price, quantity, line_total)
      values (v_order.id, v_plan.id, v_plan.name, v_plan.price, v_quantity, v_line_total);

      select * into v_existing_membership
      from customer_memberships
      where business_id = p_business_id
        and customer_id = p_customer_id
        and membership_plan_id = v_plan.id
        and status = 'active'
      order by ends_on desc
      limit 1
      for update;

      if v_existing_membership.id is not null and v_existing_membership.ends_on >= current_date then
        v_starts_on := v_existing_membership.ends_on + 1;
      else
        v_starts_on := current_date;
      end if;
      v_ends_on := v_starts_on + (v_plan.duration_days * v_quantity);

      insert into customer_memberships
        (business_id, customer_id, membership_plan_id, plan_name, starts_on, ends_on, order_id)
      values
        (p_business_id, p_customer_id, v_plan.id, v_plan.name, v_starts_on, v_ends_on, v_order.id);
    else
      select * into v_product
      from products
      where id = (v_item ->> 'product_id')::uuid
        and business_id = p_business_id
        and archived_at is null
      for update;

      if v_product.id is null then
        raise exception 'product % not found', v_item ->> 'product_id';
      end if;
      if v_product.stock_quantity < v_quantity then
        raise exception 'not enough stock for %: have %, need %',
          v_product.name, v_product.stock_quantity, v_quantity;
      end if;

      v_line_total := v_product.selling_price * v_quantity;
      v_subtotal := v_subtotal + v_line_total;

      insert into order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
      values (v_order.id, v_product.id, v_product.name, v_product.selling_price, v_quantity, v_line_total);

      v_new_stock := v_product.stock_quantity - v_quantity;
      update products set stock_quantity = v_new_stock where id = v_product.id;

      insert into stock_movements (business_id, product_id, quantity_delta, reason, created_by)
      values (p_business_id, v_product.id, -v_quantity, 'Order ' || v_order_number, auth.uid());

      if v_new_stock <= v_product.reorder_level then
        insert into notifications (business_id, type, title, body, link)
        values (
          p_business_id,
          'low_stock',
          'Low stock: ' || v_product.name,
          v_new_stock || ' ' || v_product.unit || ' left (reorder level ' || v_product.reorder_level || ')',
          '/app/products'
        );
      end if;
    end if;
  end loop;

  update orders
  set subtotal = v_subtotal,
      total = v_subtotal - p_discount + p_tax
  where id = v_order.id
  returning * into v_order;

  insert into notifications (business_id, type, title, body, link)
  values (
    p_business_id,
    'order_created',
    'New order ' || v_order_number,
    'Total ' || v_order.total,
    '/app/sales/' || v_order.id
  );

  return v_order;
end;
$$;
