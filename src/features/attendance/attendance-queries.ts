import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { AttendanceLog } from '@/types/database'

export function useTodayAttendance(businessId: string | undefined) {
  return useQuery({
    queryKey: ['attendance-today', businessId],
    enabled: !!businessId,
    queryFn: async (): Promise<(AttendanceLog & { customer_name: string })[]> => {
      const startOfDay = new Date()
      startOfDay.setHours(0, 0, 0, 0)

      const [{ data: logs, error: logsError }, { data: customers, error: customersError }] = await Promise.all([
        supabase
          .from('attendance_logs')
          .select('*')
          .eq('business_id', businessId!)
          .gte('checked_in_at', startOfDay.toISOString())
          .order('checked_in_at', { ascending: false }),
        supabase.from('customers').select('id, name').eq('business_id', businessId!),
      ])
      if (logsError) throw logsError
      if (customersError) throw customersError

      const nameById = new Map((customers ?? []).map((c) => [c.id as string, c.name as string]))
      return (logs ?? []).map((l) => ({
        ...(l as AttendanceLog),
        customer_name: nameById.get((l as AttendanceLog).customer_id) ?? 'Unknown',
      }))
    },
  })
}

export function useCheckIn(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ customerId, checkedInBy }: { customerId: string; checkedInBy: string | null }) => {
      const { error } = await supabase
        .from('attendance_logs')
        .insert({ business_id: businessId, customer_id: customerId, checked_in_by: checkedInBy })
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['attendance-today', businessId] }),
  })
}
