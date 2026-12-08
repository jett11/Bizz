import { cn } from 'cn'

export type StatusTone = 'success' | 'warning' | 'destructive' | 'neutral' | 'info'

const TONE_CLASSES: Record<StatusTone, string> = {
  success: 'bg-success/15 text-success',
  warning: 'bg-warning/15 text-warning',
  destructive: 'bg-destructive/15 text-destructive',
  info: 'bg-primary/15 text-primary',
  neutral: 'bg-muted text-muted-foreground',
}

export function StatusBadge({
  tone,
  children,
  className,
}: {
  tone: StatusTone
  children: React.ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex w-fit shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium capitalize whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
    >
      <span className="size-1.5 shrink-0 rounded-full bg-current" />
      {children}
    </span>
  )
}

export function orderStatusTone(status: string): StatusTone {
  if (status === 'completed' || status === 'ready') return 'success'
  if (status === 'cancelled' || status === 'refunded') return 'destructive'
  if (status === 'pending' || status === 'draft') return 'neutral'
  return 'info'
}

export function paymentStatusTone(status: string): StatusTone {
  if (status === 'paid') return 'success'
  if (status === 'partial') return 'warning'
  if (status === 'refunded') return 'neutral'
  return 'destructive'
}
