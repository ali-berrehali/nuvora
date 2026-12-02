import {
  buildWhatsAppOrderLink,
  normalizeWhatsAppPhone,
} from "../build-whatsapp-message"
import { WhatsAppOrderSummary } from "../../types"

const sampleOrder: WhatsAppOrderSummary = {
  id: "order_01JTEST123",
  currency_code: "usd",
  items: [
    { title: "Red Backpack", quantity: 2, unit_price: 49.99 },
    {
      title: "Blue Handbag",
      variant_title: "Large / Blue",
      quantity: 1,
      unit_price: 89.99,
    },
  ],
  subtotal: 189.97,
  shipping_total: 5,
  tax_total: 0,
  total: 194.97,
  payment_method: "Cash on Delivery",
  customer: {
    first_name: "John",
    last_name: "Doe",
    phone: "+1 555 987 6543",
    email: "john@example.com",
  },
  delivery: {
    address_1: "123 Main St",
    city: "Springfield",
    postal_code: "12345",
    country_code: "us",
  },
}

describe("normalizeWhatsAppPhone", () => {
  it("strips +, spaces, dashes, and parentheses", () => {
    expect(normalizeWhatsAppPhone("+1 (555) 123-4567")).toBe("15551234567")
  })

  it("keeps a plain digit string", () => {
    expect(normalizeWhatsAppPhone("15551234567")).toBe("15551234567")
  })

  it("rejects a number that is too short", () => {
    expect(() => normalizeWhatsAppPhone("555123")).toThrow(
      "Invalid WhatsApp phone number"
    )
  })

  it("rejects a number with a leading 0", () => {
    expect(() => normalizeWhatsAppPhone("05551234567")).toThrow(
      "Invalid WhatsApp phone number"
    )
  })
})

describe("buildWhatsAppOrderLink", () => {
  it("builds a wa.me URL with the store phone", () => {
    const { whatsapp_url } = buildWhatsAppOrderLink({
      order: sampleOrder,
      phone: "15551234567",
    })

    expect(whatsapp_url).toMatch(/^https:\/\/wa\.me\/15551234567\?text=/)
  })

  it("encodes the message in the URL and decodes back to the message", () => {
    const { message, whatsapp_url } = buildWhatsAppOrderLink({
      order: sampleOrder,
      phone: "15551234567",
    })

    const encoded = whatsapp_url.split("?text=")[1]
    expect(decodeURIComponent(encoded)).toBe(message)
  })

  it("lists every item with quantity and line total", () => {
    const { message } = buildWhatsAppOrderLink({
      order: sampleOrder,
      phone: "15551234567",
    })

    expect(message).toContain("2x Red Backpack - $99.98")
    expect(message).toContain("1x Blue Handbag (Large / Blue) - $89.99")
  })

  it("shows the correct USD totals", () => {
    const { message } = buildWhatsAppOrderLink({
      order: sampleOrder,
      phone: "15551234567",
    })

    expect(message).toContain("Subtotal: $189.97")
    expect(message).toContain("Shipping: $5.00")
    expect(message).toContain("Tax: $0.00")
    expect(message).toContain("Total (USD): $194.97")
  })

  it("includes the payment method, customer, and delivery", () => {
    const { message } = buildWhatsAppOrderLink({
      order: sampleOrder,
      phone: "15551234567",
    })

    expect(message).toContain("Payment: Cash on Delivery")
    expect(message).toContain("John Doe")
    expect(message).toContain("Phone: +1 555 987 6543")
    expect(message).toContain("Email: john@example.com")
    expect(message).toContain("123 Main St, Springfield, 12345, us")
    expect(message).toContain("Order: order_01JTEST123")
  })

  it("omits optional sections when they are absent", () => {
    const { message } = buildWhatsAppOrderLink({
      order: {
        currency_code: "usd",
        items: [{ title: "Red Backpack", quantity: 1, unit_price: 49.99 }],
        subtotal: 49.99,
        shipping_total: 0,
        tax_total: 0,
        total: 49.99,
      },
      phone: "15551234567",
    })

    expect(message).toContain("1x Red Backpack - $49.99")
    expect(message).toContain("Total (USD): $49.99")
    expect(message).not.toContain("Payment:")
    expect(message).not.toContain("Customer:")
    expect(message).not.toContain("Delivery:")
    expect(message).not.toContain("Order:")
  })

  it("rejects a non-USD currency", () => {
    expect(() =>
      buildWhatsAppOrderLink({
        order: { ...sampleOrder, currency_code: "eur" },
        phone: "15551234567",
      })
    ).toThrow("only support USD")
  })

  it("rejects an order with no items", () => {
    expect(() =>
      buildWhatsAppOrderLink({
        order: { ...sampleOrder, items: [] },
        phone: "15551234567",
      })
    ).toThrow("at least one line item")
  })

  it("rejects a total that does not match its parts", () => {
    expect(() =>
      buildWhatsAppOrderLink({
        order: { ...sampleOrder, total: 100 },
        phone: "15551234567",
      })
    ).toThrow("does not match subtotal + shipping + tax")
  })

  it("rejects a zero quantity and a negative price", () => {
    expect(() =>
      buildWhatsAppOrderLink({
        order: {
          ...sampleOrder,
          items: [{ title: "Red Backpack", quantity: 0, unit_price: 49.99 }],
          subtotal: 0,
          total: 5,
        },
        phone: "15551234567",
      })
    ).toThrow("quantity of 1 or more")

    expect(() =>
      buildWhatsAppOrderLink({
        order: {
          ...sampleOrder,
          items: [{ title: "Red Backpack", quantity: 1, unit_price: -1 }],
          subtotal: -1,
          total: 4,
        },
        phone: "15551234567",
      })
    ).toThrow("unit price of 0 or more")
  })

  it("rejects an invalid store phone", () => {
    expect(() =>
      buildWhatsAppOrderLink({ order: sampleOrder, phone: "123" })
    ).toThrow("Invalid WhatsApp phone number")
  })
})
