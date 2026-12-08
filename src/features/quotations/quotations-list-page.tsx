import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { FileText, MoreHorizontal, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge'
import { useBusiness } from '@/providers/business-provider'
import { useCustomers } from '@/features/customers/customers-queries'
import {
  useConvertQuotationToOrder,
  useCreateQuotation,
  useDeleteQuotation,
  useQuotations,
  useSetQuotationStatus,
  type QuotationInput,
} from '@/features/quotations/quotations-queries'
import { QuotationFormDialog } from '@/features/quotations/quotation-form-dialog'
import type { QuotationStatus } from '@/types/database'

function formatMoney(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const STATUS_TONE: Record<QuotationStatus, StatusTone> = {
  draft: 'neutral',
  sent: 'info',
  accepted: 'success',
  rejected: 'destructive',
  converted: 'success',
}

export function QuotationsListPage() {
  const navigate = useNavigate()
  const { currentBusiness, currentRole } = useBusiness()
  const canManage = currentRole === 'owner' || currentRole === 'admin' || currentRole === 'manager'

  const [dialogOpen, setDialogOpen] = useState(false)

  const { data: quotations, isLoading } = useQuotations(currentBusiness?.id)
  const { data: customers } = useCustomers(currentBusiness?.id, true)
  const createQuotation = useCreateQuotation(currentBusiness?.id ?? '')
  const setStatus = useSetQuotationStatus(currentBusiness?.id ?? '')
  const convertToOrder = useConvertQuotationToOrder(currentBusiness?.id ?? '')
  const deleteQuotation = useDeleteQuotation(currentBusiness?.id ?? '')

  const customerName = (id: string | null) =>
    (id && (customers ?? []).find((c) => c.id === id)?.name) || 'No customer'

  async function handleCreate(values: QuotationInput) {
    await createQuotation.mutateAsync(values)
    toast.success('Quotation created')
  }

  function handleConvert(id: string) {
    convertToOrder.mutate(id, {
      onSuccess: (order) => {
        toast.success(`Converted to order ${order.order_number}`)
        navigate(`/app/sales/${order.id}`)
      },
      onError: (e) => toast.error(e.message),
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Quotations</h1>
          <p className="text-sm text-muted-foreground">Quote a price, then convert accepted quotes into orders.</p>
        </div>
        {canManage && (
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="size-4" /> New quotation
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="space-y-2 pt-6">
          {isLoading && (
            <>
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </>
          )}
          {!isLoading && (quotations ?? []).length === 0 && (
            <div className="flex flex-col items-center gap-2 py-8 text-sm text-muted-foreground">
              <FileText className="size-8 text-muted-foreground/50" />
              No quotations yet.
            </div>
          )}
          {(quotations ?? []).map((q) => (
            <div
              key={q.id}
              className="flex items-center justify-between gap-3 border-b border-border-subtle py-3 last:border-0"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{q.quote_number}</p>
                  <StatusBadge tone={STATUS_TONE[q.status]}>{q.status}</StatusBadge>
                </div>
                <p className="truncate text-sm text-muted-foreground">
                  {q.title || 'Untitled'} · {customerName(q.customer_id)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {format(new Date(q.created_at), 'd MMM yyyy')}
                  {q.valid_until && ` · valid until ${format(new Date(q.valid_until), 'd MMM yyyy')}`}
                </p>
              </div>
              <p className="shrink-0 font-semibold">{formatMoney(q.total)}</p>
              {canManage && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="size-8 shrink-0">
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {q.status === 'draft' && (
                      <DropdownMenuItem onSelect={() => setStatus.mutate({ id: q.id, status: 'sent' })}>
                        Mark sent
                      </DropdownMenuItem>
                    )}
                    {(q.status === 'draft' || q.status === 'sent') && (
                      <>
                        <DropdownMenuItem onSelect={() => setStatus.mutate({ id: q.id, status: 'accepted' })}>
                          Mark accepted
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setStatus.mutate({ id: q.id, status: 'rejected' })}>
                          Mark rejected
                        </DropdownMenuItem>
                      </>
                    )}
                    {q.status === 'accepted' && (
                      <DropdownMenuItem onSelect={() => handleConvert(q.id)}>Convert to order</DropdownMenuItem>
                    )}
                    {q.status !== 'converted' && (
                      <DropdownMenuItem
                        onSelect={() =>
                          deleteQuotation.mutate(q.id, {
                            onSuccess: () => toast.success('Deleted'),
                            onError: (e) => toast.error(e.message),
                          })
                        }
                      >
                        Delete
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <QuotationFormDialog open={dialogOpen} onOpenChange={setDialogOpen} onSubmit={handleCreate} />
    </div>
  )
}
