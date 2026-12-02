import { randomUUID } from "crypto"
import {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types"
import {
  AbstractPaymentProvider,
  BigNumber,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  CashOnDeliveryData,
  CashOnDeliveryOptions,
  CashOnDeliveryStatus,
  PaymentProviderKeys,
} from "../types"
import { roundToCents } from "../utils/format-amount"

const DEFAULT_CURRENCY_CODE = "usd"

/**
 * Cash on Delivery payment provider.
 *
 * No money moves through a third party: the customer pays in cash when
 * the order is delivered. The provider records the payment lifecycle
 * (pending -> authorized -> captured) so orders, captures, and refunds
 * behave like any other payment method in the admin.
 *
 * - `initiatePayment` opens a session in `"pending"` state.
 * - `authorizePayment` confirms the customer will pay on delivery and
 *   moves the session to `"authorized"`. This runs when the order is
 *   placed.
 * - `capturePayment` marks the cash as received and moves the payment
 *   to `"captured"`. This runs when the order is delivered.
 * - `refundPayment` records cash handed back to the customer.
 */
class CashOnDeliveryProviderService extends AbstractPaymentProvider<CashOnDeliveryOptions> {
  static identifier = PaymentProviderKeys.COD

  protected readonly options_: CashOnDeliveryOptions

  static validateOptions(options: CashOnDeliveryOptions): void {
    const currencyCode = (options.currencyCode ?? DEFAULT_CURRENCY_CODE).toLowerCase()
    if (currencyCode !== DEFAULT_CURRENCY_CODE) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Cash on Delivery only supports ${DEFAULT_CURRENCY_CODE.toUpperCase()} (currencyCode "${options.currencyCode}" is not supported).`
      )
    }

    if (
      options.feeAmount !== undefined &&
      (typeof options.feeAmount !== "number" || options.feeAmount < 0)
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Cash on Delivery option `feeAmount` must be a number of 0 or more."
      )
    }
  }

  constructor(
    container: Record<string, unknown>,
    options: CashOnDeliveryOptions = {}
  ) {
    // @ts-ignore
    super(...arguments)

    this.options_ = {
      currencyCode: DEFAULT_CURRENCY_CODE,
      feeAmount: 0,
      captureOnDelivery: true,
      ...options,
    }
    this.options_.currencyCode = this.options_.currencyCode!.toLowerCase()
  }

  protected buildSessionData(
    amount: number,
    currencyCode: string
  ): CashOnDeliveryData {
    return {
      id: `cod_${randomUUID()}`,
      method: "cash_on_delivery",
      amount: roundToCents(amount),
      currency_code: currencyCode.toLowerCase(),
      status: "pending",
      fee_amount: roundToCents(this.options_.feeAmount ?? 0),
      refunded_amount: 0,
    }
  }

  protected readSessionData(
    data: Record<string, unknown> | undefined,
    method: string
  ): CashOnDeliveryData {
    if (!data || typeof data.id !== "string") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `No Cash on Delivery session found while running ${method}.`
      )
    }

    return data as unknown as CashOnDeliveryData
  }

  protected requireStatus(
    session: CashOnDeliveryData,
    allowed: CashOnDeliveryStatus[],
    method: string
  ): void {
    if (!allowed.includes(session.status)) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Cannot run ${method} on a Cash on Delivery payment with status "${session.status}". Allowed states: ${allowed.join(", ")}.`
      )
    }
  }

  async initiatePayment({
    amount,
    currency_code,
    data,
  }: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    const currencyCode = currency_code.toLowerCase()
    if (currencyCode !== this.options_.currencyCode) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Cash on Delivery only supports ${this.options_.currencyCode!.toUpperCase()} (got "${currency_code}").`
      )
    }

    if (typeof amount !== "number" || amount <= 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Cash on Delivery requires an amount greater than 0."
      )
    }

    const sessionData = this.buildSessionData(amount, currencyCode)

    return {
      id: sessionData.id,
      data: {
        ...(data ?? {}),
        ...sessionData,
      },
      status: "pending",
    }
  }

  async authorizePayment({
    data,
  }: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const session = this.readSessionData(data, "authorizePayment")

    // Authorizing an already-authorized payment is a no-op, so retries
    // and double submits stay safe.
    if (session.status === "authorized") {
      return { data: session, status: "authorized" }
    }

    this.requireStatus(session, ["pending"], "authorizePayment")

    const authorized: CashOnDeliveryData = {
      ...session,
      status: "authorized",
      authorized_at: new Date().toISOString(),
    }

    return { data: authorized, status: "authorized" }
  }

  async capturePayment({
    data,
  }: CapturePaymentInput): Promise<CapturePaymentOutput> {
    const session = this.readSessionData(data, "capturePayment")

    // Capturing an already-captured payment is a no-op, so a delivery
    // confirmed twice never double-counts the cash.
    if (session.status === "captured") {
      return { data: session }
    }

    this.requireStatus(session, ["authorized"], "capturePayment")

    const captured: CashOnDeliveryData = {
      ...session,
      status: "captured",
      captured_at: new Date().toISOString(),
    }

    return { data: captured }
  }

  async cancelPayment({
    data,
  }: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const session = this.readSessionData(data, "cancelPayment")

    if (session.status === "canceled") {
      return { data: session }
    }

    this.requireStatus(session, ["pending", "authorized"], "cancelPayment")

    const canceled: CashOnDeliveryData = {
      ...session,
      status: "canceled",
      canceled_at: new Date().toISOString(),
    }

    return { data: canceled }
  }

  async deletePayment({
    data,
  }: DeletePaymentInput): Promise<DeletePaymentOutput> {
    // Cash on Delivery keeps no external session, so there is nothing
    // to delete remotely. The module deletes the local session.
    return { data: data ?? {} }
  }

  async refundPayment({
    amount,
    data,
  }: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const session = this.readSessionData(data, "refundPayment")

    this.requireStatus(session, ["captured"], "refundPayment")

    if (typeof amount !== "number" || amount <= 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Cash on Delivery requires a refund amount greater than 0."
      )
    }

    const refunded = roundToCents(session.refunded_amount + amount)
    if (refunded > session.amount) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Cannot refund ${amount} on a Cash on Delivery payment of ${session.amount} (${session.refunded_amount} already refunded).`
      )
    }

    return {
      data: {
        ...session,
        refunded_amount: refunded,
      },
    }
  }

  async retrievePayment({
    data,
  }: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    const session = this.readSessionData(data, "retrievePayment")
    return { data: session }
  }

  async updatePayment({
    amount,
    currency_code,
    data,
  }: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    const session = this.readSessionData(data, "updatePayment")

    this.requireStatus(session, ["pending"], "updatePayment")

    const currencyCode = currency_code.toLowerCase()
    if (currencyCode !== this.options_.currencyCode) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Cash on Delivery only supports ${this.options_.currencyCode!.toUpperCase()} (got "${currency_code}").`
      )
    }

    if (typeof amount !== "number" || amount <= 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Cash on Delivery requires an amount greater than 0."
      )
    }

    return {
      data: {
        ...session,
        amount: roundToCents(amount),
        currency_code: currencyCode,
      },
      status: "pending",
    }
  }

  async getPaymentStatus({
    data,
  }: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    const session = this.readSessionData(data, "getPaymentStatus")

    const status: CashOnDeliveryStatus = session.status ?? "pending"

    return { status }
  }

  async getWebhookActionAndData(
    data: ProviderWebhookPayload["payload"]
  ): Promise<WebhookActionResult> {
    // Cash on Delivery has no third party and no webhooks. The delivery
    // confirmation happens in the admin through `capturePayment`.
    return {
      action: "not_supported",
      data: {
        session_id: "",
        amount: new BigNumber(0),
      },
    }
  }
}

export default CashOnDeliveryProviderService
