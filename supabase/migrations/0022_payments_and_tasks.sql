-- Phase 6 (financial foundation): a real payment ledger behind orders.payment_status,
-- so "paid" stops being just a flag — every rupee collected has a method, reference
-- and timestamp. record_payment() inserts a row AND recomputes the order's
-- payment_status from the running total vs order.total, so every existing bit of UI
-- that reads payment_status (status badges, the dashboard donut, alerts, Business
-- alerts card) keeps working completely unchanged.
--
-- Also: a generic tasks table, shared across every business type, so "pending
-- approvals" / "overdue follow-ups" don't need a bespoke mechanism per vertical.

create type payment_method as enum ('cash', 'upi', 'card', 'bank_transfer', 'other');

create table payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  order_id uuid not null references orders (id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  method payment_method not null default 'cash',
  reference text,
  notes text,
  received_at timestamptz not null default now(),
  recorded_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index payments_business_id_idx on payments (business_id);
create index payments_order_id_idx on payments (order_id);
create index payments_business_id_received_at_idx on payments (business_id, received_at);

alter table payments enable row level security;

-- select-only from the client; every insert goes through record_payment() so the
-- order's payment_status recompute can never be skipped or get out of sync.
create policy payments_select on payments
  for select
  using (is_business_member(business_id));

create function record_payment(
  p_order_id uuid,
  p_amount numeric,
  p_method payment_method default 'cash',
  p_reference text default null,
  p_notes text default null
)
returns payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order orders;
  v_payment payments;
  v_total_paid numeric;
begin
  select * into v_order from orders where id = p_order_id;
  if v_order.id is null then
    raise exception 'order not found';
  end if;
  if not is_business_manager_or_above(v_order.business_id) then
    raise exception 'not authorized';
  end if;
  if p_amount <= 0 then
    raise exception 'amount must be positive';
  end if;

  insert into payments (business_id, order_id, amount, method, reference, notes, recorded_by)
  values (v_order.business_id, p_order_id, p_amount, p_method, p_reference, p_notes, auth.uid())
  returning * into v_payment;

  select coalesce(sum(amount), 0) into v_total_paid from payments where order_id = p_order_id;

  update orders
  set payment_status = case
    when v_total_paid >= v_order.total then 'paid'::order_payment_status
    when v_total_paid > 0 then 'partial'::order_payment_status
    else 'unpaid'::order_payment_status
  end
  where id = p_order_id;

  return v_payment;
end;
$$;

grant execute on function record_payment to authenticated;

-- void_payment(): managers can retract a mis-recorded payment; recomputes the
-- order's payment_status the same way record_payment() does.
create function void_payment(p_payment_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment payments;
  v_order orders;
  v_total_paid numeric;
begin
  select * into v_payment from payments where id = p_payment_id;
  if v_payment.id is null then
    raise exception 'payment not found';
  end if;
  if not is_business_manager_or_above(v_payment.business_id) then
    raise exception 'not authorized';
  end if;

  delete from payments where id = p_payment_id;

  select * into v_order from orders where id = v_payment.order_id;
  select coalesce(sum(amount), 0) into v_total_paid from payments where order_id = v_payment.order_id;

  update orders
  set payment_status = case
    when v_total_paid >= v_order.total then 'paid'::order_payment_status
    when v_total_paid > 0 then 'partial'::order_payment_status
    else 'unpaid'::order_payment_status
  end
  where id = v_payment.order_id;
end;
$$;

grant execute on function void_payment to authenticated;

-- ---------------------------------------------------------------------------
-- tasks: generic operational task/approval list, shared across every vertical
-- ---------------------------------------------------------------------------
create type task_status as enum ('open', 'in_progress', 'done', 'cancelled');
create type task_priority as enum ('low', 'medium', 'high');

create table tasks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text,
  assignee_id uuid references profiles (id) on delete set null,
  due_date date,
  priority task_priority not null default 'medium',
  status task_status not null default 'open',
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tasks_business_id_idx on tasks (business_id);
create index tasks_business_id_status_idx on tasks (business_id, status);

create trigger tasks_set_updated_at
  before update on tasks
  for each row execute function set_updated_at();

alter table tasks enable row level security;

create policy tasks_select on tasks
  for select
  using (is_business_member(business_id));

create policy tasks_insert on tasks
  for insert
  with check (is_business_manager_or_above(business_id));

-- managers can edit any task; a staff assignee can update their own (e.g. mark done)
create policy tasks_update on tasks
  for update
  using (is_business_manager_or_above(business_id) or assignee_id = auth.uid())
  with check (is_business_manager_or_above(business_id) or assignee_id = auth.uid());

create policy tasks_delete on tasks
  for delete
  using (is_business_manager_or_above(business_id));

-- ---------------------------------------------------------------------------
-- seed + backfill: add 'tasks' as a core (pre-enabled) module for every
-- business type, and turn it on for businesses that already exist today.
-- ---------------------------------------------------------------------------
insert into industry_modules (key, business_type, label, description, is_core, sort_order)
select 'tasks', bt, 'Tasks', 'Task assignments, due dates and approvals', true, 6
from unnest(enum_range(null::business_type)) as bt;

update business_settings
set enabled_modules = array_append(enabled_modules, 'tasks')
where not ('tasks' = any(enabled_modules));
