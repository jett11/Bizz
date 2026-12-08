import { LegalPageLayout } from '@/features/legal/legal-page-layout'

export function PrivacyPage() {
  return (
    <LegalPageLayout title="Privacy Policy" updatedAt="5 December 2026">
      <p>
        This explains what data Bizloom collects, why, and what you can do about it. It covers
        both your own account and the customer/employee data you enter about other people.
      </p>

      <h2>1. What we collect about you</h2>
      <ul>
        <li>Your name and email, used to log you in and identify your account.</li>
        <li>
          The businesses you create or are invited to, and your role (owner, admin, manager,
          staff) within each.
        </li>
        <li>Basic usage data needed to run the app (e.g. which business is currently active).</li>
      </ul>

      <h2>2. What you store about your customers and staff</h2>
      <p>
        Bizloom lets you record data about other people — customers (name, phone, email,
        purchase history), employees (role, contact details), and, depending on your business
        type, memberships, appointments, enrollments or job records. This data belongs to you, not
        Bizloom. We store it so your app works, and we don't sell it, share it with other
        businesses on the platform, or use it to train anything.
      </p>

      <h2>3. Payment and messaging data</h2>
      <p>
        Your UPI ID (if you add one in Settings) is stored so Bizloom can generate payment QR
        codes/links for your orders. We never see or store the money itself — payments happen
        directly between you and your customer's banking app. WhatsApp message links are built
        from data already in your account (customer phone numbers, order totals); no message
        content is sent to or stored by Bizloom or any third party.
      </p>

      <h2>4. Where your data lives</h2>
      <p>
        Bizloom is built on Supabase, which hosts the database and handles authentication. Access
        to any business's data is restricted at the database level to people who are members of
        that business — not just hidden in the interface.
      </p>

      <h2>5. Your choices</h2>
      <ul>
        <li>You can edit or delete customer/employee records at any time from within the app.</li>
        <li>You can export data you've entered (customer lists, orders) from the relevant page.</li>
        <li>You can delete your own account from Settings, which removes your login and any business you solely own.</li>
      </ul>

      <h2>6. Changes to this policy</h2>
      <p>
        If how Bizloom handles data changes in a meaningful way, we'll update this page and the
        "last updated" date above.
      </p>
    </LegalPageLayout>
  )
}
