export function getProductStock(stock) {
  if (stock === null || stock === undefined || stock === "") return 10;
  const parsedStock = Number(stock);
  return Number.isFinite(parsedStock) ? Math.max(0, Math.floor(parsedStock)) : 10;
}

export function getStockStatus(stock) {
  const available = getProductStock(stock);
  if (available === 0) return { available, label: "Out of Stock", tone: "out" };
  if (available <= 5) return { available, label: `Only ${available} left in stock!`, tone: "low" };
  return { available, label: `In Stock (${available} available)`, tone: "available" };
}

export function getCartQuantityAfterAdd(stock, currentQuantity, requestedQuantity) {
  const current = Math.max(0, Math.floor(Number(currentQuantity) || 0));
  const requested = Math.max(0, Math.floor(Number(requestedQuantity) || 0));
  return Math.min(current + requested, getProductStock(stock));
}

export function getBackInStockAlerts(notifications, products) {
  const productsById = new Map(products.map((product) => [product.id, product]));
  return notifications.flatMap((notification) => {
    if (notification.notified) return [];
    const product = productsById.get(notification.product_id);
    if (!product || getProductStock(product.stock) === 0) return [];
    return [{
      id: notification.id,
      productId: product.id,
      productName: product.name,
    }];
  });
}
