import { POST } from "../route"

function mockRes() {
  return { json: jest.fn() }
}

const NOW = "2026-12-02T19:30:00.000Z"

describe("POST /store/marketing-automation/campaigns/match", () => {
  it("matches the demo campaigns when none are given", async () => {
    const res = mockRes()
    await POST(
      {
        body: {
          customer: {
            email: "new@example.com",
            first_name: "Sam",
            birth_month: 12,
            order_count: 0,
            last_order_at: null,
          },
          now: NOW,
        },
      } as any,
      res as any
    )
    expect(res.json).toHaveBeenCalledWith({
      matched: expect.arrayContaining([
        expect.objectContaining({
          campaign_id: "camp_welcome",
          discount_code: "WELCOME10",
        }),
        expect.objectContaining({
          campaign_id: "camp_birthday",
          discount_code: "BIRTHDAY20",
        }),
      ]),
    })
    const result = res.json.mock.calls[0][0]
    expect(result.matched).toHaveLength(2)
  })

  it("matches the given campaigns for a lapsed customer", async () => {
    const res = mockRes()
    await POST(
      {
        body: {
          customer: {
            email: "lapsed@example.com",
            order_count: 3,
            last_order_at: "2026-10-18T10:00:00.000Z",
          },
          campaigns: [
            {
              id: "camp_win_back",
              name: "Win-back lapsed customers",
              type: "win-back",
              discount: {
                type: "percentage",
                value: 15,
                code: "COMEBACK15",
              },
              inactivity_days: 30,
            },
          ],
          now: NOW,
        },
      } as any,
      res as any
    )
    expect(res.json).toHaveBeenCalledWith({
      matched: [
        expect.objectContaining({
          campaign_id: "camp_win_back",
          discount_code: "COMEBACK15",
          offer_text: "15% off",
        }),
      ],
    })
  })

  it("returns no matches for a recent customer", async () => {
    const res = mockRes()
    await POST(
      {
        body: {
          customer: {
            email: "recent@example.com",
            order_count: 2,
            last_order_at: "2026-11-22T10:00:00.000Z",
          },
          now: NOW,
        },
      } as any,
      res as any
    )
    expect(res.json).toHaveBeenCalledWith({ matched: [] })
  })

  it("rejects a missing customer", async () => {
    const res = mockRes()
    await expect(POST({ body: {} } as any, res as any)).rejects.toThrow(
      "A customer profile is required"
    )
    expect(res.json).not.toHaveBeenCalled()
  })

  it("rejects an invalid customer", async () => {
    const res = mockRes()
    await expect(
      POST(
        {
          body: {
            customer: { email: "bad@example.com", order_count: -1 },
            now: NOW,
          },
        } as any,
        res as any
      )
    ).rejects.toThrow("order count")
    expect(res.json).not.toHaveBeenCalled()
  })

  it("rejects an invalid campaign configuration", async () => {
    const res = mockRes()
    await expect(
      POST(
        {
          body: {
            customer: {
              email: "new@example.com",
              order_count: 0,
            },
            campaigns: [
              {
                id: "camp_bad",
                name: "Bad campaign",
                type: "first-order",
                discount: { type: "percentage", value: 150, code: "BAD" },
              },
            ],
            now: NOW,
          },
        } as any,
        res as any
      )
    ).rejects.toThrow("at most 100")
    expect(res.json).not.toHaveBeenCalled()
  })
})
