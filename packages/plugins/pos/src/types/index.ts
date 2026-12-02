/**
 * One line item in a point of sale checkout. Prices are major units
 * (dollars); the store prices in USD.
 */
export interface PosCheckoutItemInput {
  /** Product variant id, e.g. "variant_01J...". */
  variant_id: string
  /** Product title, e.g. "Red Backpack". */
  title: string
  /** Variant title, e.g. "Large / Red". Omitted when the product has none. */
  variant_title?: string
  /** Unit price in dollars. */
  unit_price: number
  /** Quantity sold. */
  quantity: number
}

/**
 * A delivery quote as returned by `POST /store/delivery-zones/quote`.
 * The point of sale checkout takes the quote as input: the till quotes
 * delivery first, then checks out with the quote. See the
 * delivery-zones plugin for how the quote is computed.
 */
export interface PosDeliveryQuote {
  /** The quote is available: the address is covered by a zone. */
  deliverable: true
  /** The matched zone. */
  zone: {
    id: string
    name: string
  }
  /** Flat delivery fee in dollars. */
  fee_usd: number
  /** Currency of the fee, always "usd". */
  currency_code: "usd"
  /** Estimated delivery window, in days. */
  estimated_days: {
    min: number
    max: number
  }
  /** Whether cash on delivery is available in this zone. */
  cash_on_delivery: boolean
}

/** The delivery quote result: a quote, or a not-deliverable result. */
export type PosDeliveryQuoteResult =
  | PosDeliveryQuote
  | {
      /** No zone covers the address. */
      deliverable: false
      /** Human-readable reason. */
      reason: string
    }

/**
 * How the sale is fulfilled. Pickup in store has no delivery fee;
 * delivery applies the fee from the delivery quote.
 */
export type PosFulfillmentInput =
  | {
      /** The customer takes the goods at the till. No delivery fee. */
      type: "pickup"
    }
  | {
      /** The goods are delivered to the customer. */
      type: "delivery"
      /**
       * The delivery quote for the customer address, as returned by
       * `POST /store/delivery-zones/quote`. The fee is added to the
       * sale total.
       */
      delivery_quote: PosDeliveryQuoteResult
    }

/**
 * How the sale is paid. Cash is paid on the spot at the till; a card
 * payment records the terminal reference.
 */
export type PosPaymentInput =
  | {
      /** Cash paid at the till. */
      method: "cash"
      /** Cash handed over by the customer, in dollars. Must cover the total. */
      amount_tendered: number
    }
  | {
      /** Card paid at the terminal. */
      method: "card"
      /** Terminal reference, e.g. the authorization code or the last 4 digits. */
      card_reference: string
    }

/**
 * Input to a point of sale checkout.
 */
export interface PosCheckoutInput {
  /**
   * Currency code, lowercase (Medusa convention). Omitted means
   * `"usd"`. Only USD is supported.
   */
  currency_code?: string
  /** Line items. */
  items: PosCheckoutItemInput[]
  /** How the sale is fulfilled. */
  fulfillment: PosFulfillmentInput
  /** How the sale is paid. */
  payment: PosPaymentInput
  /** Name of the cashier on the till, e.g. "Alex". Shown on the receipt. */
  cashier?: string
}

/**
 * One line item in a completed point of sale sale.
 */
export interface PosSaleItem {
  /** Product variant id. */
  variant_id: string
  /** Product title. */
  title: string
  /** Variant title. Omitted when the product has none. */
  variant_title?: string
  /** Quantity sold. */
  quantity: number
  /** Unit price in dollars. */
  unit_price: number
  /** Line total in dollars (quantity x unit price). */
  line_total: number
}

/** How a completed sale is fulfilled. */
export type PosFulfillment =
  | {
      /** The customer took the goods at the till. */
      type: "pickup"
    }
  | {
      /** The goods are delivered to the customer. */
      type: "delivery"
      /** The matched zone. */
      zone: {
        id: string
        name: string
      }
      /** Estimated delivery window, in days. */
      estimated_days: {
        min: number
        max: number
      }
    }

/** How a completed sale was paid. */
export type PosPayment =
  | {
      /** Cash paid at the till. The cash is in hand: captured. */
      method: "cash"
      /** Cash handed over by the customer, in dollars. */
      amount_tendered: number
      /** Change handed back to the customer, in dollars. */
      change_due: number
      /** Cash payment status, always "captured" at the till. */
      status: "captured"
    }
  | {
      /** Card paid at the terminal. */
      method: "card"
      /** Terminal reference recorded for the payment. */
      card_reference: string
      /** Card payment status, "authorized" until the terminal settles. */
      status: "authorized"
    }

/**
 * The order data a completed point of sale sale carries. It is the
 * payload a live store hands to the order module to create the order;
 * without a running store it is returned as data, not persisted.
 */
export interface PosOrderData {
  /** Order id, e.g. "order_01J...". */
  id: string
  /** Currency code, always "usd". */
  currency_code: "usd"
  /** Line items. */
  items: {
    variant_id: string
    title: string
    variant_title?: string
    quantity: number
    unit_price: number
  }[]
  /** Items subtotal in dollars. */
  subtotal: number
  /** Delivery fee in dollars (0 for pickup). */
  shipping_total: number
  /** Tax total in dollars. */
  tax_total: number
  /** Grand total in dollars. */
  total: number
  /** Payment method, "cash" or "card". */
  payment_method: "cash" | "card"
  /** Fulfillment type, "pickup" or "delivery". */
  fulfillment_type: "pickup" | "delivery"
}

/**
 * A completed point of sale sale.
 */
export interface PosSale {
  /** Sale id, e.g. "pos_<uuid>". */
  id: string
  /** Order id carried by the sale. */
  order_id: string
  /** Currency code, always "usd". */
  currency_code: "usd"
  /** Line items with their line totals. */
  items: PosSaleItem[]
  /** Items subtotal in dollars. */
  subtotal: number
  /** Delivery fee in dollars (0 for pickup). */
  delivery_fee_usd: number
  /** Tax total in dollars. */
  tax_total: number
  /** Grand total in dollars. */
  total: number
  /** How the sale is fulfilled. */
  fulfillment: PosFulfillment
  /** How the sale was paid. */
  payment: PosPayment
  /** Name of the cashier on the till. */
  cashier?: string
  /** Creation time, ISO 8601. */
  created_at: string
  /** The order data the sale carries. */
  order: PosOrderData
}

/** One line on the printed receipt. */
export interface PosReceiptLine {
  /** Line description, e.g. "2x Red Backpack (Large / Red)". */
  description: string
  /** Quantity sold. */
  quantity: number
  /** Unit price in dollars. */
  unit_price: number
  /** Line total in dollars. */
  line_total: number
}

/**
 * A receipt for a completed point of sale sale, as structured data
 * and as plain text ready to print.
 */
export interface PosReceipt {
  /** Store name, always "Nuvora". */
  store_name: "Nuvora"
  /** Sale id. */
  sale_id: string
  /** Order id. */
  order_id: string
  /** Creation time, ISO 8601. */
  created_at: string
  /** Name of the cashier on the till. */
  cashier?: string
  /** Receipt lines. */
  lines: PosReceiptLine[]
  /** Items subtotal in dollars. */
  subtotal: number
  /** Delivery fee in dollars (0 for pickup). */
  delivery_fee_usd: number
  /** Tax total in dollars. */
  tax_total: number
  /** Grand total in dollars. */
  total: number
  /** Fulfillment label, e.g. "Pickup in store" or "Delivery - Local delivery". */
  fulfillment_label: string
  /** How the sale was paid. */
  payment: PosPayment
  /** The receipt as plain text, ready to print. */
  text: string
}

/**
 * Input for the point of sale checkout workflow: the checkout input.
 */
export type PosCheckoutWorkflowInput = PosCheckoutInput

/**
 * Output of the point of sale checkout workflow: the completed sale
 * and its receipt.
 */
export interface PosCheckoutWorkflowOutput {
  /** The completed sale. */
  sale: PosSale
  /** The receipt for the sale. */
  receipt: PosReceipt
}
