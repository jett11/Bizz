import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Product, ProductPriceTier, StockRestock, Supplier } from '@/types/database'

export interface SupplierInput {
  name: string
  contact_name: string
  phone: string
  email: string
  address: string
  credit_terms_days: number
  notes: string
}

function toSupplierRow(input: SupplierInput) {
  return {
    name: input.name,
    contact_name: input.contact_name || null,
    phone: input.phone || null,
    email: input.email || null,
    address: input.address || null,
    credit_terms_days: input.credit_terms_days,
    notes: input.notes || null,
  }
}

export function useSuppliers(businessId: string | undefined, includeArchived = false) {
  return useQuery({
    queryKey: ['suppliers', businessId, includeArchived],
    enabled: !!businessId,
    queryFn: async (): Promise<Supplier[]> => {
      let query = supabase.from('suppliers').select('*').eq('business_id', businessId!).order('name')
      if (!includeArchived) query = query.is('archived_at', null)
      const { data, error } = await query
      if (error) throw error
      return (data ?? []) as Supplier[]
    },
  })
}

export function useCreateSupplier(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: SupplierInput) => {
      const { error } = await supabase.from('suppliers').insert({ business_id: businessId, ...toSupplierRow(input) })
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['suppliers', businessId] }),
  })
}

export function useUpdateSupplier(businessId: string, id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: SupplierInput) => {
      const { error } = await supabase.from('suppliers').update(toSupplierRow(input)).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['suppliers', businessId] }),
  })
}

export function useSetSupplierArchived(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, archived }: { id: string; archived: boolean }) => {
      const { error } = await supabase
        .from('suppliers')
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['suppliers', businessId] }),
  })
}

export function useBulkSetSupplierArchived(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ ids, archived }: { ids: string[]; archived: boolean }) => {
      const { error } = await supabase
        .from('suppliers')
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .in('id', ids)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['suppliers', businessId] }),
  })
}

export function useAllPriceTiers(businessId: string | undefined) {
  return useQuery({
    queryKey: ['price-tiers-all', businessId],
    enabled: !!businessId,
    queryFn: async (): Promise<ProductPriceTier[]> => {
      const { data, error } = await supabase
        .from('product_price_tiers')
        .select('*')
        .eq('business_id', businessId!)
        .order('min_quantity')
      if (error) throw error
      return (data ?? []).map((t) => ({ ...t, unit_price: Number(t.unit_price) })) as ProductPriceTier[]
    },
  })
}

export function getTieredUnitPrice(
  tiers: ProductPriceTier[],
  productId: string,
  quantity: number,
  fallbackPrice: number,
): number {
  const best = tiers
    .filter((t) => t.product_id === productId && t.min_quantity <= quantity)
    .sort((a, b) => b.min_quantity - a.min_quantity)[0]
  return best ? best.unit_price : fallbackPrice
}

export function usePriceTiers(productId: string | undefined) {
  return useQuery({
    queryKey: ['price-tiers', productId],
    enabled: !!productId,
    queryFn: async (): Promise<ProductPriceTier[]> => {
      const { data, error } = await supabase
        .from('product_price_tiers')
        .select('*')
        .eq('product_id', productId!)
        .order('min_quantity')
      if (error) throw error
      return (data ?? []).map((t) => ({ ...t, unit_price: Number(t.unit_price) })) as ProductPriceTier[]
    },
  })
}

export function useSetPriceTiers(businessId: string, productId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (tiers: { min_quantity: number; unit_price: number }[]) => {
      const { error: deleteError } = await supabase
        .from('product_price_tiers')
        .delete()
        .eq('product_id', productId)
      if (deleteError) throw deleteError

      if (tiers.length > 0) {
        const { error: insertError } = await supabase
          .from('product_price_tiers')
          .insert(tiers.map((t) => ({ business_id: businessId, product_id: productId, ...t })))
        if (insertError) throw insertError
      }
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['price-tiers', productId] }),
  })
}

export interface RestockInput {
  product_id: string
  supplier_id: string | null
  quantity: number
  cost_price: number
  notes: string
}

export function useRestockProduct(businessId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: RestockInput) => {
      const { error } = await supabase.rpc('restock_product', {
        p_product_id: input.product_id,
        p_quantity: input.quantity,
        p_cost_price: input.cost_price,
        p_supplier_id: input.supplier_id,
        p_notes: input.notes || null,
      })
      if (error) throw error
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products', businessId] })
      void queryClient.invalidateQueries({ queryKey: ['restocks', businessId] })
    },
  })
}

export function useRestocks(businessId: string | undefined) {
  return useQuery({
    queryKey: ['restocks', businessId],
    enabled: !!businessId,
    queryFn: async (): Promise<
      (StockRestock & { product_name: string; supplier_name: string })[]
    > => {
      const [
        { data: restocks, error: restocksError },
        { data: products, error: productsError },
        { data: suppliers, error: suppliersError },
      ] = await Promise.all([
        supabase
          .from('stock_restocks')
          .select('*')
          .eq('business_id', businessId!)
          .order('created_at', { ascending: false })
          .limit(50),
        supabase.from('products').select('id, name').eq('business_id', businessId!),
        supabase.from('suppliers').select('id, name').eq('business_id', businessId!),
      ])
      if (restocksError) throw restocksError
      if (productsError) throw productsError
      if (suppliersError) throw suppliersError

      const productName = new Map((products as Pick<Product, 'id' | 'name'>[]).map((p) => [p.id, p.name]))
      const supplierName = new Map((suppliers ?? []).map((s) => [s.id as string, s.name as string]))

      return (restocks ?? []).map((r) => ({
        ...r,
        cost_price: Number(r.cost_price),
        total_cost: Number(r.total_cost),
        product_name: productName.get(r.product_id) ?? 'Unknown',
        supplier_name: (r.supplier_id && supplierName.get(r.supplier_id)) || 'No supplier',
      })) as (StockRestock & { product_name: string; supplier_name: string })[]
    },
  })
}
