import { useMemo, useState } from 'react'
import { format, isPast } from 'date-fns'
import { ListChecks, MoreHorizontal, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge'
import { useBusiness } from '@/providers/business-provider'
import {
  useCreateTask,
  useDeleteTask,
  useSetTaskStatus,
  useTasks,
  useUpdateTask,
  type TaskInput,
  type TaskRow,
} from '@/features/tasks/tasks-queries'
import { TaskFormDialog } from '@/features/tasks/task-form-dialog'
import type { TaskStatus } from '@/types/database'

const STATUS_TONE: Record<TaskStatus, StatusTone> = {
  open: 'neutral',
  in_progress: 'info',
  done: 'success',
  cancelled: 'destructive',
}

const PRIORITY_TONE: Record<string, StatusTone> = {
  high: 'destructive',
  medium: 'warning',
  low: 'neutral',
}

export function TasksListPage() {
  const { currentBusiness, currentRole } = useBusiness()
  const canManage = currentRole === 'owner' || currentRole === 'admin' || currentRole === 'manager'

  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<TaskRow | null>(null)

  const { data: tasks, isLoading } = useTasks(currentBusiness?.id)
  const createTask = useCreateTask(currentBusiness?.id ?? '')
  const updateTask = useUpdateTask(currentBusiness?.id ?? '', editing?.id ?? '')
  const setStatus = useSetTaskStatus(currentBusiness?.id ?? '')
  const deleteTask = useDeleteTask(currentBusiness?.id ?? '')

  const rows = useMemo(() => {
    const list = tasks ?? []
    if (statusFilter === 'all') return list
    return list.filter((t) => t.status === statusFilter)
  }, [tasks, statusFilter])

  async function handleSubmit(values: TaskInput) {
    if (editing) {
      await updateTask.mutateAsync(values)
      toast.success('Saved')
    } else {
      await createTask.mutateAsync(values)
      toast.success('Task created')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
          <p className="text-sm text-muted-foreground">Assignments, approvals and follow-ups.</p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              setEditing(null)
              setDialogOpen(true)
            }}
          >
            <Plus className="size-4" /> New task
          </Button>
        )}
      </div>

      <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
        <SelectTrigger className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All tasks</SelectItem>
          <SelectItem value="open">Open</SelectItem>
          <SelectItem value="in_progress">In progress</SelectItem>
          <SelectItem value="done">Done</SelectItem>
          <SelectItem value="cancelled">Cancelled</SelectItem>
        </SelectContent>
      </Select>

      <Card>
        <CardContent className="space-y-2 pt-6">
          {isLoading && (
            <>
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </>
          )}
          {!isLoading && rows.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-8 text-sm text-muted-foreground">
              <ListChecks className="size-8 text-muted-foreground/50" />
              No tasks here yet.
            </div>
          )}
          {rows.map((task) => {
            const overdue =
              task.due_date && task.status !== 'done' && task.status !== 'cancelled' && isPast(new Date(task.due_date))
            return (
              <div
                key={task.id}
                className="flex items-center justify-between gap-3 border-b border-border-subtle py-3 last:border-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-medium">{task.title}</p>
                    <StatusBadge tone={STATUS_TONE[task.status]}>{task.status.replace('_', ' ')}</StatusBadge>
                    <StatusBadge tone={PRIORITY_TONE[task.priority] ?? 'neutral'}>{task.priority}</StatusBadge>
                    {overdue && <StatusBadge tone="destructive">overdue</StatusBadge>}
                  </div>
                  {task.description && (
                    <p className="truncate text-xs text-muted-foreground">{task.description}</p>
                  )}
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {task.due_date ? format(new Date(task.due_date), 'd MMM yyyy') : 'No due date'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {task.assignee && (
                    <Avatar className="size-7">
                      <AvatarFallback className="bg-accent text-xs text-accent-foreground">
                        {(task.assignee.full_name ?? task.assignee.email).slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  )}
                  <Select
                    value={task.status}
                    onValueChange={(v) =>
                      setStatus.mutate(
                        { id: task.id, status: v as TaskStatus },
                        { onError: (e) => toast.error(e.message) },
                      )
                    }
                  >
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="open">Open</SelectItem>
                      <SelectItem value="in_progress">In progress</SelectItem>
                      <SelectItem value="done">Done</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                  {canManage && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-8">
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() => {
                            setEditing(task)
                            setDialogOpen(true)
                          }}
                        >
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() =>
                            deleteTask.mutate(task.id, {
                              onSuccess: () => toast.success('Deleted'),
                              onError: (e) => toast.error(e.message),
                            })
                          }
                        >
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      <TaskFormDialog open={dialogOpen} onOpenChange={setDialogOpen} task={editing} onSubmit={handleSubmit} />
    </div>
  )
}
