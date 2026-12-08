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
import { ArrowUpDown, MoreHorizontal, Plus, Search, Sparkles } from 'lucide-react'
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
import { useModuleLabel } from '@/hooks/use-module-label'
import {
  useBulkSetServiceArchived,
  useCreateService,
  useServices,
  useSetServiceArchived,
  useUpdateService,
  type ServiceInput,
} from '@/features/salon/salon-queries'
import { ServiceFormDialog } from '@/features/salon/service-form-dialog'
import type { Service } from '@/types/database'

function formatMoney(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function ServicesListPage() {
  const { currentBusiness, currentRole } = useBusiness()
  const canManage = currentRole === 'owner' || currentRole === 'admin' || currentRole === 'manager'
  const moduleKey = currentBusiness?.business_type === 'service' ? 'service_catalogue' : 'services'
  const label = useModuleLabel(moduleKey, 'Services & Packages')

  const [globalFilter, setGlobalFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active')
  const [sorting, setSorting] = useState<SortingState>([])
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Service | null>(null)

  const { data: services, isLoading } = useServices(currentBusiness?.id, statusFilter !== 'active')
  const createService = useCreateService(currentBusiness?.id ?? '')
  const updateService = useUpdateService(currentBusiness?.id ?? '', editing?.id ?? '')
  const setArchived = useSetServiceArchived(currentBusiness?.id ?? '')
  const bulkSetArchived = useBulkSetServiceArchived(currentBusiness?.id ?? '')

  const rows = useMemo(() => {
    const list = services ?? []
    if (statusFilter === 'active') return list.filter((s) => !s.archived_at)
    if (statusFilter === 'archived') return list.filter((s) => !!s.archived_at)
    return list
  }, [services, statusFilter])

  const columns = useMemo<ColumnDef<Service>[]>(
    () => [
      createSelectionColumn<Service>(),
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
            <p className="text-xs text-muted-foreground">{row.original.description || '—'}</p>
          </div>
        ),
      },
      {
        accessorKey: 'duration_minutes',
        header: 'Duration',
        meta: { label: 'Duration' },
        cell: ({ getValue }) => `${getValue<number>()} min`,
      },
      {
        accessorKey: 'price',
        header: 'Price',
        meta: { label: 'Price' },
        cell: ({ getValue }) => formatMoney(getValue<number>()),
      },
      {
        id: 'bookable',
        header: 'Bookable',
        meta: { label: 'Bookable' },
        cell: ({ row }) =>
          row.original.is_active ? (
            <Badge variant="secondary">Yes</Badge>
          ) : (
            <Badge variant="outline">No</Badge>
          ),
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
        cell: ({ row }) => {
          if (!canManage) return null
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8">
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onSelect={() => {
                    setEditing(row.original)
                    setDialogOpen(true)
                  }}
                >
                  Edit
                </DropdownMenuItem>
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
          )
        },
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
    enableRowSelection: canManage,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  })

  const selectedIds = Object.keys(rowSelection)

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

  async function handleCreate(values: ServiceInput) {
    await createService.mutateAsync(values)
    toast.success('Service added')
  }

  async function handleUpdate(values: ServiceInput) {
    await updateService.mutateAsync(values)
    toast.success('Saved')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{label}</h1>
          <p className="text-sm text-muted-foreground">{rows.length} services</p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              setEditing(null)
              setDialogOpen(true)
            }}
          >
            <Plus className="size-4" /> Add service
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search services…"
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

      {canManage && (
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
      )}

      <DataTable
        table={table}
        isLoading={isLoading}
        emptyState={
          <div className="flex flex-col items-center gap-2">
            <Sparkles className="size-8 text-muted-foreground/50" />
            No services yet.
          </div>
        }
      />

      <DataTablePagination table={table} />

      <ServiceFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        service={editing}
        onSubmit={editing ? handleUpdate : handleCreate}
      />
    </div>
  )
}
