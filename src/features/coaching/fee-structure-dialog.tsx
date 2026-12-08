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
import { Alert, AlertDescription } from '@/components/ui/alert'
import { getErrorMessage } from '@/lib/get-error-message'
import { useCourseFeeItems, useSetCourseFeeItems, type FeeItemInput } from '@/features/coaching/coaching-queries'
import type { Course } from '@/types/database'

interface FormValues {
  items: FeeItemInput[]
}

export function FeeStructureDialog({
  open,
  onOpenChange,
  course,
  businessId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  course: Course | null
  businessId: string
}) {
  const [error, setError] = useState<string | null>(null)
  const { data: existingItems } = useCourseFeeItems(open ? course?.id : undefined)
  const setItems = useSetCourseFeeItems(businessId, course?.id ?? '')

  const { control, register, handleSubmit, reset } = useForm<FormValues>({ defaultValues: { items: [] } })
  const { fields, append, remove } = useFieldArray({ control, name: 'items' })

  useEffect(() => {
    if (!open) return
    reset({
      items: (existingItems ?? []).map((f) => ({
        label: f.label,
        amount: f.amount,
        due_days_after_start: f.due_days_after_start,
      })),
    })
    setError(null)
  }, [open, existingItems, reset])

  async function submit(values: FormValues) {
    setError(null)
    try {
      await setItems.mutateAsync(values.items)
      toast.success('Fee structure saved')
      onOpenChange(false)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Fee structure{course ? ` — ${course.name}` : ''}</DialogTitle>
          <DialogDescription>
            Break the course fee into separate heads (tuition, transport, material…), each due a number of
            days after a student's start date. Leave empty to keep one flat fee with no schedule.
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
              <p className="py-2 text-sm text-muted-foreground">
                No fee heads yet — this course will stay a single flat fee.
              </p>
            )}
            {fields.length > 0 && (
              <div className="grid grid-cols-[1fr_6rem_6rem_auto] gap-2 text-xs text-muted-foreground">
                <span>Label</span>
                <span>Amount</span>
                <span>Due (days)</span>
                <span />
              </div>
            )}
            {fields.map((field, index) => (
              <div key={field.id} className="grid grid-cols-[1fr_6rem_6rem_auto] items-center gap-2">
                <Input placeholder="e.g. Tuition" {...register(`items.${index}.label`)} />
                <Input type="number" step="0.01" {...register(`items.${index}.amount`, { valueAsNumber: true })} />
                <Input
                  type="number"
                  step="1"
                  {...register(`items.${index}.due_days_after_start`, { valueAsNumber: true })}
                />
                <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ label: '', amount: 0, due_days_after_start: 0 })}
            >
              <Plus className="size-4" /> Add fee head
            </Button>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={setItems.isPending}>
              {setItems.isPending ? 'Saving…' : 'Save fee structure'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

