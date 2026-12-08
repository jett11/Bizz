import { format } from 'date-fns'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { WhatsAppButton } from '@/components/payments/whatsapp-button'
import { useAssignTrainer, useCustomerMemberships } from '@/features/gym/gym-queries'
import { useEnrollmentFees, useMarkFeePaid, useStudentEnrollments } from '@/features/coaching/coaching-queries'
import { useEmployees } from '@/features/employees/employees-queries'
import { useBusiness } from '@/providers/business-provider'
import { getSubscriptionState } from '@/lib/subscription-status'
import type { BusinessType, Customer, CustomerMembership, StudentEnrollment } from '@/types/database'

function formatMoney(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function MembershipRenewalCard({
  customer,
  businessType,
}: {
  customer: Customer
  businessType: BusinessType
}) {
  if (businessType === 'gym') return <GymMembershipCard customer={customer} />
  if (businessType === 'coaching') return <CoachingEnrollmentCard customer={customer} />
  return null
}

function GymMembershipCard({ customer }: { customer: Customer }) {
  const { currentBusiness, currentRole } = useBusiness()
  const canManage = currentRole === 'owner' || currentRole === 'admin' || currentRole === 'manager'
  const { data } = useCustomerMemberships(customer.id)
  const { data: employees } = useEmployees(currentBusiness?.id)
  const assignTrainer = useAssignTrainer(currentBusiness?.id ?? '')
  const membership = data?.[0] ?? null
  const trainers = (employees ?? []).filter((e) => e.status === 'active' && e.profile)

  return (
    <RenewalCard title="Membership" customer={customer} subscription={membership} planLabel={membership?.plan_name}>
      {membership && canManage && trainers.length > 0 && (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Assigned trainer</Label>
          <Select
            value={membership.trainer_id ?? 'none'}
            onValueChange={(v) =>
              assignTrainer.mutate({ membershipId: membership.id, trainerId: v === 'none' ? null : v })
            }
          >
            <SelectTrigger className="h-8 text-sm">
              <SelectValue placeholder="Unassigned" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Unassigned</SelectItem>
              {trainers.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.profile?.full_name ?? t.profile?.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </RenewalCard>
  )
}

function CoachingEnrollmentCard({ customer }: { customer: Customer }) {
  const { currentBusiness, currentRole } = useBusiness()
  const canManage = currentRole === 'owner' || currentRole === 'admin' || currentRole === 'manager'
  const { data } = useStudentEnrollments(customer.id)
  const enrollment = data?.[0] ?? null
  const { data: fees } = useEnrollmentFees(enrollment?.id)
  const markFeePaid = useMarkFeePaid(currentBusiness?.id ?? '')

  return (
    <RenewalCard title="Enrollment" customer={customer} subscription={enrollment} planLabel={enrollment?.course_name}>
      {fees && fees.length > 0 && (
        <div className="space-y-1.5 border-t border-border pt-3">
          <Label className="text-xs text-muted-foreground">Fee schedule</Label>
          {fees.map((fee) => (
            <div key={fee.id} className="flex items-center justify-between text-sm">
              <div>
                <p>{fee.label}</p>
                <p className="text-xs text-muted-foreground">
                  Due {format(new Date(fee.due_date), 'd MMM yyyy')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-medium">{formatMoney(fee.amount)}</span>
                {canManage ? (
                  <Button
                    size="sm"
                    variant={fee.status === 'paid' ? 'secondary' : 'outline'}
                    className="h-7 text-xs"
                    onClick={() => markFeePaid.mutate({ id: fee.id, paid: fee.status !== 'paid' })}
                  >
                    {fee.status === 'paid' ? 'Paid' : 'Mark paid'}
                  </Button>
                ) : (
                  <Badge variant={fee.status === 'paid' ? 'secondary' : 'destructive'}>{fee.status}</Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </RenewalCard>
  )
}

function RenewalCard({
  title,
  customer,
  subscription,
  planLabel,
  children,
}: {
  title: string
  customer: Customer
  subscription: (CustomerMembership | StudentEnrollment) | null
  planLabel: string | undefined
  children?: React.ReactNode
}) {
  if (!subscription) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{title}</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">No {title.toLowerCase()} yet.</CardContent>
      </Card>
    )
  }

  const state = getSubscriptionState(subscription)
  const daysLeft = Math.ceil((new Date(subscription.ends_on).getTime() - Date.now()) / 86_400_000)
  const showReminder = state === 'expired' || (state === 'active' && daysLeft <= 7)
  const endsOnLabel = format(new Date(subscription.ends_on), 'd MMM yyyy')

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">{planLabel}</p>
            <p className="text-xs text-muted-foreground">
              {state === 'active' ? `Valid until ${endsOnLabel}` : `Expired ${endsOnLabel}`}
            </p>
          </div>
          <Badge variant={state === 'expired' || state === 'cancelled' ? 'destructive' : 'secondary'}>
            {state === 'active' && daysLeft <= 7 ? `${daysLeft}d left` : state}
          </Badge>
        </div>
        {showReminder && (
          <WhatsAppButton
            phone={customer.phone}
            label="Send renewal reminder"
            size="sm"
            variant="outline"
            message={`Hi ${customer.name}, your ${title.toLowerCase()} ${
              state === 'expired' ? 'has expired' : `expires on ${endsOnLabel}`
            }. Renew soon to keep your access active!`}
          />
        )}
        {children}
      </CardContent>
    </Card>
  )
}
