import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getBackInStockAlerts, getCartQuantityAfterAdd, getProductStock } from "../data/inventory.js";
import { getCartItemKey, getDefaultProductSize, getProductSizes } from "../data/sizing.js";
import { useAuth } from "./AuthContext.jsx";
import { mapProductRow } from "../lib/productMapping.js";
import { isSupabaseConfigured, supabase } from "../lib/supabase.js";
import {
  fetchProducts,
  fetchUserStockNotifications,
  markStockNotificationsNotified,
  subscribeToStockNotification as subscribeToStockNotificationRequest,
} from "../lib/storeApi.js";

const ShopContext = createContext(null);

function readStoredList(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

export function ShopProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState(() => readStoredList("form-field-cart"));
  const [wishlist, setWishlist] = useState(() => readStoredList("form-field-wishlist"));
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(isSupabaseConfigured);
  const [productsError, setProductsError] = useState("");
  const [stockNotifications, setStockNotifications] = useState([]);
  const [stockNotificationsLoading, setStockNotificationsLoading] = useState(false);
  const [stockNotificationError, setStockNotificationError] = useState("");
  const [backInStockAlerts, setBackInStockAlerts] = useState([]);
  const processedBackInStockIds = useRef(new Set());

  const refreshProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError("");
    try {
      const currentProducts = await fetchProducts();
      setProducts(currentProducts);
      return currentProducts;
    } catch (error) {
      setProductsError(error.message || "Unable to load products from Supabase.");
      throw error;
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setProductsError("Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to load the catalog.");
      setProductsLoading(false);
      return;
    }
    refreshProducts().catch((error) => console.error("Product catalog could not be loaded:", error));
  }, [refreshProducts]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    const channel = supabase
      .channel(`storefront-product-stock-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "products" }, ({ new: row }) => {
        const updatedProduct = mapProductRow(row);
        setProducts((current) => {
          if (!updatedProduct.active) return current.filter((product) => product.id !== updatedProduct.id);
          const exists = current.some((product) => product.id === updatedProduct.id);
          return exists
            ? current.map((product) => product.id === updatedProduct.id ? updatedProduct : product)
            : [...current, updatedProduct];
        });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  useEffect(() => {
    processedBackInStockIds.current.clear();
    setStockNotifications([]);
    setBackInStockAlerts([]);
    setStockNotificationError("");

    if (!user?.id) {
      setStockNotificationsLoading(false);
      return undefined;
    }

    let active = true;
    setStockNotificationsLoading(true);
    fetchUserStockNotifications(user.id)
      .then((rows) => { if (active) setStockNotifications(rows); })
      .catch((error) => {
        if (active) setStockNotificationError(error.message || "Unable to load your stock notifications.");
      })
      .finally(() => { if (active) setStockNotificationsLoading(false); });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id || productsLoading || !products.length || !stockNotifications.length) return;

    const availableAlerts = getBackInStockAlerts(stockNotifications, products)
      .filter((alert) => !processedBackInStockIds.current.has(alert.id));
    if (!availableAlerts.length) return;

    const notificationIds = availableAlerts.map((alert) => alert.id);
    notificationIds.forEach((id) => processedBackInStockIds.current.add(id));
    setStockNotificationError("");
    setBackInStockAlerts((current) => [
      ...current,
      ...availableAlerts.filter((alert) => !current.some((item) => item.id === alert.id)),
    ]);

    markStockNotificationsNotified(notificationIds)
      .then(() => {
        setStockNotifications((current) => current.map((notification) => (
          notificationIds.includes(notification.id)
            ? { ...notification, notified: true }
            : notification
        )));
      })
      .catch((error) => {
        setStockNotificationError(error.message || "Unable to update back-in-stock notifications.");
      });
  }, [products, productsLoading, stockNotifications, user?.id]);

  useEffect(() => {
    if (!products.length) return;
    setCart((items) => {
      let changed = false;
      const remainingStock = new Map();
      const nextItems = [];
      const nextItemsByKey = new Map();

      for (const item of items) {
        const product = products.find((current) => current.id === item.id);
        if (!product) {
          nextItems.push(item);
          continue;
        }

        const stock = getProductStock(product.stock);
        const remaining = remainingStock.has(product.id) ? remainingStock.get(product.id) : stock;
        const quantity = Math.min(item.quantity, remaining);
        if (quantity <= 0) {
          changed = true;
          continue;
        }

        remainingStock.set(product.id, remaining - quantity);
        const sizes = getProductSizes(product);
        const size = sizes.length
          ? (sizes.includes(item.size) ? item.size : getDefaultProductSize(product))
          : null;
        if (quantity !== item.quantity || item.stock !== stock || item.size !== size) changed = true;

        const normalizedItem = { ...item, stock, quantity, size };
        const itemKey = getCartItemKey(normalizedItem);
        const existingItem = nextItemsByKey.get(itemKey);
        if (existingItem) {
          existingItem.quantity += quantity;
          changed = true;
        } else {
          nextItems.push(normalizedItem);
          nextItemsByKey.set(itemKey, normalizedItem);
        }
      }

      return changed ? nextItems : items;
    });
  }, [products]);

  useEffect(() => {
    localStorage.setItem("form-field-cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem("form-field-wishlist", JSON.stringify(wishlist));
  }, [wishlist]);

  const value = useMemo(() => ({
    cart,
    wishlist,
    products,
    productsLoading,
    productsError,
    refreshProducts,
    stockNotifications,
    stockNotificationsLoading,
    stockNotificationError,
    backInStockAlerts,
    async subscribeToStockNotification(productId) {
      if (!user?.id) throw new Error("Please sign in to receive stock notifications.");
      const notification = await subscribeToStockNotificationRequest(productId);
      setStockNotifications((current) => [
        ...current.filter((item) => item.id !== notification.id),
        notification,
      ]);
      return notification;
    },
    dismissBackInStockAlert(notificationId) {
      setBackInStockAlerts((current) => current.filter((alert) => alert.id !== notificationId));
    },
    updateProductRatings(productId, rating, reviewsCount) {
      setProducts((current) => current.map((product) => product.id === productId
        ? { ...product, rating: Number(rating), reviewsCount: Number(reviewsCount) }
        : product));
    },
    addToCart(product, quantity = 1, size = null) {
      const stock = getProductStock(product.stock);
      const requestedQuantity = Math.max(1, Math.floor(Number(quantity) || 1));
      if (stock === 0) return;
      const sizes = getProductSizes(product);
      const selectedSize = sizes.length ? size || getDefaultProductSize(product) : null;
      if (sizes.length && !sizes.includes(selectedSize)) return;

      setCart((items) => {
        const itemKey = getCartItemKey({ id: product.id, size: selectedSize });
        const existing = items.find((item) => getCartItemKey(item) === itemKey);
        const currentProductQuantity = items
          .filter((item) => item.id === product.id)
          .reduce((total, item) => total + item.quantity, 0);
        const nextProductQuantity = getCartQuantityAfterAdd(stock, currentProductQuantity, requestedQuantity);
        const quantityAdded = nextProductQuantity - currentProductQuantity;
        if (quantityAdded <= 0) return items;

        return existing
          ? items.map((item) => getCartItemKey(item) === itemKey
            ? { ...item, ...product, stock, size: selectedSize, quantity: item.quantity + quantityAdded }
            : item)
          : [...items, { ...product, stock, size: selectedSize, quantity: quantityAdded }];
      });
    },
    updateQuantity(itemKey, quantity) {
      setCart((items) => {
        const item = items.find((current) => getCartItemKey(current) === itemKey);
        if (!item) return items;
        const productStock = products.find((product) => product.id === item.id)?.stock;
        const stock = getProductStock(productStock ?? item.stock);
        if (stock === 0) return items.filter((current) => current.id !== item.id);

        const otherVariantQuantity = items
          .filter((current) => current.id === item.id && getCartItemKey(current) !== itemKey)
          .reduce((total, current) => total + current.quantity, 0);
        const availableForItem = stock - otherVariantQuantity;
        if (availableForItem <= 0) return items.filter((current) => getCartItemKey(current) !== itemKey);
        const nextQuantity = Math.min(
          Math.max(1, Math.floor(Number(quantity) || 1)),
          availableForItem,
        );

        return items.map((current) => getCartItemKey(current) === itemKey
          ? { ...current, stock, quantity: nextQuantity }
          : current);
      });
    },
    removeFromCart(itemKey) {
      setCart((items) => items.filter((item) => getCartItemKey(item) !== itemKey));
    },
    clearCart() {
      setCart([]);
    },
    toggleWishlist(product) {
      setWishlist((items) => items.some((item) => item.id === product.id)
        ? items.filter((item) => item.id !== product.id)
        : [...items, product]);
    },
    isWishlisted(productId) {
      return wishlist.some((item) => item.id === productId);
    },
  }), [
    cart,
    wishlist,
    products,
    productsLoading,
    productsError,
    refreshProducts,
    stockNotifications,
    stockNotificationsLoading,
    stockNotificationError,
    backInStockAlerts,
    user?.id,
  ]);

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop() {
  const context = useContext(ShopContext);
  if (!context) throw new Error("useShop must be used within a ShopProvider");
  return context;
}
