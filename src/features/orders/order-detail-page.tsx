import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { format } from 'date-fns'
import { ArrowLeft, FileText, Plus, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { StatusBadge, paymentStatusTone } from '@/components/ui/status-badge'
import { useBusiness } from '@/providers/business-provider'
import { useOrder, useUpdateOrderStatus } from '@/features/orders/orders-queries'
import { useCustomer } from '@/features/customers/customers-queries'
import { UpiPayCard } from '@/components/payments/upi-pay-card'
import { WhatsAppButton } from '@/components/payments/whatsapp-button'
import { RecordPaymentDialog } from '@/features/finance/record-payment-dialog'
import { useOrderPayments, useRecordPayment, useVoidPayment } from '@/features/finance/payments-queries'
import type { OrderStatus } from '@/types/database'

function formatMoney(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { currentBusiness, currentRole } = useBusiness()
  const canManage = currentRole === 'owner' || currentRole === 'admin' || currentRole === 'manager'

  const { data, isLoading } = useOrder(id)
  const updateStatus = useUpdateOrderStatus(currentBusiness?.id ?? '')
  const { data: customer } = useCustomer(data?.order.customer_id ?? undefined)
  const { data: payments } = useOrderPayments(id)
  const recordPayment = useRecordPayment(currentBusiness?.id ?? '')
  const voidPayment = useVoidPayment(currentBusiness?.id ?? '', id ?? '')
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false)

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }
  if (!data) return null
  const { order, items } = data

  const isDue = order.payment_status === 'unpaid' || order.payment_status === 'partial'
  const totalPaid = (payments ?? []).reduce((s, p) => s + p.amount, 0)
  const remaining = Math.max(0, order.total - totalPaid)
  const billMessage = [
    `*${currentBusiness?.name}*`,
    `Order ${order.order_number}`,
    '',
    ...items.map((i) => `${i.quantity} x ${i.product_name} - ${formatMoney(i.line_total)}`),
    '',
    `*Total: ${formatMoney(order.total)}*`,
    isDue ? `Payment status: ${order.payment_status}` : null,
    isDue && currentBusiness?.upi_vpa
      ? `Pay via UPI to ${currentBusiness.upi_vpa} and we'll mark this settled.`
      : null,
  ]
    .filter(Boolean)
    .join('\n')

  const reminderMessage = [
    `Hi${customer ? ` ${customer.name}` : ''}, this is a reminder that ${formatMoney(order.total)} is pending for order ${order.order_number} from *${currentBusiness?.name}*.`,
    currentBusiness?.upi_vpa ? `You can pay via UPI to ${currentBusiness.upi_vpa}.` : null,
  ]
    .filter(Boolean)
    .join('\n')

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Button variant="ghost" size="sm" className="-ml-2" onClick={() => navigate('/app/sales')}>
        <ArrowLeft className="size-4" /> Back to orders
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">{order.order_number}</h1>
            {order.order_type !== 'retail' && (
              <Badge variant="outline" className="capitalize">
                {order.order_type.replace('_', ' ')}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {format(new Date(order.created_at), 'd MMM yyyy, h:mm a')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate(`/app/sales/${order.id}/invoice`)}>
            <FileText className="size-4" /> Invoice
          </Button>
          <WhatsAppButton
            phone={customer?.phone}
            message={billMessage}
            label="Share bill"
            variant="outline"
          />
          <Select
            value={order.status}
            disabled={!canManage}
            onValueChange={(v) =>
              updateStatus.mutate(
                { id: order.id, status: v as OrderStatus, tableId: order.table_id },
                { onSuccess: () => toast.success('Status updated'), onError: (e) => toast.error(e.message) },
              )
            }
          >
            <SelectTrigger className="w-36 capitalize">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {['draft', 'pending', 'confirmed', 'processing', 'ready', 'completed', 'cancelled', 'refunded'].map(
                (s) => (
                  <SelectItem key={s} value={s} className="capitalize">
                    {s}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
          <StatusBadge tone={paymentStatusTone(order.payment_status)} className="h-9 px-3">
            {order.payment_status}
          </StatusBadge>
          {canManage && order.payment_status !== 'paid' && order.payment_status !== 'refunded' && (
            <Button size="sm" onClick={() => setPaymentDialogOpen(true)}>
              <Plus className="size-4" /> Record payment
            </Button>
          )}
          {canManage && (order.payment_status === 'paid' || order.payment_status === 'partial') && (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                updateStatus.mutate(
                  { id: order.id, paymentStatus: 'refunded' },
                  { onSuccess: () => toast.success('Marked as refunded'), onError: (e) => toast.error(e.message) },
                )
              }
            >
              Mark refunded
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Items</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between text-sm">
              <div>
                <p className="font-medium">{item.product_name}</p>
                <p className="text-xs text-muted-foreground">
                  {item.quantity} × {formatMoney(item.unit_price)}
                </p>
              </div>
              <p className="font-medium">{formatMoney(item.line_total)}</p>
            </div>
          ))}
          <div className="space-y-1 border-t border-border pt-3 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>{formatMoney(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Discount{order.discount_reason ? ` (${order.discount_reason})` : ''}</span>
              <span>-{formatMoney(order.discount)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Tax</span>
              <span>+{formatMoney(order.tax)}</span>
            </div>
            <div className="flex justify-between text-base font-semibold text-foreground">
              <span>Total</span>
              <span>{formatMoney(order.total)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {(payments ?? []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payment history</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(payments ?? []).map((p) => (
              <div key={p.id} className="flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium capitalize">
                    {p.method.replace('_', ' ')}
                    {p.reference && <span className="font-normal text-muted-foreground"> · {p.reference}</span>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(p.received_at), 'd MMM yyyy, h:mm a')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <p className="font-medium">{formatMoney(p.amount)}</p>
                  {canManage && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      title="Void this payment"
                      onClick={() =>
                        voidPayment.mutate(p.id, {
                          onSuccess: () => toast.success('Payment voided'),
                          onError: (e) => toast.error(e.message),
                        })
                      }
                    >
                      <Undo2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
            <div className="flex justify-between border-t border-border pt-2 text-sm font-medium">
              <span>Remaining due</span>
              <span>{formatMoney(remaining)}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {remaining > 0 && order.payment_status !== 'refunded' && currentBusiness && (
        <UpiPayCard
          vpa={currentBusiness.upi_vpa}
          payeeName={currentBusiness.name}
          amount={remaining}
          note={`Payment for ${order.order_number}`}
          reference={order.order_number}
          canManage={canManage}
        />
      )}

      {isDue && customer && (
        <WhatsAppButton phone={customer.phone} message={reminderMessage} label="Send payment reminder" variant="outline" />
      )}

      {order.notes && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notes</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">{order.notes}</CardContent>
        </Card>
      )}

      <RecordPaymentDialog
        open={paymentDialogOpen}
        onOpenChange={setPaymentDialogOpen}
        remainingAmount={remaining}
        onSubmit={(values) =>
          recordPayment.mutateAsync(
            { orderId: order.id, ...values },
            { onSuccess: () => toast.success('Payment recorded') },
          )
        }
      />
    </div>
  )
}
