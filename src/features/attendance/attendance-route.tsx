import { useBusiness } from '@/providers/business-provider'
import { AttendancePage as GymAttendancePage } from '@/features/gym/attendance-page'
import { CoachingAttendancePage } from '@/features/coaching/attendance-page'

export function AttendanceRoute() {
  const { currentBusiness } = useBusiness()

  if (currentBusiness?.business_type === 'coaching') return <CoachingAttendancePage />
  return <GymAttendancePage />
}
