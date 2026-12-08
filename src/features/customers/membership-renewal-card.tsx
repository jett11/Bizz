import { format } from 'date-fns'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { WhatsAppButton } from '@/components/payments/whatsapp-button'
import { useCustomerMemberships } from '@/features/gym/gym-queries'
import { useStudentEnrollments } from '@/features/coaching/coaching-queries'
import { getSubscriptionState } from '@/lib/subscription-status'
import type { BusinessType, Customer, CustomerMembership, StudentEnrollment } from '@/types/database'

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
  const { data } = useCustomerMemberships(customer.id)
  return (
    <RenewalCard title="Membership" customer={customer} subscription={data?.[0] ?? null} planLabel={data?.[0]?.plan_name} />
  )
}

function CoachingEnrollmentCard({ customer }: { customer: Customer }) {
  const { data } = useStudentEnrollments(customer.id)
  return (
    <RenewalCard title="Enrollment" customer={customer} subscription={data?.[0] ?? null} planLabel={data?.[0]?.course_name} />
  )
}

function RenewalCard({
  title,
  customer,
  subscription,
  planLabel,
}: {
  title: string
  customer: Customer
  subscription: (CustomerMembership | StudentEnrollment) | null
  planLabel: string | undefined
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
      </CardContent>
    </Card>
  )
}
