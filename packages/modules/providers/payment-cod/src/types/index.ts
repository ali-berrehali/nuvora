export const PaymentProviderKeys = {
  COD: "cod",
}

/**
 * Options for the Cash on Delivery payment provider.
 */
export interface CashOnDeliveryOptions {
  /**
   * The ISO 4217 currency code the provider accepts, in lowercase
   * (Medusa convention). Nuvora prices in USD, so this defaults to
   * `"usd"` and any other value is rejected by `validateOptions`.
   *
   * @default "usd"
   */
  currencyCode?: string
  /**
   * A flat fee charged for cash on delivery, in major units (dollars).
   * The fee is recorded on the payment session so the storefront can
   * display it. The provider does not add it to the authorized amount;
   * the store adds it to the cart total when the method is selected.
   *
   * @default 0
   */
  feeAmount?: number
  /**
   * Capture the payment when the order is delivered. When `true`
   * (default), `capturePayment` marks the payment captured at delivery
   * time. When `false`, capture stays a manual admin action.
   *
   * @default true
   */
  captureOnDelivery?: boolean
}

/**
 * The payment lifecycle states a cash-on-delivery payment moves through.
 * Cash changes hands at delivery, so there is no external authorization:
 * "authorized" means the customer confirmed they will pay on delivery.
 */
export type CashOnDeliveryStatus =
  | "pending"
  | "authorized"
  | "captured"
  | "canceled"

/**
 * The data stored on the payment session and payment records.
 */
export interface CashOnDeliveryData {
  /** Session id, `cod_<random>`. */
  id: string
  /** Always `"cash_on_delivery"`. */
  method: "cash_on_delivery"
  /** Amount authorized, in major units. */
  amount: number
  /** Currency code of the payment, lowercase (e.g. `"usd"`). */
  currency_code: string
  /** Current lifecycle state. */
  status: CashOnDeliveryStatus
  /** Flat COD fee recorded on the session, in major units. */
  fee_amount: number
  /** Amount refunded so far (cash handed back), in major units. */
  refunded_amount: number
  /** ISO timestamp of the authorization, if authorized. */
  authorized_at?: string
  /** ISO timestamp of the capture (delivery), if captured. */
  captured_at?: string
  /** ISO timestamp of the cancellation, if canceled. */
  canceled_at?: string
}
