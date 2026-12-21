/**
 * Commercial contact. The WhatsApp number is NOT confirmed yet (D-OPS-01), so it is configuration:
 * TLV_CONTACT_WHATSAPP = digits with country code, e.g. 57 + 10 digits. Unset = no contact button.
 */
type Env = Readonly<Record<string, string | undefined>>

export function whatsappNumber(env: Env = process.env): string | null {
  const digits = (env.TLV_CONTACT_WHATSAPP ?? '').replace(/[+\s-]/g, '')
  return /^[1-9]\d{9,14}$/.test(digits) ? digits : null
}

/** Opens WhatsApp with an editable message. A click is never counted as a lead. */
export function whatsappInquiryUrl(number: string, title: string, reference: string): string {
  const text = `Hola, quiero consultar por: ${title} (ref. ${reference}).`
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`
}
