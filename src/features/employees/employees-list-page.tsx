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
import { ArrowUpDown, MoreHorizontal, Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { format } from 'date-fns'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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
  useBulkSetEmployeeStatus,
  useEmployees,
  useInviteEmployee,
  useSetEmployeeStatus,
  useUpdateEmployee,
  type EmployeeInput,
  type EmployeeRow,
} from '@/features/employees/employees-queries'
import { EmployeeFormDialog } from '@/features/employees/employee-form-dialog'
import { EmployeePermissionsDialog } from '@/features/employees/employee-permissions-dialog'

export function EmployeesListPage() {
  const { currentBusiness, currentRole } = useBusiness()
  const label = useModuleLabel('employees', 'Employees')
  const canManage = currentRole === 'owner' || currentRole === 'admin'

  const [globalFilter, setGlobalFilter] = useState('')
  const [sorting, setSorting] = useState<SortingState>([])
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<EmployeeRow | null>(null)
  const [permissionsFor, setPermissionsFor] = useState<EmployeeRow | null>(null)

  const { data: employees, isLoading } = useEmployees(currentBusiness?.id)
  const inviteEmployee = useInviteEmployee(currentBusiness?.id ?? '')
  const updateEmployee = useUpdateEmployee(currentBusiness?.id ?? '', editing?.id ?? '')
  const setStatus = useSetEmployeeStatus(currentBusiness?.id ?? '')
  const bulkSetStatus = useBulkSetEmployeeStatus(currentBusiness?.id ?? '')

  const columns = useMemo<ColumnDef<EmployeeRow>[]>(
    () => [
      createSelectionColumn<EmployeeRow>({
        isRowSelectable: (row) => canManage && row.role !== 'owner',
      }),
      {
        id: 'name',
        header: ({ column }) => (
          <Button
            variant="ghost"
            className="-ml-3 h-8"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Name <ArrowUpDown className="size-3.5" />
          </Button>
        ),
        accessorFn: (row) => row.profile?.full_name ?? row.invited_email ?? '',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-foreground">
              {row.original.profile?.full_name ?? row.original.invited_email ?? 'Unknown'}
            </p>
            <p className="text-xs text-muted-foreground">
              {row.original.profile?.email ?? row.original.invited_email}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'phone',
        header: 'Phone',
        meta: { label: 'Phone' },
        cell: ({ getValue }) => (getValue<string | null>() ?? '—'),
      },
      {
        accessorKey: 'department',
        header: 'Department',
        meta: { label: 'Department' },
        cell: ({ getValue }) => (getValue<string | null>() ?? '—'),
      },
      {
        accessorKey: 'role',
        header: 'Role',
        meta: { label: 'Role' },
        cell: ({ getValue }) => <span className="capitalize">{getValue<string>()}</span>,
      },
      {
        accessorKey: 'joining_date',
        header: 'Joined',
        meta: { label: 'Joined' },
        cell: ({ getValue }) => format(new Date(getValue<string>()), 'd MMM yyyy'),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        meta: { label: 'Status' },
        cell: ({ getValue }) => {
          const status = getValue<string>()
          return (
            <Badge variant={status === 'active' ? 'secondary' : 'outline'} className="capitalize">
              {status}
            </Badge>
          )
        },
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          if (!canManage || row.original.role === 'owner') return null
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
                <DropdownMenuItem onSelect={() => setPermissionsFor(row.original)}>
                  Module access
                </DropdownMenuItem>
                {row.original.status !== 'invited' && (
                  <DropdownMenuItem
                    onSelect={() =>
                      setStatus.mutate(
                        {
                          id: row.original.id,
                          status: row.original.status === 'active' ? 'suspended' : 'active',
                        },
                        {
                          onSuccess: () =>
                            toast.success(
                              row.original.status === 'active' ? 'Suspended' : 'Activated',
                            ),
                          onError: (err) => toast.error(err.message),
                        },
                      )
                    }
                  >
                    {row.original.status === 'active' ? 'Suspend' : 'Activate'}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        },
      },
    ],
    [canManage, setStatus],
  )

  const table = useReactTable({
    data: employees ?? [],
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

  function bulkSetEmployeeStatus(status: 'active' | 'suspended') {
    bulkSetStatus.mutate(
      { ids: selectedIds, status },
      {
        onSuccess: () => {
          toast.success(status === 'active' ? `${selectedIds.length} activated` : `${selectedIds.length} suspended`)
          setRowSelection({})
        },
        onError: (err) => toast.error(err.message),
      },
    )
  }

  async function handleSubmit(values: EmployeeInput) {
    if (editing) {
      await updateEmployee.mutateAsync(values)
      toast.success('Saved')
    } else {
      await inviteEmployee.mutateAsync(values)
      toast.success('Invite sent')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{label}</h1>
          <p className="text-sm text-muted-foreground">
            {(employees ?? []).length} {label.toLowerCase()}
          </p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              setEditing(null)
              setDialogOpen(true)
            }}
          >
            <Plus className="size-4" /> Invite {label.replace(/s$/, '').toLowerCase()}
          </Button>
        )}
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
        <div className="ml-auto">
          <DataTableViewOptions table={table} />
        </div>
      </div>

      {canManage && (
        <DataTableBulkBar count={selectedIds.length} onClear={() => setRowSelection({})}>
          <Button variant="outline" size="sm" onClick={() => bulkSetEmployeeStatus('active')}>
            Activate
          </Button>
          <Button variant="outline" size="sm" onClick={() => bulkSetEmployeeStatus('suspended')}>
            Suspend
          </Button>
        </DataTableBulkBar>
      )}

      <DataTable table={table} isLoading={isLoading} emptyState={`No ${label.toLowerCase()} yet.`} />

      <DataTablePagination table={table} />

      <EmployeeFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        employee={editing}
        label={label}
        onSubmit={handleSubmit}
      />
      <EmployeePermissionsDialog
        open={!!permissionsFor}
        onOpenChange={(open) => !open && setPermissionsFor(null)}
        employee={permissionsFor}
      />
    </div>
  )
}
