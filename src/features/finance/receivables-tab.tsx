import { differenceInDays } from 'date-fns'
import { Card, CardContent } from '@/components/ui/card'
import { StatusBadge } from '@/components/ui/status-badge'
import { useBusiness } from '@/providers/business-provider'
import { useCustomerReceivables } from '@/features/finance/payments-queries'
import { useCustomerLabel } from '@/features/customers/use-customer-label'

function formatMoney(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function ReceivablesTab() {
  const { currentBusiness } = useBusiness()
  const label = useCustomerLabel()
  const isWholesale = currentBusiness?.business_type === 'wholesale'
  const { data: receivables, isLoading } = useCustomerReceivables(currentBusiness?.id)

  const total = (receivables ?? []).reduce((s, r) => s + r.outstanding, 0)

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        What's still owed to you, grouped by {label.toLowerCase().replace(/s$/, '')} — from real unpaid/partial orders.
      </p>
      <Card>
        <CardContent className="space-y-2 pt-6">
          {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {!isLoading && (receivables ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">Nothing outstanding — everything's been collected.</p>
          )}
          {(receivables ?? []).map((r) => {
            const ageDays = differenceInDays(new Date(), new Date(r.oldestOrderDate))
            const overLimit = isWholesale && r.creditLimit != null && r.outstanding > r.creditLimit
            return (
              <div
                key={r.customer_id ?? 'none'}
                className="flex items-center justify-between border-b border-border-subtle py-2 text-sm last:border-0"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{r.customer_name}</p>
                    {ageDays > 30 && <StatusBadge tone="destructive">{ageDays}d overdue</StatusBadge>}
                    {overLimit && <StatusBadge tone="warning">over credit limit</StatusBadge>}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {r.orderCount} unpaid/partial {r.orderCount === 1 ? 'order' : 'orders'}
                    {isWholesale && r.creditLimit != null && ` · limit ${formatMoney(r.creditLimit)}`}
                  </p>
                </div>
                <p className="font-semibold text-destructive">{formatMoney(r.outstanding)}</p>
              </div>
            )
          })}
          {(receivables ?? []).length > 0 && (
            <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold">
              <span>Total receivable</span>
              <span>{formatMoney(total)}</span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
