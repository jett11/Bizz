import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Receipt,
  ShoppingCart,
  Sparkles,
  Users,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { StatusBadge, paymentStatusTone, orderStatusTone } from '@/components/ui/status-badge'
import { StatCard } from '@/features/dashboard/stat-card'
import { InviteTeammateDialog } from '@/features/dashboard/invite-teammate-dialog'
import {
  useDashboardAlerts,
  useDashboardOverview,
  useRecentOrders,
  useVerticalStat,
} from '@/features/dashboard/dashboard-queries'
import { useBusiness } from '@/providers/business-provider'
import { useModuleLabel } from '@/hooks/use-module-label'
import { supabase } from '@/lib/supabase'
import { useReportsData, type ReportRange } from '@/features/reports/reports-queries'
import { useNotifications } from '@/features/notifications/notifications-queries'
import { NotificationItem } from '@/features/notifications/notification-item'
import { BUSINESS_TYPE_OPTIONS } from '@/features/onboarding/business-type-options'
import type { Profile } from '@/types/database'

function formatMoney(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatMoneyCompact(n: number) {
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
}

const RANGE_LABELS: Record<ReportRange, string> = {
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  year: 'This year',
  all: 'All time',
}

const PAYMENT_STATUS_COLOR: Record<string, string> = {
  paid: 'var(--chart-2)',
  partial: 'var(--chart-4)',
  unpaid: 'var(--chart-5)',
  refunded: 'var(--border-strong)',
}

const chartTooltipStyle = {
  background: 'var(--popover)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  fontSize: 12,
}

interface TeamRow {
  id: string
  role: string
  status: string
  invited_email: string | null
  profile: Profile | null
}

export function DashboardPage() {
  const navigate = useNavigate()
  const { currentBusiness, currentRole } = useBusiness()
  const [range, setRange] = useState<ReportRange>('30d')

  const { data: overview, isLoading: overviewLoading } = useDashboardOverview(currentBusiness?.id)
  const { data: trendData, isLoading: trendLoading } = useReportsData(currentBusiness?.id, range)
  const { data: recentOrders, isLoading: ordersLoading } = useRecentOrders(currentBusiness?.id, 6)
  const { data: alerts, isLoading: alertsLoading } = useDashboardAlerts(currentBusiness?.id, currentBusiness?.business_type)
  const { data: verticalStat } = useVerticalStat(currentBusiness?.id, currentBusiness?.business_type)
  const { data: notifications } = useNotifications(currentBusiness?.id, 6)
  const customersLabel = useModuleLabel('customers', 'Customers')

  const { data: team, isLoading: teamLoading } = useQuery({
    queryKey: ['team-members', currentBusiness?.id],
    enabled: !!currentBusiness,
    queryFn: async (): Promise<TeamRow[]> => {
      const { data: memberships, error } = await supabase
        .from('business_memberships')
        .select('id, user_id, role, status, invited_email')
        .eq('business_id', currentBusiness!.id)
      if (error) throw error

      const userIds = (memberships ?? []).map((m) => m.user_id).filter((id): id is string => !!id)
      let profiles: Profile[] = []
      if (userIds.length > 0) {
        const { data, error: profilesError } = await supabase
          .from('profiles')
          .select('*')
          .in('id', userIds)
        if (profilesError) throw profilesError
        profiles = data ?? []
      }
      const profileById = new Map(profiles.map((p) => [p.id, p]))

      return (memberships ?? []).map((m) => ({
        id: m.id,
        role: m.role,
        status: m.status,
        invited_email: m.invited_email,
        profile: m.user_id ? (profileById.get(m.user_id) ?? null) : null,
      }))
    },
  })

  if (!currentBusiness) return null

  const VerticalIcon = BUSINESS_TYPE_OPTIONS.find((o) => o.value === currentBusiness.business_type)?.icon ?? Sparkles
  const weeklyOrders = overview?.last14Days.slice(-7) ?? []
  const totalPaymentOrders = (overview?.paymentStatusBreakdown ?? []).reduce((s, p) => s + p.count, 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{currentBusiness.name}</h1>
          <p className="text-sm text-muted-foreground">
            Here's what's happening with your business today.
          </p>
        </div>
        {(currentRole === 'owner' || currentRole === 'admin') && (
          <InviteTeammateDialog businessId={currentBusiness.id} />
        )}
      </div>

      <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${verticalStat ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
        <StatCard
          label="Revenue"
          value={overviewLoading ? '…' : formatMoney(overview?.revenue.current ?? 0)}
          icon={Banknote}
          muted={!overview?.revenue.current}
          trend={overview ? { changePct: overview.revenue.changePct, compareLabel: 'vs previous 30 days' } : undefined}
          sparkline={overview?.revenueSparkline}
        />
        <StatCard
          label="Orders"
          value={overviewLoading ? '…' : String(overview?.orders.current ?? 0)}
          icon={ShoppingCart}
          muted={!overview?.orders.current}
          trend={overview ? { changePct: overview.orders.changePct, compareLabel: 'vs previous 30 days' } : undefined}
          sparkline={overview?.ordersSparkline}
        />
        <StatCard
          label={customersLabel}
          value={overviewLoading ? '…' : String(overview?.customers.total ?? 0)}
          icon={Users}
          trend={overview ? { changePct: overview.customers.changePct, compareLabel: 'growth, 30 days' } : undefined}
        />
        <StatCard
          label="Expenses"
          value={overviewLoading ? '…' : formatMoney(overview?.expenses.current ?? 0)}
          icon={Receipt}
          accent="warning"
          muted={!overview?.expenses.current}
          trend={overview ? { changePct: overview.expenses.changePct, compareLabel: 'vs previous 30 days' } : undefined}
        />
        {verticalStat && (
          <StatCard
            label={verticalStat.label}
            value={verticalStat.value}
            icon={VerticalIcon}
            hint={verticalStat.hint}
            accent="success"
          />
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Revenue performance</CardTitle>
            <Select value={range} onValueChange={(v) => setRange(v as ReportRange)}>
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(RANGE_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardHeader>
          <CardContent>
            {trendLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : trendData && trendData.trend.length > 0 ? (
              <ResponsiveContainer width="100%" height={256}>
                <AreaChart data={trendData.trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dashboardRevenueFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="bucket"
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                    axisLine={{ stroke: 'var(--border)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={56}
                    tickFormatter={(v) => formatMoneyCompact(Number(v))}
                  />
                  <Tooltip contentStyle={chartTooltipStyle} formatter={(value) => formatMoney(Number(value))} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Revenue"
                    stroke="var(--chart-1)"
                    strokeWidth={2}
                    fill="url(#dashboardRevenueFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                No sales in this range yet.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payment status</CardTitle>
          </CardHeader>
          <CardContent>
            {overviewLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : overview && overview.paymentStatusBreakdown.length > 0 ? (
              <div className="relative">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={overview.paymentStatusBreakdown}
                      dataKey="count"
                      nameKey="status"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={2}
                      strokeWidth={0}
                    >
                      {overview.paymentStatusBreakdown.map((entry) => (
                        <Cell key={entry.status} fill={PAYMENT_STATUS_COLOR[entry.status] ?? 'var(--chart-3)'} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      formatter={(value, _name, item: { payload?: { status?: string } }) => [
                        `${value} order${value === 1 ? '' : 's'}`,
                        item.payload?.status ?? '',
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <p className="text-2xl font-semibold tabular-nums">{totalPaymentOrders}</p>
                  <p className="text-xs text-muted-foreground">orders</p>
                </div>
                <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
                  {overview.paymentStatusBreakdown.map((entry) => (
                    <div key={entry.status} className="flex items-center gap-1.5 text-xs">
                      <span
                        className="size-2 rounded-full"
                        style={{ background: PAYMENT_STATUS_COLOR[entry.status] ?? 'var(--chart-3)' }}
                      />
                      <span className="capitalize text-muted-foreground">{entry.status}</span>
                      <span className="font-medium tabular-nums">
                        {Math.round((entry.count / totalPaymentOrders) * 100)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                No orders yet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Orders, last 7 days</CardTitle>
          </CardHeader>
          <CardContent>
            {overviewLoading ? (
              <Skeleton className="h-52 w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={208}>
                <BarChart data={weeklyOrders} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="bucket"
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                    axisLine={{ stroke: 'var(--border)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={28}
                    allowDecimals={false}
                  />
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <Bar dataKey="orders" name="Orders" fill="var(--chart-1)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Profit &amp; expenses</CardTitle>
          </CardHeader>
          <CardContent>
            {trendLoading ? (
              <Skeleton className="h-52 w-full" />
            ) : trendData && trendData.trend.length > 0 ? (
              <ResponsiveContainer width="100%" height={208}>
                <BarChart data={trendData.trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="bucket"
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                    axisLine={{ stroke: 'var(--border)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={44}
                    tickFormatter={(v) => formatMoneyCompact(Number(v))}
                  />
                  <Tooltip contentStyle={chartTooltipStyle} formatter={(value) => formatMoney(Number(value))} />
                  <Bar dataKey="revenue" name="Revenue" fill="var(--chart-2)" radius={[6, 6, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="expenses" name="Expenses" fill="var(--chart-5)" radius={[6, 6, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="flex h-52 items-center justify-center text-sm text-muted-foreground">
                No data in this range yet.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top performers</CardTitle>
          </CardHeader>
          <CardContent>
            {trendLoading ? (
              <Skeleton className="h-52 w-full" />
            ) : trendData && trendData.topProducts.length > 0 ? (
              <ResponsiveContainer width="100%" height={208}>
                <BarChart data={trendData.topProducts} layout="vertical" margin={{ left: 8 }}>
                  <CartesianGrid horizontal={false} stroke="var(--border)" />
                  <XAxis
                    type="number"
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                    axisLine={{ stroke: 'var(--border)' }}
                    tickLine={false}
                    tickFormatter={(v) => formatMoneyCompact(Number(v))}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fill: 'var(--foreground)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={90}
                  />
                  <Tooltip contentStyle={chartTooltipStyle} formatter={(value) => formatMoney(Number(value))} />
                  <Bar dataKey="revenue" name="Revenue" fill="var(--chart-3)" radius={[0, 6, 6, 0]} maxBarSize={16} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="flex h-52 items-center justify-center text-sm text-muted-foreground">
                No sales in this range yet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Recent orders</CardTitle>
            <button
              type="button"
              onClick={() => navigate('/app/sales')}
              className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              View all <ArrowRight className="size-3" />
            </button>
          </CardHeader>
          <CardContent className="px-0">
            {ordersLoading ? (
              <div className="space-y-2 px-6">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : recentOrders && recentOrders.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="px-6 py-2 font-medium">Order</th>
                      <th className="px-3 py-2 font-medium">Customer</th>
                      <th className="px-3 py-2 font-medium">Amount</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                      <th className="px-3 py-2 font-medium">Payment</th>
                      <th className="px-3 py-2 pr-6 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentOrders.map((order) => (
                      <tr key={order.id} className="border-b border-border-subtle last:border-0">
                        <td className="px-6 py-2.5 font-medium">{order.order_number}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">{order.customer_name}</td>
                        <td className="px-3 py-2.5 tabular-nums">{formatMoney(order.total)}</td>
                        <td className="px-3 py-2.5">
                          <StatusBadge tone={orderStatusTone(order.status)}>{order.status}</StatusBadge>
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge tone={paymentStatusTone(order.payment_status)}>
                            {order.payment_status}
                          </StatusBadge>
                        </td>
                        <td className="px-3 py-2.5 pr-6 text-right">
                          <button
                            type="button"
                            onClick={() => navigate(`/app/sales/${order.id}`)}
                            className="text-xs font-medium text-primary hover:underline"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="flex h-32 items-center justify-center px-6 text-sm text-muted-foreground">
                No orders recorded yet.
              </p>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Business alerts</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {alertsLoading && <Skeleton className="h-10 w-full" />}
              {!alertsLoading && (alerts ?? []).length === 0 && (
                <p className="text-sm text-muted-foreground">Nothing needs your attention.</p>
              )}
              {(alerts ?? []).map((alert, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => navigate(alert.link)}
                  className="flex w-full items-start gap-2.5 rounded-lg p-1.5 text-left hover:bg-muted/60"
                >
                  <AlertTriangle
                    className={`mt-0.5 size-4 shrink-0 ${alert.tone === 'destructive' ? 'text-destructive' : 'text-warning'}`}
                  />
                  <p className="text-sm">{alert.message}</p>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent activity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {(notifications ?? []).length === 0 && (
                <p className="text-sm text-muted-foreground">No activity yet.</p>
              )}
              {(notifications ?? []).map((n) => (
                <NotificationItem key={n.id} notification={n} onNavigate={navigate} />
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Team</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {teamLoading && (
              <>
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </>
            )}
            {!teamLoading && team?.length === 0 && (
              <p className="text-sm text-muted-foreground">No team members yet.</p>
            )}
            {team?.map((member) => (
              <div key={member.id} className="flex items-center gap-3">
                <Avatar className="size-9">
                  <AvatarFallback className="bg-accent text-accent-foreground">
                    {(member.profile?.full_name ?? member.invited_email ?? '?').slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {member.profile?.full_name ?? member.invited_email ?? 'Unknown'}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {member.profile?.email ?? member.invited_email}
                  </p>
                </div>
                <Badge variant="secondary" className="capitalize">
                  {member.role}
                </Badge>
                {member.status === 'invited' && <Badge variant="outline">Invited</Badge>}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
