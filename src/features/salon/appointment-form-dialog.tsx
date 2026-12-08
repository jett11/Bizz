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
import { useEmployees } from '@/features/employees/employees-queries'
import { useServices } from '@/features/salon/salon-queries'
import type { AppointmentInput } from '@/features/salon/salon-queries'

const schema = z.object({
  customer_id: z.string().min(1, 'Select a client'),
  service_id: z.string().min(1, 'Select a service'),
  staff_id: z.string(),
  date: z.string().min(1, 'Pick a date'),
  time: z.string().min(1, 'Pick a time'),
  notes: z.string(),
})

type FormInput = z.input<typeof schema>
type FormValues = z.output<typeof schema>

function defaultDateTime() {
  const now = new Date()
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset())
  const iso = now.toISOString()
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) }
}

export function AppointmentFormDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: AppointmentInput) => Promise<unknown>
}) {
  const { currentBusiness } = useBusiness()
  const customerLabel = useCustomerLabel()
  const { data: customers } = useCustomers(currentBusiness?.id, false)
  const { data: services } = useServices(currentBusiness?.id, false)
  const { data: employees } = useEmployees(currentBusiness?.id)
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
    const { date, time } = defaultDateTime()
    reset({ customer_id: '', service_id: '', staff_id: 'none', date, time, notes: '' })
    setError(null)
  }, [open, reset])

  async function submit(values: FormValues) {
    setError(null)
    try {
      const service = (services ?? []).find((s) => s.id === values.service_id)
      await onSubmit({
        customer_id: values.customer_id,
        service_id: values.service_id,
        staff_id: values.staff_id === 'none' ? null : values.staff_id,
        starts_at: new Date(`${values.date}T${values.time}`).toISOString(),
        duration_minutes: service?.duration_minutes ?? 30,
        notes: values.notes,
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
          <DialogTitle>Book appointment</DialogTitle>
          <DialogDescription>Pick a client, service, and time slot.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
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
            <Label>Service</Label>
            <Select value={watch('service_id')} onValueChange={(v) => setValue('service_id', v)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a service…" />
              </SelectTrigger>
              <SelectContent>
                {(services ?? [])
                  .filter((s) => s.is_active)
                  .map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} — {s.duration_minutes} min
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            {errors.service_id && <p className="text-sm text-destructive">{errors.service_id.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>Staff (optional)</Label>
            <Select value={watch('staff_id')} onValueChange={(v) => setValue('staff_id', v)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {(employees ?? []).map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.profile?.full_name ?? e.invited_email ?? 'Unknown'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="ap-date">Date</Label>
              <Input id="ap-date" type="date" {...register('date')} />
              {errors.date && <p className="text-sm text-destructive">{errors.date.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ap-time">Time</Label>
              <Input id="ap-time" type="time" {...register('time')} />
              {errors.time && <p className="text-sm text-destructive">{errors.time.message}</p>}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ap-notes">Notes</Label>
            <Textarea id="ap-notes" rows={2} {...register('notes')} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Booking…' : 'Book appointment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
