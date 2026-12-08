import { useMemo } from 'react'
import { useBusiness } from '@/providers/business-provider'
import { useStudents } from '@/features/coaching/coaching-queries'
import { getSubscriptionState } from '@/lib/subscription-status'
import { AttendanceView, type AttendanceMember } from '@/components/attendance/attendance-view'

export function CoachingAttendancePage() {
  const { currentBusiness } = useBusiness()
  const { data: students, isLoading } = useStudents(currentBusiness?.id)

  const members = useMemo<AttendanceMember[]>(
    () =>
      (students ?? []).map((s) => ({
        id: s.id,
        name: s.name,
        state: getSubscriptionState(s.enrollment),
      })),
    [students],
  )

  return (
    <AttendanceView
      businessId={currentBusiness?.id}
      title="Attendance"
      memberNoun="Student"
      statusColumnLabel="Enrollment"
      noneStateLabel="Not enrolled"
      members={members}
      membersLoading={isLoading}
    />
  )
}
