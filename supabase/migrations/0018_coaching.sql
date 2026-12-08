-- Bizloom Phase 5: Coaching vertical.
--
-- Same unified-orders template as Restaurant/Gym/Salon: courses are a
-- per-industry catalog table, sold through the SAME orders/order_items
-- pipeline (order_items gains course_id). Enrolling in a course through
-- create_order() creates/renews a student_enrollments row — the exact same
-- renewal-aware mechanic as Gym's customer_memberships, just named for
-- courses (a student re-enrolling in a still-active course extends from the
-- current end date rather than restarting).
--
-- Attendance reuses the existing generic attendance_logs table from 0016 —
-- it was never gym-specific (business_id + customer_id + checked_in_at),
-- so Coaching's "Student attendance tracking" module needs no new table,
-- just the same check-in mechanic pointed at students instead of members.

create table courses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  description text,
  batch_name text,
  duration_days integer not null check (duration_days > 0),
  price numeric(12, 2) not null default 0 check (price >= 0),
  is_active boolean not null default true,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index courses_business_id_idx on courses (business_id);
create index courses_business_id_active_idx on courses (business_id) where archived_at is null;

create trigger courses_set_updated_at
  before update on courses
  for each row execute function set_updated_at();

create table student_enrollments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  customer_id uuid not null references customers (id) on delete cascade,
  course_id uuid references courses (id) on delete set null,
  course_name text not null,
  starts_on date not null default current_date,
  ends_on date not null,
  status text not null default 'active' check (status in ('active', 'cancelled')),
  order_id uuid references orders (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index student_enrollments_business_id_idx on student_enrollments (business_id);
create index student_enrollments_customer_id_idx on student_enrollments (customer_id);
create index student_enrollments_business_ends_idx on student_enrollments (business_id, ends_on);

create trigger student_enrollments_set_updated_at
  before update on student_enrollments
  for each row execute function set_updated_at();

alter table courses enable row level security;
alter table student_enrollments enable row level security;

create policy courses_select on courses
  for select using (is_business_member(business_id));
create policy courses_insert on courses
  for insert with check (is_business_manager_or_above(business_id));
create policy courses_update on courses
  for update using (is_business_manager_or_above(business_id)) with check (is_business_manager_or_above(business_id));

create policy student_enrollments_select on student_enrollments
  for select using (is_business_member(business_id));
create policy student_enrollments_update on student_enrollments
  for update using (is_business_manager_or_above(business_id)) with check (is_business_manager_or_above(business_id));

-- ---------------------------------------------------------------------------
-- Extend order_items for course-based line items
-- ---------------------------------------------------------------------------
alter table order_items add column course_id uuid references courses (id) on delete set null;

alter table order_items drop constraint order_items_one_catalog_source;
alter table order_items add constraint order_items_one_catalog_source check (
  (case when product_id is not null then 1 else 0 end) +
  (case when menu_item_id is not null then 1 else 0 end) +
  (case when membership_plan_id is not null then 1 else 0 end) +
  (case when service_id is not null then 1 else 0 end) +
  (case when course_id is not null then 1 else 0 end) = 1
);

-- ---------------------------------------------------------------------------
-- Extend create_order() with a course_id branch. Signature unchanged from
-- 0014/0016/0017 (still 8 params) so CREATE OR REPLACE replaces it in place.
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
