import { POST } from "../route"
import { DEMO_POS_SALE_INPUT } from "../../../../../data/demo-sale"

function mockRes() {
  return { json: jest.fn() }
}

const localQuote = {
  deliverable: true as const,
  zone: { id: "local", name: "Local delivery" },
  fee_usd: 4.99,
  currency_code: "usd" as const,
  estimated_days: { min: 1, max: 2 },
  cash_on_delivery: true,
}

describe("POST /store/pos/checkout", () => {
  it("returns the sale and receipt for a valid pickup cash sale", async () => {
    const res = mockRes()
    await POST({ body: DEMO_POS_SALE_INPUT } as any, res as any)

    expect(res.json).toHaveBeenCalledTimes(1)
    const body = res.json.mock.calls[0][0]
    expect(body.sale.total).toEqual(89.97)
    expect(body.sale.payment).toEqual({
      method: "cash",
      amount_tendered: 100,
      change_due: 10.03,
      status: "captured",
    })
    expect(body.receipt.store_name).toEqual("Nuvora")
    expect(body.receipt.total).toEqual(89.97)
    expect(body.receipt.text).toContain("NUVORA")
    expect(body.receipt.text).toContain("$10.03")
  })

  it("applies the delivery fee for a valid delivery sale", async () => {
    const res = mockRes()
    await POST(
      {
        body: {
          ...DEMO_POS_SALE_INPUT,
          fulfillment: { type: "delivery", delivery_quote: localQuote },
        },
      } as any,
      res as any
    )

    const body = res.json.mock.calls[0][0]
    expect(body.sale.delivery_fee_usd).toEqual(4.99)
    expect(body.sale.total).toEqual(94.96)
    expect(body.receipt.fulfillment_label).toEqual(
      "Delivery - Local delivery"
    )
  })

  it("returns the sale and receipt for a valid card sale", async () => {
    const res = mockRes()
    await POST(
      {
        body: {
          ...DEMO_POS_SALE_INPUT,
          payment: { method: "card", card_reference: "AUTH-1234" },
        },
      } as any,
      res as any
    )

    const body = res.json.mock.calls[0][0]
    expect(body.sale.payment).toEqual({
      method: "card",
      card_reference: "AUTH-1234",
      status: "authorized",
    })
    expect(body.receipt.text).toContain("Reference: AUTH-1234")
  })

  it("rejects an empty cart", async () => {
    const res = mockRes()
    await expect(
      POST(
        { body: { ...DEMO_POS_SALE_INPUT, items: [] } } as any,
        res as any
      )
    ).rejects.toThrow("at least one line item")
    expect(res.json).not.toHaveBeenCalled()
  })

  it("rejects an amount tendered below the total", async () => {
    const res = mockRes()
    await expect(
      POST(
        {
          body: {
            ...DEMO_POS_SALE_INPUT,
            payment: { method: "cash", amount_tendered: 50 },
          },
        } as any,
        res as any
      )
    ).rejects.toThrow("Insufficient amount tendered")
    expect(res.json).not.toHaveBeenCalled()
  })

  it("rejects a delivery no zone covers", async () => {
    const res = mockRes()
    await expect(
      POST(
        {
          body: {
            ...DEMO_POS_SALE_INPUT,
            fulfillment: {
              type: "delivery",
              delivery_quote: {
                deliverable: false,
                reason: "No delivery zone covers this address.",
              },
            },
          },
        } as any,
        res as any
      )
    ).rejects.toThrow("cannot be delivered")
    expect(res.json).not.toHaveBeenCalled()
  })
})
