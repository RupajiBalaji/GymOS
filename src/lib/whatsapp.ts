export function waLink(phone: string | null | undefined, text: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  const clean10 = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (clean10.length !== 10) return null;
  return `https://wa.me/91${clean10}?text=${encodeURIComponent(text)}`;
}
