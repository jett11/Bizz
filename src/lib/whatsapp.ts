/** Normalizes a loosely-typed Indian phone number into WhatsApp's wa.me digit format (country code + number, no symbols). */
export function normalizePhoneForWhatsApp(phone: string): string | null {
  const digits = phone.replace(/\D/g, '')
  if (!digits) return null
  if (digits.length === 10) return `91${digits}`
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`
  if (digits.length >= 11 && digits.startsWith('91')) return digits
  if (digits.length > 10) return digits
  return null
}

/** Builds a WhatsApp click-to-chat link (`wa.me`) — opens WhatsApp with the message pre-filled for a human to review and send. No API/account needed. */
export function buildWhatsAppLink(phone: string, message: string): string | null {
  const normalized = normalizePhoneForWhatsApp(phone)
  if (!normalized) return null
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`
}
