import { DEMO_CAMPAIGNS } from "../../data/demo-campaigns"
import { DEMO_CUSTOMERS } from "../../data/demo-data"
import { CampaignRule, CustomerProfile } from "../../types"
import { matchCampaigns } from "../match-campaigns"

// Reference time: 2026-12-02, so December is the birthday month.
const NOW = "2026-12-02T19:30:00.000Z"

function customer(
  overrides: Partial<CustomerProfile> = {}
): CustomerProfile {
  return {
    email: "customer@example.com",
    first_name: "Alex",
    order_count: 0,
    last_order_at: null,
    ...overrides,
  }
}

function firstOrderCampaign(): CampaignRule {
  return {
    id: "camp_welcome",
    name: "First order welcome",
    type: "first-order",
    discount: { type: "percentage", value: 10, code: "WELCOME10" },
  }
}

function winBackCampaign(): CampaignRule {
  return {
    id: "camp_win_back",
    name: "Win-back lapsed customers",
    type: "win-back",
    discount: { type: "percentage", value: 15, code: "COMEBACK15" },
    inactivity_days: 30,
  }
}

function birthdayCampaign(): CampaignRule {
  return {
    id: "camp_birthday",
    name: "Birthday month offer",
    type: "birthday",
    discount: { type: "fixed", value: 20, code: "BIRTHDAY20" },
  }
}

describe("matchCampaigns - first-order", () => {
  it("matches a first-time customer", () => {
    const { matched } = matchCampaigns({
      customer: customer({ order_count: 0 }),
      campaigns: [firstOrderCampaign(), winBackCampaign(), birthdayCampaign()],
      now: NOW,
    })
    expect(matched.map((m) => m.discount_code)).toEqual(["WELCOME10"])
    expect(matched[0].offer_text).toBe("10% off")
    expect(matched[0].message).toContain("WELCOME10")
    expect(matched[0].message).toContain("10% off")
  })

  it("does not match a returning customer", () => {
    const { matched } = matchCampaigns({
      customer: customer({
        order_count: 2,
        last_order_at: "2026-11-22T10:00:00.000Z",
      }),
      campaigns: [firstOrderCampaign()],
      now: NOW,
    })
    expect(matched).toEqual([])
  })
})

describe("matchCampaigns - win-back", () => {
  it("matches a customer inactive for 30+ days", () => {
    const { matched } = matchCampaigns({
      customer: customer({
        order_count: 3,
        // 45 days before NOW.
        last_order_at: "2026-10-18T10:00:00.000Z",
        birth_month: 6,
      }),
      campaigns: [firstOrderCampaign(), winBackCampaign(), birthdayCampaign()],
      now: NOW,
    })
    expect(matched.map((m) => m.discount_code)).toEqual(["COMEBACK15"])
    expect(matched[0].offer_text).toBe("15% off")
  })

  it("matches exactly at the 30 day boundary", () => {
    const { matched } = matchCampaigns({
      customer: customer({
        order_count: 1,
        // Exactly 30 days before NOW.
        last_order_at: "2026-11-02T19:30:00.000Z",
      }),
      campaigns: [winBackCampaign()],
      now: NOW,
    })
    expect(matched.map((m) => m.discount_code)).toEqual(["COMEBACK15"])
  })

  it("does not match a customer inactive for less than 30 days", () => {
    const { matched } = matchCampaigns({
      customer: customer({
        order_count: 2,
        // 10 days before NOW.
        last_order_at: "2026-11-22T10:00:00.000Z",
      }),
      campaigns: [winBackCampaign()],
      now: NOW,
    })
    expect(matched).toEqual([])
  })

  it("respects a custom inactivity threshold", () => {
    const campaign = winBackCampaign()
    campaign.inactivity_days = 60
    const { matched } = matchCampaigns({
      customer: customer({
        order_count: 3,
        // 45 days before NOW: past 30, short of 60.
        last_order_at: "2026-10-18T10:00:00.000Z",
      }),
      campaigns: [campaign],
      now: NOW,
    })
    expect(matched).toEqual([])
  })

  it("never matches a first-time customer", () => {
    const { matched } = matchCampaigns({
      customer: customer({ order_count: 0, last_order_at: null }),
      campaigns: [winBackCampaign()],
      now: NOW,
    })
    expect(matched).toEqual([])
  })
})

describe("matchCampaigns - birthday", () => {
  it("matches in the customer's birthday month", () => {
    const { matched } = matchCampaigns({
      customer: customer({
        order_count: 2,
        last_order_at: "2026-11-22T10:00:00.000Z",
        birth_month: 12,
      }),
      campaigns: [birthdayCampaign()],
      now: NOW,
    })
    expect(matched.map((m) => m.discount_code)).toEqual(["BIRTHDAY20"])
    expect(matched[0].offer_text).toBe("$20.00 off")
    expect(matched[0].discount_type).toBe("fixed")
    expect(matched[0].discount_value).toBe(20)
    expect(matched[0].message).toContain("BIRTHDAY20")
    expect(matched[0].message).toContain("$20.00 off")
  })

  it("does not match outside the birthday month", () => {
    const { matched } = matchCampaigns({
      customer: customer({ birth_month: 6 }),
      campaigns: [birthdayCampaign()],
      now: NOW,
    })
    expect(matched).toEqual([])
  })

  it("does not match when the birth month is unknown", () => {
    const { matched } = matchCampaigns({
      customer: customer({ birth_month: undefined }),
      campaigns: [birthdayCampaign()],
      now: NOW,
    })
    expect(matched).toEqual([])
  })

  it("combines with a first-order campaign", () => {
    const { matched } = matchCampaigns({
      customer: customer({ order_count: 0, birth_month: 12 }),
      campaigns: [firstOrderCampaign(), birthdayCampaign()],
      now: NOW,
    })
    expect(matched.map((m) => m.discount_code)).toEqual([
      "WELCOME10",
      "BIRTHDAY20",
    ])
  })
})

describe("matchCampaigns - no double-matching", () => {
  it("matches a duplicated campaign id only once", () => {
    const { matched } = matchCampaigns({
      customer: customer({ order_count: 0 }),
      campaigns: [firstOrderCampaign(), firstOrderCampaign()],
      now: NOW,
    })
    expect(matched.map((m) => m.discount_code)).toEqual(["WELCOME10"])
  })
})

describe("matchCampaigns - scheduling and status", () => {
  it("never matches an inactive campaign", () => {
    const campaign = firstOrderCampaign()
    campaign.active = false
    const { matched } = matchCampaigns({
      customer: customer({ order_count: 0 }),
      campaigns: [campaign],
      now: NOW,
    })
    expect(matched).toEqual([])
  })

  it("never matches before the campaign starts", () => {
    const campaign = firstOrderCampaign()
    campaign.starts_at = "2026-12-10T00:00:00.000Z"
    const { matched } = matchCampaigns({
      customer: customer({ order_count: 0 }),
      campaigns: [campaign],
      now: NOW,
    })
    expect(matched).toEqual([])
  })

  it("never matches after the campaign ends", () => {
    const campaign = firstOrderCampaign()
    campaign.ends_at = "2026-11-30T23:59:59.000Z"
    const { matched } = matchCampaigns({
      customer: customer({ order_count: 0 }),
      campaigns: [campaign],
      now: NOW,
    })
    expect(matched).toEqual([])
  })

  it("matches inside the campaign window", () => {
    const campaign = firstOrderCampaign()
    campaign.starts_at = "2026-12-01T00:00:00.000Z"
    campaign.ends_at = "2026-12-31T23:59:59.000Z"
    const { matched } = matchCampaigns({
      customer: customer({ order_count: 0 }),
      campaigns: [campaign],
      now: NOW,
    })
    expect(matched.map((m) => m.discount_code)).toEqual(["WELCOME10"])
  })
})

describe("matchCampaigns - demo data", () => {
  it("matches the demo campaigns for each demo customer", () => {
    const [newCustomer, lapsedCustomer, recentCustomer] = DEMO_CUSTOMERS

    expect(
      matchCampaigns({
        customer: newCustomer,
        campaigns: DEMO_CAMPAIGNS,
        now: NOW,
      }).matched.map((m) => m.discount_code)
    ).toEqual(["WELCOME10", "BIRTHDAY20"])

    expect(
      matchCampaigns({
        customer: lapsedCustomer,
        campaigns: DEMO_CAMPAIGNS,
        now: NOW,
      }).matched.map((m) => m.discount_code)
    ).toEqual(["COMEBACK15"])

    expect(
      matchCampaigns({
        customer: recentCustomer,
        campaigns: DEMO_CAMPAIGNS,
        now: NOW,
      }).matched
    ).toEqual([])
  })
})

describe("matchCampaigns - validation", () => {
  it("rejects a percentage discount above 100", () => {
    const campaign = firstOrderCampaign()
    campaign.discount.value = 150
    expect(() =>
      matchCampaigns({
        customer: customer(),
        campaigns: [campaign],
        now: NOW,
      })
    ).toThrow("at most 100")
  })

  it("rejects a fixed discount of zero", () => {
    const campaign = birthdayCampaign()
    campaign.discount.value = 0
    expect(() =>
      matchCampaigns({
        customer: customer(),
        campaigns: [campaign],
        now: NOW,
      })
    ).toThrow("more than 0 dollars")
  })

  it("rejects a campaign without a discount code", () => {
    const campaign = firstOrderCampaign()
    campaign.discount.code = ""
    expect(() =>
      matchCampaigns({
        customer: customer(),
        campaigns: [campaign],
        now: NOW,
      })
    ).toThrow("needs a discount code")
  })

  it("rejects an unknown campaign type", () => {
    const campaign = firstOrderCampaign()
    // @ts-expect-error - testing an invalid type at runtime.
    campaign.type = "seasonal"
    expect(() =>
      matchCampaigns({
        customer: customer(),
        campaigns: [campaign],
        now: NOW,
      })
    ).toThrow("unknown type")
  })

  it("rejects a customer without an email", () => {
    expect(() =>
      matchCampaigns({
        customer: customer({ email: "" }),
        campaigns: [firstOrderCampaign()],
        now: NOW,
      })
    ).toThrow("needs an email")
  })

  it("rejects an invalid birth month", () => {
    expect(() =>
      matchCampaigns({
        customer: customer({ birth_month: 13 }),
        campaigns: [birthdayCampaign()],
        now: NOW,
      })
    ).toThrow("from 1 to 12")
  })

  it("rejects an invalid reference time", () => {
    expect(() =>
      matchCampaigns({
        customer: customer(),
        campaigns: [firstOrderCampaign()],
        now: "not-a-date",
      })
    ).toThrow("Invalid reference time")
  })
})
