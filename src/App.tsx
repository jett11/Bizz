import { Navigate, Route, Routes } from 'react-router-dom'
import { LoginPage } from '@/features/auth/login-page'
import { RegisterPage } from '@/features/auth/register-page'
import { ForgotPasswordPage } from '@/features/auth/forgot-password-page'
import { ResetPasswordPage } from '@/features/auth/reset-password-page'
import { TermsPage } from '@/features/legal/terms-page'
import { PrivacyPage } from '@/features/legal/privacy-page'
import { OnboardingWizard } from '@/features/onboarding/onboarding-wizard'
import { RequireAuth } from '@/routes/require-auth'
import { RequireBusiness } from '@/routes/require-business'
import { AppShell } from '@/components/layout/app-shell'
import { DashboardPage } from '@/features/dashboard/dashboard-page'
import { SettingsPage } from '@/features/settings/settings-page'
import { CustomersListPage } from '@/features/customers/customers-list-page'
import { CustomerProfilePage } from '@/features/customers/customer-profile-page'
import { EmployeesListPage } from '@/features/employees/employees-list-page'
import { ProductsListPage } from '@/features/products/products-list-page'
import { OrdersListPage } from '@/features/orders/orders-list-page'
import { NewOrderPage } from '@/features/orders/new-order-page'
import { OrderDetailPage } from '@/features/orders/order-detail-page'
import { InvoicePage } from '@/features/orders/invoice-page'
import { FinancePage } from '@/features/finance/finance-page'
import { ReportsPage } from '@/features/reports/reports-page'
import { TasksListPage } from '@/features/tasks/tasks-list-page'
import { NotificationsPage } from '@/features/notifications/notifications-page'
import { MenuItemsPage } from '@/features/restaurant/menu-items-page'
import { TablesPage } from '@/features/restaurant/tables-page'
import { BillingPage } from '@/features/restaurant/billing-page'
import { MembershipPlansListPage } from '@/features/gym/membership-plans-list-page'
import { AttendanceRoute } from '@/features/attendance/attendance-route'
import { ServicesListPage } from '@/features/salon/services-list-page'
import { AppointmentsPage } from '@/features/salon/appointments-page'
import { CoursesListPage } from '@/features/coaching/courses-list-page'
import { SuppliersListPage } from '@/features/wholesale/suppliers-list-page'
import { JobsBoardPage } from '@/features/service/jobs-board-page'
import { QuotationsListPage } from '@/features/quotations/quotations-list-page'
import { LeadsListPage } from '@/features/leads/leads-list-page'
import { PlaceholderPage } from '@/components/placeholder-page'
import { MODULE_ROUTES } from '@/components/layout/nav-config'

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />

      <Route element={<RequireAuth />}>
        <Route path="/onboarding" element={<OnboardingWizard />} />

        <Route element={<RequireBusiness />}>
          <Route path="/app/sales/:id/invoice" element={<InvoicePage />} />
          <Route path="/app" element={<AppShell />}>
            <Route index element={<DashboardPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="customers" element={<CustomersListPage />} />
            <Route path="customers/:id" element={<CustomerProfilePage />} />
            <Route path="employees" element={<EmployeesListPage />} />
            <Route path="products" element={<ProductsListPage />} />
            <Route path="sales" element={<OrdersListPage />} />
            <Route path="sales/new" element={<NewOrderPage />} />
            <Route path="sales/:id" element={<OrderDetailPage />} />
            <Route path="finance" element={<FinancePage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="tasks" element={<TasksListPage />} />
            <Route path="leads" element={<LeadsListPage />} />
            <Route path="menu" element={<MenuItemsPage />} />
            <Route path="tables" element={<TablesPage />} />
            <Route path="billing" element={<BillingPage />} />
            <Route path="memberships" element={<MembershipPlansListPage />} />
            <Route path="attendance" element={<AttendanceRoute />} />
            <Route path="services" element={<ServicesListPage />} />
            <Route path="appointments" element={<AppointmentsPage />} />
            <Route path="courses" element={<CoursesListPage />} />
            <Route path="bulk-pricing" element={<ProductsListPage />} />
            <Route path="suppliers" element={<SuppliersListPage />} />
            <Route path="catalogue" element={<ServicesListPage />} />
            <Route path="jobs" element={<JobsBoardPage />} />
            <Route path="quotations" element={<QuotationsListPage />} />
            {Object.entries(MODULE_ROUTES)
              .filter(
                ([key]) =>
                  ![
                    'customers',
                    'employees',
                    'products',
                    'sales_orders',
                    'finance',
                    'reports',
                    'tasks',
                    'leads',
                    'menu',
                    'tables_orders',
                    'billing',
                    'memberships',
                    'attendance',
                    'services',
                    'appointments',
                    'courses_batches',
                    'bulk_pricing',
                    'suppliers_inventory',
                    'service_catalogue',
                    'jobs',
                    'quotations',
                  ].includes(key),
              )
              .map(([key, { path }]) => (
                <Route
                  key={key}
                  path={path.replace('/app/', '')}
                  element={<PlaceholderPage title={key.replace(/_/g, ' ')} />}
                />
              ))}
          </Route>
        </Route>

        <Route path="/" element={<Navigate to="/app" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
