export function toCheckoutPayload({ items, shippingAddress, customerName, paymentMethod, couponCode }) {
  return {
    p_items: items.map(({ id, quantity, size }) => ({ id, quantity, size: size || null })),
    p_shipping_address: shippingAddress,
    p_customer_name: customerName.trim(),
    p_payment_method: paymentMethod,
    p_coupon_code: couponCode?.trim().toUpperCase() || null,
  };
}
