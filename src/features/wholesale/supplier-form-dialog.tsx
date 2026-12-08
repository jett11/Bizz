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
import { getErrorMessage } from '@/lib/get-error-message'
import type { Supplier } from '@/types/database'
import type { SupplierInput } from '@/features/wholesale/wholesale-queries'

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  contact_name: z.string(),
  phone: z.string(),
  email: z.string(),
  address: z.string(),
  credit_terms_days: z.coerce.number().int().min(0, 'Must be 0 or more'),
  notes: z.string(),
})

type FormInput = z.input<typeof schema>
type FormValues = z.output<typeof schema>

export function SupplierFormDialog({
  open,
  onOpenChange,
  supplier,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  supplier?: Supplier | null
  onSubmit: (values: SupplierInput) => Promise<unknown>
}) {
  const [error, setError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormValues>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (!open) return
    reset({
      name: supplier?.name ?? '',
      contact_name: supplier?.contact_name ?? '',
      phone: supplier?.phone ?? '',
      email: supplier?.email ?? '',
      address: supplier?.address ?? '',
      credit_terms_days: supplier?.credit_terms_days ?? 0,
      notes: supplier?.notes ?? '',
    })
    setError(null)
  }, [open, supplier, reset])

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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{supplier ? 'Edit supplier' : 'Add supplier'}</DialogTitle>
          <DialogDescription>Who you buy stock from and their payment terms.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="sp-name">Name</Label>
              <Input id="sp-name" {...register('name')} />
              {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="sp-contact">Contact person</Label>
              <Input id="sp-contact" {...register('contact_name')} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="sp-phone">Phone</Label>
              <Input id="sp-phone" {...register('phone')} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sp-email">Email</Label>
              <Input id="sp-email" type="email" {...register('email')} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="sp-address">Address</Label>
            <Input id="sp-address" {...register('address')} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sp-credit">Credit terms (days)</Label>
            <Input id="sp-credit" type="number" {...register('credit_terms_days')} />
            {errors.credit_terms_days && (
              <p className="text-sm text-destructive">{errors.credit_terms_days.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="sp-notes">Notes</Label>
            <Textarea id="sp-notes" rows={2} {...register('notes')} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : supplier ? 'Save changes' : 'Add supplier'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
