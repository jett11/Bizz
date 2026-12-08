import { useMemo, useState } from 'react'
import {
  type ColumnDef,
  type RowSelectionState,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table'
import { format } from 'date-fns'
import { ArrowUpDown, MoreHorizontal, Plus, Search, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  DataTable,
  DataTableBulkBar,
  DataTablePagination,
  DataTableViewOptions,
  createSelectionColumn,
} from '@/components/data-table/data-table'
import { useBusiness } from '@/providers/business-provider'
import {
  useBulkSetSupplierArchived,
  useCreateSupplier,
  useRestockProduct,
  useRestocks,
  useSetSupplierArchived,
  useSuppliers,
  useUpdateSupplier,
  type RestockInput,
  type SupplierInput,
} from '@/features/wholesale/wholesale-queries'
import { SupplierFormDialog } from '@/features/wholesale/supplier-form-dialog'
import { RestockDialog } from '@/features/wholesale/restock-dialog'
import { useSupplierPayables } from '@/features/finance/payments-queries'
import { Card, CardContent } from '@/components/ui/card'
import type { Supplier } from '@/types/database'

function formatMoney(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const PAYMENT_VARIANT: Record<string, 'secondary' | 'outline' | 'destructive'> = {
  paid: 'secondary',
  partial: 'outline',
  unpaid: 'destructive',
}

export function SuppliersListPage() {
  const { currentBusiness, currentRole } = useBusiness()
  const canManage = currentRole === 'owner' || currentRole === 'admin' || currentRole === 'manager'

  const [globalFilter, setGlobalFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active')
  const [sorting, setSorting] = useState<SortingState>([])
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Supplier | null>(null)
  const [restocking, setRestocking] = useState<Supplier | null>(null)

  const { data: suppliers, isLoading } = useSuppliers(currentBusiness?.id, statusFilter !== 'active')
  const { data: restocks, isLoading: restocksLoading } = useRestocks(currentBusiness?.id)
  const { data: payables, isLoading: payablesLoading } = useSupplierPayables(currentBusiness?.id)
  const createSupplier = useCreateSupplier(currentBusiness?.id ?? '')
  const updateSupplier = useUpdateSupplier(currentBusiness?.id ?? '', editing?.id ?? '')
  const setArchived = useSetSupplierArchived(currentBusiness?.id ?? '')
  const bulkSetArchived = useBulkSetSupplierArchived(currentBusiness?.id ?? '')
  const restockProduct = useRestockProduct(currentBusiness?.id ?? '')

  const rows = useMemo(() => {
    const list = suppliers ?? []
    if (statusFilter === 'active') return list.filter((s) => !s.archived_at)
    if (statusFilter === 'archived') return list.filter((s) => !!s.archived_at)
    return list
  }, [suppliers, statusFilter])

  const columns = useMemo<ColumnDef<Supplier>[]>(
    () => [
      createSelectionColumn<Supplier>(),
      {
        accessorKey: 'name',
        header: ({ column }) => (
          <Button
            variant="ghost"
            className="-ml-3 h-8"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Name <ArrowUpDown className="size-3.5" />
          </Button>
        ),
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-foreground">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">{row.original.contact_name || '—'}</p>
          </div>
        ),
      },
      {
        accessorKey: 'phone',
        header: 'Phone',
        meta: { label: 'Phone' },
        cell: ({ getValue }) => getValue<string | null>() || '—',
      },
      {
        accessorKey: 'credit_terms_days',
        header: 'Credit terms',
        meta: { label: 'Credit terms' },
        cell: ({ getValue }) => `${getValue<number>()} days`,
      },
      {
        id: 'status',
        header: 'Status',
        meta: { label: 'Status' },
        cell: ({ row }) =>
          row.original.archived_at ? (
            <Badge variant="outline">Archived</Badge>
          ) : (
            <Badge variant="secondary">Active</Badge>
          ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8">
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canManage && (
                <DropdownMenuItem onSelect={() => setRestocking(row.original)}>
                  Record delivery
                </DropdownMenuItem>
              )}
              {canManage && (
                <DropdownMenuItem
                  onSelect={() => {
                    setEditing(row.original)
                    setDialogOpen(true)
                  }}
                >
                  Edit
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onSelect={() =>
                  setArchived.mutate(
                    { id: row.original.id, archived: !row.original.archived_at },
                    {
                      onSuccess: () =>
                        toast.success(row.original.archived_at ? 'Restored' : 'Archived'),
                      onError: (err) => toast.error(err.message),
                    },
                  )
                }
              >
                {row.original.archived_at ? 'Restore' : 'Archive'}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [canManage, setArchived],
  )

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, globalFilter, rowSelection },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onRowSelectionChange: setRowSelection,
    enableRowSelection: true,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  })

  const selectedIds = Object.keys(rowSelection)

  const restockColumns = useMemo<ColumnDef<NonNullable<typeof restocks>[number]>[]>(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Date',
        cell: ({ getValue }) => format(new Date(getValue<string>()), 'd MMM yyyy'),
      },
      { accessorKey: 'product_name', header: 'Product' },
      { accessorKey: 'supplier_name', header: 'Supplier' },
      { accessorKey: 'quantity', header: 'Qty' },
      {
        accessorKey: 'total_cost',
        header: 'Total cost',
        cell: ({ getValue }) => formatMoney(getValue<number>()),
      },
      {
        accessorKey: 'payment_status',
        header: 'Payment',
        cell: ({ getValue }) => {
          const status = getValue<string>()
          return (
            <Badge variant={PAYMENT_VARIANT[status] ?? 'outline'} className="capitalize">
              {status}
            </Badge>
          )
        },
      },
    ],
    [],
  )
  const restockTable = useReactTable({
    data: restocks ?? [],
    columns: restockColumns,
    getCoreRowModel: getCoreRowModel(),
  })

  function bulkArchive(archived: boolean) {
    bulkSetArchived.mutate(
      { ids: selectedIds, archived },
      {
        onSuccess: () => {
          toast.success(archived ? `${selectedIds.length} archived` : `${selectedIds.length} restored`)
          setRowSelection({})
        },
        onError: (err) => toast.error(err.message),
      },
    )
  }

  async function handleCreate(values: SupplierInput) {
    await createSupplier.mutateAsync(values)
    toast.success('Supplier added')
  }

  async function handleUpdate(values: SupplierInput) {
    await updateSupplier.mutateAsync(values)
    toast.success('Saved')
  }

  async function handleRestock(values: RestockInput) {
    await restockProduct.mutateAsync(values)
    toast.success('Delivery recorded, stock updated')
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Suppliers & Inventory</h1>
            <p className="text-sm text-muted-foreground">{rows.length} suppliers</p>
          </div>
          {canManage && (
            <Button
              onClick={() => {
                setEditing(null)
                setDialogOpen(true)
              }}
            >
              <Plus className="size-4" /> Add supplier
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search suppliers…"
              className="pl-8"
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
            />
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
              <SelectItem value="all">All</SelectItem>
            </SelectContent>
          </Select>
          <div className="ml-auto">
            <DataTableViewOptions table={table} />
          </div>
        </div>

        <DataTableBulkBar count={selectedIds.length} onClear={() => setRowSelection({})}>
          {statusFilter === 'archived' ? (
            <Button variant="outline" size="sm" onClick={() => bulkArchive(false)}>
              Restore
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => bulkArchive(true)}>
              Archive
            </Button>
          )}
        </DataTableBulkBar>

        <DataTable
          table={table}
          isLoading={isLoading}
          emptyState={
            <div className="flex flex-col items-center gap-2">
              <Truck className="size-8 text-muted-foreground/50" />
              No suppliers yet.
            </div>
          }
        />

        <DataTablePagination table={table} />
      </div>

      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Outstanding payables</h2>
          <p className="text-sm text-muted-foreground">
            What you owe suppliers, from unpaid and partially paid deliveries.
          </p>
        </div>
        <Card>
          <CardContent className="space-y-2 pt-6">
            {payablesLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
            {!payablesLoading && (payables ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">Nothing outstanding — all deliveries are paid up.</p>
            )}
            {(payables ?? []).map((p) => (
              <div
                key={p.supplier_id ?? 'none'}
                className="flex items-center justify-between border-b border-border-subtle py-2 text-sm last:border-0"
              >
                <div>
                  <p className="font-medium">{p.supplier_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.restockCount} unpaid/partial {p.restockCount === 1 ? 'delivery' : 'deliveries'}
                  </p>
                </div>
                <p className="font-semibold text-destructive">{formatMoney(p.outstanding)}</p>
              </div>
            ))}
            {(payables ?? []).length > 0 && (
              <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold">
                <span>Total payable</span>
                <span>{formatMoney((payables ?? []).reduce((s, p) => s + p.outstanding, 0))}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Recent deliveries</h2>
          <p className="text-sm text-muted-foreground">Last 50 stock restocks</p>
        </div>
        <DataTable table={restockTable} isLoading={restocksLoading} emptyState="No deliveries recorded yet." />
      </div>

      <SupplierFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        supplier={editing}
        onSubmit={editing ? handleUpdate : handleCreate}
      />
      <RestockDialog
        open={!!restocking}
        onOpenChange={(open) => !open && setRestocking(null)}
        supplier={restocking}
        onSubmit={handleRestock}
      />
    </div>
  )
}
