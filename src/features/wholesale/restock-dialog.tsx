import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getErrorMessage } from '@/lib/get-error-message'
import { useBusiness } from '@/providers/business-provider'
import { useProducts } from '@/features/products/products-queries'
import type { Supplier } from '@/types/database'
import type { RestockInput } from '@/features/wholesale/wholesale-queries'

const schema = z.object({
  product_id: z.string().min(1, 'Select a product'),
  quantity: z.coerce.number().int().min(1, 'Must be at least 1'),
  cost_price: z.coerce.number().min(0, 'Must be 0 or more'),
  notes: z.string(),
})

type FormInput = z.input<typeof schema>
type FormValues = z.output<typeof schema>

export function RestockDialog({
  open,
  onOpenChange,
  supplier,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  supplier: Supplier | null
  onSubmit: (values: RestockInput) => Promise<unknown>
}) {
  const { currentBusiness } = useBusiness()
  const { data: products } = useProducts(currentBusiness?.id, false)
  const [error, setError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormValues>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (!open) return
    reset({ product_id: '', quantity: 1, cost_price: 0, notes: '' })
    setError(null)
  }, [open, reset])

  async function submit(values: FormValues) {
    setError(null)
    try {
      await onSubmit({ ...values, supplier_id: supplier?.id ?? null })
      onOpenChange(false)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Record delivery{supplier ? ` from ${supplier.name}` : ''}</DialogTitle>
          <DialogDescription>Adds to stock and updates the product's cost price.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label>Product</Label>
            <Select value={watch('product_id')} onValueChange={(v) => setValue('product_id', v)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a product…" />
              </SelectTrigger>
              <SelectContent>
                {(products ?? []).map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} {p.sku ? `(${p.sku})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.product_id && <p className="text-sm text-destructive">{errors.product_id.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="rs-quantity">Quantity received</Label>
              <Input id="rs-quantity" type="number" {...register('quantity')} />
              {errors.quantity && <p className="text-sm text-destructive">{errors.quantity.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="rs-cost">Cost price (per unit)</Label>
              <Input id="rs-cost" type="number" step="0.01" {...register('cost_price')} />
              {errors.cost_price && <p className="text-sm text-destructive">{errors.cost_price.message}</p>}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="rs-notes">Notes</Label>
            <Textarea id="rs-notes" rows={2} {...register('notes')} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : 'Record delivery'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
