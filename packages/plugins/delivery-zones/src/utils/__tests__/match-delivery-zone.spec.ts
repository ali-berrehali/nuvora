import { DeliveryZone } from "../../types"
import { SEED_DELIVERY_ZONES } from "../../data/seed-zones"
import {
  matchDeliveryZone,
  validateDeliveryAddress,
  validateDeliveryZone,
  validateDeliveryZones,
} from "../match-delivery-zone"

const overlappingZones: DeliveryZone[] = [
  {
    id: "local",
    name: "Local delivery",
    countries: ["US"],
    regions: ["New York"],
    postal_prefixes: ["100"],
    fee_usd: 4.99,
    estimated_days_min: 1,
    estimated_days_max: 2,
    cash_on_delivery: true,
  },
  {
    id: "regional",
    name: "Regional delivery",
    countries: ["US"],
    regions: ["New York"],
    fee_usd: 7.99,
    estimated_days_min: 2,
    estimated_days_max: 3,
    cash_on_delivery: true,
  },
  {
    id: "national",
    name: "National delivery",
    countries: ["US"],
    fee_usd: 9.99,
    estimated_days_min: 3,
    estimated_days_max: 5,
    cash_on_delivery: true,
  },
  {
    id: "international",
    name: "International delivery",
    countries: [],
    fee_usd: 24.99,
    estimated_days_min: 7,
    estimated_days_max: 14,
    cash_on_delivery: false,
  },
]

describe("matchDeliveryZone", () => {
  it("matches the country-only zone when no narrower zone applies", () => {
    const zone = matchDeliveryZone(overlappingZones, {
      country_code: "US",
      province: "California",
      postal_code: "90210",
    })
    expect(zone?.id).toEqual("national")
  })

  it("matches the region zone over the country zone", () => {
    const zone = matchDeliveryZone(overlappingZones, {
      country_code: "US",
      province: "New York",
      postal_code: "90210",
    })
    expect(zone?.id).toEqual("regional")
  })

  it("matches the postal-prefix zone over the region zone", () => {
    const zone = matchDeliveryZone(overlappingZones, {
      country_code: "US",
      province: "New York",
      postal_code: "10001",
    })
    expect(zone?.id).toEqual("local")
  })

  it("matches the wildcard-countries zone for any country", () => {
    const zone = matchDeliveryZone(overlappingZones, {
      country_code: "FR",
      province: "Paris",
      postal_code: "75001",
    })
    expect(zone?.id).toEqual("international")
  })

  it("returns undefined when no zone covers the address", () => {
    const zones = overlappingZones.slice(0, 3)
    const zone = matchDeliveryZone(zones, {
      country_code: "FR",
      province: "Paris",
      postal_code: "75001",
    })
    expect(zone).toBeUndefined()
  })

  it("does not match a region-restricted zone without a province", () => {
    const zone = matchDeliveryZone(overlappingZones, {
      country_code: "US",
      postal_code: "10001",
    })
    expect(zone?.id).toEqual("national")
  })

  it("does not match a postal-restricted zone without a postal code", () => {
    const zone = matchDeliveryZone(overlappingZones, {
      country_code: "US",
      province: "New York",
    })
    expect(zone?.id).toEqual("regional")
  })

  it("matches case-insensitively and ignores spaces in postal codes", () => {
    const zone = matchDeliveryZone(overlappingZones, {
      country_code: "us",
      province: "  new york ",
      postal_code: "100 01",
    })
    expect(zone?.id).toEqual("local")
  })

  it("breaks equal-score ties by the longer postal prefix", () => {
    const zones: DeliveryZone[] = [
      {
        id: "short-prefix",
        name: "Short prefix",
        countries: ["US"],
        postal_prefixes: ["10"],
        fee_usd: 1,
        estimated_days_min: 1,
        estimated_days_max: 1,
        cash_on_delivery: false,
      },
      {
        id: "long-prefix",
        name: "Long prefix",
        countries: ["US"],
        postal_prefixes: ["100"],
        fee_usd: 1,
        estimated_days_min: 1,
        estimated_days_max: 1,
        cash_on_delivery: false,
      },
    ]
    const zone = matchDeliveryZone(zones, {
      country_code: "US",
      postal_code: "10001",
    })
    expect(zone?.id).toEqual("long-prefix")
  })

  it("breaks remaining ties by definition order", () => {
    const zones: DeliveryZone[] = [
      {
        id: "first",
        name: "First",
        countries: ["US"],
        fee_usd: 1,
        estimated_days_min: 1,
        estimated_days_max: 1,
        cash_on_delivery: false,
      },
      {
        id: "second",
        name: "Second",
        countries: ["US"],
        fee_usd: 2,
        estimated_days_min: 1,
        estimated_days_max: 1,
        cash_on_delivery: false,
      },
    ]
    const zone = matchDeliveryZone(zones, { country_code: "US" })
    expect(zone?.id).toEqual("first")
  })

  it("matches the seed zones end to end", () => {
    expect(
      matchDeliveryZone(SEED_DELIVERY_ZONES, {
        country_code: "US",
        province: "New York",
        postal_code: "10001",
      })?.id
    ).toEqual("local")
    expect(
      matchDeliveryZone(SEED_DELIVERY_ZONES, {
        country_code: "US",
        province: "Texas",
        postal_code: "73301",
      })?.id
    ).toEqual("national")
    expect(
      matchDeliveryZone(SEED_DELIVERY_ZONES, {
        country_code: "CA",
        province: "Ontario",
        postal_code: "M5V 1J1",
      })?.id
    ).toEqual("neighboring")
    expect(
      matchDeliveryZone(SEED_DELIVERY_ZONES, {
        country_code: "JP",
        province: "Tokyo",
        postal_code: "100-0001",
      })?.id
    ).toEqual("international")
  })
})

describe("validateDeliveryAddress", () => {
  it("accepts a country-only address", () => {
    expect(() =>
      validateDeliveryAddress({ country_code: "US" })
    ).not.toThrow()
  })

  it("rejects a missing country code", () => {
    expect(() => validateDeliveryAddress({})).toThrow("country_code")
  })

  it("rejects a three-letter country code", () => {
    expect(() => validateDeliveryAddress({ country_code: "USA" })).toThrow(
      "country_code"
    )
  })

  it("rejects a non-object address", () => {
    expect(() => validateDeliveryAddress("US")).toThrow("object")
    expect(() => validateDeliveryAddress(null)).toThrow("object")
  })

  it("rejects an empty province string", () => {
    expect(() =>
      validateDeliveryAddress({ country_code: "US", province: "   " })
    ).toThrow("province")
  })
})

describe("validateDeliveryZone", () => {
  const validZone: DeliveryZone = {
    id: "test",
    name: "Test zone",
    countries: ["US"],
    fee_usd: 5,
    estimated_days_min: 1,
    estimated_days_max: 3,
    cash_on_delivery: true,
  }

  it("accepts a valid zone", () => {
    expect(() => validateDeliveryZone(validZone)).not.toThrow()
  })

  it("rejects a negative fee", () => {
    expect(() => validateDeliveryZone({ ...validZone, fee_usd: -1 })).toThrow(
      "fee_usd"
    )
  })

  it("rejects an end day before the start day", () => {
    expect(() =>
      validateDeliveryZone({
        ...validZone,
        estimated_days_min: 5,
        estimated_days_max: 2,
      })
    ).toThrow("estimated_days_max")
  })

  it("rejects an invalid country code", () => {
    expect(() =>
      validateDeliveryZone({ ...validZone, countries: ["USA"] })
    ).toThrow("country code")
  })

  it("rejects a non-boolean cash_on_delivery", () => {
    expect(() =>
      validateDeliveryZone({ ...validZone, cash_on_delivery: "yes" })
    ).toThrow("cash_on_delivery")
  })
})

describe("validateDeliveryZones", () => {
  it("rejects duplicate zone ids", () => {
    const zone: DeliveryZone = {
      id: "same",
      name: "Same",
      countries: ["US"],
      fee_usd: 1,
      estimated_days_min: 1,
      estimated_days_max: 1,
      cash_on_delivery: false,
    }
    expect(() => validateDeliveryZones([zone, zone])).toThrow("Duplicate")
  })

  it("rejects a non-array", () => {
    expect(() => validateDeliveryZones({})).toThrow("array")
  })
})
