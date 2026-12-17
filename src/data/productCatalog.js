export const PRODUCT_SUBCATEGORIES = {
  Dresses: ["Mens", "Womens", "Kids"],
  Electronics: ["Laptops", "Phones", "Tablets"],
};

export function getProductSubcategories(category) {
  return [...(PRODUCT_SUBCATEGORIES[category] || [])].sort((a, b) => a.localeCompare(b));
}

export function getProductCategories(products) {
  const categories = new Set([
    ...Object.keys(PRODUCT_SUBCATEGORIES),
    ...products.map((product) => product.category),
  ]);
  return [
    "All",
    ...[...categories]
      .filter((category) => category && category !== "All")
      .sort((a, b) => a.localeCompare(b)),
  ];
}

export function sortProductsByName(products) {
  return [...products].sort((a, b) => a.name.localeCompare(b.name));
}

export function filterProductsBySearch(products, query) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return products;

  return products.filter((product) => {
    const name = String(product.name || "").toLocaleLowerCase();
    const category = String(product.category || "").toLocaleLowerCase();
    return name.includes(normalizedQuery) || category.includes(normalizedQuery);
  });
}

export function filterProductsByCategory(products, category, subcategory = "All") {
  if (category === "All") return products;

  const categoryProducts = products.filter((product) => product.category === category);
  if (subcategory === "All" || !getProductSubcategories(category).length) return categoryProducts;
  return categoryProducts.filter((product) => product.subcategory === subcategory);
}
