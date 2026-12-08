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
import type { MembershipPlan } from '@/types/database'
import type { MembershipPlanInput } from '@/features/gym/gym-queries'

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string(),
  duration_days: z.coerce.number().int().min(1, 'Must be at least 1 day'),
  price: z.coerce.number().min(0, 'Must be 0 or more'),
  is_active: z.boolean(),
})

type FormInput = z.input<typeof schema>
type FormValues = z.output<typeof schema>

export function MembershipPlanFormDialog({
  open,
  onOpenChange,
  plan,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  plan?: MembershipPlan | null
  onSubmit: (values: MembershipPlanInput) => Promise<unknown>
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
      name: plan?.name ?? '',
      description: plan?.description ?? '',
      duration_days: plan?.duration_days ?? 30,
      price: plan?.price ?? 0,
      is_active: plan?.is_active ?? true,
    })
    setError(null)
  }, [open, plan, reset])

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
          <DialogTitle>{plan ? 'Edit plan' : 'Add membership plan'}</DialogTitle>
          <DialogDescription>What the plan includes, how long it lasts, and its price.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="mp-name">Name</Label>
            <Input id="mp-name" placeholder="Monthly, Quarterly, Annual…" {...register('name')} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="mp-duration">Duration (days)</Label>
              <Input id="mp-duration" type="number" {...register('duration_days')} />
              {errors.duration_days && (
                <p className="text-sm text-destructive">{errors.duration_days.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="mp-price">Price</Label>
              <Input id="mp-price" type="number" step="0.01" {...register('price')} />
              {errors.price && <p className="text-sm text-destructive">{errors.price.message}</p>}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="mp-description">Description</Label>
            <Textarea id="mp-description" rows={2} {...register('description')} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={watch('is_active')}
              onCheckedChange={(v) => setValue('is_active', !!v)}
            />
            Offered to new/renewing members right now
          </label>
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : plan ? 'Save changes' : 'Add plan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
