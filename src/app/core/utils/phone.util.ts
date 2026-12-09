/** Normalize Kenyan numbers to E.164 (+254…). */
export function normalizePhone(phone: string, defaultCountry = '254'): string {
  const p = phone.trim().replace(/\s+/g, '');
  if (!p) return p;
  if (p.startsWith('+')) {
    return dropStrayTrunkZero('+' + p.slice(1).replace(/\D/g, ''), defaultCountry);
  }
  const digits = p.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length >= 10) {
    return `+${defaultCountry}${digits.slice(1)}`;
  }
  if (digits.startsWith(defaultCountry)) {
    return dropStrayTrunkZero(`+${digits}`, defaultCountry);
  }
  if (digits.length === 9) {
    return `+${defaultCountry}${digits}`;
  }
  return `+${digits}`;
}

/**
 * Merchant sheets often hold numbers like 2540729329428 (country code + the local leading 0).
 * National numbers never start with 0 after the country code, so the 0 is removed.
 */
function dropStrayTrunkZero(e164: string, defaultCountry: string): string {
  const prefix = `+${defaultCountry}`;
  if (!e164.startsWith(prefix)) return e164;
  const rest = e164.slice(prefix.length);
  return rest.length === 10 && rest.startsWith('0') ? `${prefix}${rest.slice(1)}` : e164;
}

/** Digits only, international format — required for wa.me links. */
export function whatsappDigits(phone: string, defaultCountry = '254'): string {
  return normalizePhone(phone, defaultCountry).replace(/\D/g, '');
}

/**
 * WhatsApp Click to Chat — opens app on mobile or web.whatsapp.com on desktop.
 * @see https://faq.whatsapp.com/general/chats/how-to-use-click-to-chat
 */
export function whatsappChatUrl(phone: string, text?: string): string {
  const digits = whatsappDigits(phone);
  if (!digits) return '';
  const base = `https://wa.me/${digits}`;
  if (!text?.trim()) return base;
  return `${base}?text=${encodeURIComponent(text.trim())}`;
}

/** Opens the customer's WhatsApp chat (use in-app call button for voice). */
export function whatsappCallUrl(phone: string): string {
  return whatsappChatUrl(phone);
}

export function openWhatsApp(phone: string, text?: string): void {
  const url = whatsappChatUrl(phone, text);
  if (!url || typeof window === 'undefined') return;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function telUri(phone: string): string {
  const normalized = normalizePhone(phone);
  return `tel:${normalized}`;
}

export function smsUri(phone: string, body?: string): string {
  const normalized = normalizePhone(phone);
  const digits = normalized.replace(/\D/g, '');
  const base = `sms:+${digits}`;
  if (!body?.trim()) return base;
  return `${base}?body=${encodeURIComponent(body.trim())}`;
}
