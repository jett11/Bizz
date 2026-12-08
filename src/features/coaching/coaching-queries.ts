import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Course, Customer, StudentEnrollment } from '@/types/database'

export interface CourseInput {
  name: string
  description: string
  batch_name: string
  duration_days: number
  price: number
  is_active: boolean
}

function toRow(input: CourseInput) {
  return {
    name: input.name,
    description: input.description || null,
    batch_name: input.batch_name || null,
    duration_days: input.duration_days,
    price: input.price,
    is_active: input.is_active,
  }
}

export function useCourses(businessId: string | undefined, includeArchived = false) {
  return useQuery({
    queryKey: ['courses', businessId, includeArchived],
    enabled: !!businessId,
    queryFn: async (): Promise<Course[]> => {
      let query = supabase.from('courses').select('*').eq('business_id', businessId!).order('price')
      if (!includeArchived) query = query.is('archived_at', null)
      const { data, error } = await query
      if (error) throw error
      return (data ?? []).map((c) => ({ ...c, price: Number(c.price) })) as Course[]
    },
  })
}

export function useCreateCourse(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: CourseInput) => {
      const { error } = await supabase.from('courses').insert({ business_id: businessId, ...toRow(input) })
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['courses', businessId] }),
  })
}

export function useUpdateCourse(businessId: string, id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: CourseInput) => {
      const { error } = await supabase.from('courses').update(toRow(input)).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['courses', businessId] }),
  })
}

export function useSetCourseArchived(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, archived }: { id: string; archived: boolean }) => {
      const { error } = await supabase
        .from('courses')
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['courses', businessId] }),
  })
}

export function useBulkSetCourseArchived(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ ids, archived }: { ids: string[]; archived: boolean }) => {
      const { error } = await supabase
        .from('courses')
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .in('id', ids)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['courses', businessId] }),
  })
}

export interface Student extends Customer {
  enrollment: StudentEnrollment | null
}

export function useStudents(businessId: string | undefined) {
  return useQuery({
    queryKey: ['students', businessId],
    enabled: !!businessId,
    queryFn: async (): Promise<Student[]> => {
      const [{ data: customers, error: customersError }, { data: enrollments, error: enrollmentsError }] =
        await Promise.all([
          supabase
            .from('customers')
            .select('*')
            .eq('business_id', businessId!)
            .is('archived_at', null)
            .order('name'),
          supabase
            .from('student_enrollments')
            .select('*')
            .eq('business_id', businessId!)
            .order('ends_on', { ascending: false }),
        ])
      if (customersError) throw customersError
      if (enrollmentsError) throw enrollmentsError

      const latestByCustomer = new Map<string, StudentEnrollment>()
      for (const e of (enrollments ?? []) as StudentEnrollment[]) {
        if (!latestByCustomer.has(e.customer_id)) latestByCustomer.set(e.customer_id, e)
      }

      return (customers as Customer[]).map((c) => ({
        ...c,
        enrollment: latestByCustomer.get(c.id) ?? null,
      }))
    },
  })
}

export function useStudentEnrollments(customerId: string | undefined) {
  return useQuery({
    queryKey: ['student-enrollments', customerId],
    enabled: !!customerId,
    queryFn: async (): Promise<StudentEnrollment[]> => {
      const { data, error } = await supabase
        .from('student_enrollments')
        .select('*')
        .eq('customer_id', customerId!)
        .order('ends_on', { ascending: false })
      if (error) throw error
      return (data ?? []) as StudentEnrollment[]
    },
  })
}

export function useCancelEnrollment(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('student_enrollments')
        .update({ status: 'cancelled' })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['students', businessId] })
      void queryClient.invalidateQueries({ queryKey: ['student-enrollments'] })
    },
  })
}
