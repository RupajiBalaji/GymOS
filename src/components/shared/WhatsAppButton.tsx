import { MessageCircle } from 'lucide-react';
import { waLink } from '@/lib/whatsapp';
import { Button } from '@/components/ui/button';

export function WhatsAppButton({
  phone,
  message,
  label = 'WhatsApp',
  size = 'sm',
}: {
  phone: string | null | undefined;
  message: string;
  label?: string;
  size?: 'sm' | 'default';
}) {
  const href = waLink(phone, message);
  if (!href) return null;

  return (
    <Button variant="outline" size={size} asChild>
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Message on WhatsApp: ${label}`}>
        <MessageCircle className="h-3.5 w-3.5 text-success" />
        <span>{label}</span>
      </a>
    </Button>
  );
}
