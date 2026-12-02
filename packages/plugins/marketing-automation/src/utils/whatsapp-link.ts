import { MedusaError } from "@medusajs/framework/utils"

/**
 * Normalize a store WhatsApp number to digits only, e.g.
 * `"+1 (555) 123-4567"` -> `"15551234567"`. Throws when the result is
 * not a plausible international number (10-15 digits, no leading 0).
 */
export function normalizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "")

  if (digits.length < 10 || digits.length > 15 || digits.startsWith("0")) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Invalid WhatsApp phone number "${phone}". Use the international format without a leading "+", e.g. "15551234567".`
    )
  }

  return digits
}

/**
 * Build a `wa.me` deep link that opens WhatsApp with the message
 * prefilled. The store phone is the store's WhatsApp number; the
 * customer taps the link and sends the message.
 */
export function buildWhatsAppLink(
  message: string,
  phone: string
): string {
  const digits = normalizeWhatsAppPhone(phone)
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}
