import { useQuery } from '@tanstack/react-query'
import { format, subDays } from 'date-fns'
import { supabase } from '@/lib/supabase'
import type { BusinessType, Order, OrderPaymentStatus, OrderStatus } from '@/types/database'

/** Returns NaN when there's nothing to compare (both sides zero) — callers should treat NaN as "no trend to show". */
function pctChange(current: number, previous: number): number {
  if (current === 0 && previous === 0) return NaN
  if (previous === 0) return 100
  return ((current - previous) / previous) * 100
}

export interface DailyPoint {
  bucket: string
  revenue: number
  orders: number
}

export interface DashboardOverview {
  revenue: { current: number; changePct: number }
  orders: { current: number; changePct: number }
  expenses: { current: number; changePct: number }
  customers: { total: number; changePct: number }
  pendingPayments: number
  revenueSparkline: number[]
  ordersSparkline: number[]
  last14Days: DailyPoint[]
  paymentStatusBreakdown: { status: OrderPaymentStatus; count: number; total: number }[]
}

export function useDashboardOverview(businessId: string | undefined) {
  return useQuery({
    queryKey: ['dashboard-overview', businessId],
    enabled: !!businessId,
    queryFn: async (): Promise<DashboardOverview> => {
      const sixtyDaysAgo = subDays(new Date(), 60).toISOString()
      const thirtyDaysAgo = subDays(new Date(), 30).toISOString()

      const [{ data: orders, error: ordersError }, { data: expenses, error: expensesError }, { data: customers, error: customersError }] =
        await Promise.all([
          supabase
            .from('orders')
            .select('created_at, total, status, payment_status')
            .eq('business_id', businessId!)
            .not('status', 'in', '(draft,cancelled)')
            .gte('created_at', sixtyDaysAgo),
          supabase
            .from('expenses')
            .select('expense_date, amount')
            .eq('business_id', businessId!)
            .gte('expense_date', sixtyDaysAgo.slice(0, 10)),
          supabase
            .from('customers')
            .select('created_at')
            .eq('business_id', businessId!)
            .is('archived_at', null),
        ])
      if (ordersError) throw ordersError
      if (expensesError) throw expensesError
      if (customersError) throw customersError

      const allOrders = (orders ?? []) as Pick<Order, 'created_at' | 'total' | 'status' | 'payment_status'>[]
      const currentOrders = allOrders.filter((o) => o.created_at >= thirtyDaysAgo)
      const previousOrders = allOrders.filter((o) => o.created_at < thirtyDaysAgo)

      const currentRevenue = currentOrders.reduce((s, o) => s + Number(o.total), 0)
      const previousRevenue = previousOrders.reduce((s, o) => s + Number(o.total), 0)

      const currentExpenses = (expenses ?? [])
        .filter((e) => e.expense_date >= thirtyDaysAgo.slice(0, 10))
        .reduce((s, e) => s + Number(e.amount), 0)
      const previousExpenses = (expenses ?? [])
        .filter((e) => e.expense_date < thirtyDaysAgo.slice(0, 10))
        .reduce((s, e) => s + Number(e.amount), 0)

      const pendingPayments = currentOrders
        .filter((o) => o.payment_status === 'unpaid' || o.payment_status === 'partial')
        .reduce((s, o) => s + Number(o.total), 0)

      const allCustomers = customers ?? []
      const totalNow = allCustomers.length
      const totalAt30dAgo = allCustomers.filter((c) => c.created_at < thirtyDaysAgo).length

      const paymentStatusMap = new Map<OrderPaymentStatus, { count: number; total: number }>()
      for (const o of currentOrders) {
        const key = o.payment_status
        const existing = paymentStatusMap.get(key) ?? { count: 0, total: 0 }
        existing.count += 1
        existing.total += Number(o.total)
        paymentStatusMap.set(key, existing)
      }

      const dayBuckets = new Map<string, DailyPoint>()
      for (let i = 13; i >= 0; i--) {
        const key = format(subDays(new Date(), i), 'd MMM')
        dayBuckets.set(key, { bucket: key, revenue: 0, orders: 0 })
      }
      for (const o of allOrders) {
        const key = format(new Date(o.created_at), 'd MMM')
        const bucket = dayBuckets.get(key)
        if (bucket) {
          bucket.revenue += Number(o.total)
          bucket.orders += 1
        }
      }
      const last14Days = Array.from(dayBuckets.values())

      return {
        revenue: { current: currentRevenue, changePct: pctChange(currentRevenue, previousRevenue) },
        orders: { current: currentOrders.length, changePct: pctChange(currentOrders.length, previousOrders.length) },
        expenses: { current: currentExpenses, changePct: pctChange(currentExpenses, previousExpenses) },
        customers: { total: totalNow, changePct: pctChange(totalNow, totalAt30dAgo) },
        pendingPayments,
        revenueSparkline: last14Days.map((d) => d.revenue),
        ordersSparkline: last14Days.map((d) => d.orders),
        last14Days,
        paymentStatusBreakdown: Array.from(paymentStatusMap.entries()).map(([status, v]) => ({
          status,
          ...v,
        })),
      }
    },
  })
}

export interface RecentOrderRow {
  id: string
  order_number: string
  customer_name: string | null
  total: number
  status: OrderStatus
  payment_status: OrderPaymentStatus
  created_at: string
}

export function useRecentOrders(businessId: string | undefined, limit = 6) {
  return useQuery({
    queryKey: ['dashboard-recent-orders', businessId, limit],
    enabled: !!businessId,
    queryFn: async (): Promise<RecentOrderRow[]> => {
      const { data: orders, error } = await supabase
        .from('orders')
        .select('id, order_number, customer_id, total, status, payment_status, created_at')
        .eq('business_id', businessId!)
        .order('created_at', { ascending: false })
        .limit(limit)
      if (error) throw error

      const customerIds = (orders ?? [])
        .map((o) => o.customer_id)
        .filter((id): id is string => !!id)
      let nameById = new Map<string, string>()
      if (customerIds.length > 0) {
        const { data: customers, error: customersError } = await supabase
          .from('customers')
          .select('id, name')
          .in('id', customerIds)
        if (customersError) throw customersError
        nameById = new Map((customers ?? []).map((c) => [c.id, c.name]))
      }

      return (orders ?? []).map((o) => ({
        id: o.id,
        order_number: o.order_number,
        customer_name: o.customer_id ? (nameById.get(o.customer_id) ?? 'Walk-in') : 'Walk-in',
        total: Number(o.total),
        status: o.status,
        payment_status: o.payment_status,
        created_at: o.created_at,
      }))
    },
  })
}

export interface DashboardAlert {
  tone: 'warning' | 'destructive'
  message: string
  link: string
}

export function useDashboardAlerts(businessId: string | undefined, businessType: BusinessType | undefined) {
  return useQuery({
    queryKey: ['dashboard-alerts', businessId, businessType],
    enabled: !!businessId,
    queryFn: async (): Promise<DashboardAlert[]> => {
      const alerts: DashboardAlert[] = []
      const sevenDaysOut = subDays(new Date(), -7).toISOString().slice(0, 10)
      const today = new Date().toISOString().slice(0, 10)

      const [
        { count: lowStockCount, error: lowStockError },
        { count: pendingOrdersCount, error: pendingOrdersError },
        { count: unpaidOrdersCount, error: unpaidOrdersError },
      ] = await Promise.all([
        supabase
          .from('products')
          .select('id', { count: 'exact', head: true })
          .eq('business_id', businessId!)
          .is('archived_at', null)
          .lte('stock_quantity', 0),
        supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('business_id', businessId!)
          .in('status', ['pending', 'confirmed']),
        supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('business_id', businessId!)
          .in('payment_status', ['unpaid', 'partial'])
          .not('status', 'in', '(draft,cancelled,refunded)'),
      ])
      if (lowStockError) throw lowStockError
      if (pendingOrdersError) throw pendingOrdersError
      if (unpaidOrdersError) throw unpaidOrdersError

      if ((lowStockCount ?? 0) > 0) {
        alerts.push({
          tone: 'destructive',
          message: `${lowStockCount} product${lowStockCount === 1 ? '' : 's'} out of stock`,
          link: '/app/products',
        })
      }
      if ((unpaidOrdersCount ?? 0) > 0) {
        alerts.push({
          tone: 'warning',
          message: `${unpaidOrdersCount} order${unpaidOrdersCount === 1 ? '' : 's'} with pending payment`,
          link: '/app/sales',
        })
      }
      if ((pendingOrdersCount ?? 0) > 0) {
        alerts.push({
          tone: 'warning',
          message: `${pendingOrdersCount} order${pendingOrdersCount === 1 ? '' : 's'} awaiting action`,
          link: '/app/sales',
        })
      }

      const { count: overdueTaskCount, error: tasksError } = await supabase
        .from('tasks')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', businessId!)
        .lt('due_date', today)
        .not('status', 'in', '(done,cancelled)')
      if (tasksError) throw tasksError
      if ((overdueTaskCount ?? 0) > 0) {
        alerts.push({
          tone: 'destructive',
          message: `${overdueTaskCount} overdue task${overdueTaskCount === 1 ? '' : 's'}`,
          link: '/app/tasks',
        })
      }

      if (businessType === 'coaching') {
        const { count: overdueFeeCount, error: feesError } = await supabase
          .from('enrollment_fees')
          .select('id', { count: 'exact', head: true })
          .eq('business_id', businessId!)
          .eq('status', 'pending')
          .lt('due_date', today)
        if (feesError) throw feesError
        if ((overdueFeeCount ?? 0) > 0) {
          alerts.push({
            tone: 'destructive',
            message: `${overdueFeeCount} overdue fee payment${overdueFeeCount === 1 ? '' : 's'}`,
            link: '/app/courses',
          })
        }
      }

      if (businessType === 'gym' || businessType === 'coaching') {
        const table = businessType === 'gym' ? 'customer_memberships' : 'student_enrollments'
        const { count, error } = await supabase
          .from(table)
          .select('id', { count: 'exact', head: true })
          .eq('business_id', businessId!)
          .eq('status', 'active')
          .gte('ends_on', today)
          .lte('ends_on', sevenDaysOut)
        if (error) throw error
        if ((count ?? 0) > 0) {
          alerts.push({
            tone: 'warning',
            message: `${count} ${businessType === 'gym' ? 'membership' : 'enrollment'}${count === 1 ? '' : 's'} expiring within 7 days`,
            link: '/app/customers',
          })
        }
      }

      return alerts
    },
  })
}

export interface VerticalStat {
  label: string
  value: string
  hint: string
}

export function useVerticalStat(businessId: string | undefined, businessType: BusinessType | undefined) {
  return useQuery({
    queryKey: ['dashboard-vertical-stat', businessId, businessType],
    enabled: !!businessId && !!businessType,
    queryFn: async (): Promise<VerticalStat | null> => {
      if (businessType === 'restaurant') {
        const { data, error } = await supabase
          .from('restaurant_tables')
          .select('status')
          .eq('business_id', businessId!)
        if (error) throw error
        const tables = data ?? []
        const occupied = tables.filter((t) => t.status === 'occupied').length
        const pct = tables.length > 0 ? Math.round((occupied / tables.length) * 100) : 0
        return { label: 'Table occupancy', value: `${pct}%`, hint: `${occupied} of ${tables.length} tables` }
      }

      if (businessType === 'gym') {
        const today = new Date().toISOString().slice(0, 10)
        const { count, error } = await supabase
          .from('customer_memberships')
          .select('id', { count: 'exact', head: true })
          .eq('business_id', businessId!)
          .eq('status', 'active')
          .gte('ends_on', today)
        if (error) throw error
        return { label: 'Active memberships', value: String(count ?? 0), hint: 'Currently active' }
      }

      if (businessType === 'salon' || businessType === 'service') {
        const now = new Date().toISOString()
        const { count, error } = await supabase
          .from('appointments')
          .select('id', { count: 'exact', head: true })
          .eq('business_id', businessId!)
          .eq('status', 'scheduled')
          .gte('starts_at', now)
        if (error) throw error
        return { label: 'Upcoming appointments', value: String(count ?? 0), hint: 'Scheduled ahead' }
      }

      if (businessType === 'coaching') {
        const today = new Date().toISOString().slice(0, 10)
        const { count, error } = await supabase
          .from('student_enrollments')
          .select('id', { count: 'exact', head: true })
          .eq('business_id', businessId!)
          .eq('status', 'active')
          .gte('ends_on', today)
        if (error) throw error
        return { label: 'Active students', value: String(count ?? 0), hint: 'Currently enrolled' }
      }

      if (businessType === 'wholesale' || businessType === 'retail' || businessType === 'other') {
        const { count, error } = await supabase
          .from('products')
          .select('id', { count: 'exact', head: true })
          .eq('business_id', businessId!)
          .is('archived_at', null)
          .lte('stock_quantity', 0)
        if (error) throw error
        return { label: 'Out of stock', value: String(count ?? 0), hint: 'Products need restocking' }
      }

      return null
    },
  })
}
