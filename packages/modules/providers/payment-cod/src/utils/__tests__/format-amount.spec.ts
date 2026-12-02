import { formatUsdAmount, roundToCents } from "../format-amount"

describe("formatUsdAmount", () => {
  it("formats whole dollars with two decimals", () => {
    expect(formatUsdAmount(50)).toBe("$50.00")
  })

  it("formats cents", () => {
    expect(formatUsdAmount(49.99)).toBe("$49.99")
  })

  it("rounds to two decimals", () => {
    expect(formatUsdAmount(10.005)).toBe("$10.01")
  })
})

describe("roundToCents", () => {
  it("removes float drift from totals", () => {
    expect(roundToCents(0.1 + 0.2)).toBe(0.3)
  })
})
