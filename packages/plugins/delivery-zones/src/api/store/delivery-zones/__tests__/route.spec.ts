import { DELIVERY_ZONES_ENV_VAR } from "../../../../utils/resolve-delivery-zones"
import { GET } from "../route"

function mockRes() {
  return { json: jest.fn() }
}

describe("GET /store/delivery-zones", () => {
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

  it("lists the seed zones with their public details", async () => {
    const res = mockRes()
    await GET({} as any, res as any)
    expect(res.json).toHaveBeenCalledWith({
      zones: [
        {
          id: "local",
          name: "Local delivery",
          countries: ["US"],
          regions: ["New York"],
          postal_prefixes: ["100", "101", "102"],
          fee_usd: 4.99,
          estimated_days: { min: 1, max: 2 },
          cash_on_delivery: true,
        },
        {
          id: "national",
          name: "National delivery",
          countries: ["US"],
          fee_usd: 9.99,
          estimated_days: { min: 3, max: 5 },
          cash_on_delivery: true,
        },
        {
          id: "neighboring",
          name: "Neighboring countries",
          countries: ["CA", "MX"],
          fee_usd: 14.99,
          estimated_days: { min: 5, max: 8 },
          cash_on_delivery: false,
        },
        {
          id: "international",
          name: "International delivery",
          countries: [],
          fee_usd: 24.99,
          estimated_days: { min: 7, max: 14 },
          cash_on_delivery: false,
        },
      ],
    })
  })
})
