import assert from "node:assert/strict";
import test from "node:test";
import { getBackInStockAlerts } from "./inventory.js";

test("returns only pending notifications whose products are back in stock", () => {
  const notifications = [
    { id: "ready", product_id: "mug", notified: false },
    { id: "still-out", product_id: "tote", notified: false },
    { id: "already-notified", product_id: "vase", notified: true },
    { id: "deleted-product", product_id: "deleted", notified: false },
  ];
  const products = [
    { id: "mug", name: "Ceramic Mug", stock: 3 },
    { id: "tote", name: "Linen Tote", stock: 0 },
    { id: "vase", name: "Table Vase", stock: 4 },
  ];

  assert.deepEqual(getBackInStockAlerts(notifications, products), [
    { id: "ready", productId: "mug", productName: "Ceramic Mug" },
  ]);
});
