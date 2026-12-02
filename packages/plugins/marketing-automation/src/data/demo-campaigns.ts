import { CampaignRule } from "../types"

/**
 * Demo campaigns for the store. Copy these into `medusa-config.ts`
 * (or pass them to the campaigns match route) and change the codes,
 * values, and dates to fit the store.
 *
 * - `WELCOME10`: 10% off the first order.
 * - `COMEBACK15`: 15% off for customers whose last order is at
 *   least 30 days old.
 * - `BIRTHDAY20`: $20.00 off in the customer's birthday month.
 */
export const DEMO_CAMPAIGNS: CampaignRule[] = [
  {
    id: "camp_welcome",
    name: "First order welcome",
    type: "first-order",
    discount: { type: "percentage", value: 10, code: "WELCOME10" },
    active: true,
  },
  {
    id: "camp_win_back",
    name: "Win-back lapsed customers",
    type: "win-back",
    discount: { type: "percentage", value: 15, code: "COMEBACK15" },
    inactivity_days: 30,
    active: true,
  },
  {
    id: "camp_birthday",
    name: "Birthday month offer",
    type: "birthday",
    discount: { type: "fixed", value: 20, code: "BIRTHDAY20" },
    active: true,
  },
]
