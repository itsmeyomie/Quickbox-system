/**
 * Helpers for what the PUBLIC tracking page may show.
 * A tracking link is shared by SMS, so it must not reveal a full phone number or street address.
 */

/** "Grace Wanjiku Luah" → "Grace L." */
export function publicDisplayName(fullName: string | undefined): string {
  const parts = (fullName ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Customer';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

/** "+254712345678" → "+254 7•• ••• 678" (country code and last 3 digits only). */
export function maskPhone(phone: string | undefined): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length < 8) return '••••';
  return `+${digits.slice(0, 3)} ${digits.charAt(3)}•• ••• ${digits.slice(-3)}`;
}

/** Area only: zone and city, never the street line. */
export function publicArea(address: { zone?: string; city?: string } | undefined): string {
  return [address?.zone, address?.city].filter((p) => !!p?.trim()).join(', ');
}

/** First name only, for the rider shown to the customer. */
export function firstName(fullName: string | undefined): string {
  return (fullName ?? '').trim().split(/\s+/)[0] ?? '';
}
