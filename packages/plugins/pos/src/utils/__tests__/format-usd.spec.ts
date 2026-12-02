import { formatUsdAmount, roundToCents } from "../format-usd"

describe("formatUsdAmount", () => {
  it("formats a fee as a USD string", () => {
    expect(formatUsdAmount(4.99)).toEqual("$4.99")
    expect(formatUsdAmount(49.99)).toEqual("$49.99")
  })

  it("formats a whole-dollar fee", () => {
    expect(formatUsdAmount(10)).toEqual("$10.00")
  })
})

describe("roundToCents", () => {
  it("rounds to whole cents", () => {
    expect(roundToCents(4.995)).toEqual(5)
    expect(roundToCents(0.1 + 0.2)).toEqual(0.3)
  })
})
