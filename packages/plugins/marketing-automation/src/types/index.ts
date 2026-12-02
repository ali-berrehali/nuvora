/**
 * One line item in a cart or order. Prices are major units (dollars);
 * the store prices in USD.
 */
export interface MarketingLineItem {
  /** Product title, e.g. "Red Backpack". */
  title: string
  /** Variant title, e.g. "Large / Red". Omitted when the product has none. */
  variant_title?: string
  /** Quantity in the cart or order. */
  quantity: number
  /** Unit price in dollars. */
  unit_price: number
}

/**
 * Customer details included in a marketing message.
 */
export interface MarketingCustomer {
  first_name?: string
  last_name?: string
  email?: string
  phone?: string
}

/**
 * Delivery address included in an order message.
 */
export interface MarketingDelivery {
  address_1?: string
  address_2?: string
  city?: string
  postal_code?: string
  country_code?: string
  phone?: string
}

/**
 * The cart summary abandoned-cart detection and recovery messages are
 * built from. All amounts are major units (dollars) and the currency
 * is USD (`"usd"`).
 */
export interface AbandonedCartSummary {
  /** Cart id, e.g. "cart_01J...". Used to build the recovery link. */
  id: string
  /** Currency code, lowercase (Medusa convention). Must be `"usd"`. */
  currency_code: string
  /** Line items still in the cart. */
  items: MarketingLineItem[]
  /** Items subtotal in dollars. */
  subtotal: number
  /** Grand total in dollars. */
  total: number
  /** Customer details, when the cart belongs to a known customer. */
  customer?: MarketingCustomer
  /** Last update of the cart, ISO 8601 string. */
  updated_at: string
  /**
   * Id of the order placed from this cart, when one exists. A cart
   * with an order is converted, not abandoned.
   */
  order_id?: string
}

/**
 * Input to detect abandoned carts.
 */
export interface DetectAbandonedCartsInput {
  /** Carts to check. */
  carts: AbandonedCartSummary[]
  /**
   * Reference time, ISO 8601 string. Defaults to now. Pass a fixed
   * time in tests to make the delay check deterministic.
   */
  now?: string
  /**
   * Minutes of inactivity after which a cart counts as abandoned.
   * Defaults to 60.
   */
  delay_minutes?: number
}

/**
 * Input to build an abandoned-cart recovery message.
 */
export interface BuildAbandonedCartRecoveryInput {
  /** The abandoned cart to recover. */
  cart: AbandonedCartSummary
  /**
   * Storefront base URL, e.g. "https://shop.example.com". The
   * recovery link is `<store_url>/cart/<cart_id>`.
   */
  store_url: string
  /**
   * The store's WhatsApp number in international format without the
   * leading `+`, e.g. `"15551234567"`. When given, a `wa.me` link is
   * built for the WhatsApp version of the message.
   */
  store_phone?: string
}

/**
 * Output of building an abandoned-cart recovery message.
 */
export interface BuildAbandonedCartRecoveryOutput {
  /** Email subject line. */
  email_subject: string
  /** Email body (plain text). */
  email_body: string
  /** Short WhatsApp version of the message. */
  whatsapp_message: string
  /**
   * Deep link that opens WhatsApp with the message prefilled. Only
   * present when `store_phone` was given.
   */
  whatsapp_url?: string
  /** Link that brings the customer back to their cart. */
  recovery_url: string
}

/**
 * The order summary order lifecycle messages are built from. All
 * amounts are major units (dollars) and the currency is USD (`"usd"`).
 */
export interface MarketingOrderSummary {
  /** Order id, e.g. "order_01J...". */
  id: string
  /** Currency code, lowercase (Medusa convention). Must be `"usd"`. */
  currency_code: string
  /** Line items. */
  items: MarketingLineItem[]
  /** Items subtotal in dollars. */
  subtotal: number
  /** Shipping total in dollars. */
  shipping_total: number
  /** Tax total in dollars. */
  tax_total: number
  /** Grand total in dollars. */
  total: number
  /** Customer details. */
  customer?: MarketingCustomer
  /** Delivery address. */
  delivery?: MarketingDelivery
  /** Payment method label, e.g. "Cash on Delivery". */
  payment_method?: string
  /** Shipment tracking number, when the order has shipped. */
  tracking_number?: string
  /** Shipment tracking URL, when the order has shipped. */
  tracking_url?: string
  /** Estimated delivery date, ISO 8601 string or a plain label. */
  estimated_delivery?: string
}

/**
 * Lifecycle event an order message is built for.
 */
export type OrderMessageKind = "confirmation" | "shipped" | "delivered"

/**
 * Input to build an order lifecycle message.
 */
export interface BuildOrderMessageInput {
  /** The order the message is about. */
  order: MarketingOrderSummary
  /** Which lifecycle event the message is for. */
  kind: OrderMessageKind
  /** Storefront base URL, e.g. "https://shop.example.com". */
  store_url?: string
  /**
   * The store's WhatsApp number in international format without the
   * leading `+`, e.g. `"15551234567"`. When given, a `wa.me` link is
   * built for the WhatsApp version of the message.
   */
  store_phone?: string
}

/**
 * Output of building an order lifecycle message.
 */
export interface BuildOrderMessageOutput {
  /** Email subject line. */
  email_subject: string
  /** Email body (plain text). */
  email_body: string
  /** Short WhatsApp version of the message. */
  whatsapp_message: string
  /**
   * Deep link that opens WhatsApp with the message prefilled. Only
   * present when `store_phone` was given.
   */
  whatsapp_url?: string
}

/**
 * A customer profile campaign matching runs against.
 */
export interface CustomerProfile {
  /** Customer id, e.g. "cus_01J...". */
  id?: string
  /** Customer email. */
  email: string
  first_name?: string
  last_name?: string
  /**
   * Birth month, 1 (January) to 12 (December). Used by birthday
   * campaigns. Omitted when the store does not know it.
   */
  birth_month?: number
  /** Number of completed orders. `0` means a first-time customer. */
  order_count: number
  /**
   * Date of the most recent order, ISO 8601 string. `null` when the
   * customer has never ordered.
   */
  last_order_at?: string | null
  /** Account creation date, ISO 8601 string. */
  created_at?: string
}

/**
 * Discount attached to a campaign.
 */
export interface CampaignDiscount {
  /** `"percentage"` (0-100) or `"fixed"` (dollars). */
  type: "percentage" | "fixed"
  /** Percentage points, or the fixed amount in dollars. */
  value: number
  /** Discount code the customer types at checkout, e.g. "WELCOME10". */
  code: string
}

/**
 * Campaign rule type.
 *
 * - `"first-order"`: matches customers with no completed order.
 * - `"win-back"`: matches customers whose last order is at least
 *   `inactivity_days` old (default 30).
 * - `"birthday"`: matches customers whose `birth_month` is the
 *   current month.
 */
export type CampaignRuleType = "first-order" | "win-back" | "birthday"

/**
 * One campaign rule. The store defines its campaigns in
 * `medusa-config.ts` (or passes them to the match route); the demo
 * campaigns live in `src/data/demo-campaigns.ts`.
 */
export interface CampaignRule {
  /** Campaign id, e.g. "camp_welcome". Must be unique in the list. */
  id: string
  /** Display name, e.g. "First order welcome". */
  name: string
  /** Rule type. */
  type: CampaignRuleType
  /** Discount the campaign offers. */
  discount: CampaignDiscount
  /** Whether the campaign is running. Defaults to `true`. */
  active?: boolean
  /**
   * Win-back only: days of inactivity after which a customer counts
   * as lapsed. Defaults to 30.
   */
  inactivity_days?: number
  /** Campaign start, ISO 8601 string. Omitted when always active. */
  starts_at?: string
  /** Campaign end, ISO 8601 string. Omitted when it never ends. */
  ends_at?: string
}

/**
 * One campaign matched for a customer, with the offer message ready
 * to send.
 */
export interface MatchedCampaign {
  /** Campaign id. */
  campaign_id: string
  /** Campaign display name. */
  campaign_name: string
  /** Campaign rule type. */
  campaign_type: CampaignRuleType
  /** Discount code, e.g. "WELCOME10". */
  discount_code: string
  /** Discount type: `"percentage"` or `"fixed"`. */
  discount_type: "percentage" | "fixed"
  /**
   * Discount value: percentage points for `"percentage"`, dollars
   * for `"fixed"`.
   */
  discount_value: number
  /**
   * Short offer text, e.g. `"10% off"` or `"$20.00 off"`.
   */
  offer_text: string
  /** Offer message, ready to send (email body or WhatsApp text). */
  message: string
}

/**
 * Input to match campaigns for a customer.
 */
export interface MatchCampaignsInput {
  /** Customer to match campaigns for. */
  customer: CustomerProfile
  /** Campaign rules to evaluate. */
  campaigns: CampaignRule[]
  /**
   * Reference time, ISO 8601 string. Defaults to now. Pass a fixed
   * time in tests to make the date checks deterministic.
   */
  now?: string
}

/**
 * Output of matching campaigns for a customer.
 */
export interface MatchCampaignsOutput {
  /** Campaigns that matched, each with its offer message. */
  matched: MatchedCampaign[]
}

/**
 * Input to the campaigns match store route.
 */
export interface MatchCampaignsRouteInput {
  /** Customer to match campaigns for. */
  customer: CustomerProfile
  /**
   * Campaign rules to evaluate. When omitted, the demo campaigns
   * from `src/data/demo-campaigns.ts` are used.
   */
  campaigns?: CampaignRule[]
  /**
   * Reference time, ISO 8601 string. Defaults to now.
   */
  now?: string
}
