import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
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
import Papa from 'papaparse'
import { ArrowUpDown, Download, MoreHorizontal, Plus, Search } from 'lucide-react'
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
import { useCustomerLabel } from '@/features/customers/use-customer-label'
import {
  useBulkSetCustomerArchived,
  useCreateCustomer,
  useCustomers,
  useSetCustomerArchived,
  type CustomerInput,
} from '@/features/customers/customers-queries'
import { CustomerFormDialog } from '@/features/customers/customer-form-dialog'
import type { Customer } from '@/types/database'

export function CustomersListPage() {
  const { currentBusiness } = useBusiness()
  const label = useCustomerLabel()
  const navigate = useNavigate()

  const [globalFilter, setGlobalFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active')
  const [tagFilter, setTagFilter] = useState<string>('all')
  const [sorting, setSorting] = useState<SortingState>([])
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [dialogOpen, setDialogOpen] = useState(false)

  const { data: customers, isLoading } = useCustomers(
    currentBusiness?.id,
    statusFilter !== 'active',
  )
  const createCustomer = useCreateCustomer(currentBusiness?.id ?? '')
  const setArchived = useSetCustomerArchived(currentBusiness?.id ?? '')
  const bulkSetArchived = useBulkSetCustomerArchived(currentBusiness?.id ?? '')

  const allTags = useMemo(
    () => Array.from(new Set((customers ?? []).flatMap((c) => c.tags))).sort(),
    [customers],
  )

  const rows = useMemo(() => {
    let list = customers ?? []
    if (statusFilter === 'active') list = list.filter((c) => !c.archived_at)
    else if (statusFilter === 'archived') list = list.filter((c) => !!c.archived_at)
    if (tagFilter !== 'all') list = list.filter((c) => c.tags.includes(tagFilter))
    return list
  }, [customers, statusFilter, tagFilter])

  const columns = useMemo<ColumnDef<Customer>[]>(
    () => [
      createSelectionColumn<Customer>(),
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
          <button
            type="button"
            className="font-medium text-foreground hover:underline"
            onClick={() => navigate(`/app/customers/${row.original.id}`)}
          >
            {row.original.name}
          </button>
        ),
      },
      {
        accessorKey: 'phone',
        header: 'Phone',
        meta: { label: 'Phone' },
        cell: ({ getValue }) => getValue<string>() || '—',
      },
      {
        accessorKey: 'email',
        header: 'Email',
        meta: { label: 'Email' },
        cell: ({ getValue }) => getValue<string>() || '—',
      },
      {
        accessorKey: 'customer_type',
        header: 'Type',
        meta: { label: 'Type' },
        cell: ({ getValue }) => getValue<string>() || '—',
      },
      {
        accessorKey: 'tags',
        header: 'Tags',
        meta: { label: 'Tags' },
        cell: ({ getValue }) => {
          const tags = getValue<string[]>()
          if (!tags || tags.length === 0) return '—'
          return (
            <div className="flex flex-wrap gap-1">
              {tags.map((t) => (
                <Badge key={t} variant="outline">
                  {t}
                </Badge>
              ))}
            </div>
          )
        },
      },
      {
        id: 'status',
        header: 'Status',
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
              <DropdownMenuItem onSelect={() => navigate(`/app/customers/${row.original.id}`)}>
                View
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
        ),
      },
    ],
    [navigate, setArchived],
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

  function exportCsv() {
    const visibleRows = table.getFilteredRowModel().rows.map((r) => r.original)
    const csv = Papa.unparse(
      visibleRows.map((c) => ({
        Name: c.name,
        Phone: c.phone ?? '',
        Email: c.email ?? '',
        Type: c.customer_type ?? '',
        Tags: c.tags.join('; '),
        Address: c.address ?? '',
        Status: c.archived_at ? 'Archived' : 'Active',
      })),
    )
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${label.toLowerCase()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function handleCreate(values: CustomerInput) {
    await createCustomer.mutateAsync(values)
    toast.success(`${label.replace(/s$/, '')} added`)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{label}</h1>
          <p className="text-sm text-muted-foreground">
            {rows.length} {rows.length === 1 ? label.replace(/s$/, '').toLowerCase() : label.toLowerCase()}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportCsv}>
            <Download className="size-4" /> Export CSV
          </Button>
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="size-4" /> Add {label.replace(/s$/, '').toLowerCase()}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={`Search ${label.toLowerCase()}…`}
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
        {allTags.length > 0 && (
          <Select value={tagFilter} onValueChange={setTagFilter}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All tags</SelectItem>
              {allTags.map((tag) => (
                <SelectItem key={tag} value={tag}>
                  {tag}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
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

      <DataTable table={table} isLoading={isLoading} emptyState={`No ${label.toLowerCase()} yet.`} />

      <DataTablePagination table={table} />

      <CustomerFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        label={label}
        onSubmit={handleCreate}
      />
    </div>
  )
}
