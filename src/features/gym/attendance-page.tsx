import { useMemo } from 'react'
import { useBusiness } from '@/providers/business-provider'
import { useGymMembers } from '@/features/gym/gym-queries'
import { getSubscriptionState } from '@/lib/subscription-status'
import { AttendanceView, type AttendanceMember } from '@/components/attendance/attendance-view'

export function AttendancePage() {
  const { currentBusiness } = useBusiness()
  const { data: gymMembers, isLoading } = useGymMembers(currentBusiness?.id)

  const members = useMemo<AttendanceMember[]>(
    () =>
      (gymMembers ?? []).map((m) => ({
        id: m.id,
        name: m.name,
        state: getSubscriptionState(m.membership),
      })),
    [gymMembers],
  )

  return (
    <AttendanceView
      businessId={currentBusiness?.id}
      title="Attendance & Check-ins"
      memberNoun="Member"
      statusColumnLabel="Membership"
      noneStateLabel="No membership"
      members={members}
      membersLoading={isLoading}
    />
  )
}
