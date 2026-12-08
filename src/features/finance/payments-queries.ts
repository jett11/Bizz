import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Payment, PaymentMethod } from '@/types/database'

export function useOrderPayments(orderId: string | undefined) {
  return useQuery({
    queryKey: ['payments', 'order', orderId],
    enabled: !!orderId,
    queryFn: async (): Promise<Payment[]> => {
      const { data, error } = await supabase
        .from('payments')
        .select('*')
        .eq('order_id', orderId!)
        .order('received_at', { ascending: false })
      if (error) throw error
      return (data ?? []).map((p) => ({ ...p, amount: Number(p.amount) })) as Payment[]
    },
  })
}

export interface RecordPaymentInput {
  orderId: string
  amount: number
  method: PaymentMethod
  reference: string
  notes: string
}

export function useRecordPayment(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: RecordPaymentInput) => {
      const { error } = await supabase.rpc('record_payment', {
        p_order_id: input.orderId,
        p_amount: input.amount,
        p_method: input.method,
        p_reference: input.reference || null,
        p_notes: input.notes || null,
      })
      if (error) throw error
    },
    onSuccess: (_d, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['payments', 'order', variables.orderId] })
      void queryClient.invalidateQueries({ queryKey: ['order', variables.orderId] })
      void queryClient.invalidateQueries({ queryKey: ['orders', businessId] })
      void queryClient.invalidateQueries({ queryKey: ['cashbook', businessId] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard-overview', businessId] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard-recent-orders', businessId] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard-alerts', businessId] })
    },
  })
}

export function useVoidPayment(businessId: string, orderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (paymentId: string) => {
      const { error } = await supabase.rpc('void_payment', { p_payment_id: paymentId })
      if (error) throw error
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['payments', 'order', orderId] })
      void queryClient.invalidateQueries({ queryKey: ['order', orderId] })
      void queryClient.invalidateQueries({ queryKey: ['orders', businessId] })
      void queryClient.invalidateQueries({ queryKey: ['cashbook', businessId] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard-overview', businessId] })
    },
  })
}

export interface CashbookDay {
  date: string
  cashIn: number
  cashOut: number
  net: number
  runningBalance: number
}

export interface CashbookData {
  days: CashbookDay[]
  totalIn: number
  totalOut: number
  closingBalance: number
}

export function useCashbook(businessId: string | undefined, fromDate: string, toDate: string) {
  return useQuery({
    queryKey: ['cashbook', businessId, fromDate, toDate],
    enabled: !!businessId,
    queryFn: async (): Promise<CashbookData> => {
      const [{ data: payments, error: paymentsError }, { data: expenses, error: expensesError }] =
        await Promise.all([
          supabase
            .from('payments')
            .select('amount, method, received_at')
            .eq('business_id', businessId!)
            .eq('method', 'cash')
            .gte('received_at', fromDate)
            .lte('received_at', `${toDate}T23:59:59`),
          supabase
            .from('expenses')
            .select('amount, payment_method, expense_date')
            .eq('business_id', businessId!)
            .eq('payment_method', 'cash')
            .gte('expense_date', fromDate)
            .lte('expense_date', toDate),
        ])
      if (paymentsError) throw paymentsError
      if (expensesError) throw expensesError

      const byDate = new Map<string, { cashIn: number; cashOut: number }>()
      for (const p of payments ?? []) {
        const key = p.received_at.slice(0, 10)
        const row = byDate.get(key) ?? { cashIn: 0, cashOut: 0 }
        row.cashIn += Number(p.amount)
        byDate.set(key, row)
      }
      for (const e of expenses ?? []) {
        const key = e.expense_date.slice(0, 10)
        const row = byDate.get(key) ?? { cashIn: 0, cashOut: 0 }
        row.cashOut += Number(e.amount)
        byDate.set(key, row)
      }

      const sortedDates = Array.from(byDate.keys()).sort()
      let running = 0
      const days: CashbookDay[] = sortedDates.map((date) => {
        const row = byDate.get(date)!
        const net = row.cashIn - row.cashOut
        running += net
        return { date, cashIn: row.cashIn, cashOut: row.cashOut, net, runningBalance: running }
      })

      return {
        days,
        totalIn: days.reduce((s, d) => s + d.cashIn, 0),
        totalOut: days.reduce((s, d) => s + d.cashOut, 0),
        closingBalance: running,
      }
    },
  })
}

export interface ReceivableRow {
  customer_id: string | null
  customer_name: string
  outstanding: number
  orderCount: number
  oldestOrderDate: string
  creditLimit: number | null
}

export function useCustomerReceivables(businessId: string | undefined) {
  return useQuery({
    queryKey: ['customer-receivables', businessId],
    enabled: !!businessId,
    queryFn: async (): Promise<ReceivableRow[]> => {
      const [{ data: orders, error: ordersError }, { data: customers, error: customersError }] = await Promise.all([
        supabase
          .from('orders')
          .select('id, customer_id, total, payment_status, created_at')
          .eq('business_id', businessId!)
          .in('payment_status', ['unpaid', 'partial'])
          .not('status', 'in', '(draft,cancelled)'),
        supabase.from('customers').select('id, name, credit_limit').eq('business_id', businessId!),
      ])
      if (ordersError) throw ordersError
      if (customersError) throw customersError

      const orderIds = (orders ?? []).map((o) => o.id)
      let paidByOrder = new Map<string, number>()
      if (orderIds.length > 0) {
        const { data: paymentsRows, error: paymentsError } = await supabase
          .from('payments')
          .select('order_id, amount')
          .in('order_id', orderIds)
        if (paymentsError) throw paymentsError
        paidByOrder = new Map()
        for (const p of paymentsRows ?? []) {
          paidByOrder.set(p.order_id, (paidByOrder.get(p.order_id) ?? 0) + Number(p.amount))
        }
      }

      const nameById = new Map((customers ?? []).map((c) => [c.id as string, c.name as string]))
      const creditLimitById = new Map(
        (customers ?? []).map((c) => [c.id as string, c.credit_limit != null ? Number(c.credit_limit) : null]),
      )
      const byCustomer = new Map<string, ReceivableRow>()
      for (const o of orders ?? []) {
        const remaining = Number(o.total) - (paidByOrder.get(o.id) ?? 0)
        if (remaining <= 0) continue
        const key = o.customer_id ?? 'none'
        const row = byCustomer.get(key) ?? {
          customer_id: o.customer_id,
          customer_name: o.customer_id ? (nameById.get(o.customer_id) ?? 'Unknown') : 'Walk-in',
          outstanding: 0,
          orderCount: 0,
          oldestOrderDate: o.created_at,
          creditLimit: o.customer_id ? (creditLimitById.get(o.customer_id) ?? null) : null,
        }
        row.outstanding += remaining
        row.orderCount += 1
        if (o.created_at < row.oldestOrderDate) row.oldestOrderDate = o.created_at
        byCustomer.set(key, row)
      }
      return Array.from(byCustomer.values()).sort((a, b) => b.outstanding - a.outstanding)
    },
  })
}

export interface PayableRow {
  supplier_id: string | null
  supplier_name: string
  outstanding: number
  restockCount: number
}

export function useSupplierPayables(businessId: string | undefined) {
  return useQuery({
    queryKey: ['supplier-payables', businessId],
    enabled: !!businessId,
    queryFn: async (): Promise<PayableRow[]> => {
      const [{ data: restocks, error: restocksError }, { data: suppliers, error: suppliersError }] =
        await Promise.all([
          supabase
            .from('stock_restocks')
            .select('supplier_id, total_cost, payment_status')
            .eq('business_id', businessId!)
            .in('payment_status', ['unpaid', 'partial']),
          supabase.from('suppliers').select('id, name').eq('business_id', businessId!),
        ])
      if (restocksError) throw restocksError
      if (suppliersError) throw suppliersError

      const nameById = new Map((suppliers ?? []).map((s) => [s.id as string, s.name as string]))
      const bySupplier = new Map<string, PayableRow>()
      for (const r of restocks ?? []) {
        const key = r.supplier_id ?? 'none'
        const row = bySupplier.get(key) ?? {
          supplier_id: r.supplier_id,
          supplier_name: r.supplier_id ? (nameById.get(r.supplier_id) ?? 'Unknown supplier') : 'No supplier',
          outstanding: 0,
          restockCount: 0,
        }
        row.outstanding += Number(r.total_cost)
        row.restockCount += 1
        bySupplier.set(key, row)
      }
      return Array.from(bySupplier.values()).sort((a, b) => b.outstanding - a.outstanding)
    },
  })
}
