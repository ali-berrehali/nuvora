import { buildPosSale } from "../build-pos-sale"
import { buildPosReceipt } from "../build-pos-receipt"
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

describe("buildPosReceipt", () => {
  it("builds the receipt for the demo walk-in sale", () => {
    const sale = buildPosSale(DEMO_POS_SALE_INPUT)
    const receipt = buildPosReceipt(sale)

    expect(receipt.store_name).toEqual("Nuvora")
    expect(receipt.sale_id).toEqual(sale.id)
    expect(receipt.order_id).toEqual(sale.order_id)
    expect(receipt.cashier).toEqual("Alex")
    expect(receipt.lines).toEqual([
      {
        description: "Red Backpack (Large / Red)",
        quantity: 1,
        unit_price: 49.99,
        line_total: 49.99,
      },
      {
        description: "Water Bottle",
        quantity: 2,
        unit_price: 19.99,
        line_total: 39.98,
      },
    ])
    expect(receipt.subtotal).toEqual(89.97)
    expect(receipt.delivery_fee_usd).toEqual(0)
    expect(receipt.total).toEqual(89.97)
    expect(receipt.fulfillment_label).toEqual("Pickup in store")
    expect(receipt.payment).toEqual({
      method: "cash",
      amount_tendered: 100,
      change_due: 10.03,
      status: "captured",
    })

    expect(receipt.text).toContain("NUVORA")
    expect(receipt.text).toContain("Point of Sale")
    expect(receipt.text).toContain(`Order: ${sale.order_id}`)
    expect(receipt.text).toContain("Cashier: Alex")
    expect(receipt.text).toContain("1x Red Backpack (Large / Red)")
    expect(receipt.text).toContain("2x Water Bottle")
    expect(receipt.text).toContain("$89.97")
    expect(receipt.text).toContain("Payment: Cash")
    expect(receipt.text).toContain("$100.00")
    expect(receipt.text).toContain("$10.03")
    expect(receipt.text).toContain("Thank you for shopping at Nuvora!")
  })

  it("keeps every text line within the 40-column receipt width", () => {
    const sale = buildPosSale(DEMO_POS_SALE_INPUT)
    const receipt = buildPosReceipt(sale)

    for (const line of receipt.text.split("\n")) {
      expect(line.length).toBeLessThanOrEqual(40)
    }
  })

  it("shows the delivery zone and fee on a delivery receipt", () => {
    const input: PosCheckoutInput = {
      ...DEMO_POS_SALE_INPUT,
      fulfillment: { type: "delivery", delivery_quote: localQuote },
    }
    const receipt = buildPosReceipt(buildPosSale(input))

    expect(receipt.fulfillment_label).toEqual("Delivery - Local delivery")
    expect(receipt.delivery_fee_usd).toEqual(4.99)
    expect(receipt.total).toEqual(94.96)
    expect(receipt.text).toContain("Delivery - Local delivery")
    expect(receipt.text).toContain("$4.99")
    expect(receipt.text).toContain("$94.96")
  })

  it("shows the card reference and no change on a card receipt", () => {
    const input: PosCheckoutInput = {
      ...DEMO_POS_SALE_INPUT,
      payment: { method: "card", card_reference: "AUTH-1234" },
    }
    const receipt = buildPosReceipt(buildPosSale(input))

    expect(receipt.text).toContain("Payment: Card")
    expect(receipt.text).toContain("Reference: AUTH-1234")
    expect(receipt.text).not.toContain("Change")
  })
})
