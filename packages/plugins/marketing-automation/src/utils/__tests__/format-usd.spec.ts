import { formatUsdAmount, roundToCents } from "../format-usd"

describe("formatUsdAmount", () => {
  it("formats whole dollars with two decimals", () => {
    expect(formatUsdAmount(5)).toBe("$5.00")
  })

  it("formats cents", () => {
    expect(formatUsdAmount(194.97)).toBe("$194.97")
  })

  it("formats zero", () => {
    expect(formatUsdAmount(0)).toBe("$0.00")
  })
})

describe("roundToCents", () => {
  it("removes float drift from totals", () => {
    expect(roundToCents(0.1 + 0.2)).toBe(0.3)
    expect(roundToCents(2 * 49.99 + 89.99)).toBe(189.97)
  })
})
