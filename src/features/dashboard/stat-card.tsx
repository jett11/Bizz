import type { LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { Area, AreaChart, ResponsiveContainer } from 'recharts'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from 'cn'

export interface StatCardTrend {
  /** Signed percentage vs. the previous period, e.g. 12.4 or -3.1 */
  changePct: number
  /** Short label for what it's compared against, e.g. "vs last 30 days" */
  compareLabel: string
}

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  muted,
  trend,
  sparkline,
  accent = 'primary',
}: {
  label: string
  value: string
  icon: LucideIcon
  hint?: string
  muted?: boolean
  trend?: StatCardTrend
  sparkline?: number[]
  accent?: 'primary' | 'success' | 'warning' | 'destructive'
}) {
  const sparkData = sparkline?.map((v, i) => ({ i, v }))
  const hasTrend = trend && !Number.isNaN(trend.changePct)
  const isPositive = (trend?.changePct ?? 0) >= 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
    >
      <Card className="relative overflow-hidden">
        <CardContent className="flex items-start justify-between gap-3 pt-6">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p
              className={cn(
                'mt-1 text-2xl font-semibold tracking-tight tabular-nums',
                muted && 'text-muted-foreground',
              )}
            >
              {value}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {hasTrend && (
                <span
                  className={cn(
                    'inline-flex items-center gap-0.5 text-xs font-medium tabular-nums',
                    isPositive ? 'text-success' : 'text-destructive',
                  )}
                >
                  {isPositive ? (
                    <ArrowUpRight className="size-3.5" />
                  ) : (
                    <ArrowDownRight className="size-3.5" />
                  )}
                  {Math.abs(trend!.changePct).toFixed(1)}%
                </span>
              )}
              {((hasTrend && trend?.compareLabel) ?? hint) && (
                <p className="truncate text-xs text-muted-foreground">
                  {hasTrend ? trend?.compareLabel : hint}
                </p>
              )}
            </div>
          </div>
          <div
            className={cn(
              'flex size-9 shrink-0 items-center justify-center rounded-lg',
              accent === 'primary' && 'bg-accent text-accent-foreground',
              accent === 'success' && 'bg-success/15 text-success',
              accent === 'warning' && 'bg-warning/15 text-warning',
              accent === 'destructive' && 'bg-destructive/15 text-destructive',
            )}
          >
            <Icon className="size-5" />
          </div>
        </CardContent>

        {sparkData && sparkData.length > 1 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 opacity-70">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sparkData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id={`spark-${label.replace(/\s+/g, '')}`} x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor={isPositive ? 'var(--success)' : 'var(--destructive)'}
                      stopOpacity={0.35}
                    />
                    <stop
                      offset="100%"
                      stopColor={isPositive ? 'var(--success)' : 'var(--destructive)'}
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke={isPositive ? 'var(--success)' : 'var(--destructive)'}
                  strokeWidth={1.5}
                  fill={`url(#spark-${label.replace(/\s+/g, '')})`}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </motion.div>
  )
}
