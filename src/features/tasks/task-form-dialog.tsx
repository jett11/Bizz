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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getErrorMessage } from '@/lib/get-error-message'
import { useBusiness } from '@/providers/business-provider'
import { useEmployees } from '@/features/employees/employees-queries'
import type { TaskRow, TaskInput } from '@/features/tasks/tasks-queries'
import type { TaskPriority } from '@/types/database'

const schema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string(),
  assignee_id: z.string(),
  due_date: z.string(),
  priority: z.enum(['low', 'medium', 'high']),
})
type FormValues = z.infer<typeof schema>

export function TaskFormDialog({
  open,
  onOpenChange,
  task,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  task?: TaskRow | null
  onSubmit: (values: TaskInput) => Promise<unknown>
}) {
  const { currentBusiness } = useBusiness()
  const { data: employees } = useEmployees(currentBusiness?.id)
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
    reset({
      title: task?.title ?? '',
      description: task?.description ?? '',
      assignee_id: task?.assignee_id ?? '',
      due_date: task?.due_date ?? '',
      priority: task?.priority ?? 'medium',
    })
    setError(null)
  }, [open, task, reset])

  async function submit(values: FormValues) {
    setError(null)
    try {
      await onSubmit({ ...values, assignee_id: values.assignee_id || null })
      onOpenChange(false)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const assignableMembers = (employees ?? []).filter((e) => e.status === 'active' && e.profile)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{task ? 'Edit task' : 'New task'}</DialogTitle>
          <DialogDescription>
            {task ? 'Update this task.' : 'Assign work, set a due date, and track it through to done.'}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="t-title">Title</Label>
            <Input id="t-title" {...register('title')} />
            {errors.title && <p className="text-sm text-destructive">{errors.title.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="t-description">Description (optional)</Label>
            <Textarea id="t-description" rows={2} {...register('description')} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Assignee</Label>
              <Select value={watch('assignee_id') || 'unassigned'} onValueChange={(v) => setValue('assignee_id', v === 'unassigned' ? '' : v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {assignableMembers.map((m) => (
                    <SelectItem key={m.user_id!} value={m.user_id!}>
                      {m.profile?.full_name ?? m.profile?.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={watch('priority')} onValueChange={(v) => setValue('priority', v as TaskPriority)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="t-due">Due date (optional)</Label>
            <Input id="t-due" type="date" {...register('due_date')} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : task ? 'Save changes' : 'Create task'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
