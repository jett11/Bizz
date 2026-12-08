import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { ServiceJob, ServiceJobStatus } from '@/types/database'

export function useServiceJobs(businessId: string | undefined) {
  return useQuery({
    queryKey: ['service-jobs', businessId],
    enabled: !!businessId,
    queryFn: async (): Promise<ServiceJob[]> => {
      const { data, error } = await supabase
        .from('service_jobs')
        .select('*')
        .eq('business_id', businessId!)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []).map((j) => ({
        ...j,
        quoted_amount: j.quoted_amount === null ? null : Number(j.quoted_amount),
      })) as ServiceJob[]
    },
  })
}

export interface ServiceJobInput {
  customer_id: string
  service_id: string | null
  title: string
  description: string
  quoted_amount: number | null
  scheduled_at: string | null
}

export function useCreateServiceJob(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: ServiceJobInput) => {
      const { error } = await supabase.from('service_jobs').insert({
        business_id: businessId,
        customer_id: input.customer_id,
        service_id: input.service_id,
        title: input.title,
        description: input.description || null,
        quoted_amount: input.quoted_amount,
        scheduled_at: input.scheduled_at,
      })
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['service-jobs', businessId] }),
  })
}

export function useUpdateServiceJob(businessId: string, id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: ServiceJobInput) => {
      const { error } = await supabase
        .from('service_jobs')
        .update({
          customer_id: input.customer_id,
          service_id: input.service_id,
          title: input.title,
          description: input.description || null,
          quoted_amount: input.quoted_amount,
          scheduled_at: input.scheduled_at,
        })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['service-jobs', businessId] }),
  })
}

export function useUpdateServiceJobStatus(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: ServiceJobStatus }) => {
      const { error } = await supabase.from('service_jobs').update({ status }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['service-jobs', businessId] }),
  })
}
