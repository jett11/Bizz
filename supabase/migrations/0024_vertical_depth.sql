-- Phase 3 (vertical depth): small, additive columns backing four per-industry
-- gaps flagged in the audit. None of these change existing behavior — every
-- new column is nullable or defaulted, so nothing breaks for existing rows.

-- Salon: staff commissions. Staff assignment on appointments already existed
-- (appointments.staff_id) — what was missing was a commission rate to compute
-- earnings against. Generic on business_memberships so it works for any
-- commission-based staff role, not just salon.
alter table business_memberships add column commission_rate numeric(5, 2) not null default 0
  check (commission_rate >= 0 and commission_rate <= 100);

-- Gym: trainer assignment per membership.
alter table customer_memberships add column trainer_id uuid references business_memberships (id) on delete set null;

-- Coaching: parent/guardian contact, stored directly on the student's customer row.
alter table customers add column guardian_name text;
alter table customers add column guardian_phone text;
alter table customers add column guardian_email text;

-- Wholesale: customer credit limits (ageing itself is computed from existing
-- order data in the app, no new column needed for that).
alter table customers add column credit_limit numeric(12, 2);
