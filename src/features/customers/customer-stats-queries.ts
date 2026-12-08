import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Order } from '@/types/database'

export interface CustomerOrderStats {
  orders: Order[]
  totalPurchases: number
  outstandingBalance: number
  lastPurchaseAt: string | null
}

export function useCustomerOrderStats(customerId: string | undefined) {
  return useQuery({
    queryKey: ['customer-order-stats', customerId],
    enabled: !!customerId,
    queryFn: async (): Promise<CustomerOrderStats> => {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('customer_id', customerId!)
        .not('status', 'in', '(draft,cancelled)')
        .order('created_at', { ascending: false })
      if (error) throw error

      const orders = (data ?? []).map((o) => ({ ...o, total: Number(o.total) })) as Order[]
      const totalPurchases = orders.reduce((s, o) => s + o.total, 0)

      const dueOrderIds = orders
        .filter((o) => o.payment_status === 'unpaid' || o.payment_status === 'partial')
        .map((o) => o.id)
      let paidByOrder = new Map<string, number>()
      if (dueOrderIds.length > 0) {
        const { data: paymentsRows, error: paymentsError } = await supabase
          .from('payments')
          .select('order_id, amount')
          .in('order_id', dueOrderIds)
        if (paymentsError) throw paymentsError
        paidByOrder = new Map()
        for (const p of paymentsRows ?? []) {
          paidByOrder.set(p.order_id, (paidByOrder.get(p.order_id) ?? 0) + Number(p.amount))
        }
      }
      const outstandingBalance = orders
        .filter((o) => dueOrderIds.includes(o.id))
        .reduce((s, o) => s + Math.max(0, o.total - (paidByOrder.get(o.id) ?? 0)), 0)

      return {
        orders,
        totalPurchases,
        outstandingBalance,
        lastPurchaseAt: orders[0]?.created_at ?? null,
      }
    },
  })
}
