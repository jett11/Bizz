-- UPI payment links: the #1 requested feature from competitive research
-- (shop owners share a UPI QR/ID and reconcile payment manually — this is
-- the standard pattern every Indian billing app uses, not a payment-gateway
-- integration, since that needs merchant onboarding Jeevan doesn't have).
--
-- A business sets its own UPI ID once in Settings; every order can then
-- render a "Pay via UPI" QR/link for that exact amount. No new RLS needed —
-- upi_vpa is just another businesses column, already covered by the
-- existing businesses_update policy (owner/admin can update).

alter table businesses add column upi_vpa text;
