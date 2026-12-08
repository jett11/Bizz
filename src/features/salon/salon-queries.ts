import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Appointment, AppointmentStatus, Service } from '@/types/database'

export interface StaffCommissionRow {
  staff_id: string
  staff_name: string
  commission_rate: number
  completedAppointments: number
  revenue: number
  commissionEarned: number
}

export function useStaffCommissions(businessId: string | undefined, fromDate: string | null) {
  return useQuery({
    queryKey: ['staff-commissions', businessId, fromDate],
    enabled: !!businessId,
    queryFn: async (): Promise<StaffCommissionRow[]> => {
      let apptQuery = supabase
        .from('appointments')
        .select('staff_id, service_id, starts_at')
        .eq('business_id', businessId!)
        .eq('status', 'completed')
        .not('staff_id', 'is', null)
      if (fromDate) apptQuery = apptQuery.gte('starts_at', fromDate)
      const { data: appointments, error: apptError } = await apptQuery
      if (apptError) throw apptError

      const [{ data: services, error: servicesError }, { data: staff, error: staffError }] = await Promise.all([
        supabase.from('services').select('id, price').eq('business_id', businessId!),
        supabase
          .from('business_memberships')
          .select('id, role, status, commission_rate, user_id')
          .eq('business_id', businessId!),
      ])
      if (servicesError) throw servicesError
      if (staffError) throw staffError

      const priceByService = new Map((services ?? []).map((s) => [s.id as string, Number(s.price)]))
      const userIds = (staff ?? []).map((s) => s.user_id).filter((id): id is string => !!id)
      let profileById = new Map<string, string>()
      if (userIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', userIds)
        if (profilesError) throw profilesError
        profileById = new Map((profiles ?? []).map((p) => [p.id, p.full_name ?? p.email]))
      }
      const staffById = new Map((staff ?? []).map((s) => [s.id as string, s]))

      const byStaff = new Map<string, StaffCommissionRow>()
      for (const a of appointments ?? []) {
        if (!a.staff_id) continue
        const staffRow = staffById.get(a.staff_id)
        if (!staffRow) continue
        const revenue = a.service_id ? (priceByService.get(a.service_id) ?? 0) : 0
        const row = byStaff.get(a.staff_id) ?? {
          staff_id: a.staff_id,
          staff_name: (staffRow.user_id && profileById.get(staffRow.user_id)) || 'Unknown',
          commission_rate: Number(staffRow.commission_rate),
          completedAppointments: 0,
          revenue: 0,
          commissionEarned: 0,
        }
        row.completedAppointments += 1
        row.revenue += revenue
        row.commissionEarned += revenue * (Number(staffRow.commission_rate) / 100)
        byStaff.set(a.staff_id, row)
      }
      return Array.from(byStaff.values()).sort((a, b) => b.commissionEarned - a.commissionEarned)
    },
  })
}

export interface ServiceInput {
  name: string
  description: string
  duration_minutes: number
  price: number
  is_active: boolean
}

function toServiceRow(input: ServiceInput) {
  return {
    name: input.name,
    description: input.description || null,
    duration_minutes: input.duration_minutes,
    price: input.price,
    is_active: input.is_active,
  }
}

export function useServices(businessId: string | undefined, includeArchived = false) {
  return useQuery({
    queryKey: ['services', businessId, includeArchived],
    enabled: !!businessId,
    queryFn: async (): Promise<Service[]> => {
      let query = supabase.from('services').select('*').eq('business_id', businessId!).order('name')
      if (!includeArchived) query = query.is('archived_at', null)
      const { data, error } = await query
      if (error) throw error
      return (data ?? []).map((s) => ({ ...s, price: Number(s.price) })) as Service[]
    },
  })
}

export function useCreateService(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: ServiceInput) => {
      const { error } = await supabase.from('services').insert({ business_id: businessId, ...toServiceRow(input) })
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['services', businessId] }),
  })
}

export function useUpdateService(businessId: string, id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: ServiceInput) => {
      const { error } = await supabase.from('services').update(toServiceRow(input)).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['services', businessId] }),
  })
}

export function useSetServiceArchived(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, archived }: { id: string; archived: boolean }) => {
      const { error } = await supabase
        .from('services')
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['services', businessId] }),
  })
}

export function useBulkSetServiceArchived(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ ids, archived }: { ids: string[]; archived: boolean }) => {
      const { error } = await supabase
        .from('services')
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .in('id', ids)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['services', businessId] }),
  })
}

function startEndOfDay(day: Date) {
  const start = new Date(day)
  start.setHours(0, 0, 0, 0)
  const end = new Date(day)
  end.setHours(23, 59, 59, 999)
  return { start, end }
}

export function useAppointments(businessId: string | undefined, day: Date) {
  const { start, end } = startEndOfDay(day)
  return useQuery({
    queryKey: ['appointments', businessId, start.toDateString()],
    enabled: !!businessId,
    queryFn: async (): Promise<Appointment[]> => {
      const { data, error } = await supabase
        .from('appointments')
        .select('*')
        .eq('business_id', businessId!)
        .gte('starts_at', start.toISOString())
        .lte('starts_at', end.toISOString())
        .order('starts_at')
      if (error) throw error
      return (data ?? []) as Appointment[]
    },
  })
}

export interface AppointmentInput {
  customer_id: string
  service_id: string | null
  staff_id: string | null
  starts_at: string
  duration_minutes: number
  notes: string
}

export function useCreateAppointment(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: AppointmentInput) => {
      const endsAt = new Date(new Date(input.starts_at).getTime() + input.duration_minutes * 60_000)
      const { error } = await supabase.from('appointments').insert({
        business_id: businessId,
        customer_id: input.customer_id,
        service_id: input.service_id,
        staff_id: input.staff_id,
        starts_at: input.starts_at,
        ends_at: endsAt.toISOString(),
        notes: input.notes || null,
      })
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['appointments', businessId] }),
  })
}

export function useUpdateAppointmentStatus(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: AppointmentStatus }) => {
      const { error } = await supabase.from('appointments').update({ status }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['appointments', businessId] }),
  })
}
