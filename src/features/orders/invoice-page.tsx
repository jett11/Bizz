import { useParams, useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { ArrowLeft, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useBusiness } from '@/providers/business-provider'
import { useOrder } from '@/features/orders/orders-queries'
import { useCustomer } from '@/features/customers/customers-queries'
import { useOrderPayments } from '@/features/finance/payments-queries'

function formatMoney(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function InvoicePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { currentBusiness } = useBusiness()
  const { data } = useOrder(id)
  const { data: customer } = useCustomer(data?.order.customer_id ?? undefined)
  const { data: payments } = useOrderPayments(id)

  if (!data || !currentBusiness) return null
  const { order, items } = data
  const totalPaid = (payments ?? []).reduce((s, p) => s + p.amount, 0)
  const balanceDue = Math.max(0, order.total - totalPaid)

  return (
    <div className="min-h-dvh bg-muted/30 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-3xl items-center justify-between px-4 print:hidden">
        <Button variant="ghost" size="sm" onClick={() => navigate(`/app/sales/${order.id}`)}>
          <ArrowLeft className="size-4" /> Back to order
        </Button>
        <Button size="sm" onClick={() => window.print()}>
          <Printer className="size-4" /> Print / Save as PDF
        </Button>
      </div>

      <div className="mx-auto max-w-3xl rounded-xl border border-border bg-background p-10 text-foreground shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <div className="flex items-start justify-between border-b border-border pb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{currentBusiness.name}</h1>
            {currentBusiness.address && (
              <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{currentBusiness.address}</p>
            )}
            {currentBusiness.contact_phone && (
              <p className="text-sm text-muted-foreground">{currentBusiness.contact_phone}</p>
            )}
            {currentBusiness.contact_email && (
              <p className="text-sm text-muted-foreground">{currentBusiness.contact_email}</p>
            )}
          </div>
          <div className="text-right">
            <h2 className="text-xl font-semibold uppercase tracking-wide text-muted-foreground">Invoice</h2>
            <p className="mt-1 text-sm font-medium">{order.order_number}</p>
            <p className="text-sm text-muted-foreground">{format(new Date(order.created_at), 'd MMM yyyy')}</p>
          </div>
        </div>

        <div className="mt-6 flex justify-between gap-6 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Billed to</p>
            <p className="mt-1 font-medium">{customer?.name ?? 'Walk-in customer'}</p>
            {customer?.phone && <p className="text-muted-foreground">{customer.phone}</p>}
            {customer?.email && <p className="text-muted-foreground">{customer.email}</p>}
            {customer?.address && <p className="whitespace-pre-line text-muted-foreground">{customer.address}</p>}
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Payment status</p>
            <p className="mt-1 font-medium capitalize">{order.payment_status}</p>
          </div>
        </div>

        <table className="mt-8 w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <th className="pb-2">Description</th>
              <th className="pb-2 text-right">Qty</th>
              <th className="pb-2 text-right">Unit price</th>
              <th className="pb-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b border-border-subtle">
                <td className="py-2">{item.product_name}</td>
                <td className="py-2 text-right">{item.quantity}</td>
                <td className="py-2 text-right">{formatMoney(item.unit_price)}</td>
                <td className="py-2 text-right">{formatMoney(item.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex justify-end">
          <div className="w-64 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatMoney(order.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                Discount{order.discount_reason ? ` (${order.discount_reason})` : ''}
              </span>
              <span>-{formatMoney(order.discount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tax</span>
              <span>+{formatMoney(order.tax)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-1 text-base font-semibold">
              <span>Total</span>
              <span>{formatMoney(order.total)}</span>
            </div>
            {totalPaid > 0 && (
              <>
                <div className="flex justify-between text-success">
                  <span>Paid</span>
                  <span>-{formatMoney(totalPaid)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>Balance due</span>
                  <span>{formatMoney(balanceDue)}</span>
                </div>
              </>
            )}
          </div>
        </div>

        {order.notes && (
          <div className="mt-8 border-t border-border pt-4 text-sm text-muted-foreground">
            <p className="text-xs font-semibold uppercase tracking-wider">Notes</p>
            <p className="mt-1">{order.notes}</p>
          </div>
        )}

        <p className="mt-10 text-center text-xs text-muted-foreground">Thank you for your business.</p>
      </div>
    </div>
  )
}
