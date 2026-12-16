import { formatCurrency } from "../lib/currency.js";

export const FREE_SHIPPING_THRESHOLD = 250;
export const STANDARD_SHIPPING_FEE = 40;
export const COUPON_MINIMUM_SUBTOTAL = 350;

export const availableCoupons = [
  { code: "WELCOME10", description: "10% off your order" },
  { code: "SAVE50", description: "₹50 off your order" },
  { code: "FREESHIP", description: "Free delivery over ₹350" },
];

export function evaluateCoupon(value, subtotal, { firstOrderEligible = false } = {}) {
  const code = String(value || "").trim().toUpperCase();
  if (!code) return { valid: false, code, discount: 0, freeShipping: false, message: "Enter a promo code." };

  if (code !== "FIRST25" && !availableCoupons.some((coupon) => coupon.code === code)) {
    return { valid: false, code, discount: 0, freeShipping: false, message: "That promo code isn't recognized." };
  }
  if (code === "FIRST25" && !firstOrderEligible) {
    return { valid: false, code, discount: 0, freeShipping: false, message: "FIRST25 is valid only on your first order" };
  }
  if (code !== "FIRST25" && subtotal <= COUPON_MINIMUM_SUBTOTAL) {
    const remaining = Math.max(1, Math.ceil(COUPON_MINIMUM_SUBTOTAL + 1 - subtotal));
    return {
      valid: false,
      code,
      discount: 0,
      freeShipping: false,
      message: `Add items worth ${formatCurrency(remaining)} or more to unlock coupons.`,
    };
  }

  if (code === "WELCOME10") {
    return { valid: true, code, discount: Math.round(subtotal * 0.1 * 100) / 100, freeShipping: false, message: "WELCOME10 applied: 10% off." };
  }
  if (code === "SAVE50") {
    return { valid: true, code, discount: 50, freeShipping: false, message: "SAVE50 applied: ₹50 off." };
  }
  if (code === "FIRST25") {
    return { valid: true, code, discount: Math.round(subtotal * 0.25 * 100) / 100, freeShipping: false, message: "FIRST25 applied: 25% off your first order." };
  }
  if (code === "FREESHIP") {
    return { valid: true, code, discount: 0, freeShipping: true, message: "FREESHIP applied: delivery is free." };
  }

  return { valid: false, code, discount: 0, freeShipping: false, message: "That promo code isn't recognized." };
}

export function calculateOrderTotals(subtotal, promotion) {
  const couponEligible = !promotion.code || promotion.code === "FIRST25" || subtotal > COUPON_MINIMUM_SUBTOTAL;
  const promotionValid = promotion.valid && couponEligible;
  const discount = promotionValid ? promotion.discount : 0;
  const freeShipping = promotionValid && promotion.freeShipping;
  const shipping = freeShipping || subtotal > FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
  return {
    subtotal,
    discount,
    shipping,
    total: subtotal - discount + shipping,
    freeShipping,
  };
}
