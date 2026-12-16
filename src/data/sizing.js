const DRESS_SIZES = {
  Womens: ["S", "M", "L", "XL", "XXL"],
  Mens: ["28", "30", "32", "34", "36", "38"],
  Kids: ["2-3 Yrs", "4-5 Yrs", "6-7 Yrs", "8-9 Yrs", "10-12 Yrs"],
};

export function getProductSizes(product) {
  if (product?.category !== "Dresses") return [];
  return DRESS_SIZES[product.subcategory] || [];
}

export function getDefaultProductSize(product) {
  const sizes = getProductSizes(product);
  return sizes[Math.floor(sizes.length / 2)] || null;
}

export function getCartItemKey(item) {
  return `${item.id}::${item.size || ""}`;
}
