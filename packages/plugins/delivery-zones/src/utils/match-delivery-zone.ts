import { DeliveryAddress, DeliveryZone } from "../types"

const COUNTRY_CODE_PATTERN = /^[A-Z]{2}$/

/**
 * Normalize a country code: trim and uppercase. Returns undefined
 * when the value is not a two-letter code.
 */
export function normalizeCountryCode(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined
  }
  const normalized = value.trim().toUpperCase()
  return COUNTRY_CODE_PATTERN.test(normalized) ? normalized : undefined
}

/**
 * Normalize a region name for comparison: trim and lowercase.
 */
export function normalizeRegionName(value: string): string {
  return value.trim().toLowerCase()
}

/**
 * Normalize a postal code for comparison: trim, remove inner spaces,
 * and uppercase, so "100 01" and "10001" compare equal.
 */
export function normalizePostalCode(value: string): string {
  return value.trim().replace(/\s+/g, "").toUpperCase()
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== ""
}

/**
 * Validate a delivery address. Throws an Error describing the first
 * problem found. The country code is required and must be a two-letter
 * ISO code; province, city, and postal code are optional strings.
 */
export function validateDeliveryAddress(
  address: unknown
): asserts address is DeliveryAddress {
  if (typeof address !== "object" || address === null) {
    throw new Error("The delivery address must be an object.")
  }
  const candidate = address as Record<string, unknown>
  if (normalizeCountryCode(candidate.country_code) === undefined) {
    throw new Error(
      "The delivery address country_code is required and must be a two-letter ISO country code, e.g. \"US\"."
    )
  }
  for (const field of ["province", "city", "postal_code"]) {
    const value = candidate[field]
    if (value !== undefined && !isNonEmptyString(value)) {
      throw new Error(
        `The delivery address ${field} must be a non-empty string when provided.`
      )
    }
  }
}

/**
 * Validate one delivery zone definition. Throws an Error describing
 * the first problem found.
 */
export function validateDeliveryZone(
  zone: unknown
): asserts zone is DeliveryZone {
  if (typeof zone !== "object" || zone === null) {
    throw new Error("Each delivery zone must be an object.")
  }
  const candidate = zone as Record<string, unknown>
  if (!isNonEmptyString(candidate.id)) {
    throw new Error("Each delivery zone must have a non-empty string id.")
  }
  if (!isNonEmptyString(candidate.name)) {
    throw new Error(
      `Delivery zone "${String(candidate.id)}" must have a non-empty string name.`
    )
  }
  if (!Array.isArray(candidate.countries)) {
    throw new Error(
      `Delivery zone "${String(candidate.id)}" must have a countries array (empty means every country).`
    )
  }
  for (const country of candidate.countries) {
    if (normalizeCountryCode(country) === undefined) {
      throw new Error(
        `Delivery zone "${String(candidate.id)}" has an invalid country code "${String(country)}": expected a two-letter ISO code, e.g. "US".`
      )
    }
  }
  for (const field of ["regions", "postal_prefixes"]) {
    const value = candidate[field]
    if (value === undefined) {
      continue
    }
    if (
      !Array.isArray(value) ||
      value.some((entry) => !isNonEmptyString(entry))
    ) {
      throw new Error(
        `Delivery zone "${String(candidate.id)}" ${field} must be an array of non-empty strings when provided.`
      )
    }
  }
  const fee = candidate.fee_usd
  if (typeof fee !== "number" || !Number.isFinite(fee) || fee < 0) {
    throw new Error(
      `Delivery zone "${String(candidate.id)}" fee_usd must be a number of 0 or more (USD).`
    )
  }
  const minDays = candidate.estimated_days_min
  const maxDays = candidate.estimated_days_max
  if (
    typeof minDays !== "number" ||
    !Number.isInteger(minDays) ||
    minDays < 0
  ) {
    throw new Error(
      `Delivery zone "${String(candidate.id)}" estimated_days_min must be an integer of 0 or more.`
    )
  }
  if (
    typeof maxDays !== "number" ||
    !Number.isInteger(maxDays) ||
    maxDays < minDays
  ) {
    throw new Error(
      `Delivery zone "${String(candidate.id)}" estimated_days_max must be an integer greater than or equal to estimated_days_min.`
    )
  }
  if (typeof candidate.cash_on_delivery !== "boolean") {
    throw new Error(
      `Delivery zone "${String(candidate.id)}" cash_on_delivery must be a boolean.`
    )
  }
}

/**
 * Validate a list of delivery zones: each zone must be valid and the
 * ids must be unique. Throws an Error describing the first problem.
 */
export function validateDeliveryZones(
  zones: unknown
): asserts zones is DeliveryZone[] {
  if (!Array.isArray(zones)) {
    throw new Error("Delivery zones must be an array.")
  }
  const seenIds = new Set<string>()
  for (const zone of zones) {
    validateDeliveryZone(zone)
    const id = (zone as DeliveryZone).id
    if (seenIds.has(id)) {
      throw new Error(`Duplicate delivery zone id "${id}".`)
    }
    seenIds.add(id)
  }
}

interface NormalizedAddress {
  countryCode: string
  province?: string
  postalCode?: string
}

function normalizeAddress(address: DeliveryAddress): NormalizedAddress {
  return {
    countryCode: normalizeCountryCode(address.country_code)!,
    province:
      address.province !== undefined
        ? normalizeRegionName(address.province)
        : undefined,
    postalCode:
      address.postal_code !== undefined
        ? normalizePostalCode(address.postal_code)
        : undefined,
  }
}

interface ZoneMatch {
  zone: DeliveryZone
  /** Higher is more specific: country 1, region 2, postal prefix 4. */
  score: number
  /** Length of the matched postal prefix, for tie-breaking. */
  matchedPostalPrefixLength: number
}

/**
 * Score one zone against an address. Returns undefined when the zone
 * does not cover the address: the country is not listed (unless the
 * zone covers every country), the province does not match a listed
 * region, or the postal code does not start with a listed prefix.
 */
function scoreZone(
  zone: DeliveryZone,
  address: NormalizedAddress
): ZoneMatch | undefined {
  let score = 0
  if (zone.countries.length > 0) {
    if (!zone.countries.includes(address.countryCode)) {
      return undefined
    }
    score += 1
  }
  if (zone.regions !== undefined && zone.regions.length > 0) {
    if (address.province === undefined) {
      return undefined
    }
    const matches = zone.regions.some(
      (region) => normalizeRegionName(region) === address.province
    )
    if (!matches) {
      return undefined
    }
    score += 2
  }
  let matchedPostalPrefixLength = 0
  if (zone.postal_prefixes !== undefined && zone.postal_prefixes.length > 0) {
    if (address.postalCode === undefined) {
      return undefined
    }
    for (const prefix of zone.postal_prefixes) {
      const normalizedPrefix = normalizePostalCode(prefix)
      if (
        address.postalCode.startsWith(normalizedPrefix) &&
        normalizedPrefix.length > matchedPostalPrefixLength
      ) {
        matchedPostalPrefixLength = normalizedPrefix.length
      }
    }
    if (matchedPostalPrefixLength === 0) {
      return undefined
    }
    score += 4
  }
  return { zone, score, matchedPostalPrefixLength }
}

/**
 * Find the delivery zone covering an address. When several zones
 * match, the most specific one wins (a postal-prefix match beats a
 * region match, which beats a country-only match); ties are broken by
 * the longer matched postal prefix, then by definition order - the
 * first zone defined wins. Returns undefined when no zone covers the
 * address.
 */
export function matchDeliveryZone(
  zones: DeliveryZone[],
  address: DeliveryAddress
): DeliveryZone | undefined {
  validateDeliveryZones(zones)
  validateDeliveryAddress(address)
  const normalized = normalizeAddress(address)
  let best: ZoneMatch | undefined
  for (const zone of zones) {
    const match = scoreZone(zone, normalized)
    if (match === undefined) {
      continue
    }
    if (
      best === undefined ||
      match.score > best.score ||
      (match.score === best.score &&
        match.matchedPostalPrefixLength > best.matchedPostalPrefixLength)
    ) {
      best = match
    }
  }
  return best?.zone
}
