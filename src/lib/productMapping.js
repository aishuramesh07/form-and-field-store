import { getProductSubcategories } from "../data/productCatalog.js";

export function mapProductRow(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    subcategory: row.subcategory ?? "",
    price: Number(row.price),
    mrp: row.mrp === null || row.mrp === undefined ? null : Number(row.mrp),
    description: row.description ?? "",
    image: row.image_url,
    color: row.color ?? "",
    badge: row.badge ?? "",
    active: row.active,
    stock: row.stock === null || row.stock === undefined || row.stock === "" ? 0 : Number(row.stock),
    rating: Number(row.rating ?? 4.8),
    reviewsCount: Number(row.reviews_count ?? 120),
  };
}

export function toProductRow(product) {
  const category = product.category.trim();
  const subcategory = getProductSubcategories(category).includes(product.subcategory)
    ? product.subcategory.trim()
    : null;
  return {
    id: product.id,
    name: product.name.trim(),
    category,
    subcategory,
    price: Number(product.price),
    mrp: product.mrp === null || product.mrp === undefined || product.mrp === ""
      ? null
      : Number(product.mrp),
    description: product.description.trim(),
    image_url: product.image.trim(),
    color: product.color.trim(),
    badge: product.badge.trim() || null,
    active: product.active ?? true,
    stock: product.stock === null || product.stock === undefined || product.stock === "" ? 0 : Number(product.stock),
    rating: Number(product.rating ?? 4.8),
    reviews_count: Number(product.reviewsCount ?? 120),
  };
}
