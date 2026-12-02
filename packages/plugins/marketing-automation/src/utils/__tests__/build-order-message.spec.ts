import { MarketingOrderSummary } from "../../types"
import { buildOrderMessage } from "../build-order-message"

const STORE_URL = "https://shop.example.com"
const STORE_PHONE = "15551234567"

function order(
  overrides: Partial<MarketingOrderSummary> = {}
): MarketingOrderSummary {
  return {
    id: "order_01JTEST",
    currency_code: "usd",
    items: [
      {
        title: "Red Backpack",
        variant_title: "Large / Red",
        quantity: 1,
        unit_price: 49.99,
      },
      { title: "Water Bottle", quantity: 2, unit_price: 19.99 },
    ],
    subtotal: 89.97,
    shipping_total: 4.99,
    tax_total: 7.6,
    total: 102.56,
    customer: { first_name: "Alex", email: "alex@example.com" },
    delivery: {
      address_1: "123 Main Street",
      city: "Springfield",
      postal_code: "01101",
      country_code: "US",
    },
    payment_method: "Cash on Delivery",
    tracking_number: "TRK123456789",
    tracking_url: "https://tracking.example.com/TRK123456789",
    estimated_delivery: "2026-12-05",
    ...overrides,
  }
}

describe("buildOrderMessage - confirmation", () => {
  it("builds the confirmation email with items and USD totals", () => {
    const result = buildOrderMessage({
      order: order(),
      kind: "confirmation",
      store_url: STORE_URL,
      store_phone: STORE_PHONE,
    })

    expect(result.email_subject).toBe(
      "Your Nuvora order order_01JTEST is confirmed"
    )
    expect(result.email_body).toBe(
      [
        "Hi Alex,",
        "",
        "Thank you for your order! Your Nuvora order order_01JTEST is confirmed.",
        "",
        "1x Red Backpack (Large / Red) - $49.99",
        "2x Water Bottle - $39.98",
        "",
        "Subtotal: $89.97",
        "Shipping: $4.99",
        "Tax: $7.60",
        "Total (USD): $102.56",
        "",
        "Payment: Cash on Delivery",
        "",
        "Delivery:",
        "123 Main Street, Springfield, 01101, US",
        "",
        "View your order: https://shop.example.com/orders/order_01JTEST",
        "",
        "Thanks,",
        "The Nuvora team",
      ].join("\n")
    )
  })

  it("builds the short WhatsApp confirmation with a wa.me link", () => {
    const result = buildOrderMessage({
      order: order(),
      kind: "confirmation",
      store_url: STORE_URL,
      store_phone: STORE_PHONE,
    })

    expect(result.whatsapp_message).toBe(
      [
        "Hi Alex! Your Nuvora order order_01JTEST is confirmed. Thank you!",
        "",
        "1x Red Backpack (Large / Red) - $49.99",
        "2x Water Bottle - $39.98",
        "",
        "Total (USD): $102.56",
        "",
        "View your order: https://shop.example.com/orders/order_01JTEST",
      ].join("\n")
    )
    expect(result.whatsapp_url).toMatch(
      /^https:\/\/wa\.me\/15551234567\?text=/
    )
  })
})

describe("buildOrderMessage - shipped", () => {
  it("includes the tracking number, tracking URL, and estimate", () => {
    const result = buildOrderMessage({
      order: order(),
      kind: "shipped",
      store_url: STORE_URL,
    })

    expect(result.email_subject).toBe(
      "Your Nuvora order order_01JTEST is on its way"
    )
    expect(result.email_body).toContain("Tracking number: TRK123456789")
    expect(result.email_body).toContain(
      "Track your order: https://tracking.example.com/TRK123456789"
    )
    expect(result.email_body).toContain("Estimated delivery: 2026-12-05")
    expect(result.whatsapp_message).toContain(
      "Tracking number: TRK123456789"
    )
    expect(result.whatsapp_message).toContain(
      "Track your order: https://tracking.example.com/TRK123456789"
    )
  })

  it("omits the tracking block when there is no tracking info", () => {
    const result = buildOrderMessage({
      order: order({
        tracking_number: undefined,
        tracking_url: undefined,
        estimated_delivery: undefined,
      }),
      kind: "shipped",
    })

    expect(result.email_body).not.toContain("Tracking number")
    expect(result.email_body).not.toContain("Track your order")
    expect(result.whatsapp_message).not.toContain("Tracking number")
  })
})

describe("buildOrderMessage - delivered", () => {
  it("builds the delivery message", () => {
    const result = buildOrderMessage({
      order: order(),
      kind: "delivered",
      store_url: STORE_URL,
    })

    expect(result.email_subject).toBe(
      "Your Nuvora order order_01JTEST has been delivered"
    )
    expect(result.email_body).toContain(
      "Your Nuvora order order_01JTEST has been delivered."
    )
    expect(result.whatsapp_message).toContain(
      "Your Nuvora order order_01JTEST has been delivered. Enjoy!"
    )
    expect(result.email_body).toContain("Total (USD): $102.56")
  })
})

describe("buildOrderMessage - validation", () => {
  it("omits the wa.me link when no store phone is given", () => {
    const result = buildOrderMessage({
      order: order(),
      kind: "confirmation",
    })
    expect(result.whatsapp_url).toBeUndefined()
    expect(result.whatsapp_message).toContain("Total (USD): $102.56")
  })

  it("rejects an order whose total does not match its parts", () => {
    expect(() =>
      buildOrderMessage({ order: order({ total: 1 }), kind: "confirmation" })
    ).toThrow("does not match subtotal + shipping + tax")
  })

  it("rejects a non-USD order", () => {
    expect(() =>
      buildOrderMessage({
        order: order({ currency_code: "eur" }),
        kind: "confirmation",
      })
    ).toThrow("only support USD")
  })

  it("rejects an order with no items", () => {
    expect(() =>
      buildOrderMessage({
        order: order({ items: [], subtotal: 0, total: 0 }),
        kind: "confirmation",
      })
    ).toThrow("at least one line item")
  })

  it("rejects an unknown message kind", () => {
    expect(() =>
      buildOrderMessage({
        order: order(),
        // @ts-expect-error - testing an invalid kind at runtime.
        kind: "cancelled",
      })
    ).toThrow('Unknown order message kind "cancelled"')
  })
})
