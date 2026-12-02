import {
  AbandonedCartSummary,
  CustomerProfile,
  MarketingOrderSummary,
} from "../types"

/**
 * Demo abandoned cart: one Red Backpack and two Water Bottles, last
 * updated 90 minutes before the demo reference time, no order placed
 * from it.
 */
export const DEMO_ABANDONED_CART: AbandonedCartSummary = {
  id: "cart_01JDEMOABANDONED",
  currency_code: "usd",
  items: [
    {
      title: "Red Backpack",
      variant_title: "Large / Red",
      quantity: 1,
      unit_price: 49.99,
    },
    { title: "Water Bottle", quantity: 2, unit_price: 19.99 },
  ],
  subtotal: 89.97,
  total: 89.97,
  customer: {
    first_name: "Alex",
    last_name: "Morgan",
    email: "alex@example.com",
  },
  updated_at: "2026-12-02T18:00:00.000Z",
}

/**
 * Demo order: the same cart converted, with shipping and tax.
 */
export const DEMO_ORDER: MarketingOrderSummary = {
  id: "order_01JDEMOORDER",
  currency_code: "usd",
  items: [
    {
      title: "Red Backpack",
      variant_title: "Large / Red",
      quantity: 1,
      unit_price: 49.99,
    },
    { title: "Water Bottle", quantity: 2, unit_price: 19.99 },
  ],
  subtotal: 89.97,
  shipping_total: 4.99,
  tax_total: 7.6,
  total: 102.56,
  customer: {
    first_name: "Alex",
    last_name: "Morgan",
    email: "alex@example.com",
    phone: "+15551234567",
  },
  delivery: {
    address_1: "123 Main Street",
    city: "Springfield",
    postal_code: "01101",
    country_code: "US",
  },
  payment_method: "Cash on Delivery",
  tracking_number: "TRK123456789",
  tracking_url: "https://tracking.example.com/TRK123456789",
  estimated_delivery: "2026-12-05",
}

/**
 * Demo customers for the campaign matcher. The reference time in the
 * demo is 2026-12-02, so December is the birthday month.
 *
 * - New customer: no orders, birthday in December.
 * - Lapsed customer: last order 45 days ago, birthday in June.
 * - Recent customer: last order 10 days ago, birthday in June.
 */
export const DEMO_CUSTOMERS: CustomerProfile[] = [
  {
    id: "cus_01JDEMONEW",
    email: "new@example.com",
    first_name: "Sam",
    birth_month: 12,
    order_count: 0,
    last_order_at: null,
    created_at: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "cus_01JDEMOLAPSED",
    email: "lapsed@example.com",
    first_name: "Jordan",
    birth_month: 6,
    order_count: 3,
    last_order_at: "2026-10-18T10:00:00.000Z",
    created_at: "2026-01-15T10:00:00.000Z",
  },
  {
    id: "cus_01JDEMORECENT",
    email: "recent@example.com",
    first_name: "Casey",
    birth_month: 6,
    order_count: 2,
    last_order_at: "2026-11-22T10:00:00.000Z",
    created_at: "2026-03-10T10:00:00.000Z",
  },
]
