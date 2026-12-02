/**
 * Standalone demo of the marketing-automation plugin. Runs the three
 * automations against the demo data and prints the results. No
 * database, no Medusa server, nothing is sent.
 *
 * Run it with:
 * ```bash
 * npx -y tsx src/demo.ts
 * ```
 */
import { DEMO_CAMPAIGNS } from "./data/demo-campaigns"
import {
  DEMO_ABANDONED_CART,
  DEMO_CUSTOMERS,
  DEMO_ORDER,
} from "./data/demo-data"
import { buildAbandonedCartRecovery } from "./utils/build-abandoned-cart-message"
import { buildOrderMessage } from "./utils/build-order-message"
import { findAbandonedCarts } from "./utils/detect-abandoned-cart"
import { matchCampaigns } from "./utils/match-campaigns"

const STORE_URL = "https://shop.example.com"
const STORE_PHONE = "15551234567"
const NOW = "2026-12-02T19:30:00.000Z"

function section(title: string): void {
  console.log(`\n===== ${title} =====\n`)
}

section("1. Abandoned-cart detection")
const abandoned = findAbandonedCarts({
  carts: [DEMO_ABANDONED_CART],
  now: NOW,
  delay_minutes: 60,
})
console.log(
  `Abandoned carts found: ${abandoned.length} (cart ${DEMO_ABANDONED_CART.id}, last updated ${DEMO_ABANDONED_CART.updated_at})`
)

section("2. Abandoned-cart recovery message")
const recovery = buildAbandonedCartRecovery({
  cart: DEMO_ABANDONED_CART,
  store_url: STORE_URL,
  store_phone: STORE_PHONE,
})
console.log(`Subject: ${recovery.email_subject}`)
console.log(recovery.email_body)
console.log(`\nWhatsApp link: ${recovery.whatsapp_url}`)

section("3. Order lifecycle messages")
for (const kind of ["confirmation", "shipped", "delivered"] as const) {
  const message = buildOrderMessage({
    order: DEMO_ORDER,
    kind,
    store_url: STORE_URL,
    store_phone: STORE_PHONE,
  })
  console.log(`--- ${kind} ---`)
  console.log(`Subject: ${message.email_subject}`)
  console.log(message.whatsapp_message)
  console.log("")
}

section("4. Campaign matching")
for (const customer of DEMO_CUSTOMERS) {
  const { matched } = matchCampaigns({
    customer,
    campaigns: DEMO_CAMPAIGNS,
    now: NOW,
  })
  console.log(
    `${customer.email} (orders: ${customer.order_count}, last order: ${customer.last_order_at ?? "never"}, birth month: ${customer.birth_month ?? "unknown"})`
  )
  if (matched.length === 0) {
    console.log("  No campaigns matched.")
  }
  for (const campaign of matched) {
    console.log(`  - ${campaign.campaign_name}: ${campaign.offer_text}`)
    console.log(`    ${campaign.message}`)
  }
}
