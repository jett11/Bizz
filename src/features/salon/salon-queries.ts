import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Appointment, AppointmentStatus, Service } from '@/types/database'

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
