import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Order, Quotation, QuotationLineItem, QuotationStatus } from '@/types/database'

function toNumbers(q: Record<string, unknown>): Quotation {
  return {
    ...q,
    subtotal: Number(q.subtotal),
    discount: Number(q.discount),
    tax: Number(q.tax),
    total: Number(q.total),
    items: (q.items as QuotationLineItem[]) ?? [],
  } as Quotation
}

export function useQuotations(businessId: string | undefined) {
  return useQuery({
    queryKey: ['quotations', businessId],
    enabled: !!businessId,
    queryFn: async (): Promise<Quotation[]> => {
      const { data, error } = await supabase
        .from('quotations')
        .select('*')
        .eq('business_id', businessId!)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []).map(toNumbers)
    },
  })
}

export interface QuotationInput {
  customerId: string | null
  title: string
  items: QuotationLineItem[]
  discount: number
  tax: number
  validUntil: string
  notes: string
}

export function useCreateQuotation(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: QuotationInput) => {
      const { error } = await supabase.rpc('create_quotation', {
        p_business_id: businessId,
        p_customer_id: input.customerId,
        p_title: input.title,
        p_items: input.items,
        p_discount: input.discount,
        p_tax: input.tax,
        p_valid_until: input.validUntil || null,
        p_notes: input.notes || null,
      })
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['quotations', businessId] }),
  })
}

export function useSetQuotationStatus(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: QuotationStatus }) => {
      const { error } = await supabase.from('quotations').update({ status }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['quotations', businessId] }),
  })
}

export function useConvertQuotationToOrder(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (quotationId: string): Promise<Order> => {
      const { data, error } = await supabase
        .rpc('convert_quotation_to_order', { p_quotation_id: quotationId })
        .single()
      if (error) throw error
      return data as Order
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['quotations', businessId] })
      void queryClient.invalidateQueries({ queryKey: ['orders', businessId] })
    },
  })
}

export function useDeleteQuotation(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('quotations').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['quotations', businessId] }),
  })
}
