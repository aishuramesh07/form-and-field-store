import assert from "node:assert/strict";
import test from "node:test";
import {
  filterProductsByCategory,
  filterProductsBySearch,
  getProductCategories,
  getProductSubcategories,
  sortProductsByName,
} from "./productCatalog.js";

const products = [
  { id: "shirt", category: "Dresses", subcategory: "Mens" },
  { id: "dress", category: "Dresses", subcategory: "Womens" },
  { id: "kidswear", category: "Dresses", subcategory: "Kids" },
  { id: "unassigned", category: "Dresses", subcategory: "" },
  { id: "pan", category: "Kitchen", subcategory: "Mens" },
  { id: "laptop", category: "Electronics", subcategory: "Laptops" },
  { id: "phone", category: "Electronics", subcategory: "Phones" },
  { id: "tablet", category: "Electronics", subcategory: "Tablets" },
  { id: "other-laptop", category: "Office", subcategory: "Laptops" },
];

test("keeps All first and sorts unique main categories alphabetically", () => {
  assert.deepEqual(getProductCategories([
    { category: "Kitchen" },
    { category: "Body Care" },
    { category: "Accessories" },
    { category: "Kitchen" },
  ]), [
    "All",
    "Accessories",
    "Body Care",
    "Dresses",
    "Electronics",
    "Kitchen",
  ]);
});

test("sorts subcategories alphabetically", () => {
  assert.deepEqual(getProductSubcategories("Dresses"), ["Kids", "Mens", "Womens"]);
  assert.deepEqual(getProductSubcategories("Electronics"), ["Laptops", "Phones", "Tablets"]);
});

test("sorts product names alphabetically without mutating the source array", () => {
  const unsortedProducts = [{ name: "Zebra" }, { name: "Apple" }, { name: "Mug" }];
  const sortedProducts = sortProductsByName(unsortedProducts);

  assert.deepEqual(sortedProducts.map(({ name }) => name), ["Apple", "Mug", "Zebra"]);
  assert.deepEqual(unsortedProducts.map(({ name }) => name), ["Zebra", "Apple", "Mug"]);
});

test("filters products in real time by name or category", () => {
  const searchableProducts = [
    { id: "lamp", name: "Table Lamp", category: "Lighting" },
    { id: "mug", name: "Stoneware Mug", category: "Kitchen" },
  ];

  assert.deepEqual(filterProductsBySearch(searchableProducts, "lamp").map(({ id }) => id), ["lamp"]);
  assert.deepEqual(filterProductsBySearch(searchableProducts, "KITCH").map(({ id }) => id), ["mug"]);
  assert.equal(filterProductsBySearch(searchableProducts, "   ").length, 2);
});

test("shows all Dresses by default and strictly filters Dress subcategories", () => {
  assert.deepEqual(filterProductsByCategory(products, "Dresses").map(({ id }) => id), [
    "shirt",
    "dress",
    "kidswear",
    "unassigned",
  ]);
  assert.deepEqual(filterProductsByCategory(products, "Dresses", "Mens").map(({ id }) => id), ["shirt"]);
  assert.deepEqual(filterProductsByCategory(products, "Dresses", "Womens").map(({ id }) => id), ["dress"]);
  assert.deepEqual(filterProductsByCategory(products, "Dresses", "Kids").map(({ id }) => id), ["kidswear"]);
});

test("keeps other categories independent of the selected Dress subcategory", () => {
  assert.deepEqual(filterProductsByCategory(products, "Kitchen", "Mens").map(({ id }) => id), ["pan"]);
  assert.equal(filterProductsByCategory(products, "All", "Mens").length, products.length);
});

test("shows all Electronics by default and strictly filters each electronics subcategory", () => {
  assert.deepEqual(filterProductsByCategory(products, "Electronics").map(({ id }) => id), [
    "laptop",
    "phone",
    "tablet",
  ]);
  assert.deepEqual(filterProductsByCategory(products, "Electronics", "Laptops").map(({ id }) => id), ["laptop"]);
  assert.deepEqual(filterProductsByCategory(products, "Electronics", "Phones").map(({ id }) => id), ["phone"]);
  assert.deepEqual(filterProductsByCategory(products, "Electronics", "Tablets").map(({ id }) => id), ["tablet"]);
});
