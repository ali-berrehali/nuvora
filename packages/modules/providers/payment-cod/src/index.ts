import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import { CashOnDeliveryProviderService } from "./services"

const services = [CashOnDeliveryProviderService]

export default ModuleProvider(Modules.PAYMENT, {
  services,
})
