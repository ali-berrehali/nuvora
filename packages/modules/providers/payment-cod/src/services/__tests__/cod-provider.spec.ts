import CashOnDeliveryProviderService from "../cod-provider"

describe("CashOnDeliveryProviderService", () => {
  const createService = (options: Record<string, unknown> = {}) =>
    new CashOnDeliveryProviderService({}, options)

  const initiate = async (
    service: CashOnDeliveryProviderService,
    amount = 99.98,
    currencyCode = "usd"
  ) =>
    service.initiatePayment({
      amount,
      currency_code: currencyCode,
      data: {},
      context: {},
    })

  describe("validateOptions", () => {
    it("accepts the default options", () => {
      expect(() =>
        CashOnDeliveryProviderService.validateOptions({})
      ).not.toThrow()
    })

    it("accepts USD explicitly", () => {
      expect(() =>
        CashOnDeliveryProviderService.validateOptions({
          currencyCode: "usd",
        })
      ).not.toThrow()
    })

    it("rejects a non-USD currency", () => {
      expect(() =>
        CashOnDeliveryProviderService.validateOptions({
          currencyCode: "eur",
        })
      ).toThrow("only supports USD")
    })

    it("rejects a negative fee", () => {
      expect(() =>
        CashOnDeliveryProviderService.validateOptions({ feeAmount: -1 })
      ).toThrow("feeAmount")
    })
  })

  describe("initiatePayment", () => {
    it("opens a pending session with a cod id", async () => {
      const service = createService()
      const session = await initiate(service)

      expect(session.id).toMatch(/^cod_/)
      expect(session.status).toBe("pending")
      expect(session.data?.method).toBe("cash_on_delivery")
      expect(session.data?.amount).toBe(99.98)
      expect(session.data?.currency_code).toBe("usd")
      expect(session.data?.status).toBe("pending")
      expect(session.data?.fee_amount).toBe(0)
      expect(session.data?.refunded_amount).toBe(0)
    })

    it("records the configured fee on the session", async () => {
      const service = createService({ feeAmount: 2.5 })
      const session = await initiate(service, 50)

      expect(session.data?.fee_amount).toBe(2.5)
    })

    it("rejects a non-USD currency", async () => {
      const service = createService()

      await expect(initiate(service, 10, "eur")).rejects.toThrow(
        "only supports USD"
      )
    })

    it("rejects a zero or negative amount", async () => {
      const service = createService()

      await expect(initiate(service, 0)).rejects.toThrow(
        "greater than 0"
      )
      await expect(initiate(service, -5)).rejects.toThrow("greater than 0")
    })
  })

  describe("authorizePayment", () => {
    it("authorizes a pending session on order placement", async () => {
      const service = createService()
      const session = await initiate(service)

      const authorized = await service.authorizePayment({
        data: session.data,
        context: {},
      })

      expect(authorized.status).toBe("authorized")
      expect(authorized.data?.status).toBe("authorized")
      expect(authorized.data?.authorized_at).toBeDefined()
    })

    it("is idempotent for an already-authorized payment", async () => {
      const service = createService()
      const session = await initiate(service)
      const authorized = await service.authorizePayment({
        data: session.data,
        context: {},
      })

      const again = await service.authorizePayment({
        data: authorized.data,
        context: {},
      })

      expect(again.status).toBe("authorized")
      expect(again.data?.authorized_at).toBe(authorized.data?.authorized_at)
    })

    it("rejects a payment without session data", async () => {
      const service = createService()

      await expect(
        service.authorizePayment({ data: {}, context: {} })
      ).rejects.toThrow("No Cash on Delivery session found")
    })
  })

  describe("capturePayment", () => {
    it("captures an authorized payment on delivery", async () => {
      const service = createService()
      const session = await initiate(service)
      const authorized = await service.authorizePayment({
        data: session.data,
        context: {},
      })

      const captured = await service.capturePayment({
        data: authorized.data,
        context: {},
      })

      expect(captured.data?.status).toBe("captured")
      expect(captured.data?.captured_at).toBeDefined()
    })

    it("refuses to capture a payment that was never authorized", async () => {
      const service = createService()
      const session = await initiate(service)

      await expect(
        service.capturePayment({ data: session.data, context: {} })
      ).rejects.toThrow('status "pending"')
    })

    it("is idempotent for an already-captured payment", async () => {
      const service = createService()
      const session = await initiate(service)
      const authorized = await service.authorizePayment({
        data: session.data,
        context: {},
      })
      const captured = await service.capturePayment({
        data: authorized.data,
        context: {},
      })

      const again = await service.capturePayment({
        data: captured.data,
        context: {},
      })

      expect(again.data?.status).toBe("captured")
      expect(again.data?.captured_at).toBe(captured.data?.captured_at)
    })
  })

  describe("cancelPayment", () => {
    it("cancels a pending payment", async () => {
      const service = createService()
      const session = await initiate(service)

      const canceled = await service.cancelPayment({
        data: session.data,
        context: {},
      })

      expect(canceled.data?.status).toBe("canceled")
      expect(canceled.data?.canceled_at).toBeDefined()
    })

    it("refuses to cancel a captured payment", async () => {
      const service = createService()
      const session = await initiate(service)
      const authorized = await service.authorizePayment({
        data: session.data,
        context: {},
      })
      const captured = await service.capturePayment({
        data: authorized.data,
        context: {},
      })

      await expect(
        service.cancelPayment({ data: captured.data, context: {} })
      ).rejects.toThrow('status "captured"')
    })
  })

  describe("refundPayment", () => {
    const capturedPayment = async (
      service: CashOnDeliveryProviderService,
      amount = 100
    ) => {
      const session = await initiate(service, amount)
      const authorized = await service.authorizePayment({
        data: session.data,
        context: {},
      })
      return service.capturePayment({ data: authorized.data, context: {} })
    }

    it("records a partial cash refund", async () => {
      const service = createService()
      const captured = await capturedPayment(service)

      const refunded = await service.refundPayment({
        amount: 40,
        data: captured.data,
        context: {},
      })

      expect(refunded.data?.refunded_amount).toBe(40)
      expect(refunded.data?.status).toBe("captured")
    })

    it("rejects a refund larger than the captured amount", async () => {
      const service = createService()
      const captured = await capturedPayment(service, 100)

      await expect(
        service.refundPayment({
          amount: 100.01,
          data: captured.data,
          context: {},
        })
      ).rejects.toThrow("Cannot refund")
    })

    it("refuses to refund a payment that was never captured", async () => {
      const service = createService()
      const session = await initiate(service)

      await expect(
        service.refundPayment({
          amount: 10,
          data: session.data,
          context: {},
        })
      ).rejects.toThrow('status "pending"')
    })
  })

  describe("updatePayment", () => {
    it("updates the amount of a pending session", async () => {
      const service = createService()
      const session = await initiate(service, 50)

      const updated = await service.updatePayment({
        amount: 75.5,
        currency_code: "usd",
        data: session.data,
        context: {},
      })

      expect(updated.data?.amount).toBe(75.5)
      expect(updated.status).toBe("pending")
    })

    it("refuses to update an authorized payment", async () => {
      const service = createService()
      const session = await initiate(service)
      const authorized = await service.authorizePayment({
        data: session.data,
        context: {},
      })

      await expect(
        service.updatePayment({
          amount: 10,
          currency_code: "usd",
          data: authorized.data,
          context: {},
        })
      ).rejects.toThrow('status "authorized"')
    })
  })

  describe("getPaymentStatus", () => {
    it("reports the stored lifecycle status", async () => {
      const service = createService()
      const session = await initiate(service)

      const pending = await service.getPaymentStatus({
        data: session.data,
        context: {},
      })
      expect(pending.status).toBe("pending")

      const authorized = await service.authorizePayment({
        data: session.data,
        context: {},
      })
      const authorizedStatus = await service.getPaymentStatus({
        data: authorized.data,
        context: {},
      })
      expect(authorizedStatus.status).toBe("authorized")
    })
  })

  describe("getWebhookActionAndData", () => {
    it("reports not_supported (cash has no webhooks)", async () => {
      const service = createService()

      const result = await service.getWebhookActionAndData({
        data: {},
        rawData: {},
        headers: {},
      })

      expect(result.action).toBe("not_supported")
    })
  })

  describe("deletePayment and retrievePayment", () => {
    it("deletePayment returns the session data", async () => {
      const service = createService()
      const session = await initiate(service)

      const deleted = await service.deletePayment({
        data: session.data,
        context: {},
      })

      expect(deleted.data?.id).toBe(session.id)
    })

    it("retrievePayment returns the stored session", async () => {
      const service = createService()
      const session = await initiate(service)

      const retrieved = await service.retrievePayment({
        data: session.data,
        context: {},
      })

      expect(retrieved.data?.id).toBe(session.id)
      expect(retrieved.data?.status).toBe("pending")
    })
  })
})
