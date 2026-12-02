import {
  buildWhatsAppLink,
  normalizeWhatsAppPhone,
} from "../whatsapp-link"

describe("normalizeWhatsAppPhone", () => {
  it("strips a leading + and punctuation", () => {
    expect(normalizeWhatsAppPhone("+1 (555) 123-4567")).toBe("15551234567")
  })

  it("keeps a plain international number unchanged", () => {
    expect(normalizeWhatsAppPhone("15551234567")).toBe("15551234567")
  })

  it("rejects a number that is too short", () => {
    expect(() => normalizeWhatsAppPhone("123")).toThrow(
      "Invalid WhatsApp phone number"
    )
  })

  it("rejects a number with a leading 0", () => {
    expect(() => normalizeWhatsAppPhone("05551234567")).toThrow(
      "Invalid WhatsApp phone number"
    )
  })
})

describe("buildWhatsAppLink", () => {
  it("builds a wa.me link with the encoded message", () => {
    const url = buildWhatsAppLink("Hello Nuvora!", "+1 (555) 123-4567")
    expect(url).toBe(
      "https://wa.me/15551234567?text=Hello%20Nuvora!"
    )
  })

  it("encodes newlines and special characters", () => {
    const url = buildWhatsAppLink("Line 1\nLine 2: $49.99", "15551234567")
    expect(url).toContain("Line%201%0ALine%202%3A%20%2449.99")
  })
})
