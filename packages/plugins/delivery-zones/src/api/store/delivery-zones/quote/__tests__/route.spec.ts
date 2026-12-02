import { DELIVERY_ZONES_ENV_VAR } from "../../../../../utils/resolve-delivery-zones"
import { POST } from "../route"

function mockRes() {
  return { json: jest.fn() }
}

describe("POST /store/delivery-zones/quote", () => {
  const originalValue = process.env[DELIVERY_ZONES_ENV_VAR]

  beforeEach(() => {
    delete process.env[DELIVERY_ZONES_ENV_VAR]
  })

  afterEach(() => {
    if (originalValue === undefined) {
      delete process.env[DELIVERY_ZONES_ENV_VAR]
    } else {
      process.env[DELIVERY_ZONES_ENV_VAR] = originalValue
    }
  })

  it("returns the delivery quote for a valid address", async () => {
    const res = mockRes()
    await POST(
      {
        body: {
          address: {
            country_code: "US",
            province: "New York",
            postal_code: "10001",
          },
        },
      } as any,
      res as any
    )
    expect(res.json).toHaveBeenCalledWith({
      deliverable: true,
      zone: { id: "local", name: "Local delivery" },
      fee_usd: 4.99,
      currency_code: "usd",
      estimated_days: { min: 1, max: 2 },
      cash_on_delivery: true,
    })
  })

  it("returns not-deliverable when no zone covers the address", async () => {
    process.env[DELIVERY_ZONES_ENV_VAR] = JSON.stringify([
      {
        id: "us-only",
        name: "US only",
        countries: ["US"],
        fee_usd: 9.99,
        estimated_days_min: 3,
        estimated_days_max: 5,
        cash_on_delivery: true,
      },
    ])
    const res = mockRes()
    await POST(
      {
        body: {
          address: { country_code: "FR", postal_code: "75001" },
        },
      } as any,
      res as any
    )
    expect(res.json).toHaveBeenCalledWith({
      deliverable: false,
      reason: "No delivery zone covers this address.",
    })
  })

  it("rejects a missing address", async () => {
    const res = mockRes()
    await expect(POST({ body: {} } as any, res as any)).rejects.toThrow(
      "A delivery address is required"
    )
    expect(res.json).not.toHaveBeenCalled()
  })

  it("rejects an invalid address", async () => {
    const res = mockRes()
    await expect(
      POST(
        { body: { address: { country_code: "USA" } } } as any,
        res as any
      )
    ).rejects.toThrow("country_code")
    expect(res.json).not.toHaveBeenCalled()
  })
})
