import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { MoreHorizontal, Plus, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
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
  useConvertLeadToCustomer,
  useCreateLead,
  useDeleteLead,
  useLeads,
  useSetLeadStage,
  useUpdateLead,
  type LeadInput,
} from '@/features/leads/leads-queries'
import { LeadFormDialog } from '@/features/leads/lead-form-dialog'
import type { Lead, LeadStage } from '@/types/database'

const STAGE_TONE: Record<LeadStage, StatusTone> = {
  new: 'neutral',
  contacted: 'info',
  qualified: 'warning',
  won: 'success',
  lost: 'destructive',
}

export function LeadsListPage() {
  const navigate = useNavigate()
  const { currentBusiness, currentRole } = useBusiness()
  const canManage = currentRole === 'owner' || currentRole === 'admin' || currentRole === 'manager'

  const [stageFilter, setStageFilter] = useState<LeadStage | 'all'>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Lead | null>(null)

  const { data: leads, isLoading } = useLeads(currentBusiness?.id)
  const createLead = useCreateLead(currentBusiness?.id ?? '')
  const updateLead = useUpdateLead(currentBusiness?.id ?? '', editing?.id ?? '')
  const setStage = useSetLeadStage(currentBusiness?.id ?? '')
  const convertToCustomer = useConvertLeadToCustomer(currentBusiness?.id ?? '')
  const deleteLead = useDeleteLead(currentBusiness?.id ?? '')

  const rows = useMemo(() => {
    const list = leads ?? []
    if (stageFilter === 'all') return list
    return list.filter((l) => l.stage === stageFilter)
  }, [leads, stageFilter])

  async function handleSubmit(values: LeadInput) {
    if (editing) {
      await updateLead.mutateAsync(values)
      toast.success('Saved')
    } else {
      await createLead.mutateAsync(values)
      toast.success('Lead added')
    }
  }

  function handleConvert(lead: Lead) {
    convertToCustomer.mutate(lead, {
      onSuccess: (customer) => {
        toast.success(`${customer.name} added as a customer`)
        navigate(`/app/customers/${customer.id}`)
      },
      onError: (e) => toast.error(e.message),
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Leads</h1>
          <p className="text-sm text-muted-foreground">Prospects, pipeline stage, and conversion to customers.</p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              setEditing(null)
              setDialogOpen(true)
            }}
          >
            <Plus className="size-4" /> New lead
          </Button>
        )}
      </div>

      <Select value={stageFilter} onValueChange={(v) => setStageFilter(v as typeof stageFilter)}>
        <SelectTrigger className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All stages</SelectItem>
          <SelectItem value="new">New</SelectItem>
          <SelectItem value="contacted">Contacted</SelectItem>
          <SelectItem value="qualified">Qualified</SelectItem>
          <SelectItem value="won">Won</SelectItem>
          <SelectItem value="lost">Lost</SelectItem>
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
              <UserPlus className="size-8 text-muted-foreground/50" />
              No leads here yet.
            </div>
          )}
          {rows.map((lead) => (
            <div
              key={lead.id}
              className="flex items-center justify-between gap-3 border-b border-border-subtle py-3 last:border-0"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-medium">{lead.name}</p>
                  <StatusBadge tone={STAGE_TONE[lead.stage]}>{lead.stage}</StatusBadge>
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {[lead.phone, lead.email, lead.source].filter(Boolean).join(' · ') || 'No contact details'}
                </p>
                <p className="text-xs text-muted-foreground">{format(new Date(lead.created_at), 'd MMM yyyy')}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {lead.stage !== 'won' && lead.stage !== 'lost' && (
                  <Select
                    value={lead.stage}
                    onValueChange={(v) => setStage.mutate({ id: lead.id, stage: v as LeadStage })}
                  >
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="new">New</SelectItem>
                      <SelectItem value="contacted">Contacted</SelectItem>
                      <SelectItem value="qualified">Qualified</SelectItem>
                      <SelectItem value="lost">Lost</SelectItem>
                    </SelectContent>
                  </Select>
                )}
                {canManage && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="size-8">
                        <MoreHorizontal className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {lead.stage !== 'won' && lead.stage !== 'lost' && (
                        <DropdownMenuItem onSelect={() => handleConvert(lead)}>Convert to customer</DropdownMenuItem>
                      )}
                      <DropdownMenuItem
                        onSelect={() => {
                          setEditing(lead)
                          setDialogOpen(true)
                        }}
                      >
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() =>
                          deleteLead.mutate(lead.id, {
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
          ))}
        </CardContent>
      </Card>

      <LeadFormDialog open={dialogOpen} onOpenChange={setDialogOpen} lead={editing} onSubmit={handleSubmit} />
    </div>
  )
}
