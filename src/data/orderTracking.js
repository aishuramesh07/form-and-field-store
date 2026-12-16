export const ORDER_TRACKING_STAGES = [
  { status: "order_placed", label: "Order Placed", timestampField: "order_placed_at" },
  { status: "packed", label: "Packed", timestampField: "packed_at" },
  { status: "shipped", label: "Shipped", timestampField: "shipped_at" },
  { status: "out_for_delivery", label: "Out for Delivery", timestampField: "out_for_delivery_at" },
  { status: "delivered", label: "Delivered", timestampField: "delivered_at" },
];

export const ORDER_STATUS_OPTIONS = [
  ...ORDER_TRACKING_STAGES.map(({ status, label }) => ({ status, label })),
  { status: "cancelled", label: "Cancelled" },
];

export const CANCELLATION_REASONS = [
  "Ordered by mistake",
  "Changed my mind",
  "Found a better price",
  "Need to change address",
];

export const DELIVERY_TIME_SLOTS = [
  "Morning (9 AM - 1 PM)",
  "Afternoon (1 PM - 5 PM)",
  "Evening (5 PM - 9 PM)",
];

export const CANCELLED_ORDER_REMOVAL_DELAY_MS = 2 * 60 * 1000;

export function canCustomerCancelOrder(status) {
  return status === "order_placed" || status === "packed";
}

export function canModifyDeliveryDetails(status) {
  return status === "order_placed" || status === "packed" || status === "shipped";
}

export function getCancelledOrderRemovalTimeLeft(cancelledAt, now = Date.now()) {
  if (cancelledAt === null || cancelledAt === undefined || cancelledAt === "") return null;
  const cancelledTimestamp = new Date(cancelledAt).getTime();
  if (!Number.isFinite(cancelledTimestamp)) return null;
  const elapsed = Math.max(0, now - cancelledTimestamp);
  return Math.max(0, CANCELLED_ORDER_REMOVAL_DELAY_MS - elapsed);
}

export function getOrderStatusLabel(status) {
  return ORDER_STATUS_OPTIONS.find((option) => option.status === status)?.label ?? String(status || "Unknown");
}

export function getOrderTrackingStageIndex(order) {
  const stageIndex = ORDER_TRACKING_STAGES.findIndex((stage) => stage.status === order?.status);
  if (order?.status !== "cancelled") return Math.max(stageIndex, 0);

  return ORDER_TRACKING_STAGES.reduce(
    (lastReached, stage, index) => order[stage.timestampField] ? index : lastReached,
    0,
  );
}
