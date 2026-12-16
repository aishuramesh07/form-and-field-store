import assert from "node:assert/strict";
import test from "node:test";
import { mapProductRow, toProductRow } from "./productMapping.js";
import { getSupabaseConfig } from "./supabaseConfig.js";
import { getPaymentMethodLabel } from "../data/paymentMethods.js";
import { citiesByRegion, countryOptions, getDefaultPostalCode, indianStatesAndTerritories, otherCityOption } from "../data/shippingLocations.js";
import { calculateOrderTotals, evaluateCoupon } from "../data/promotions.js";
import { toCheckoutPayload } from "./orderMapping.js";
import { products } from "../data/products.js";
import { formatCurrency } from "./currency.js";
import { getCartQuantityAfterAdd, getProductStock, getStockStatus } from "../data/inventory.js";
import { getDirectSavings, getRetailMrp } from "../data/productPricing.js";
import {
  canCustomerCancelOrder,
  canModifyDeliveryDetails,
  CANCELLED_ORDER_REMOVAL_DELAY_MS,
  CANCELLATION_REASONS,
  DELIVERY_TIME_SLOTS,
  getCancelledOrderRemovalTimeLeft,
  getOrderStatusLabel,
  getOrderTrackingStageIndex,
  ORDER_TRACKING_STAGES,
} from "../data/orderTracking.js";

test("maps database product fields into the storefront product shape", () => {
  const product = mapProductRow({
    id: "mug",
    name: "Ceramic Mug",
    category: "Kitchen",
    price: "28.00",
    description: null,
    image_url: "https://example.com/mug.jpg",
    color: null,
    badge: null,
    active: true,
  });

  assert.equal(product.price, 28);
  assert.equal(product.mrp, null);
  assert.equal(product.image, "https://example.com/mug.jpg");
  assert.equal(product.subcategory, "");
  assert.equal(product.description, "");
  assert.equal(product.color, "");
  assert.equal(product.badge, "");
  assert.equal(product.stock, 10);
  assert.equal(product.rating, 4.8);
  assert.equal(product.reviewsCount, 120);
});

test("maps edited storefront products to the Supabase table columns", () => {
  const row = toProductRow({
    id: "mug",
    name: "  Ceramic Mug ",
    category: " Kitchen ",
    price: "28.50",
    mrp: "449",
    description: "  A useful mug. ",
    image: " https://example.com/mug.jpg ",
    color: " White ",
    badge: " ",
    stock: "7",
    rating: 4.6,
    reviewsCount: 85,
  });

  assert.deepEqual(row, {
    id: "mug",
    name: "Ceramic Mug",
    category: "Kitchen",
    subcategory: null,
    price: 28.5,
    mrp: 449,
    description: "A useful mug.",
    image_url: "https://example.com/mug.jpg",
    color: "White",
    badge: null,
    active: true,
    stock: 7,
    rating: 4.6,
    reviews_count: 85,
  });
});

test("preserves Dress subcategories through Supabase product mapping", () => {
  const product = mapProductRow({
    id: "summer-dress",
    name: "Summer Dress",
    category: "Dresses",
    subcategory: "Womens",
    price: "1299",
    image_url: "https://example.com/dress.jpg",
  });

  assert.equal(product.subcategory, "Womens");
  assert.equal(toProductRow(product).subcategory, "Womens");
});

test("persists electronics subcategories while ignoring subcategories for unrelated categories", () => {
  const laptopRow = toProductRow({
    id: "laptop",
    name: "Laptop",
    category: "Electronics",
    subcategory: "Laptops",
    price: 999,
    description: "Laptop",
    image: "https://example.com/laptop.jpg",
    color: "",
    badge: "",
  });
  const kitchenRow = toProductRow({
    id: "pan",
    name: "Pan",
    category: "Kitchen",
    subcategory: "Laptops",
    price: 99,
    description: "Pan",
    image: "https://example.com/pan.jpg",
    color: "",
    badge: "",
  });

  assert.equal(laptopRow.subcategory, "Laptops");
  assert.equal(kitchenRow.subcategory, null);
});

test("uses stored MRP values and the approved 40% fallback for direct savings", () => {
  assert.equal(getRetailMrp(299, 449), 449);
  assert.equal(getRetailMrp(299, null), Math.round(299 * 1.4));
  assert.equal(getDirectSavings(299, 449), 150);
});

test("formats live stock status and uses the default stock for older product rows", () => {
  assert.equal(getProductStock(undefined), 10);
  assert.deepEqual(getStockStatus(12), { available: 12, label: "In Stock (12 available)", tone: "available" });
  assert.deepEqual(getStockStatus(3), { available: 3, label: "Only 3 left in stock!", tone: "low" });
  assert.deepEqual(getStockStatus(0), { available: 0, label: "Out of Stock", tone: "out" });
});

test("caps the bag quantity at available product stock", () => {
  assert.equal(getCartQuantityAfterAdd(10, 8, 2), 10);
  assert.equal(getCartQuantityAfterAdd(10, 10, 1), 10);
  assert.equal(getCartQuantityAfterAdd(0, 0, 1), 0);
});

test("trims environment values and strips trailing slashes from project URLs", () => {
  const config = getSupabaseConfig("  https://example-project.supabase.co///  ", "  sb_publishable_example  ");

  assert.equal(config.url, "https://example-project.supabase.co");
  assert.equal(config.anonKey, "sb_publishable_example");
  assert.equal(config.error, "");
});

test("rejects the generic Supabase domain as a project URL", () => {
  const config = getSupabaseConfig("https://supabase.co", "sb_publishable_example");

  assert.match(config.error, /project's URL/);
});

test("includes the selected payment method in the checkout RPC payload", () => {
  const payload = toCheckoutPayload({
    items: [
      { id: "summer-dress", quantity: 2, size: "M", price: 1299 },
      { id: "mug", quantity: 1, price: 99 },
    ],
    shippingAddress: { line1: "1 Main St" },
    customerName: "  Customer ",
    paymentMethod: "upi",
    couponCode: " welcome10 ",
  });

  assert.deepEqual(payload, {
    p_items: [
      { id: "summer-dress", quantity: 2, size: "M" },
      { id: "mug", quantity: 1, size: null },
    ],
    p_shipping_address: { line1: "1 Main St" },
    p_customer_name: "Customer",
    p_payment_method: "upi",
    p_coupon_code: "WELCOME10",
  });
});

test("shows readable payment method labels for stored orders", () => {
  assert.equal(getPaymentMethodLabel("cash_on_delivery"), "Cash on Delivery");
  assert.equal(getPaymentMethodLabel("credit_debit_card"), "Credit/Debit Card");
  assert.equal(getPaymentMethodLabel("unknown"), "Not recorded");
});

test("provides the requested country and Indian region choices", () => {
  const countryValues = countryOptions.map((option) => option.value);
  assert.ok(countryValues.includes("India"));
  assert.ok(countryValues.includes("United States"));
  assert.ok(countryValues.includes("United Kingdom"));
  assert.ok(countryValues.includes("Canada"));
  assert.ok(countryValues.includes("Australia"));
  assert.ok(countryValues.some((country) => country.includes("UAE")));
  assert.ok(countryValues.includes("Singapore"));

  for (const region of ["Tamil Nadu", "Karnataka", "Kerala", "Maharashtra", "Delhi"]) {
    assert.ok(indianStatesAndTerritories.includes(region));
  }
});

test("provides Tamil Nadu cities and an explicit custom-city option", () => {
  assert.deepEqual(citiesByRegion["Tamil Nadu"], [
    "Chennai",
    "Coimbatore",
    "Madurai",
    "Tiruchirappalli",
    "Salem",
    "Tirunelveli",
    "Erode",
    "Vellore",
  ]);
  assert.deepEqual(otherCityOption, { value: "__other_city__", label: "Other" });
});

test("provides editable default postal codes for selected major cities", () => {
  assert.equal(getDefaultPostalCode("India", "Tamil Nadu", "Chennai"), "600001");
  assert.equal(getDefaultPostalCode("India", "Tamil Nadu", "Coimbatore"), "641001");
  assert.equal(getDefaultPostalCode("India", "Tamil Nadu", "Madurai"), "625001");
  assert.equal(getDefaultPostalCode("India", "Karnataka", "Bengaluru"), "560001");
  assert.equal(getDefaultPostalCode("India", "Maharashtra", "Mumbai"), "400001");
  assert.equal(getDefaultPostalCode("India", "Unknown State", "Unknown City"), "");
  assert.equal(getDefaultPostalCode("United States", "Maharashtra", "Mumbai"), "");
});

test("formats prices as Indian rupees without unnecessary decimal places", () => {
  assert.equal(formatCurrency(299), "₹299");
  assert.equal(formatCurrency(1299), "₹1,299");
  assert.equal(formatCurrency(10.5), "₹10.5");
});

test("uses realistic INR prices for the starter catalog", () => {
  assert.deepEqual(products.map(({ id, price }) => [id, price]), [
    ["ceramic-mug", 299],
    ["linen-tote", 499],
    ["glass-carafe", 399],
    ["wool-throw", 1299],
    ["daily-notebook", 199],
    ["table-vase", 799],
  ]);
});

test("defines the customer order tracking stages and labels", () => {
  assert.deepEqual(ORDER_TRACKING_STAGES.map(({ status, label }) => [status, label]), [
    ["order_placed", "Order Placed"],
    ["packed", "Packed"],
    ["shipped", "Shipped"],
    ["out_for_delivery", "Out for Delivery"],
    ["delivered", "Delivered"],
  ]);
  assert.equal(getOrderStatusLabel("cancelled"), "Cancelled");
});

test("maps order statuses and cancelled timestamps to delivery milestones", () => {
  assert.equal(getOrderTrackingStageIndex({ status: "shipped" }), 2);
  assert.equal(getOrderTrackingStageIndex({
    status: "cancelled",
    order_placed_at: "2026-12-01T10:00:00Z",
    packed_at: "2026-12-02T10:00:00Z",
  }), 1);
});

test("allows customer cancellation only before shipment and lists supported reasons", () => {
  assert.equal(canCustomerCancelOrder("order_placed"), true);
  assert.equal(canCustomerCancelOrder("packed"), true);
  for (const status of ["shipped", "out_for_delivery", "delivered", "cancelled"]) {
    assert.equal(canCustomerCancelOrder(status), false);
  }
  assert.deepEqual(CANCELLATION_REASONS, [
    "Ordered by mistake",
    "Changed my mind",
    "Found a better price",
    "Need to change address",
  ]);
});

test("allows delivery details to be modified only before out-for-delivery", () => {
  for (const status of ["order_placed", "packed", "shipped"]) {
    assert.equal(canModifyDeliveryDetails(status), true);
  }
  for (const status of ["out_for_delivery", "delivered", "cancelled"]) {
    assert.equal(canModifyDeliveryDetails(status), false);
  }
  assert.deepEqual(DELIVERY_TIME_SLOTS, [
    "Morning (9 AM - 1 PM)",
    "Afternoon (1 PM - 5 PM)",
    "Evening (5 PM - 9 PM)",
  ]);
});

test("counts cancelled order removal down for two minutes and handles expired or invalid timestamps", () => {
  const cancelledAt = Date.parse("2026-12-16T12:00:00Z");
  assert.equal(CANCELLED_ORDER_REMOVAL_DELAY_MS, 120_000);
  assert.equal(getCancelledOrderRemovalTimeLeft(new Date(cancelledAt).toISOString(), cancelledAt + 15_000), 105_000);
  assert.equal(getCancelledOrderRemovalTimeLeft(new Date(cancelledAt).toISOString(), cancelledAt + 119_999), 1);
  assert.equal(getCancelledOrderRemovalTimeLeft(new Date(cancelledAt).toISOString(), cancelledAt + 120_000), 0);
  assert.equal(getCancelledOrderRemovalTimeLeft(new Date(cancelledAt + 10_000).toISOString(), cancelledAt), 120_000);
  assert.equal(getCancelledOrderRemovalTimeLeft(null, cancelledAt), null);
  assert.equal(getCancelledOrderRemovalTimeLeft("not-a-date", cancelledAt), null);
});

test("calculates INR coupon discounts and strict shipping thresholds", () => {
  const welcome = evaluateCoupon("welcome10", 50);
  assert.equal(welcome.valid, false);
  assert.match(welcome.message, /₹301/);

  const eligibleWelcome = evaluateCoupon("welcome10", 351);
  assert.equal(eligibleWelcome.valid, true);
  assert.deepEqual(calculateOrderTotals(50, welcome), {
    subtotal: 50,
    discount: 0,
    shipping: 40,
    total: 90,
    freeShipping: false,
  });

  assert.equal(evaluateCoupon("WELCOME10", 350).valid, false);
  assert.equal(evaluateCoupon("SAVE50", 350).valid, false);
  const save50 = evaluateCoupon("SAVE50", 351);
  assert.deepEqual(calculateOrderTotals(351, save50), {
    subtotal: 351,
    discount: 50,
    shipping: 0,
    total: 301,
    freeShipping: false,
  });
  assert.equal(evaluateCoupon("SAVE20", 351).valid, false);
  assert.equal(calculateOrderTotals(250, { valid: false, code: "", discount: 0, freeShipping: false }).shipping, 40);
  assert.equal(calculateOrderTotals(251, { valid: false, code: "", discount: 0, freeShipping: false }).shipping, 0);

  assert.equal(evaluateCoupon("FREESHIP", 350).valid, false);
  const freeShip = evaluateCoupon("FREESHIP", 351);
  assert.deepEqual(calculateOrderTotals(351, freeShip), {
    subtotal: 351,
    discount: 0,
    shipping: 0,
    total: 351,
    freeShipping: true,
  });

  const first25Unavailable = evaluateCoupon("FIRST25", 400);
  assert.equal(first25Unavailable.valid, false);
  assert.equal(first25Unavailable.message, "FIRST25 is valid only on your first order");

  const first25 = evaluateCoupon("first25", 400, { firstOrderEligible: true });
  assert.deepEqual(calculateOrderTotals(400, first25), {
    subtotal: 400,
    discount: 100,
    shipping: 0,
    total: 300,
    freeShipping: false,
  });

  const first25SmallOrder = evaluateCoupon("FIRST25", 100, { firstOrderEligible: true });
  assert.deepEqual(calculateOrderTotals(100, first25SmallOrder), {
    subtotal: 100,
    discount: 25,
    shipping: 40,
    total: 115,
    freeShipping: false,
  });
  const first25AtOldMinimum = evaluateCoupon("FIRST25", 350, { firstOrderEligible: true });
  assert.equal(first25AtOldMinimum.valid, true);
  assert.equal(calculateOrderTotals(350, first25AtOldMinimum).discount, 87.5);
});
