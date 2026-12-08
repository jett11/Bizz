import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type {
  ClassAttendance,
  ClassAttendanceStatus,
  Course,
  CourseFeeItem,
  Customer,
  EnrollmentFee,
  StudentEnrollment,
} from '@/types/database'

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

export function useCourseFeeItems(courseId: string | undefined) {
  return useQuery({
    queryKey: ['course-fee-items', courseId],
    enabled: !!courseId,
    queryFn: async (): Promise<CourseFeeItem[]> => {
      const { data, error } = await supabase
        .from('course_fee_items')
        .select('*')
        .eq('course_id', courseId!)
        .order('sort_order')
      if (error) throw error
      return (data ?? []).map((f) => ({ ...f, amount: Number(f.amount) })) as CourseFeeItem[]
    },
  })
}

export interface FeeItemInput {
  label: string
  amount: number
  due_days_after_start: number
}

export function useSetCourseFeeItems(businessId: string, courseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (items: FeeItemInput[]) => {
      const { error: deleteError } = await supabase.from('course_fee_items').delete().eq('course_id', courseId)
      if (deleteError) throw deleteError

      if (items.length > 0) {
        const { error: insertError } = await supabase.from('course_fee_items').insert(
          items.map((item, i) => ({ business_id: businessId, course_id: courseId, sort_order: i, ...item })),
        )
        if (insertError) throw insertError
      }
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['course-fee-items', courseId] }),
  })
}

export function useEnrollmentFees(enrollmentId: string | undefined) {
  return useQuery({
    queryKey: ['enrollment-fees', enrollmentId],
    enabled: !!enrollmentId,
    queryFn: async (): Promise<EnrollmentFee[]> => {
      const { data, error } = await supabase
        .from('enrollment_fees')
        .select('*')
        .eq('enrollment_id', enrollmentId!)
        .order('due_date')
      if (error) throw error
      return (data ?? []).map((f) => ({ ...f, amount: Number(f.amount) })) as EnrollmentFee[]
    },
  })
}

export function useMarkFeePaid(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, paid }: { id: string; paid: boolean }) => {
      const { error } = await supabase
        .from('enrollment_fees')
        .update({ status: paid ? 'paid' : 'pending', paid_at: paid ? new Date().toISOString() : null })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['enrollment-fees'] })
      void queryClient.invalidateQueries({ queryKey: ['fee-dues', businessId] })
    },
  })
}

export interface FeeDueRow {
  id: string
  label: string
  amount: number
  due_date: string
  student_name: string
  course_name: string
}

export function useFeeDues(businessId: string | undefined) {
  return useQuery({
    queryKey: ['fee-dues', businessId],
    enabled: !!businessId,
    queryFn: async (): Promise<FeeDueRow[]> => {
      const { data: fees, error } = await supabase
        .from('enrollment_fees')
        .select('id, label, amount, due_date, enrollment_id')
        .eq('business_id', businessId!)
        .eq('status', 'pending')
        .order('due_date')
      if (error) throw error

      const enrollmentIds = (fees ?? []).map((f) => f.enrollment_id)
      if (enrollmentIds.length === 0) return []

      const { data: enrollments, error: enrollmentsError } = await supabase
        .from('student_enrollments')
        .select('id, customer_id, course_name')
        .in('id', enrollmentIds)
      if (enrollmentsError) throw enrollmentsError

      const customerIds = (enrollments ?? []).map((e) => e.customer_id)
      const { data: customers, error: customersError } = await supabase
        .from('customers')
        .select('id, name')
        .in('id', customerIds)
      if (customersError) throw customersError

      const enrollmentById = new Map((enrollments ?? []).map((e) => [e.id, e]))
      const nameById = new Map((customers ?? []).map((c) => [c.id as string, c.name as string]))

      return (fees ?? []).map((f) => {
        const enrollment = enrollmentById.get(f.enrollment_id)
        return {
          id: f.id,
          label: f.label,
          amount: Number(f.amount),
          due_date: f.due_date,
          student_name: enrollment ? (nameById.get(enrollment.customer_id) ?? 'Unknown') : 'Unknown',
          course_name: enrollment?.course_name ?? '—',
        }
      })
    },
  })
}

export interface RosterStudent {
  customer_id: string
  name: string
}

export function useCourseRoster(courseId: string | undefined) {
  return useQuery({
    queryKey: ['course-roster', courseId],
    enabled: !!courseId,
    queryFn: async (): Promise<RosterStudent[]> => {
      const { data: enrollments, error } = await supabase
        .from('student_enrollments')
        .select('customer_id')
        .eq('course_id', courseId!)
        .eq('status', 'active')
      if (error) throw error

      const customerIds = Array.from(new Set((enrollments ?? []).map((e) => e.customer_id)))
      if (customerIds.length === 0) return []

      const { data: customers, error: customersError } = await supabase
        .from('customers')
        .select('id, name')
        .in('id', customerIds)
        .is('archived_at', null)
        .order('name')
      if (customersError) throw customersError

      return (customers ?? []).map((c) => ({ customer_id: c.id, name: c.name }))
    },
  })
}

export function useClassAttendance(courseId: string | undefined, sessionDate: string) {
  return useQuery({
    queryKey: ['class-attendance', courseId, sessionDate],
    enabled: !!courseId,
    queryFn: async (): Promise<ClassAttendance[]> => {
      const { data, error } = await supabase
        .from('class_attendance')
        .select('*')
        .eq('course_id', courseId!)
        .eq('session_date', sessionDate)
      if (error) throw error
      return (data ?? []) as ClassAttendance[]
    },
  })
}

export function useSaveClassAttendance(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      courseId,
      sessionDate,
      entries,
    }: {
      courseId: string
      sessionDate: string
      entries: { customerId: string; status: ClassAttendanceStatus }[]
    }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      const { error } = await supabase.from('class_attendance').upsert(
        entries.map((e) => ({
          business_id: businessId,
          course_id: courseId,
          customer_id: e.customerId,
          session_date: sessionDate,
          status: e.status,
          marked_by: user?.id ?? null,
        })),
        { onConflict: 'course_id,customer_id,session_date' },
      )
      if (error) throw error
    },
    onSuccess: (_d, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ['class-attendance', variables.courseId, variables.sessionDate],
      })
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
