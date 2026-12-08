import { useMemo, useState } from 'react'
import {
  type ColumnDef,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { addDays, format, isSameDay } from 'date-fns'
import { CalendarClock, ChevronLeft, ChevronRight, MoreHorizontal, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { DataTable } from '@/components/data-table/data-table'
import { useBusiness } from '@/providers/business-provider'
import { useCustomers } from '@/features/customers/customers-queries'
import { useEmployees } from '@/features/employees/employees-queries'
import {
  useAppointments,
  useCreateAppointment,
  useServices,
  useUpdateAppointmentStatus,
  type AppointmentInput,
} from '@/features/salon/salon-queries'
import { AppointmentFormDialog } from '@/features/salon/appointment-form-dialog'
import type { Appointment, AppointmentStatus } from '@/types/database'

const STATUS_VARIANT: Record<AppointmentStatus, 'secondary' | 'outline' | 'destructive'> = {
  scheduled: 'outline',
  completed: 'secondary',
  cancelled: 'destructive',
  no_show: 'destructive',
}

type AppointmentRow = Appointment & { customerName: string; serviceName: string; staffName: string }

export function AppointmentsPage() {
  const { currentBusiness } = useBusiness()
  const [day, setDay] = useState(() => new Date())
  const [dialogOpen, setDialogOpen] = useState(false)

  const { data: appointments, isLoading } = useAppointments(currentBusiness?.id, day)
  const { data: customers } = useCustomers(currentBusiness?.id, false)
  const { data: services } = useServices(currentBusiness?.id, true)
  const { data: employees } = useEmployees(currentBusiness?.id)
  const createAppointment = useCreateAppointment(currentBusiness?.id ?? '')
  const updateStatus = useUpdateAppointmentStatus(currentBusiness?.id ?? '')

  const customerName = useMemo(() => new Map((customers ?? []).map((c) => [c.id, c.name])), [customers])
  const serviceName = useMemo(() => new Map((services ?? []).map((s) => [s.id, s.name])), [services])
  const staffName = useMemo(
    () => new Map((employees ?? []).map((e) => [e.id, e.profile?.full_name ?? e.invited_email ?? 'Unknown'])),
    [employees],
  )

  const rows = useMemo<AppointmentRow[]>(
    () =>
      (appointments ?? []).map((a) => ({
        ...a,
        customerName: customerName.get(a.customer_id) ?? 'Unknown',
        serviceName: (a.service_id && serviceName.get(a.service_id)) || '—',
        staffName: (a.staff_id && staffName.get(a.staff_id)) || 'Unassigned',
      })),
    [appointments, customerName, serviceName, staffName],
  )

  const columns = useMemo<ColumnDef<AppointmentRow>[]>(
    () => [
      {
        id: 'time',
        header: 'Time',
        cell: ({ row }) =>
          `${format(new Date(row.original.starts_at), 'h:mm a')} – ${format(new Date(row.original.ends_at), 'h:mm a')}`,
      },
      { accessorKey: 'customerName', header: 'Client' },
      { accessorKey: 'serviceName', header: 'Service' },
      { accessorKey: 'staffName', header: 'Staff' },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ getValue }) => {
          const status = getValue<AppointmentStatus>()
          return (
            <Badge variant={STATUS_VARIANT[status]} className="capitalize">
              {status.replace('_', ' ')}
            </Badge>
          )
        },
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          if (row.original.status !== 'scheduled') return null
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8">
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onSelect={() => updateStatus.mutate({ id: row.original.id, status: 'completed' })}
                >
                  Mark completed
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => updateStatus.mutate({ id: row.original.id, status: 'no_show' })}
                >
                  Mark no-show
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => updateStatus.mutate({ id: row.original.id, status: 'cancelled' })}
                >
                  Cancel
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        },
      },
    ],
    [updateStatus],
  )

  const table = useReactTable({ data: rows, columns, getCoreRowModel: getCoreRowModel() })

  async function handleCreate(values: AppointmentInput) {
    await createAppointment.mutateAsync(values)
    toast.success('Appointment booked')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Appointments</h1>
          <p className="text-sm text-muted-foreground">{rows.length} appointments</p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <Plus className="size-4" /> New appointment
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => setDay((d) => addDays(d, -1))}>
          <ChevronLeft className="size-4" />
        </Button>
        <Button
          variant={isSameDay(day, new Date()) ? 'secondary' : 'outline'}
          onClick={() => setDay(new Date())}
        >
          {format(day, 'EEEE, d MMM yyyy')}
        </Button>
        <Button variant="outline" size="icon" onClick={() => setDay((d) => addDays(d, 1))}>
          <ChevronRight className="size-4" />
        </Button>
      </div>

      <DataTable
        table={table}
        isLoading={isLoading}
        emptyState={
          <div className="flex flex-col items-center gap-2">
            <CalendarClock className="size-8 text-muted-foreground/50" />
            No appointments on this day.
          </div>
        }
      />

      <AppointmentFormDialog open={dialogOpen} onOpenChange={setDialogOpen} onSubmit={handleCreate} />
    </div>
  )
}
