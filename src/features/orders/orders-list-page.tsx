import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  type ColumnDef,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table'
import { format } from 'date-fns'
import { ArrowUpDown, Plus, Search, ShoppingCart } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  DataTable,
  DataTablePagination,
  DataTableViewOptions,
} from '@/components/data-table/data-table'
import { useBusiness } from '@/providers/business-provider'
import { useOrders } from '@/features/orders/orders-queries'
import { useCustomers } from '@/features/customers/customers-queries'
import { WhatsAppButton } from '@/components/payments/whatsapp-button'
import type { Order, OrderStatus } from '@/types/database'

function formatMoney(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const STATUS_VARIANT: Record<OrderStatus, 'secondary' | 'outline' | 'destructive'> = {
  draft: 'outline',
  pending: 'outline',
  confirmed: 'secondary',
  processing: 'secondary',
  ready: 'secondary',
  completed: 'secondary',
  cancelled: 'destructive',
  refunded: 'destructive',
}

export function OrdersListPage() {
  const { currentBusiness, currentRole } = useBusiness()
  const canManage = currentRole === 'owner' || currentRole === 'admin' || currentRole === 'manager'
  const navigate = useNavigate()

  const [globalFilter, setGlobalFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sorting, setSorting] = useState<SortingState>([{ id: 'created_at', desc: true }])

  const { data: orders, isLoading } = useOrders(currentBusiness?.id)
  const { data: customers } = useCustomers(currentBusiness?.id, true)
  const customerPhone = useMemo(
    () => new Map((customers ?? []).map((c) => [c.id, c.phone])),
    [customers],
  )

  const rows = useMemo(() => {
    const list = orders ?? []
    if (statusFilter === 'all') return list
    return list.filter((o) => o.status === statusFilter)
  }, [orders, statusFilter])

  const columns = useMemo<ColumnDef<Order>[]>(
    () => [
      {
        accessorKey: 'order_number',
        header: ({ column }) => (
          <Button
            variant="ghost"
            className="-ml-3 h-8"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Order <ArrowUpDown className="size-3.5" />
          </Button>
        ),
        cell: ({ row }) => (
          <button
            type="button"
            className="font-medium text-foreground hover:underline"
            onClick={() => navigate(`/app/sales/${row.original.id}`)}
          >
            {row.original.order_number}
          </button>
        ),
      },
      {
        accessorKey: 'created_at',
        header: 'Date',
        meta: { label: 'Date' },
        cell: ({ getValue }) => format(new Date(getValue<string>()), 'd MMM yyyy'),
      },
      {
        accessorKey: 'total',
        header: 'Total',
        meta: { label: 'Total' },
        cell: ({ getValue }) => formatMoney(getValue<number>()),
      },
      {
        accessorKey: 'payment_status',
        header: 'Payment',
        meta: { label: 'Payment' },
        cell: ({ getValue }) => <span className="capitalize">{getValue<string>()}</span>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        meta: { label: 'Status' },
        cell: ({ getValue }) => {
          const status = getValue<OrderStatus>()
          return (
            <Badge variant={STATUS_VARIANT[status]} className="capitalize">
              {status}
            </Badge>
          )
        },
      },
      {
        id: 'remind',
        header: '',
        cell: ({ row }) => {
          const order = row.original
          const due = order.payment_status === 'unpaid' || order.payment_status === 'partial'
          if (!due || !order.customer_id) return null
          return (
            <WhatsAppButton
              phone={customerPhone.get(order.customer_id)}
              message={`Hi, this is a reminder that ${formatMoney(order.total)} is pending for order ${order.order_number}.`}
              label="Remind"
              size="sm"
              variant="ghost"
            />
          )
        },
      },
    ],
    [navigate, customerPhone],
  )

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Sales & Orders</h1>
          <p className="text-sm text-muted-foreground">{rows.length} orders</p>
        </div>
        {canManage && (
          <Button onClick={() => navigate('/app/sales/new')}>
            <Plus className="size-4" /> New order
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search order number…"
            className="pl-8"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="confirmed">Confirmed</SelectItem>
            <SelectItem value="processing">Processing</SelectItem>
            <SelectItem value="ready">Ready</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
            <SelectItem value="refunded">Refunded</SelectItem>
          </SelectContent>
        </Select>
        <div className="ml-auto">
          <DataTableViewOptions table={table} />
        </div>
      </div>

      <DataTable
        table={table}
        isLoading={isLoading}
        emptyState={
          <div className="flex flex-col items-center gap-2">
            <ShoppingCart className="size-8 text-muted-foreground/50" />
            No orders yet.
          </div>
        }
      />

      <DataTablePagination table={table} />
    </div>
  )
}
