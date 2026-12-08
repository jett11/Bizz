-- Bizloom Phase 5: Wholesale vertical.
--
-- Wholesale's unique mechanic is different in shape from Restaurant/Gym/
-- Salon/Coaching: those each added a brand-new sellable catalog table sold
-- through create_order(). Wholesale instead changes HOW the existing
-- products catalog is sold (quantity-tiered pricing) and adds a supplier-
-- side restocking ledger — no new buyer-facing catalog table needed, since
-- "Buyers" already are customers and bulk purchases already are orders.
--
-- 1. product_price_tiers: a product can have per-quantity unit prices
--    (buy 50+ at X, 100+ at Y). create_order() picks the best matching tier
--    for a product line item instead of always using selling_price — this
--    is the ONLY behavioral change to create_order() this migration makes;
--    products with no tiers configured behave exactly as before (every
--    other vertical's product sales are unaffected).
-- 2. suppliers + stock_restocks + restock_product(): a real supplier
--    ledger with cost/payment tracking, parallel to (not replacing)
--    adjust_product_stock() — restocking is specifically a supplier
--    delivery with a cost and payment status, which plain stock
--    adjustments don't track.

create table product_price_tiers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  product_id uuid not null references products (id) on delete cascade,
  min_quantity integer not null check (min_quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  created_at timestamptz not null default now(),
  unique (product_id, min_quantity)
);

create index product_price_tiers_product_id_idx on product_price_tiers (product_id);
create index product_price_tiers_business_id_idx on product_price_tiers (business_id);

create table suppliers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  contact_name text,
  phone text,
  email text,
  address text,
  credit_terms_days integer not null default 0 check (credit_terms_days >= 0),
  notes text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index suppliers_business_id_idx on suppliers (business_id);
create index suppliers_business_id_active_idx on suppliers (business_id) where archived_at is null;

create trigger suppliers_set_updated_at
  before update on suppliers
  for each row execute function set_updated_at();

create table stock_restocks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  supplier_id uuid references suppliers (id) on delete set null,
  product_id uuid not null references products (id) on delete cascade,
  quantity integer not null check (quantity > 0),
  cost_price numeric(12, 2) not null check (cost_price >= 0),
  total_cost numeric(12, 2) not null,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'partial', 'paid')),
  notes text,
  created_by uuid references profiles (id),
  created_at timestamptz not null default now()
);

create index stock_restocks_business_id_idx on stock_restocks (business_id);
create index stock_restocks_supplier_id_idx on stock_restocks (supplier_id);
create index stock_restocks_product_id_idx on stock_restocks (product_id);

alter table product_price_tiers enable row level security;
alter table suppliers enable row level security;
alter table stock_restocks enable row level security;

create policy product_price_tiers_select on product_price_tiers
  for select using (is_business_member(business_id));
create policy product_price_tiers_insert on product_price_tiers
  for insert with check (is_business_manager_or_above(business_id));
create policy product_price_tiers_update on product_price_tiers
  for update using (is_business_manager_or_above(business_id)) with check (is_business_manager_or_above(business_id));
create policy product_price_tiers_delete on product_price_tiers
  for delete using (is_business_manager_or_above(business_id));

create policy suppliers_select on suppliers
  for select using (is_business_member(business_id));
create policy suppliers_insert on suppliers
  for insert with check (is_business_manager_or_above(business_id));
create policy suppliers_update on suppliers
  for update using (is_business_manager_or_above(business_id)) with check (is_business_manager_or_above(business_id));

-- stock_restocks has no insert/update policy of its own — rows are only
-- ever created by the restock_product() SECURITY DEFINER function below,
-- same pattern as stock_movements.
create policy stock_restocks_select on stock_restocks
  for select using (is_business_member(business_id));

-- ---------------------------------------------------------------------------
-- RPC: atomically record a supplier delivery — increments stock, updates the
-- product's cost basis to the latest purchase cost, and logs both a
-- stock_restocks row (supplier/cost/payment detail) and a stock_movements
-- row (so the existing stock-history view on the product stays complete).
-- ---------------------------------------------------------------------------
create function restock_product(
  p_product_id uuid,
  p_quantity integer,
  p_cost_price numeric,
  p_supplier_id uuid default null,
  p_notes text default null
)
returns products
language plpgsql
security definer
set search_path = public
as $$
declare
  v_business_id uuid;
  v_product products;
begin
  if p_quantity <= 0 then
    raise exception 'quantity must be positive';
  end if;
  if p_cost_price < 0 then
    raise exception 'cost price cannot be negative';
  end if;

  select business_id into v_business_id from products where id = p_product_id;
  if v_business_id is null then
    raise exception 'product not found';
  end if;
  if not is_business_manager_or_above(v_business_id) then
    raise exception 'not authorized';
  end if;

  if p_supplier_id is not null then
    perform 1 from suppliers where id = p_supplier_id and business_id = v_business_id;
    if not found then
      raise exception 'supplier not found';
    end if;
  end if;

  update products
  set stock_quantity = stock_quantity + p_quantity,
      cost_price = p_cost_price
  where id = p_product_id
  returning * into v_product;

  insert into stock_restocks (business_id, supplier_id, product_id, quantity, cost_price, total_cost, notes, created_by)
  values (v_business_id, p_supplier_id, p_product_id, p_quantity, p_cost_price, p_cost_price * p_quantity, p_notes, auth.uid());

  insert into stock_movements (business_id, product_id, quantity_delta, reason, created_by)
  values (v_business_id, p_product_id, p_quantity, 'Restock', auth.uid());

  return v_product;
end;
$$;

grant execute on function restock_product to authenticated;

-- ---------------------------------------------------------------------------
-- Extend create_order() to look up the best matching bulk-pricing tier for
-- product line items. Signature unchanged from 0014/0016/0017/0018 (still
-- 8 params) so CREATE OR REPLACE replaces it in place. Every branch except
-- the final product `else` branch is byte-for-byte the same as 0018.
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
  v_service services;
  v_course courses;
  v_existing_membership customer_memberships;
  v_existing_enrollment student_enrollments;
  v_starts_on date;
  v_ends_on date;
  v_quantity integer;
  v_unit_price numeric;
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
    elsif v_item ? 'service_id' then
      select * into v_service
      from services
      where id = (v_item ->> 'service_id')::uuid
        and business_id = p_business_id
        and archived_at is null
      for update;

      if v_service.id is null then
        raise exception 'service % not found', v_item ->> 'service_id';
      end if;

      v_line_total := v_service.price * v_quantity;
      v_subtotal := v_subtotal + v_line_total;

      insert into order_items (order_id, service_id, product_name, unit_price, quantity, line_total)
      values (v_order.id, v_service.id, v_service.name, v_service.price, v_quantity, v_line_total);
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
    elsif v_item ? 'course_id' then
      if p_customer_id is null then
        raise exception 'a course enrollment needs a student selected';
      end if;

      select * into v_course
      from courses
      where id = (v_item ->> 'course_id')::uuid
        and business_id = p_business_id
        and archived_at is null
      for update;

      if v_course.id is null then
        raise exception 'course % not found', v_item ->> 'course_id';
      end if;

      v_line_total := v_course.price * v_quantity;
      v_subtotal := v_subtotal + v_line_total;

      insert into order_items (order_id, course_id, product_name, unit_price, quantity, line_total)
      values (v_order.id, v_course.id, v_course.name, v_course.price, v_quantity, v_line_total);

      select * into v_existing_enrollment
      from student_enrollments
      where business_id = p_business_id
        and customer_id = p_customer_id
        and course_id = v_course.id
        and status = 'active'
      order by ends_on desc
      limit 1
      for update;

      if v_existing_enrollment.id is not null and v_existing_enrollment.ends_on >= current_date then
        v_starts_on := v_existing_enrollment.ends_on + 1;
      else
        v_starts_on := current_date;
      end if;
      v_ends_on := v_starts_on + (v_course.duration_days * v_quantity);

      insert into student_enrollments
        (business_id, customer_id, course_id, course_name, starts_on, ends_on, order_id)
      values
        (p_business_id, p_customer_id, v_course.id, v_course.name, v_starts_on, v_ends_on, v_order.id);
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

      select unit_price into v_unit_price
      from product_price_tiers
      where product_id = v_product.id
        and min_quantity <= v_quantity
      order by min_quantity desc
      limit 1;

      if v_unit_price is null then
        v_unit_price := v_product.selling_price;
      end if;

      v_line_total := v_unit_price * v_quantity;
      v_subtotal := v_subtotal + v_line_total;

      insert into order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
      values (v_order.id, v_product.id, v_product.name, v_unit_price, v_quantity, v_line_total);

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
