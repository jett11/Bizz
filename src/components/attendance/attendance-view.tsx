import { useMemo, useState } from 'react'
import {
  type ColumnDef,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table'
import { format } from 'date-fns'
import { CalendarCheck, UserCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DataTable } from '@/components/data-table/data-table'
import { useAuth } from '@/providers/auth-provider'
import { useCheckIn, useTodayAttendance } from '@/features/attendance/attendance-queries'
import { SUBSCRIPTION_STATE_LABEL, type SubscriptionState } from '@/lib/subscription-status'
import { getErrorMessage } from '@/lib/get-error-message'
import type { AttendanceLog } from '@/types/database'

const STATE_VARIANT: Record<SubscriptionState, 'secondary' | 'outline' | 'destructive'> = {
  active: 'secondary',
  expired: 'destructive',
  cancelled: 'destructive',
  none: 'outline',
}

type AttendanceRow = AttendanceLog & { customer_name: string; subscriptionState: SubscriptionState }

export interface AttendanceMember {
  id: string
  name: string
  state: SubscriptionState
}

export function AttendanceView({
  businessId,
  title,
  memberNoun,
  statusColumnLabel,
  noneStateLabel,
  members,
  membersLoading,
}: {
  businessId: string | undefined
  title: string
  memberNoun: string
  statusColumnLabel: string
  noneStateLabel: string
  members: AttendanceMember[]
  membersLoading: boolean
}) {
  const { user } = useAuth()
  const [selectedCustomerId, setSelectedCustomerId] = useState('')
  const [sorting, setSorting] = useState<SortingState>([{ id: 'checked_in_at', desc: true }])

  const { data: attendance, isLoading: attendanceLoading } = useTodayAttendance(businessId)
  const checkIn = useCheckIn(businessId ?? '')

  const stateByCustomer = useMemo(() => new Map(members.map((m) => [m.id, m.state])), [members])

  const rows = useMemo<AttendanceRow[]>(
    () =>
      (attendance ?? []).map((a) => ({
        ...a,
        subscriptionState: stateByCustomer.get(a.customer_id) ?? 'none',
      })),
    [attendance, stateByCustomer],
  )

  const columns = useMemo<ColumnDef<AttendanceRow>[]>(
    () => [
      { accessorKey: 'customer_name', header: memberNoun },
      {
        accessorKey: 'checked_in_at',
        header: 'Checked in',
        cell: ({ getValue }) => format(new Date(getValue<string>()), 'h:mm a'),
      },
      {
        id: 'subscriptionState',
        header: statusColumnLabel,
        cell: ({ row }) => {
          const state = row.original.subscriptionState
          return (
            <Badge variant={STATE_VARIANT[state]}>
              {state === 'none' ? noneStateLabel : SUBSCRIPTION_STATE_LABEL[state]}
            </Badge>
          )
        },
      },
    ],
    [memberNoun, statusColumnLabel, noneStateLabel],
  )

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  async function handleCheckIn() {
    if (!selectedCustomerId) return
    try {
      await checkIn.mutateAsync({ customerId: selectedCustomerId, checkedInBy: user?.id ?? null })
      toast.success('Checked in')
      setSelectedCustomerId('')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">{rows.length} check-ins today</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Check in a {memberNoun.toLowerCase()}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <Select value={selectedCustomerId} onValueChange={setSelectedCustomerId} disabled={membersLoading}>
            <SelectTrigger className="w-full sm:w-80">
              <SelectValue placeholder={`Select a ${memberNoun.toLowerCase()}…`} />
            </SelectTrigger>
            <SelectContent>
              {members.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.name} — {m.state === 'none' ? noneStateLabel : SUBSCRIPTION_STATE_LABEL[m.state]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={handleCheckIn} disabled={!selectedCustomerId || checkIn.isPending}>
            <UserCheck className="size-4" /> Check in
          </Button>
        </CardContent>
      </Card>

      <DataTable
        table={table}
        isLoading={attendanceLoading}
        emptyState={
          <div className="flex flex-col items-center gap-2">
            <CalendarCheck className="size-8 text-muted-foreground/50" />
            No check-ins yet today.
          </div>
        }
      />
    </div>
  )
}
