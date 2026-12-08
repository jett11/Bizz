import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { Check, Clock, UserX, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from 'cn'
import { useBusiness } from '@/providers/business-provider'
import {
  useClassAttendance,
  useCourseRoster,
  useCourses,
  useSaveClassAttendance,
} from '@/features/coaching/coaching-queries'
import type { ClassAttendanceStatus } from '@/types/database'

const STATUS_CONFIG: Record<ClassAttendanceStatus, { label: string; icon: typeof Check; activeClass: string }> = {
  present: { label: 'Present', icon: Check, activeClass: 'bg-success text-success-foreground border-success' },
  late: { label: 'Late', icon: Clock, activeClass: 'bg-warning text-warning-foreground border-warning' },
  absent: { label: 'Absent', icon: UserX, activeClass: 'bg-destructive text-destructive-foreground border-destructive' },
}

export function CoachingAttendancePage() {
  const { currentBusiness } = useBusiness()
  const { data: courses, isLoading: coursesLoading } = useCourses(currentBusiness?.id)
  const [courseId, setCourseId] = useState<string>('')
  const [sessionDate, setSessionDate] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const [draft, setDraft] = useState<Record<string, ClassAttendanceStatus>>({})

  const { data: roster, isLoading: rosterLoading } = useCourseRoster(courseId || undefined)
  const { data: existing } = useClassAttendance(courseId || undefined, sessionDate)
  const saveAttendance = useSaveClassAttendance(currentBusiness?.id ?? '')

  useEffect(() => {
    if (!courses || courses.length === 0) return
    if (!courseId) setCourseId(courses[0]!.id)
  }, [courses, courseId])

  useEffect(() => {
    const next: Record<string, ClassAttendanceStatus> = {}
    for (const row of existing ?? []) next[row.customer_id] = row.status
    setDraft(next)
  }, [existing])

  function setStatus(customerId: string, status: ClassAttendanceStatus) {
    setDraft((prev) => ({ ...prev, [customerId]: status }))
  }

  async function handleSave() {
    if (!courseId || !roster) return
    const entries = roster
      .map((s) => ({ customerId: s.customer_id, status: draft[s.customer_id] }))
      .filter((e): e is { customerId: string; status: ClassAttendanceStatus } => !!e.status)
    if (entries.length === 0) {
      toast.error('Mark at least one student first')
      return
    }
    await saveAttendance.mutateAsync({ courseId, sessionDate, entries })
    toast.success('Attendance saved')
  }

  const markedCount = Object.keys(draft).length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Attendance</h1>
        <p className="text-sm text-muted-foreground">Mark attendance per class, per session.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select value={courseId} onValueChange={setCourseId}>
          <SelectTrigger className="w-56">
            <SelectValue placeholder="Select a class" />
          </SelectTrigger>
          <SelectContent>
            {(courses ?? []).map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
                {c.batch_name ? ` — ${c.batch_name}` : ''}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="date"
          className="w-44"
          value={sessionDate}
          onChange={(e) => setSessionDate(e.target.value)}
        />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">
            {courses?.find((c) => c.id === courseId)?.name ?? 'Roster'} · {format(new Date(sessionDate), 'd MMM yyyy')}
          </CardTitle>
          <Button size="sm" onClick={() => void handleSave()} disabled={saveAttendance.isPending || markedCount === 0}>
            {saveAttendance.isPending ? 'Saving…' : `Save (${markedCount})`}
          </Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {(coursesLoading || rosterLoading) && (
            <>
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </>
          )}
          {!rosterLoading && courseId && (roster ?? []).length === 0 && (
            <div className="flex flex-col items-center gap-2 py-8 text-sm text-muted-foreground">
              <Users className="size-8 text-muted-foreground/50" />
              No students actively enrolled in this class.
            </div>
          )}
          {(roster ?? []).map((student) => (
            <div
              key={student.customer_id}
              className="flex items-center justify-between gap-3 border-b border-border-subtle py-2.5 last:border-0"
            >
              <p className="font-medium">{student.name}</p>
              <div className="flex gap-1.5">
                {(Object.entries(STATUS_CONFIG) as [ClassAttendanceStatus, (typeof STATUS_CONFIG)['present']][]).map(
                  ([status, cfg]) => {
                    const Icon = cfg.icon
                    const active = draft[student.customer_id] === status
                    return (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setStatus(student.customer_id, status)}
                        className={cn(
                          'flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                          active ? cfg.activeClass : 'border-border text-muted-foreground hover:bg-muted/50',
                        )}
                      >
                        <Icon className="size-3.5" />
                        {cfg.label}
                      </button>
                    )
                  },
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
