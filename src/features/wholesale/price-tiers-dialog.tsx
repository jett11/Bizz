import { useEffect, useState } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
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
import { Alert, AlertDescription } from '@/components/ui/alert'
import { getErrorMessage } from '@/lib/get-error-message'
import { usePriceTiers, useSetPriceTiers } from '@/features/wholesale/wholesale-queries'
import type { Product } from '@/types/database'

interface TierFormValues {
  tiers: { min_quantity: number; unit_price: number }[]
}

export function PriceTiersDialog({
  open,
  onOpenChange,
  product,
  businessId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: Product | null
  businessId: string
}) {
  const [error, setError] = useState<string | null>(null)
  const { data: existingTiers } = usePriceTiers(open ? product?.id : undefined)
  const setTiers = useSetPriceTiers(businessId, product?.id ?? '')

  const { control, register, handleSubmit, reset } = useForm<TierFormValues>({
    defaultValues: { tiers: [] },
  })
  const { fields, append, remove } = useFieldArray({ control, name: 'tiers' })

  useEffect(() => {
    if (!open) return
    reset({
      tiers: (existingTiers ?? []).map((t) => ({ min_quantity: t.min_quantity, unit_price: t.unit_price })),
    })
    setError(null)
  }, [open, existingTiers, reset])

  async function submit(values: TierFormValues) {
    setError(null)
    try {
      await setTiers.mutateAsync(values.tiers)
      toast.success('Pricing tiers saved')
      onOpenChange(false)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Pricing tiers{product ? ` — ${product.name}` : ''}</DialogTitle>
          <DialogDescription>
            Buy at least this many units to unlock this per-unit price. Orders below the lowest tier use
            the regular selling price.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            {fields.length === 0 && (
              <p className="py-2 text-sm text-muted-foreground">No tiers yet — using the regular selling price.</p>
            )}
            {fields.map((field, index) => (
              <div key={field.id} className="flex items-end gap-2">
                <div className="flex-1 space-y-1">
                  {index === 0 && <Label className="text-xs">Min quantity</Label>}
                  <Input type="number" {...register(`tiers.${index}.min_quantity`, { valueAsNumber: true })} />
                </div>
                <div className="flex-1 space-y-1">
                  {index === 0 && <Label className="text-xs">Unit price</Label>}
                  <Input
                    type="number"
                    step="0.01"
                    {...register(`tiers.${index}.unit_price`, { valueAsNumber: true })}
                  />
                </div>
                <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ min_quantity: 1, unit_price: product?.selling_price ?? 0 })}
            >
              <Plus className="size-4" /> Add tier
            </Button>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={setTiers.isPending}>
              {setTiers.isPending ? 'Saving…' : 'Save tiers'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
