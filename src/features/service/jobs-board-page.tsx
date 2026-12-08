import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { MoreHorizontal, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { useBusiness } from '@/providers/business-provider'
import { useCustomers } from '@/features/customers/customers-queries'
import { useServices } from '@/features/salon/salon-queries'
import {
  useCreateServiceJob,
  useServiceJobs,
  useUpdateServiceJob,
  useUpdateServiceJobStatus,
  type ServiceJobInput,
} from '@/features/service/service-queries'
import { ServiceJobFormDialog } from '@/features/service/service-job-form-dialog'
import type { ServiceJob, ServiceJobStatus } from '@/types/database'

function formatMoney(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 0 })}`
}

const JOB_COLUMNS: { status: ServiceJobStatus; label: string; next: ServiceJobStatus | null }[] = [
  { status: 'enquiry', label: 'Enquiry', next: 'quoted' },
  { status: 'quoted', label: 'Quoted', next: 'scheduled' },
  { status: 'scheduled', label: 'Scheduled', next: 'in_progress' },
  { status: 'in_progress', label: 'In Progress', next: 'completed' },
  { status: 'completed', label: 'Completed', next: null },
]

export function JobsBoardPage() {
  const { currentBusiness } = useBusiness()
  const navigate = useNavigate()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<ServiceJob | null>(null)

  const { data: jobs, isLoading } = useServiceJobs(currentBusiness?.id)
  const { data: customers } = useCustomers(currentBusiness?.id, false)
  const { data: services } = useServices(currentBusiness?.id, true)
  const createJob = useCreateServiceJob(currentBusiness?.id ?? '')
  const updateJob = useUpdateServiceJob(currentBusiness?.id ?? '', editing?.id ?? '')
  const updateStatus = useUpdateServiceJobStatus(currentBusiness?.id ?? '')

  const customerName = useMemo(() => new Map((customers ?? []).map((c) => [c.id, c.name])), [customers])
  const serviceName = useMemo(() => new Map((services ?? []).map((s) => [s.id, s.name])), [services])

  const visibleJobs = (jobs ?? []).filter((j) => j.status !== 'cancelled')
  const cancelledCount = (jobs ?? []).length - visibleJobs.length

  async function handleCreate(values: ServiceJobInput) {
    await createJob.mutateAsync(values)
    toast.success('Enquiry logged')
  }

  async function handleUpdate(values: ServiceJobInput) {
    await updateJob.mutateAsync(values)
    toast.success('Saved')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Job Management</h1>
          <p className="text-sm text-muted-foreground">
            {visibleJobs.length} jobs{cancelledCount > 0 && ` · ${cancelledCount} cancelled`}
          </p>
        </div>
        <Button
          onClick={() => {
            setEditing(null)
            setDialogOpen(true)
          }}
        >
          <Plus className="size-4" /> New enquiry
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {JOB_COLUMNS.map((col) => {
            const columnJobs = visibleJobs.filter((j) => j.status === col.status)
            return (
              <div key={col.status} className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {col.label} ({columnJobs.length})
                </p>
                <div className="space-y-2">
                  {columnJobs.map((job) => (
                    <Card key={job.id}>
                      <CardContent className="space-y-2 pt-4">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium">{job.title}</p>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="-mt-1 size-6 shrink-0">
                                <MoreHorizontal className="size-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onSelect={() => {
                                  setEditing(job)
                                  setDialogOpen(true)
                                }}
                              >
                                Edit
                              </DropdownMenuItem>
                              {job.service_id && (
                                <DropdownMenuItem
                                  onSelect={() =>
                                    navigate(
                                      `/app/sales/new?customerId=${job.customer_id}&serviceId=${job.service_id}`,
                                    )
                                  }
                                >
                                  Bill this job
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem
                                onSelect={() => updateStatus.mutate({ id: job.id, status: 'cancelled' })}
                              >
                                Cancel
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {customerName.get(job.customer_id) ?? 'Unknown'}
                          {job.service_id && ` · ${serviceName.get(job.service_id) ?? ''}`}
                        </p>
                        {(job.quoted_amount != null || job.scheduled_at) && (
                          <p className="text-xs text-muted-foreground">
                            {job.quoted_amount != null && formatMoney(job.quoted_amount)}
                            {job.quoted_amount != null && job.scheduled_at && ' · '}
                            {job.scheduled_at && format(new Date(job.scheduled_at), 'd MMM, h:mm a')}
                          </p>
                        )}
                        {col.next && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full"
                            onClick={() =>
                              updateStatus.mutate(
                                { id: job.id, status: col.next! },
                                {
                                  onSuccess: () => toast.success('Job advanced'),
                                  onError: (e) => toast.error(e.message),
                                },
                              )
                            }
                          >
                            Move to {JOB_COLUMNS.find((c) => c.status === col.next)?.label}
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                  {columnJobs.length === 0 && (
                    <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                      Nothing here
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <ServiceJobFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        job={editing}
        onSubmit={editing ? handleUpdate : handleCreate}
      />
    </div>
  )
}
