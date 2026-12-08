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
import { Checkbox } from '@/components/ui/checkbox'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { getErrorMessage } from '@/lib/get-error-message'
import type { Service } from '@/types/database'
import type { ServiceInput } from '@/features/salon/salon-queries'

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string(),
  duration_minutes: z.coerce.number().int().min(1, 'Must be at least 1 minute'),
  price: z.coerce.number().min(0, 'Must be 0 or more'),
  is_active: z.boolean(),
})

type FormInput = z.input<typeof schema>
type FormValues = z.output<typeof schema>

export function ServiceFormDialog({
  open,
  onOpenChange,
  service,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  service?: Service | null
  onSubmit: (values: ServiceInput) => Promise<unknown>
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
    reset({
      name: service?.name ?? '',
      description: service?.description ?? '',
      duration_minutes: service?.duration_minutes ?? 30,
      price: service?.price ?? 0,
      is_active: service?.is_active ?? true,
    })
    setError(null)
  }, [open, service, reset])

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
          <DialogTitle>{service ? 'Edit service' : 'Add service'}</DialogTitle>
          <DialogDescription>What the service includes, how long it takes, and its price.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="sv-name">Name</Label>
            <Input id="sv-name" placeholder="Haircut, Facial, Manicure…" {...register('name')} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="sv-duration">Duration (minutes)</Label>
              <Input id="sv-duration" type="number" {...register('duration_minutes')} />
              {errors.duration_minutes && (
                <p className="text-sm text-destructive">{errors.duration_minutes.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="sv-price">Price</Label>
              <Input id="sv-price" type="number" step="0.01" {...register('price')} />
              {errors.price && <p className="text-sm text-destructive">{errors.price.message}</p>}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="sv-description">Description</Label>
            <Textarea id="sv-description" rows={2} {...register('description')} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={watch('is_active')}
              onCheckedChange={(v) => setValue('is_active', !!v)}
            />
            Bookable right now
          </label>
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : service ? 'Save changes' : 'Add service'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
