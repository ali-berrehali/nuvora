import { MedusaError } from "@medusajs/framework/utils"
import {
  CampaignRule,
  CampaignRuleType,
  CustomerProfile,
  MatchedCampaign,
  MatchCampaignsInput,
  MatchCampaignsOutput,
} from "../types"
import { formatUsdAmount, roundToCents } from "./format-usd"

/** Default days of inactivity after which a customer counts as lapsed. */
export const DEFAULT_WIN_BACK_DAYS = 30

const MS_PER_DAY = 24 * 60 * 60 * 1000

function validateCustomer(customer: CustomerProfile): void {
  if (!customer || typeof customer !== "object") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A customer profile is required to match campaigns."
    )
  }

  if (!customer.email) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The customer profile needs an email."
    )
  }

  if (
    !Number.isInteger(customer.order_count) ||
    customer.order_count < 0
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The customer order count must be an integer of 0 or more."
    )
  }

  if (
    customer.birth_month !== undefined &&
    (!Number.isInteger(customer.birth_month) ||
      customer.birth_month < 1 ||
      customer.birth_month > 12)
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The customer birth month must be an integer from 1 to 12."
    )
  }

  if (customer.last_order_at !== undefined && customer.last_order_at !== null) {
    if (Number.isNaN(new Date(customer.last_order_at).getTime())) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `The customer last order date "${customer.last_order_at}" is invalid. Use an ISO 8601 date.`
      )
    }
  }
}

function validateCampaign(campaign: CampaignRule): void {
  if (!campaign || typeof campaign !== "object") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A campaign rule is required to match campaigns."
    )
  }

  if (!campaign.id) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A campaign rule needs an id."
    )
  }

  if (
    campaign.type !== "first-order" &&
    campaign.type !== "win-back" &&
    campaign.type !== "birthday"
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Campaign "${campaign.id}" has an unknown type "${campaign.type}". Use "first-order", "win-back", or "birthday".`
    )
  }

  const discount = campaign.discount
  if (!discount || typeof discount !== "object") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Campaign "${campaign.id}" needs a discount.`
    )
  }

  if (!discount.code) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Campaign "${campaign.id}" needs a discount code.`
    )
  }

  if (discount.type === "percentage") {
    if (
      typeof discount.value !== "number" ||
      discount.value <= 0 ||
      discount.value > 100
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Campaign "${campaign.id}" percentage discount must be more than 0 and at most 100.`
      )
    }
  } else if (discount.type === "fixed") {
    if (typeof discount.value !== "number" || discount.value <= 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Campaign "${campaign.id}" fixed discount must be more than 0 dollars.`
      )
    }
  } else {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Campaign "${campaign.id}" has an unknown discount type "${discount.type}". Use "percentage" or "fixed".`
    )
  }

  if (
    campaign.type === "win-back" &&
    campaign.inactivity_days !== undefined &&
    (!Number.isInteger(campaign.inactivity_days) ||
      campaign.inactivity_days < 0)
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Campaign "${campaign.id}" inactivity days must be an integer of 0 or more.`
    )
  }

  for (const field of ["starts_at", "ends_at"] as const) {
    const value = campaign[field]
    if (value !== undefined && Number.isNaN(new Date(value).getTime())) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Campaign "${campaign.id}" has an invalid ${field} "${value}". Use an ISO 8601 date.`
      )
    }
  }
}

function isWithinWindow(campaign: CampaignRule, now: Date): boolean {
  if (campaign.starts_at && new Date(campaign.starts_at) > now) {
    return false
  }
  if (campaign.ends_at && new Date(campaign.ends_at) < now) {
    return false
  }
  return true
}

function matchesFirstOrder(customer: CustomerProfile): boolean {
  return customer.order_count === 0
}

function matchesWinBack(
  customer: CustomerProfile,
  campaign: CampaignRule,
  now: Date
): boolean {
  if (customer.order_count === 0 || !customer.last_order_at) {
    return false
  }
  const inactivityDays =
    campaign.inactivity_days === undefined
      ? DEFAULT_WIN_BACK_DAYS
      : campaign.inactivity_days
  const idleDays =
    (now.getTime() - new Date(customer.last_order_at).getTime()) / MS_PER_DAY
  return idleDays >= inactivityDays
}

function matchesBirthday(
  customer: CustomerProfile,
  now: Date
): boolean {
  if (customer.birth_month === undefined) {
    return false
  }
  // Months are compared in UTC so the result does not depend on the
  // server timezone.
  return customer.birth_month === now.getUTCMonth() + 1
}

function matchesRule(
  customer: CustomerProfile,
  campaign: CampaignRule,
  now: Date
): boolean {
  switch (campaign.type) {
    case "first-order":
      return matchesFirstOrder(customer)
    case "win-back":
      return matchesWinBack(customer, campaign, now)
    case "birthday":
      return matchesBirthday(customer, now)
  }
}

function buildOfferText(campaign: CampaignRule): string {
  if (campaign.discount.type === "percentage") {
    return `${campaign.discount.value}% off`
  }
  return `${formatUsdAmount(roundToCents(campaign.discount.value))} off`
}

function buildMessage(
  customer: CustomerProfile,
  campaign: CampaignRule,
  offerText: string
): string {
  const firstName = customer.first_name
  const greeting = firstName ? `Hi ${firstName}! ` : "Hi! "

  if (campaign.type === "first-order") {
    return (
      `${greeting}Welcome to Nuvora! Enjoy ${offerText} your first order ` +
      `with code ${campaign.discount.code}.`
    )
  }
  if (campaign.type === "win-back") {
    return (
      `${greeting}We miss you at Nuvora! Come back with ${offerText} ` +
      `your next order using code ${campaign.discount.code}.`
    )
  }
  return (
    `${greeting}Happy birthday month! Celebrate with ${offerText} ` +
    `your next order using code ${campaign.discount.code}.`
  )
}

function toMatchedCampaign(
  customer: CustomerProfile,
  campaign: CampaignRule
): MatchedCampaign {
  return {
    campaign_id: campaign.id,
    campaign_name: campaign.name,
    campaign_type: campaign.type as CampaignRuleType,
    discount_code: campaign.discount.code,
    discount_type: campaign.discount.type,
    discount_value: campaign.discount.value,
    offer_text: buildOfferText(campaign),
    message: buildMessage(customer, campaign, buildOfferText(campaign)),
  }
}

/**
 * Match the campaigns a customer qualifies for. Each campaign is
 * evaluated once and appears at most once in the result, even when
 * the configuration lists it twice. First-order and win-back never
 * match the same customer: win-back needs a previous order and
 * first-order needs none. A birthday campaign can combine with
 * either.
 *
 * Inactive campaigns and campaigns outside their date window never
 * match.
 */
export function matchCampaigns({
  customer,
  campaigns,
  now,
}: MatchCampaignsInput): MatchCampaignsOutput {
  validateCustomer(customer)

  if (!Array.isArray(campaigns)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A list of campaign rules is required to match campaigns."
    )
  }

  const referenceTime = now ? new Date(now) : new Date()
  if (Number.isNaN(referenceTime.getTime())) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Invalid reference time "${now}". Use an ISO 8601 date.`
    )
  }

  const matched: MatchedCampaign[] = []
  const seenIds = new Set<string>()

  for (const campaign of campaigns) {
    validateCampaign(campaign)

    // No double-matching: a campaign id is evaluated only once.
    if (seenIds.has(campaign.id)) {
      continue
    }
    seenIds.add(campaign.id)

    if (campaign.active === false) {
      continue
    }
    if (!isWithinWindow(campaign, referenceTime)) {
      continue
    }
    if (!matchesRule(customer, campaign, referenceTime)) {
      continue
    }

    matched.push(toMatchedCampaign(customer, campaign))
  }

  return { matched }
}
