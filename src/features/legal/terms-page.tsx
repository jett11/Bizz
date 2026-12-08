import { LegalPageLayout } from '@/features/legal/legal-page-layout'

export function TermsPage() {
  return (
    <LegalPageLayout title="Terms of Service" updatedAt="5 December 2026">
      <p>
        Trelvyn is a business management platform that lets you run customers, employees,
        inventory, orders, finance and industry-specific tools (memberships, appointments,
        courses, suppliers, jobs) for one or more businesses from a single account. These Terms
        govern your use of Trelvyn. By creating an account you agree to them.
      </p>

      <h2>1. Your account and businesses</h2>
      <p>
        Each business you create in Trelvyn is its own isolated workspace — its customers,
        orders, finances and records are visible only to people you invite to that business, by
        role. You're responsible for keeping your login credentials secure and for what happens
        under your account, including actions taken by people you invite.
      </p>

      <h2>2. What you can store in Trelvyn</h2>
      <p>
        Trelvyn is built to hold real operational data for your business: customer contact
        details, orders, pricing, stock levels, staff records and financial entries. You're
        responsible for making sure you have the right to store and process any customer or
        employee data you enter, under applicable law (including India's data protection rules).
      </p>

      <h2>3. Payments between you and your customers</h2>
      <p>
        Trelvyn can generate a UPI payment link/QR code and share bills over WhatsApp on your
        behalf. Trelvyn does not process, hold, or have visibility into these payments — money
        moves directly between your UPI ID and your customer through their own banking app.
        Marking an order "paid" is a manual action you take after confirming the payment yourself;
        Trelvyn cannot verify it was actually received.
      </p>

      <h2>4. WhatsApp messages</h2>
      <p>
        "Send on WhatsApp" features open a pre-filled WhatsApp conversation for you to review and
        send yourself. Trelvyn does not send messages automatically, does not use the WhatsApp
        Business API, and does not store a record of what you send beyond what you separately
        save as notes.
      </p>

      <h2>5. Availability and changes</h2>
      <p>
        We aim to keep Trelvyn available and working as described, but we don't guarantee
        uninterrupted access. We may add, change or remove features as the product evolves, and
        we'll do our best not to break things you depend on without notice.
      </p>

      <h2>6. Ending your account</h2>
      <p>
        You can delete your account at any time from Settings. Deleting your account removes your
        login and, for businesses you solely own, their data. If you co-own a business with other
        members, ownership and access for the remaining members is preserved.
      </p>

      <h2>7. Questions</h2>
      <p>
        This is a working draft of our Terms, written to reflect what Trelvyn actually does today.
        If you have questions about how a specific feature works, ask the person who manages your
        Trelvyn account.
      </p>
    </LegalPageLayout>
  )
}
