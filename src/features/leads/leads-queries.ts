import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Lead, LeadStage } from '@/types/database'

export interface LeadInput {
  name: string
  phone: string
  email: string
  source: string
  notes: string
}

function toRow(input: LeadInput) {
  return {
    name: input.name,
    phone: input.phone || null,
    email: input.email || null,
    source: input.source || null,
    notes: input.notes || null,
  }
}

export function useLeads(businessId: string | undefined) {
  return useQuery({
    queryKey: ['leads', businessId],
    enabled: !!businessId,
    queryFn: async (): Promise<Lead[]> => {
      const { data, error } = await supabase
        .from('leads')
        .select('*')
        .eq('business_id', businessId!)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as Lead[]
    },
  })
}

export function useCreateLead(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: LeadInput) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      const { error } = await supabase
        .from('leads')
        .insert({ business_id: businessId, created_by: user?.id ?? null, ...toRow(input) })
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['leads', businessId] }),
  })
}

export function useUpdateLead(businessId: string, id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: LeadInput) => {
      const { error } = await supabase.from('leads').update(toRow(input)).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['leads', businessId] }),
  })
}

export function useSetLeadStage(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, stage }: { id: string; stage: LeadStage }) => {
      const { error } = await supabase.from('leads').update({ stage }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['leads', businessId] }),
  })
}

export function useDeleteLead(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('leads').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['leads', businessId] }),
  })
}

export function useConvertLeadToCustomer(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (lead: Lead) => {
      const { data: customer, error: customerError } = await supabase
        .from('customers')
        .insert({
          business_id: businessId,
          name: lead.name,
          phone: lead.phone,
          email: lead.email,
          notes: lead.notes,
          tags: ['from-lead'],
        })
        .select()
        .single()
      if (customerError) throw customerError

      const { error: leadError } = await supabase
        .from('leads')
        .update({ stage: 'won', converted_customer_id: customer.id })
        .eq('id', lead.id)
      if (leadError) throw leadError

      return customer
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leads', businessId] })
      void queryClient.invalidateQueries({ queryKey: ['customers', businessId] })
    },
  })
}
