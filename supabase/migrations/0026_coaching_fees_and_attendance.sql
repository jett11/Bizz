-- Coaching/school depth, grounded in real market research (not guessed):
-- structured fee heads + installment schedules, and batch/session-wise
-- attendance are the two features consistently cited as baseline-expected
-- even for small coaching institutes, not premium add-ons. A discount/
-- scholarship reason is also added generically to orders (every vertical
-- benefits, not just coaching).

-- ---------------------------------------------------------------------------
-- Discount reason: orders.discount already existed; this just makes it
-- auditable (e.g. "sibling discount", "merit scholarship") instead of a
-- bare number with no context.
-- ---------------------------------------------------------------------------
alter table orders add column discount_reason text;

-- ---------------------------------------------------------------------------
-- course_fee_items: the fee-head template for a course (tuition, transport,
-- material...), each with its own amount and due offset. Optional — a course
-- with no fee items behaves exactly as today (one flat price, no schedule).
-- ---------------------------------------------------------------------------
create table course_fee_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  course_id uuid not null references courses (id) on delete cascade,
  label text not null check (char_length(trim(label)) > 0),
  amount numeric(12, 2) not null check (amount >= 0),
  due_days_after_start integer not null default 0 check (due_days_after_start >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index course_fee_items_course_id_idx on course_fee_items (course_id);

alter table course_fee_items enable row level security;

create policy course_fee_items_select on course_fee_items
  for select using (is_business_member(business_id));
create policy course_fee_items_insert on course_fee_items
  for insert with check (is_business_manager_or_above(business_id));
create policy course_fee_items_update on course_fee_items
  for update using (is_business_manager_or_above(business_id)) with check (is_business_manager_or_above(business_id));
create policy course_fee_items_delete on course_fee_items
  for delete using (is_business_manager_or_above(business_id));

-- ---------------------------------------------------------------------------
-- enrollment_fees: the actual per-student fee schedule, auto-generated from
-- course_fee_items the moment an enrollment is created (any entry point —
-- create_order's course branch, or any future one — since this is a trigger,
-- not something each call site has to remember to do).
-- ---------------------------------------------------------------------------
create table enrollment_fees (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  enrollment_id uuid not null references student_enrollments (id) on delete cascade,
  label text not null,
  amount numeric(12, 2) not null,
  due_date date not null,
  status text not null default 'pending' check (status in ('pending', 'paid')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index enrollment_fees_enrollment_id_idx on enrollment_fees (enrollment_id);
create index enrollment_fees_business_id_idx on enrollment_fees (business_id);
create index enrollment_fees_business_due_idx on enrollment_fees (business_id, due_date) where status = 'pending';

alter table enrollment_fees enable row level security;

create policy enrollment_fees_select on enrollment_fees
  for select using (is_business_member(business_id));
create policy enrollment_fees_update on enrollment_fees
  for update using (is_business_manager_or_above(business_id)) with check (is_business_manager_or_above(business_id));

create function generate_enrollment_fees()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.course_id is not null then
    insert into enrollment_fees (business_id, enrollment_id, label, amount, due_date)
    select new.business_id, new.id, fi.label, fi.amount, new.starts_on + fi.due_days_after_start
    from course_fee_items fi
    where fi.course_id = new.course_id
    order by fi.sort_order;
  end if;
  return new;
end;
$$;

create trigger student_enrollments_generate_fees
  after insert on student_enrollments
  for each row execute function generate_enrollment_fees();

-- ---------------------------------------------------------------------------
-- class_attendance: batch/session-wise attendance (present/absent/late per
-- student per class date) — separate from the simple daily check-in log
-- (attendance_logs) that Gym keeps using, since research confirms this
-- structured form is the real baseline expectation for coaching/schools.
-- ---------------------------------------------------------------------------
create table class_attendance (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  course_id uuid not null references courses (id) on delete cascade,
  customer_id uuid not null references customers (id) on delete cascade,
  session_date date not null,
  status text not null check (status in ('present', 'absent', 'late')),
  marked_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint class_attendance_unique_session unique (course_id, customer_id, session_date)
);

create index class_attendance_business_id_idx on class_attendance (business_id);
create index class_attendance_course_date_idx on class_attendance (course_id, session_date);

create trigger class_attendance_set_updated_at
  before update on class_attendance
  for each row execute function set_updated_at();

alter table class_attendance enable row level security;

create policy class_attendance_select on class_attendance
  for select using (is_business_member(business_id));
create policy class_attendance_insert on class_attendance
  for insert with check (is_business_manager_or_above(business_id));
create policy class_attendance_update on class_attendance
  for update using (is_business_manager_or_above(business_id)) with check (is_business_manager_or_above(business_id));
