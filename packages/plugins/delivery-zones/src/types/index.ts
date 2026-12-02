/**
 * A delivery address, as sent by the storefront. Only `country_code`
 * is required; the other fields narrow the match to a more specific
 * zone when the zone defines them.
 */
export interface DeliveryAddress {
  /**
   * ISO 3166-1 alpha-2 country code, e.g. "US". Case-insensitive;
   * whitespace is ignored.
   */
  country_code: string
  /**
   * State, province, or region name, e.g. "New York".
   * Case-insensitive; whitespace is ignored.
   */
  province?: string
  /** City name, e.g. "New York". Informational; not used for matching. */
  city?: string
  /**
   * Postal code, e.g. "10001". Matched by prefix; spaces are ignored
   * and the comparison is case-insensitive.
   */
  postal_code?: string
}

/**
 * One delivery zone. A zone covers the addresses that match all of
 * the restrictions it defines: the country must be listed (an empty
 * `countries` list covers every country), the province must match one
 * of `regions` when regions are defined, and the postal code must
 * start with one of `postal_prefixes` when prefixes are defined.
 */
export interface DeliveryZone {
  /** Unique zone id, kebab-case, e.g. "local". */
  id: string
  /** Display name, e.g. "Local delivery". */
  name: string
  /**
   * ISO 3166-1 alpha-2 country codes this zone covers, uppercase.
   * An empty array covers every country (the fallback zone, usually
   * the international one).
   */
  countries: string[]
  /**
   * State, province, or region names this zone covers. When present
   * and non-empty, the address province must match one of them.
   * Omitted or empty: any region in the covered countries.
   */
  regions?: string[]
  /**
   * Postal-code prefixes this zone covers, e.g. ["100"]. The address
   * postal code must start with one of them. Omitted or empty: any
   * postal code in the covered regions.
   */
  postal_prefixes?: string[]
  /**
   * Flat delivery fee in dollars (major units). Must be 0 or more.
   */
  fee_usd: number
  /** Shortest estimated delivery time, in days. Must be 0 or more. */
  estimated_days_min: number
  /**
   * Longest estimated delivery time, in days. Must be greater than or
   * equal to `estimated_days_min`.
   */
  estimated_days_max: number
  /** Whether cash on delivery is available in this zone. */
  cash_on_delivery: boolean
}

/**
 * A delivery quote: the address is covered by a zone.
 */
export interface DeliveryQuote {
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

/**
 * The address is not covered by any zone.
 */
export interface DeliveryNotDeliverable {
  /** No zone covers the address. */
  deliverable: false
  /** Human-readable reason. */
  reason: string
}

/** The result of quoting delivery for an address. */
export type DeliveryQuoteResult = DeliveryQuote | DeliveryNotDeliverable

/**
 * Input for quoting delivery: the zones to match against and the
 * address to quote for.
 */
export interface QuoteDeliveryInput {
  /** The zones to match against. */
  zones: DeliveryZone[]
  /** The delivery address to quote for. */
  address: DeliveryAddress
}

/** Output of quoting delivery: a quote, or a not-deliverable result. */
export type QuoteDeliveryOutput = DeliveryQuoteResult

/**
 * One zone as listed by `GET /store/delivery-zones`: the public
 * details a storefront needs to display the delivery options.
 */
export interface DeliveryZoneSummary {
  id: string
  name: string
  countries: string[]
  regions?: string[]
  postal_prefixes?: string[]
  fee_usd: number
  estimated_days: {
    min: number
    max: number
  }
  cash_on_delivery: boolean
}
