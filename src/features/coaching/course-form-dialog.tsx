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
import type { Course } from '@/types/database'
import type { CourseInput } from '@/features/coaching/coaching-queries'

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string(),
  batch_name: z.string(),
  duration_days: z.coerce.number().int().min(1, 'Must be at least 1 day'),
  price: z.coerce.number().min(0, 'Must be 0 or more'),
  is_active: z.boolean(),
})

type FormInput = z.input<typeof schema>
type FormValues = z.output<typeof schema>

export function CourseFormDialog({
  open,
  onOpenChange,
  course,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  course?: Course | null
  onSubmit: (values: CourseInput) => Promise<unknown>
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
      name: course?.name ?? '',
      description: course?.description ?? '',
      batch_name: course?.batch_name ?? '',
      duration_days: course?.duration_days ?? 30,
      price: course?.price ?? 0,
      is_active: course?.is_active ?? true,
    })
    setError(null)
  }, [open, course, reset])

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
          <DialogTitle>{course ? 'Edit course' : 'Add course'}</DialogTitle>
          <DialogDescription>What the course covers, how long it runs, and its fee.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cr-name">Name</Label>
              <Input id="cr-name" placeholder="Spoken English, JEE Foundation…" {...register('name')} />
              {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="cr-batch">Batch</Label>
              <Input id="cr-batch" placeholder="Morning, Evening, Weekend…" {...register('batch_name')} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cr-duration">Duration (days)</Label>
              <Input id="cr-duration" type="number" {...register('duration_days')} />
              {errors.duration_days && (
                <p className="text-sm text-destructive">{errors.duration_days.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="cr-price">Fee</Label>
              <Input id="cr-price" type="number" step="0.01" {...register('price')} />
              {errors.price && <p className="text-sm text-destructive">{errors.price.message}</p>}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="cr-description">Description</Label>
            <Textarea id="cr-description" rows={2} {...register('description')} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={watch('is_active')}
              onCheckedChange={(v) => setValue('is_active', !!v)}
            />
            Open for new/renewing enrollments right now
          </label>
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : course ? 'Save changes' : 'Add course'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
