import assert from "node:assert/strict";
import test from "node:test";
import { getCartItemKey, getDefaultProductSize, getProductSizes } from "./sizing.js";

test("provides the requested size options for each Dress subcategory", () => {
  assert.deepEqual(getProductSizes({ category: "Dresses", subcategory: "Womens" }), ["S", "M", "L", "XL", "XXL"]);
  assert.deepEqual(getProductSizes({ category: "Dresses", subcategory: "Mens" }), ["28", "30", "32", "34", "36", "38"]);
  assert.deepEqual(getProductSizes({ category: "Dresses", subcategory: "Kids" }), ["2-3 Yrs", "4-5 Yrs", "6-7 Yrs", "8-9 Yrs", "10-12 Yrs"]);
  assert.deepEqual(getProductSizes({ category: "Kitchen", subcategory: "Womens" }), []);
});

test("chooses a middle default size and keeps different sizes as separate cart items", () => {
  assert.equal(getDefaultProductSize({ category: "Dresses", subcategory: "Womens" }), "L");
  assert.equal(getDefaultProductSize({ category: "Dresses", subcategory: "Mens" }), "34");
  assert.equal(getDefaultProductSize({ category: "Dresses", subcategory: "Kids" }), "6-7 Yrs");
  assert.equal(getCartItemKey({ id: "dress-1", size: "M" }), "dress-1::M");
  assert.notEqual(
    getCartItemKey({ id: "dress-1", size: "M" }),
    getCartItemKey({ id: "dress-1", size: "L" }),
  );
  assert.equal(getCartItemKey({ id: "mug", size: null }), "mug::");
});
