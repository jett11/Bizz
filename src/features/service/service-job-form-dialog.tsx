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
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getErrorMessage } from '@/lib/get-error-message'
import { useBusiness } from '@/providers/business-provider'
import { useCustomers } from '@/features/customers/customers-queries'
import { useCustomerLabel } from '@/features/customers/use-customer-label'
import { useServices } from '@/features/salon/salon-queries'
import type { ServiceJobInput } from '@/features/service/service-queries'
import type { ServiceJob } from '@/types/database'

const schema = z.object({
  customer_id: z.string().min(1, 'Select a customer'),
  service_id: z.string(),
  title: z.string().min(1, 'Title is required'),
  description: z.string(),
  quoted_amount: z.string(),
  scheduled_date: z.string(),
  scheduled_time: z.string(),
})

type FormValues = z.infer<typeof schema>

export function ServiceJobFormDialog({
  open,
  onOpenChange,
  job,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  job?: ServiceJob | null
  onSubmit: (values: ServiceJobInput) => Promise<unknown>
}) {
  const { currentBusiness } = useBusiness()
  const customerLabel = useCustomerLabel()
  const { data: customers } = useCustomers(currentBusiness?.id, false)
  const { data: services } = useServices(currentBusiness?.id, false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (!open) return
    const scheduled = job?.scheduled_at ? new Date(job.scheduled_at) : null
    reset({
      customer_id: job?.customer_id ?? '',
      service_id: job?.service_id ?? 'none',
      title: job?.title ?? '',
      description: job?.description ?? '',
      quoted_amount: job?.quoted_amount != null ? String(job.quoted_amount) : '',
      scheduled_date: scheduled ? scheduled.toISOString().slice(0, 10) : '',
      scheduled_time: scheduled ? scheduled.toISOString().slice(11, 16) : '',
    })
    setError(null)
  }, [open, job, reset])

  async function submit(values: FormValues) {
    setError(null)
    try {
      const scheduledAt =
        values.scheduled_date && values.scheduled_time
          ? new Date(`${values.scheduled_date}T${values.scheduled_time}`).toISOString()
          : null
      await onSubmit({
        customer_id: values.customer_id,
        service_id: values.service_id === 'none' ? null : values.service_id,
        title: values.title,
        description: values.description,
        quoted_amount: values.quoted_amount.trim() === '' ? null : Number(values.quoted_amount),
        scheduled_at: scheduledAt,
      })
      onOpenChange(false)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{job ? 'Edit job' : 'New enquiry'}</DialogTitle>
          <DialogDescription>
            {job ? 'Update the details of this job.' : 'Log a new enquiry — you can quote and schedule it later.'}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="sj-title">Title</Label>
            <Input id="sj-title" placeholder="AC not cooling, Leaking tap…" {...register('title')} />
            {errors.title && <p className="text-sm text-destructive">{errors.title.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>{customerLabel.replace(/s$/, '')}</Label>
            <Select value={watch('customer_id')} onValueChange={(v) => setValue('customer_id', v)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={`Select a ${customerLabel.replace(/s$/, '').toLowerCase()}…`} />
              </SelectTrigger>
              <SelectContent>
                {(customers ?? []).map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.customer_id && <p className="text-sm text-destructive">{errors.customer_id.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>Service (optional)</Label>
            <Select value={watch('service_id')} onValueChange={(v) => setValue('service_id', v)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Not yet decided</SelectItem>
                {(services ?? [])
                  .filter((s) => s.is_active)
                  .map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-1 space-y-2">
              <Label htmlFor="sj-amount">Quoted amount</Label>
              <Input id="sj-amount" type="number" step="0.01" {...register('quoted_amount')} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sj-date">Scheduled date</Label>
              <Input id="sj-date" type="date" {...register('scheduled_date')} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sj-time">Scheduled time</Label>
              <Input id="sj-time" type="time" {...register('scheduled_time')} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="sj-description">Description</Label>
            <Textarea id="sj-description" rows={2} {...register('description')} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : job ? 'Save changes' : 'Log enquiry'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
