export interface UpiPaymentDetails {
  vpa: string
  payeeName: string
  amount: number
  note: string
  reference: string
}

/** Builds a standard `upi://pay` deep link — opens any UPI app (GPay, PhonePe, Paytm…) with these fields prefilled. */
export function buildUpiUri({ vpa, payeeName, amount, note, reference }: UpiPaymentDetails): string {
  const params = new URLSearchParams({
    pa: vpa,
    pn: payeeName,
    am: amount.toFixed(2),
    cu: 'INR',
    tn: note,
    tr: reference,
  })
  return `upi://pay?${params.toString()}`
}

const VPA_PATTERN = /^[\w.+-]{2,256}@[a-zA-Z]{2,64}$/

export function isValidVpa(value: string): boolean {
  return VPA_PATTERN.test(value.trim())
}
