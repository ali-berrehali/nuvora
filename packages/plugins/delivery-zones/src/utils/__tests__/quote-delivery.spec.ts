import { SEED_DELIVERY_ZONES } from "../../data/seed-zones"
import { quoteDelivery } from "../quote-delivery"

describe("quoteDelivery", () => {
  it("returns the matched zone with its fee, window, and COD flag", () => {
    const quote = quoteDelivery({
      zones: SEED_DELIVERY_ZONES,
      address: {
        country_code: "US",
        province: "New York",
        postal_code: "10001",
      },
    })
    expect(quote).toEqual({
      deliverable: true,
      zone: { id: "local", name: "Local delivery" },
      fee_usd: 4.99,
      currency_code: "usd",
      estimated_days: { min: 1, max: 2 },
      cash_on_delivery: true,
    })
  })

  it("quotes the international zone with no cash on delivery", () => {
    const quote = quoteDelivery({
      zones: SEED_DELIVERY_ZONES,
      address: {
        country_code: "JP",
        province: "Tokyo",
        postal_code: "100-0001",
      },
    })
    expect(quote).toEqual({
      deliverable: true,
      zone: { id: "international", name: "International delivery" },
      fee_usd: 24.99,
      currency_code: "usd",
      estimated_days: { min: 7, max: 14 },
      cash_on_delivery: false,
    })
  })

  it("quotes the neighboring zone for Canada", () => {
    const quote = quoteDelivery({
      zones: SEED_DELIVERY_ZONES,
      address: {
        country_code: "CA",
        province: "Ontario",
        postal_code: "M5V 1J1",
      },
    })
    expect(quote.deliverable).toBe(true)
    if (quote.deliverable) {
      expect(quote.zone.id).toEqual("neighboring")
      expect(quote.fee_usd).toEqual(14.99)
      expect(quote.estimated_days).toEqual({ min: 5, max: 8 })
      expect(quote.cash_on_delivery).toBe(false)
    }
  })

  it("returns not-deliverable when no zone covers the address", () => {
    const quote = quoteDelivery({
      zones: SEED_DELIVERY_ZONES.slice(0, 3),
      address: {
        country_code: "FR",
        province: "Paris",
        postal_code: "75001",
      },
    })
    expect(quote).toEqual({
      deliverable: false,
      reason: "No delivery zone covers this address.",
    })
  })

  it("rounds the fee to whole cents", () => {
    const quote = quoteDelivery({
      zones: [
        {
          id: "odd-fee",
          name: "Odd fee",
          countries: ["US"],
          fee_usd: 4.995,
          estimated_days_min: 1,
          estimated_days_max: 1,
          cash_on_delivery: false,
        },
      ],
      address: { country_code: "US" },
    })
    expect(quote.deliverable).toBe(true)
    if (quote.deliverable) {
      expect(quote.fee_usd).toEqual(5)
    }
  })

  it("throws on an invalid address", () => {
    expect(() =>
      quoteDelivery({
        zones: SEED_DELIVERY_ZONES,
        address: { country_code: "USA" },
      })
    ).toThrow("country_code")
  })

  it("throws on invalid zones", () => {
    expect(() =>
      quoteDelivery({
        zones: [
          {
            id: "bad",
            name: "Bad",
            countries: ["US"],
            fee_usd: -1,
            estimated_days_min: 1,
            estimated_days_max: 1,
            cash_on_delivery: false,
          },
        ],
        address: { country_code: "US" },
      })
    ).toThrow("fee_usd")
  })
})
