import { useMemo, useState } from 'react'
import { format, subDays } from 'date-fns'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useBusiness } from '@/providers/business-provider'
import { useReportsData, type ReportRange } from '@/features/reports/reports-queries'
import { useExpenses } from '@/features/finance/finance-queries'

function formatMoney(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const RANGE_LABELS: Record<ReportRange, string> = {
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  year: 'This year',
  all: 'All time',
}

export function ProfitLossTab() {
  const { currentBusiness } = useBusiness()
  const [range, setRange] = useState<ReportRange>('30d')
  const { data, isLoading } = useReportsData(currentBusiness?.id, range)
  const { data: allExpenses } = useExpenses(currentBusiness?.id)

  const fromDate =
    range === 'all'
      ? null
      : range === 'year'
        ? format(new Date(new Date().getFullYear(), 0, 1), 'yyyy-MM-dd')
        : format(subDays(new Date(), range === '7d' ? 7 : range === '30d' ? 30 : 90), 'yyyy-MM-dd')

  const byCategory = useMemo(() => {
    const inRange = (allExpenses ?? []).filter((e) => !fromDate || e.expense_date >= fromDate)
    const map = new Map<string, number>()
    for (const e of inRange) {
      const key = e.category || 'Uncategorized'
      map.set(key, (map.get(key) ?? 0) + e.amount)
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }, [allExpenses, fromDate])

  const revenue = data?.totalRevenue ?? 0
  const expenses = data?.totalExpenses ?? 0
  const netProfit = revenue - expenses
  const margin = revenue > 0 ? (netProfit / revenue) * 100 : 0

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          A simple profit &amp; loss statement from real orders and expenses — no cost-of-goods split yet.
        </p>
        <Select value={range} onValueChange={(v) => setRange(v as ReportRange)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(RANGE_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Statement — {RANGE_LABELS[range]}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Revenue</span>
                <span className="font-medium">{formatMoney(revenue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Expenses</span>
                <span className="font-medium text-destructive">-{formatMoney(expenses)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                <span>Net profit</span>
                <span className={netProfit >= 0 ? 'text-success' : 'text-destructive'}>
                  {formatMoney(netProfit)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Net margin</span>
                <span>{revenue > 0 ? `${margin.toFixed(1)}%` : '—'}</span>
              </div>
            </div>

            {byCategory.length > 0 && (
              <div className="space-y-1.5 border-t border-border pt-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Expenses by category
                </p>
                {byCategory.map(([category, amount]) => (
                  <div key={category} className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{category}</span>
                    <span>{formatMoney(amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
