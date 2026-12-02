import { PosReceipt, PosReceiptLine, PosSale } from "../types"
import { formatUsdAmount } from "./format-usd"

const RECEIPT_WIDTH = 40
const RECEIPT_STORE_NAME = "Nuvora"

/**
 * Format a receipt line as two columns: the label on the left and the
 * amount right-aligned, e.g. `Subtotal            $89.97`.
 */
function amountLine(label: string, amount: number): string {
  const value = formatUsdAmount(amount)
  const padding = Math.max(1, RECEIPT_WIDTH - label.length - value.length)
  return `${label}${" ".repeat(padding)}${value}`
}

/**
 * Format one receipt item line: `2x Red Backpack` on the left and the
 * line total right-aligned. Long descriptions are cut to fit the
 * receipt width.
 */
function itemLine(line: PosReceiptLine): string {
  const description = `${line.quantity}x ${line.description}`
  const value = formatUsdAmount(line.line_total)
  const maxDescription = RECEIPT_WIDTH - value.length - 1
  const shown =
    description.length > maxDescription
      ? description.slice(0, maxDescription - 3) + "..."
      : description
  const padding = Math.max(1, RECEIPT_WIDTH - shown.length - value.length)
  return `${shown}${" ".repeat(padding)}${value}`
}

/**
 * Format an ISO date as UTC, e.g. `2026-12-02 20:15:00 UTC`.
 */
function formatReceiptDate(isoDate: string): string {
  const date = new Date(isoDate)
  const pad = (value: number) => String(value).padStart(2, "0")
  return (
    `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ` +
    `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} UTC`
  )
}

/**
 * Build a receipt for a completed point of sale sale: the structured
 * data (lines, totals, payment) and the plain text ready to print.
 * The text is a 40-column receipt: store name, order id, date,
 * cashier, items, totals, payment, and change due.
 */
export function buildPosReceipt(sale: PosSale): PosReceipt {
  const lines: PosReceiptLine[] = sale.items.map((item) => ({
    description: item.variant_title
      ? `${item.title} (${item.variant_title})`
      : item.title,
    quantity: item.quantity,
    unit_price: item.unit_price,
    line_total: item.line_total,
  }))

  const fulfillmentLabel =
    sale.fulfillment.type === "pickup"
      ? "Pickup in store"
      : `Delivery - ${sale.fulfillment.zone.name}`

  const textLines: string[] = []

  textLines.push(RECEIPT_STORE_NAME.toUpperCase())
  textLines.push("Point of Sale")
  textLines.push("-".repeat(RECEIPT_WIDTH))
  textLines.push(`Order: ${sale.order_id}`)
  textLines.push(`Date: ${formatReceiptDate(sale.created_at)}`)
  if (sale.cashier) {
    textLines.push(`Cashier: ${sale.cashier}`)
  }
  textLines.push(`Fulfillment: ${fulfillmentLabel}`)
  textLines.push("-".repeat(RECEIPT_WIDTH))

  for (const line of lines) {
    textLines.push(itemLine(line))
  }

  textLines.push("-".repeat(RECEIPT_WIDTH))
  textLines.push(amountLine("Subtotal", sale.subtotal))
  textLines.push(amountLine("Delivery", sale.delivery_fee_usd))
  textLines.push(amountLine("Tax", sale.tax_total))
  textLines.push(amountLine("TOTAL", sale.total))
  textLines.push("-".repeat(RECEIPT_WIDTH))

  if (sale.payment.method === "cash") {
    textLines.push("Payment: Cash")
    textLines.push(amountLine("Tendered", sale.payment.amount_tendered))
    textLines.push(amountLine("Change", sale.payment.change_due))
  } else {
    textLines.push("Payment: Card")
    textLines.push(`Reference: ${sale.payment.card_reference}`)
  }

  textLines.push("-".repeat(RECEIPT_WIDTH))
  textLines.push("Thank you for shopping at Nuvora!")

  return {
    store_name: RECEIPT_STORE_NAME,
    sale_id: sale.id,
    order_id: sale.order_id,
    created_at: sale.created_at,
    cashier: sale.cashier,
    lines,
    subtotal: sale.subtotal,
    delivery_fee_usd: sale.delivery_fee_usd,
    tax_total: sale.tax_total,
    total: sale.total,
    fulfillment_label: fulfillmentLabel,
    payment: sale.payment,
    text: textLines.join("\n"),
  }
}
