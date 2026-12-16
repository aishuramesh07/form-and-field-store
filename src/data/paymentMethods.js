export const paymentMethods = [
  { value: "cash_on_delivery", label: "Cash on Delivery" },
  { value: "upi", label: "UPI" },
  { value: "credit_debit_card", label: "Credit/Debit Card" },
];

export function getPaymentMethodLabel(value) {
  return paymentMethods.find((method) => method.value === value)?.label ?? "Not recorded";
}
