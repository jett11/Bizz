import { MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { buildWhatsAppLink } from '@/lib/whatsapp'

export function WhatsAppButton({
  phone,
  message,
  label = 'Send on WhatsApp',
  size = 'default',
  variant = 'default',
}: {
  phone: string | null | undefined
  message: string
  label?: string
  size?: 'default' | 'sm' | 'icon'
  variant?: 'default' | 'outline' | 'ghost'
}) {
  const link = phone ? buildWhatsAppLink(phone, message) : null

  if (!link) {
    return (
      <Button variant={variant} size={size} disabled title="No phone number on file for this customer">
        <MessageCircle className="size-4" /> {size !== 'icon' && label}
      </Button>
    )
  }

  return (
    <Button asChild variant={variant} size={size}>
      <a href={link} target="_blank" rel="noopener noreferrer">
        <MessageCircle className="size-4" /> {size !== 'icon' && label}
      </a>
    </Button>
  )
}
