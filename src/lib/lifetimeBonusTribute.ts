/**
 * Lifetime hosting awards one premium tribute; `virtual_tributes.order_id` is
 * `lifetime_bonus:${stripeCheckoutSessionId}`. `highlight_until` is null = permanent spotlight.
 */
export const LIFETIME_BONUS_ORDER_PREFIX = "lifetime_bonus:" as const;

export function isLifetimeBonusTributeOrderId(
  orderId: string | null | undefined
): boolean {
  return typeof orderId === "string" && orderId.startsWith(LIFETIME_BONUS_ORDER_PREFIX);
}
