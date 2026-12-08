import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useFieldArray, useForm } from 'react-hook-form'
import { z } from 'zod'
import { Plus, Trash2 } from 'lucide-react'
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
import { useCustomers } from '@/features/customers/customers-queries'
import type { QuotationInput } from '@/features/quotations/quotations-queries'

const itemSchema = z.object({
  description: z.string().min(1, 'Required'),
  quantity: z.coerce.number().positive(),
  unit_price: z.coerce.number().min(0),
})
const schema = z.object({
  customerId: z.string(),
  title: z.string(),
  items: z.array(itemSchema).min(1, 'Add at least one line item'),
  discount: z.coerce.number().min(0),
  tax: z.coerce.number().min(0),
  validUntil: z.string(),
  notes: z.string(),
})
type FormInput = z.input<typeof schema>
type FormValues = z.output<typeof schema>

function formatMoney(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function QuotationFormDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: QuotationInput) => Promise<unknown>
}) {
  const { currentBusiness } = useBusiness()
  const { data: customers } = useCustomers(currentBusiness?.id, false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      customerId: '',
      title: '',
      items: [{ description: '', quantity: 1, unit_price: 0 }],
      discount: 0,
      tax: 0,
      validUntil: '',
      notes: '',
    },
  })
  const { fields, append, remove } = useFieldArray({ control, name: 'items' })

  useEffect(() => {
    if (!open) return
    reset({
      customerId: '',
      title: '',
      items: [{ description: '', quantity: 1, unit_price: 0 }],
      discount: 0,
      tax: 0,
      validUntil: '',
      notes: '',
    })
    setError(null)
  }, [open, reset])

  const items = watch('items')
  const subtotal = (items ?? []).reduce((s, i) => s + (Number(i.quantity) || 0) * (Number(i.unit_price) || 0), 0)
  const discount = Number(watch('discount')) || 0
  const tax = Number(watch('tax')) || 0
  const total = subtotal - discount + tax

  async function submit(values: FormValues) {
    setError(null)
    try {
      await onSubmit({
        customerId: values.customerId || null,
        title: values.title,
        items: values.items,
        discount: values.discount,
        tax: values.tax,
        validUntil: values.validUntil,
        notes: values.notes,
      })
      onOpenChange(false)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>New quotation</DialogTitle>
          <DialogDescription>Quote a price before the customer commits — convert it to an order once accepted.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Customer (optional)</Label>
              <Select value={watch('customerId') || 'none'} onValueChange={(v) => setValue('customerId', v === 'none' ? '' : v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No customer</SelectItem>
                  {(customers ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="q-title">Title (optional)</Label>
              <Input id="q-title" placeholder="e.g. Office relocation job" {...register('title')} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Line items</Label>
            <div className="space-y-2">
              {fields.map((field, index) => (
                <div key={field.id} className="flex items-start gap-2">
                  <Input placeholder="Description" className="flex-1" {...register(`items.${index}.description`)} />
                  <Input type="number" step="1" placeholder="Qty" className="w-20" {...register(`items.${index}.quantity`)} />
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="Unit price"
                    className="w-28"
                    {...register(`items.${index}.unit_price`)}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="shrink-0"
                    disabled={fields.length <= 1}
                    onClick={() => remove(index)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>
            {errors.items && <p className="text-sm text-destructive">{errors.items.message as string}</p>}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ description: '', quantity: 1, unit_price: 0 })}
            >
              <Plus className="size-4" /> Add line
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="q-discount">Discount</Label>
              <Input id="q-discount" type="number" step="0.01" {...register('discount')} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="q-tax">Tax</Label>
              <Input id="q-tax" type="number" step="0.01" {...register('tax')} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="q-valid">Valid until (optional)</Label>
            <Input id="q-valid" type="date" {...register('validUntil')} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="q-notes">Notes (optional)</Label>
            <Textarea id="q-notes" rows={2} {...register('notes')} />
          </div>

          <div className="space-y-1 border-t border-border pt-3 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>{formatMoney(subtotal)}</span>
            </div>
            <div className="flex justify-between text-base font-semibold text-foreground">
              <span>Total</span>
              <span>{formatMoney(total)}</span>
            </div>
          </div>

          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creating…' : 'Create quotation'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
