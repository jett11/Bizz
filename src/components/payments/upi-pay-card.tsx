import QRCode from 'react-qr-code'
import { useNavigate } from 'react-router-dom'
import { QrCode, Smartphone } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { buildUpiUri } from '@/lib/upi'

function formatMoney(n: number) {
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function UpiPayCard({
  vpa,
  payeeName,
  amount,
  note,
  reference,
  canManage,
}: {
  vpa: string | null
  payeeName: string
  amount: number
  note: string
  reference: string
  canManage: boolean
}) {
  const navigate = useNavigate()

  if (!vpa) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Collect payment</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Add your UPI ID in Settings to let customers pay this bill directly by scanning a QR
            code.
          </p>
          {canManage && (
            <Button variant="outline" size="sm" onClick={() => navigate('/app/settings')}>
              Add UPI ID
            </Button>
          )}
        </CardContent>
      </Card>
    )
  }

  const uri = buildUpiUri({ vpa, payeeName, amount, note, reference })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Collect payment</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div className="rounded-lg bg-white p-3">
          <QRCode value={uri} size={128} />
        </div>
        <div className="flex-1 space-y-3 text-center sm:text-left">
          <div>
            <p className="text-2xl font-semibold tracking-tight tabular-nums">{formatMoney(amount)}</p>
            <p className="text-xs text-muted-foreground">
              Scan with any UPI app — GPay, PhonePe, Paytm — to pay {payeeName}.
            </p>
          </div>
          <Button asChild size="sm" className="w-full sm:w-auto">
            <a href={uri}>
              <Smartphone className="size-4" /> Pay via UPI app
            </a>
          </Button>
          <p className="flex items-center justify-center gap-1 text-xs text-muted-foreground sm:justify-start">
            <QrCode className="size-3.5" /> Payment isn't verified automatically — mark it paid once received.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
