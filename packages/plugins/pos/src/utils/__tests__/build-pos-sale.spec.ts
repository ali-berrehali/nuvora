import { buildPosSale } from "../build-pos-sale"
import { DEMO_POS_SALE_INPUT } from "../../data/demo-sale"
import { PosCheckoutInput } from "../../types"

const localQuote = {
  deliverable: true as const,
  zone: { id: "local", name: "Local delivery" },
  fee_usd: 4.99,
  currency_code: "usd" as const,
  estimated_days: { min: 1, max: 2 },
  cash_on_delivery: true,
}

const noCodQuote = {
  ...localQuote,
  zone: { id: "neighboring", name: "Neighboring countries" },
  fee_usd: 14.99,
  estimated_days: { min: 5, max: 8 },
  cash_on_delivery: false,
}

const notDeliverableQuote = {
  deliverable: false as const,
  reason: "No delivery zone covers this address.",
}

function baseInput(): PosCheckoutInput {
  return {
    currency_code: "usd",
    items: [
      {
        variant_id: "variant_backpack",
        title: "Red Backpack",
        variant_title: "Large / Red",
        unit_price: 49.99,
        quantity: 1,
      },
      {
        variant_id: "variant_bottle",
        title: "Water Bottle",
        unit_price: 19.99,
        quantity: 2,
      },
    ],
    fulfillment: { type: "pickup" },
    payment: { method: "cash", amount_tendered: 100 },
    cashier: "Alex",
  }
}

describe("buildPosSale", () => {
  it("builds a pickup cash sale with totals and change due", () => {
    const sale = buildPosSale(baseInput())

    expect(sale.currency_code).toEqual("usd")
    expect(sale.items).toEqual([
      {
        variant_id: "variant_backpack",
        title: "Red Backpack",
        variant_title: "Large / Red",
        quantity: 1,
        unit_price: 49.99,
        line_total: 49.99,
      },
      {
        variant_id: "variant_bottle",
        title: "Water Bottle",
        variant_title: undefined,
        quantity: 2,
        unit_price: 19.99,
        line_total: 39.98,
      },
    ])
    expect(sale.subtotal).toEqual(89.97)
    expect(sale.delivery_fee_usd).toEqual(0)
    expect(sale.tax_total).toEqual(0)
    expect(sale.total).toEqual(89.97)
    expect(sale.fulfillment).toEqual({ type: "pickup" })
    expect(sale.payment).toEqual({
      method: "cash",
      amount_tendered: 100,
      change_due: 10.03,
      status: "captured",
    })
    expect(sale.cashier).toEqual("Alex")
    expect(sale.id).toMatch(/^pos_/)
    expect(sale.order_id).toMatch(/^order_/)
    expect(sale.order).toMatchObject({
      id: sale.order_id,
      currency_code: "usd",
      subtotal: 89.97,
      shipping_total: 0,
      tax_total: 0,
      total: 89.97,
      payment_method: "cash",
      fulfillment_type: "pickup",
    })
  })

  it("builds the demo walk-in sale", () => {
    const sale = buildPosSale(DEMO_POS_SALE_INPUT)

    expect(sale.subtotal).toEqual(89.97)
    expect(sale.delivery_fee_usd).toEqual(0)
    expect(sale.total).toEqual(89.97)
    expect(sale.payment).toEqual({
      method: "cash",
      amount_tendered: 100,
      change_due: 10.03,
      status: "captured",
    })
  })

  it("applies the delivery zone fee for a delivery sale", () => {
    const input = baseInput()
    input.fulfillment = { type: "delivery", delivery_quote: localQuote }

    const sale = buildPosSale(input)

    expect(sale.delivery_fee_usd).toEqual(4.99)
    expect(sale.total).toEqual(94.96)
    expect(sale.fulfillment).toEqual({
      type: "delivery",
      zone: { id: "local", name: "Local delivery" },
      estimated_days: { min: 1, max: 2 },
    })
    expect(sale.payment).toEqual({
      method: "cash",
      amount_tendered: 100,
      change_due: 5.04,
      status: "captured",
    })
    expect(sale.order.shipping_total).toEqual(4.99)
    expect(sale.order.fulfillment_type).toEqual("delivery")
  })

  it("rejects a delivery the quote says is not deliverable", () => {
    const input = baseInput()
    input.fulfillment = {
      type: "delivery",
      delivery_quote: notDeliverableQuote,
    }

    expect(() => buildPosSale(input)).toThrow("cannot be delivered")
  })

  it("rejects cash on delivery in a zone without cash on delivery", () => {
    const input = baseInput()
    input.fulfillment = { type: "delivery", delivery_quote: noCodQuote }

    expect(() => buildPosSale(input)).toThrow(
      "Cash on delivery is not available"
    )
  })

  it("allows a card payment for a delivery in a zone without cash on delivery", () => {
    const input = baseInput()
    input.fulfillment = { type: "delivery", delivery_quote: noCodQuote }
    input.payment = { method: "card", card_reference: "AUTH-1234" }

    const sale = buildPosSale(input)

    expect(sale.total).toEqual(104.96)
    expect(sale.payment).toEqual({
      method: "card",
      card_reference: "AUTH-1234",
      status: "authorized",
    })
  })

  it("records a card payment as authorized with its reference", () => {
    const input = baseInput()
    input.payment = { method: "card", card_reference: "AUTH-1234" }

    const sale = buildPosSale(input)

    expect(sale.total).toEqual(89.97)
    expect(sale.payment).toEqual({
      method: "card",
      card_reference: "AUTH-1234",
      status: "authorized",
    })
    expect(sale.order.payment_method).toEqual("card")
  })

  it("rejects a card payment without a terminal reference", () => {
    const input = baseInput()
    input.payment = { method: "card", card_reference: "" }

    expect(() => buildPosSale(input)).toThrow("terminal reference")
  })

  it("rejects an amount tendered below the total", () => {
    const input = baseInput()
    input.payment = { method: "cash", amount_tendered: 50 }

    expect(() => buildPosSale(input)).toThrow("Insufficient amount tendered")
  })

  it("returns no change when the exact total is tendered", () => {
    const input = baseInput()
    input.payment = { method: "cash", amount_tendered: 89.97 }

    const sale = buildPosSale(input)

    expect(sale.payment).toEqual({
      method: "cash",
      amount_tendered: 89.97,
      change_due: 0,
      status: "captured",
    })
  })

  it("rejects an empty cart", () => {
    const input = baseInput()
    input.items = []

    expect(() => buildPosSale(input)).toThrow("at least one line item")
  })

  it("rejects a quantity below 1", () => {
    const input = baseInput()
    input.items[0].quantity = 0

    expect(() => buildPosSale(input)).toThrow("quantity of 1 or more")
  })

  it("rejects a negative unit price", () => {
    const input = baseInput()
    input.items[0].unit_price = -5

    expect(() => buildPosSale(input)).toThrow("unit price of 0 or more")
  })

  it("rejects a currency other than USD", () => {
    const input = baseInput()
    input.currency_code = "eur"

    expect(() => buildPosSale(input)).toThrow("only supports USD")
  })

  it("rejects an unknown fulfillment type", () => {
    const input = baseInput() as any
    input.fulfillment = { type: "drone" }

    expect(() => buildPosSale(input)).toThrow("Unknown fulfillment type")
  })

  it("rejects an unknown payment method", () => {
    const input = baseInput() as any
    input.payment = { method: "check" }

    expect(() => buildPosSale(input)).toThrow("Unknown payment method")
  })
})
