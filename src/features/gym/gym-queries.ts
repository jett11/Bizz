import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Customer, CustomerMembership, MembershipPlan } from '@/types/database'

export interface MembershipPlanInput {
  name: string
  description: string
  duration_days: number
  price: number
  is_active: boolean
}

function toRow(input: MembershipPlanInput) {
  return {
    name: input.name,
    description: input.description || null,
    duration_days: input.duration_days,
    price: input.price,
    is_active: input.is_active,
  }
}

export function useMembershipPlans(businessId: string | undefined, includeArchived = false) {
  return useQuery({
    queryKey: ['membership-plans', businessId, includeArchived],
    enabled: !!businessId,
    queryFn: async (): Promise<MembershipPlan[]> => {
      let query = supabase
        .from('membership_plans')
        .select('*')
        .eq('business_id', businessId!)
        .order('price')
      if (!includeArchived) query = query.is('archived_at', null)
      const { data, error } = await query
      if (error) throw error
      return (data ?? []).map((p) => ({ ...p, price: Number(p.price) })) as MembershipPlan[]
    },
  })
}

export function useCreateMembershipPlan(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: MembershipPlanInput) => {
      const { error } = await supabase
        .from('membership_plans')
        .insert({ business_id: businessId, ...toRow(input) })
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['membership-plans', businessId] }),
  })
}

export function useUpdateMembershipPlan(businessId: string, id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: MembershipPlanInput) => {
      const { error } = await supabase.from('membership_plans').update(toRow(input)).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['membership-plans', businessId] }),
  })
}

export function useSetMembershipPlanArchived(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, archived }: { id: string; archived: boolean }) => {
      const { error } = await supabase
        .from('membership_plans')
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['membership-plans', businessId] }),
  })
}

export function useBulkSetMembershipPlanArchived(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ ids, archived }: { ids: string[]; archived: boolean }) => {
      const { error } = await supabase
        .from('membership_plans')
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .in('id', ids)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['membership-plans', businessId] }),
  })
}

export interface GymMember extends Customer {
  membership: CustomerMembership | null
}

export function useGymMembers(businessId: string | undefined) {
  return useQuery({
    queryKey: ['gym-members', businessId],
    enabled: !!businessId,
    queryFn: async (): Promise<GymMember[]> => {
      const [{ data: customers, error: customersError }, { data: memberships, error: membershipsError }] =
        await Promise.all([
          supabase
            .from('customers')
            .select('*')
            .eq('business_id', businessId!)
            .is('archived_at', null)
            .order('name'),
          supabase
            .from('customer_memberships')
            .select('*')
            .eq('business_id', businessId!)
            .order('ends_on', { ascending: false }),
        ])
      if (customersError) throw customersError
      if (membershipsError) throw membershipsError

      const latestByCustomer = new Map<string, CustomerMembership>()
      for (const m of (memberships ?? []) as CustomerMembership[]) {
        if (!latestByCustomer.has(m.customer_id)) latestByCustomer.set(m.customer_id, m)
      }

      return (customers as Customer[]).map((c) => ({
        ...c,
        membership: latestByCustomer.get(c.id) ?? null,
      }))
    },
  })
}

export function useCustomerMemberships(customerId: string | undefined) {
  return useQuery({
    queryKey: ['customer-memberships', customerId],
    enabled: !!customerId,
    queryFn: async (): Promise<CustomerMembership[]> => {
      const { data, error } = await supabase
        .from('customer_memberships')
        .select('*')
        .eq('customer_id', customerId!)
        .order('ends_on', { ascending: false })
      if (error) throw error
      return (data ?? []) as CustomerMembership[]
    },
  })
}

export function useAssignTrainer(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ membershipId, trainerId }: { membershipId: string; trainerId: string | null }) => {
      const { error } = await supabase
        .from('customer_memberships')
        .update({ trainer_id: trainerId })
        .eq('id', membershipId)
      if (error) throw error
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['gym-members', businessId] })
      void queryClient.invalidateQueries({ queryKey: ['customer-memberships'] })
    },
  })
}

export function useCancelMembership(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('customer_memberships')
        .update({ status: 'cancelled' })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['gym-members', businessId] })
      void queryClient.invalidateQueries({ queryKey: ['customer-memberships'] })
    },
  })
}

