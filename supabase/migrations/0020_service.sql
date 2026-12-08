-- Bizloom Phase 5: Service business vertical (last of the 6).
--
-- Reuses more than any prior vertical, rather than adding a parallel
-- catalog table:
-- - "Service Catalogue" is the SAME `services` table Salon already built
--   (0017) — it was never salon-specific (name/duration/price/is_active),
--   so the Service business's catalogue page just points at it too.
-- - Selling a service still goes through the existing order_items.service_id
--   branch in create_order() (0017) — no RPC change needed this migration.
-- - "Job Management" is a single new `service_jobs` table modeling the
--   whole enquiry -> quoted -> scheduled -> in_progress -> completed
--   pipeline as one status lifecycle (rather than separate enquiry/
--   quotation/job tables), shown as a Kanban board with one-click status
--   advance — the same UI pattern as Restaurant's kitchen board (0013).
--   Billing a job is a deliberate separate action (same decoupling as
--   Salon's appointments): a job doesn't auto-create an order, staff pick
--   "Bill" which opens New Order pre-filled with the job's customer/service.

create table service_jobs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  customer_id uuid not null references customers (id) on delete cascade,
  service_id uuid references services (id) on delete set null,
  title text not null check (char_length(trim(title)) > 0),
  description text,
  status text not null default 'enquiry'
    check (status in ('enquiry', 'quoted', 'scheduled', 'in_progress', 'completed', 'cancelled')),
  quoted_amount numeric(12, 2) check (quoted_amount is null or quoted_amount >= 0),
  scheduled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index service_jobs_business_id_idx on service_jobs (business_id);
create index service_jobs_business_status_idx on service_jobs (business_id, status);

create trigger service_jobs_set_updated_at
  before update on service_jobs
  for each row execute function set_updated_at();

alter table service_jobs enable row level security;

-- Logging an enquiry or advancing/editing a job is routine front-desk work,
-- not a managerial action — same reasoning as appointments_insert/_update
-- in 0017.
create policy service_jobs_select on service_jobs
  for select using (is_business_member(business_id));
create policy service_jobs_insert on service_jobs
  for insert with check (is_business_member(business_id));
create policy service_jobs_update on service_jobs
  for update using (is_business_member(business_id)) with check (is_business_member(business_id));
