export type SubscriptionState = 'active' | 'expired' | 'cancelled' | 'none'

export interface SubscriptionLike {
  status: string
  ends_on: string
}

export function getSubscriptionState(subscription: SubscriptionLike | null | undefined): SubscriptionState {
  if (!subscription) return 'none'
  if (subscription.status === 'cancelled') return 'cancelled'
  const today = new Date().toISOString().slice(0, 10)
  return subscription.ends_on >= today ? 'active' : 'expired'
}

export const SUBSCRIPTION_STATE_LABEL: Record<SubscriptionState, string> = {
  active: 'Active',
  expired: 'Expired',
  cancelled: 'Cancelled',
  none: 'None',
}
