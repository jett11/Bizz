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
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getErrorMessage } from '@/lib/get-error-message'
import type { PaymentMethod } from '@/types/database'

const schema = z.object({
  amount: z.coerce.number().positive('Enter an amount greater than zero'),
  method: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'other']),
  reference: z.string(),
  notes: z.string(),
})
type FormInput = z.input<typeof schema>
type FormValues = z.output<typeof schema>

const METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  bank_transfer: 'Bank transfer',
  other: 'Other',
}

export function RecordPaymentDialog({
  open,
  onOpenChange,
  remainingAmount,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  remainingAmount: number
  onSubmit: (values: { amount: number; method: PaymentMethod; reference: string; notes: string }) => Promise<unknown>
}) {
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
    reset({ amount: remainingAmount, method: 'cash', reference: '', notes: '' })
    setError(null)
  }, [open, remainingAmount, reset])

  async function submit(values: FormValues) {
    setError(null)
    try {
      await onSubmit(values)
      onOpenChange(false)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record a payment</DialogTitle>
          <DialogDescription>
            Log what was actually collected for this order — this builds the real payment history.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="p-amount">Amount</Label>
              <Input id="p-amount" type="number" step="0.01" {...register('amount')} />
              {errors.amount && <p className="text-sm text-destructive">{errors.amount.message}</p>}
            </div>
            <div className="space-y-2">
              <Label>Method</Label>
              <Select value={watch('method')} onValueChange={(v) => setValue('method', v as PaymentMethod)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.entries(METHOD_LABELS) as [PaymentMethod, string][]).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="p-reference">Reference (optional)</Label>
            <Input id="p-reference" placeholder="UTR, cheque no., txn ID…" {...register('reference')} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="p-notes">Notes (optional)</Label>
            <Input id="p-notes" {...register('notes')} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Recording…' : 'Record payment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
