import { useState } from 'react'
import { format, subDays } from 'date-fns'
import { Wallet } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useBusiness } from '@/providers/business-provider'
import { useCashbook } from '@/features/finance/payments-queries'

function formatMoney(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const RANGE_DAYS: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90 }

export function CashbookTab() {
  const { currentBusiness } = useBusiness()
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('30d')

  const fromDate = format(subDays(new Date(), RANGE_DAYS[range] ?? 30), 'yyyy-MM-dd')
  const toDate = format(new Date(), 'yyyy-MM-dd')
  const { data, isLoading } = useCashbook(currentBusiness?.id, fromDate, toDate)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Cash collected (from recorded payments) minus cash spent (from expenses), day by day.
        </p>
        <Select value={range} onValueChange={(v) => setRange(v as typeof range)}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Cash in</p>
            <p className="mt-1 text-2xl font-semibold text-success">{formatMoney(data?.totalIn ?? 0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Cash out</p>
            <p className="mt-1 text-2xl font-semibold text-destructive">{formatMoney(data?.totalOut ?? 0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Closing balance</p>
            <p className="mt-1 text-2xl font-semibold">{formatMoney(data?.closingBalance ?? 0)}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daily cash movement</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          {isLoading ? (
            <div className="space-y-2 px-6">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : data && data.days.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="px-6 py-2 font-medium">Date</th>
                    <th className="px-3 py-2 font-medium">Cash in</th>
                    <th className="px-3 py-2 font-medium">Cash out</th>
                    <th className="px-3 py-2 font-medium">Net</th>
                    <th className="px-3 py-2 pr-6 font-medium text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {data.days.map((d) => (
                    <tr key={d.date} className="border-b border-border-subtle last:border-0">
                      <td className="px-6 py-2.5">{format(new Date(d.date), 'd MMM yyyy')}</td>
                      <td className="px-3 py-2.5 text-success">{d.cashIn > 0 ? formatMoney(d.cashIn) : '—'}</td>
                      <td className="px-3 py-2.5 text-destructive">{d.cashOut > 0 ? formatMoney(d.cashOut) : '—'}</td>
                      <td className="px-3 py-2.5 tabular-nums">{formatMoney(d.net)}</td>
                      <td className="px-3 py-2.5 pr-6 text-right font-medium tabular-nums">
                        {formatMoney(d.runningBalance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="flex h-32 flex-col items-center justify-center gap-2 px-6 text-sm text-muted-foreground">
              <Wallet className="size-8 text-muted-foreground/50" />
              No cash transactions in this range yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
