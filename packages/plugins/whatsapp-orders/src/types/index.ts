/**
 * One line item in an order sent over WhatsApp. Prices are major units
 * (dollars); the store prices in USD.
 */
export interface WhatsAppOrderItem {
  /** Product title, e.g. "Red Backpack". */
  title: string
  /** Variant title, e.g. "Large / Red". Omitted when the product has none. */
  variant_title?: string
  /** Quantity ordered. */
  quantity: number
  /** Unit price in dollars. */
  unit_price: number
}

/**
 * Customer details included in the WhatsApp order message.
 */
export interface WhatsAppOrderCustomer {
  first_name?: string
  last_name?: string
  email?: string
  phone?: string
}

/**
 * Delivery address included in the WhatsApp order message.
 */
export interface WhatsAppOrderDelivery {
  address_1?: string
  address_2?: string
  city?: string
  postal_code?: string
  country_code?: string
  phone?: string
}

/**
 * The order summary a WhatsApp order message is built from. All amounts
 * are major units (dollars) and the currency is USD (`"usd"`).
 */
export interface WhatsAppOrderSummary {
  /** Order id, e.g. "order_01J...". Shown in the message when present. */
  id?: string
  /** Currency code, lowercase (Medusa convention). Must be `"usd"`. */
  currency_code: string
  /** Line items. */
  items: WhatsAppOrderItem[]
  /** Items subtotal in dollars. */
  subtotal: number
  /** Shipping total in dollars. */
  shipping_total: number
  /** Tax total in dollars. */
  tax_total: number
  /** Grand total in dollars. */
  total: number
  /** Customer details. */
  customer?: WhatsAppOrderCustomer
  /** Delivery address. */
  delivery?: WhatsAppOrderDelivery
  /** Payment method label, e.g. "Cash on Delivery". */
  payment_method?: string
}

/**
 * Input to build a WhatsApp order link.
 */
export interface BuildWhatsAppOrderLinkInput {
  /** The order summary to turn into a message. */
  order: WhatsAppOrderSummary
  /**
   * The store's WhatsApp number in international format without the
   * leading `+`, e.g. `"15551234567"`. Spaces, dashes, and a leading
   * `+` are stripped.
   */
  phone: string
}

/**
 * Output of building a WhatsApp order link.
 */
export interface BuildWhatsAppOrderLinkOutput {
  /** The message text, ready to send. */
  message: string
  /** Deep link that opens WhatsApp with the message prefilled. */
  whatsapp_url: string
}
