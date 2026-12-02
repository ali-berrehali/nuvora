import {
  DELIVERY_ZONES_ENV_VAR,
  resolveDeliveryZones,
} from "../resolve-delivery-zones"

describe("resolveDeliveryZones", () => {
  const originalValue = process.env[DELIVERY_ZONES_ENV_VAR]

  afterEach(() => {
    if (originalValue === undefined) {
      delete process.env[DELIVERY_ZONES_ENV_VAR]
    } else {
      process.env[DELIVERY_ZONES_ENV_VAR] = originalValue
    }
  })

  it("returns the seed zones when the variable is not set", () => {
    delete process.env[DELIVERY_ZONES_ENV_VAR]
    const zones = resolveDeliveryZones()
    expect(zones.map((zone) => zone.id)).toEqual([
      "local",
      "national",
      "neighboring",
      "international",
    ])
  })

  it("returns the seed zones when the variable is empty", () => {
    process.env[DELIVERY_ZONES_ENV_VAR] = "   "
    const zones = resolveDeliveryZones()
    expect(zones).toHaveLength(4)
  })

  it("returns the configured zones when the variable holds valid JSON", () => {
    process.env[DELIVERY_ZONES_ENV_VAR] = JSON.stringify([
      {
        id: "custom",
        name: "Custom zone",
        countries: ["US"],
        fee_usd: 2.5,
        estimated_days_min: 1,
        estimated_days_max: 1,
        cash_on_delivery: true,
      },
    ])
    const zones = resolveDeliveryZones()
    expect(zones).toHaveLength(1)
    expect(zones[0].id).toEqual("custom")
    expect(zones[0].fee_usd).toEqual(2.5)
  })

  it("throws when the variable is not valid JSON", () => {
    process.env[DELIVERY_ZONES_ENV_VAR] = "{not json"
    expect(() => resolveDeliveryZones()).toThrow("not valid JSON")
  })

  it("throws when the configured zones are invalid", () => {
    process.env[DELIVERY_ZONES_ENV_VAR] = JSON.stringify([
      {
        id: "bad",
        name: "Bad zone",
        countries: ["US"],
        fee_usd: -1,
        estimated_days_min: 1,
        estimated_days_max: 1,
        cash_on_delivery: false,
      },
    ])
    expect(() => resolveDeliveryZones()).toThrow("fee_usd")
  })
})
