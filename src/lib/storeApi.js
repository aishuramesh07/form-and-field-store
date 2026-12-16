import { isSupabaseConfigured, supabase } from "./supabase.js";
import { mapProductRow, toProductRow } from "./productMapping.js";
import { toCheckoutPayload } from "./orderMapping.js";

const productColumns = "id,name,category,subcategory,price,mrp,description,image_url,color,badge,active,stock,rating,reviews_count,created_at,updated_at";
const orderColumns = "id,user_id,customer_name,customer_email,shipping_address,items,subtotal,discount,shipping,total,coupon_code,payment_method,status,order_placed_at,packed_at,shipped_at,out_for_delivery_at,delivered_at,cancellation_reason,cancelled_at,delivery_phone,preferred_delivery_date,delivery_time_slot,delivery_updated_at,order_rating,order_review,rated_at,created_at,updated_at";

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.");
  }
  return supabase;
}

function throwIfError(result) {
  if (result.error) throw result.error;
  return result.data;
}

async function selectProducts(client, includeInactive) {
  let query = client.from("products").select(productColumns).order("created_at", { ascending: true });
  if (!includeInactive) query = query.eq("active", true);
  return throwIfError(await query);
}

export async function fetchProducts() {
  const client = requireSupabase();
  let rows = await selectProducts(client, false);
  if (rows.length === 0) {
    throwIfError(await client.rpc("ensure_initial_products"));
    rows = await selectProducts(client, false);
  }
  return rows.map(mapProductRow);
}

export async function fetchAdminProducts() {
  const rows = await selectProducts(requireSupabase(), true);
  return rows.map(mapProductRow);
}

export async function fetchProductReviews(productId) {
  const result = await requireSupabase()
    .from("product_reviews")
    .select("id,reviewer_name,rating,review_text,created_at")
    .eq("product_id", productId)
    .order("created_at", { ascending: false })
    .limit(20);
  return throwIfError(result);
}

export async function submitProductReview(productId, rating, reviewText) {
  const result = await requireSupabase().rpc("submit_product_review", {
    p_product_id: productId,
    p_rating: rating,
    p_review_text: reviewText,
  });
  return throwIfError(result);
}

export async function createProduct(product) {
  const result = await requireSupabase()
    .from("products")
    .insert(toProductRow(product))
    .select(productColumns)
    .single();
  return mapProductRow(throwIfError(result));
}

export async function updateProduct(productId, product) {
  const { id, ...updates } = toProductRow({ ...product, id: productId });
  const result = await requireSupabase()
    .from("products")
    .update(updates)
    .eq("id", id)
    .select(productColumns)
    .single();
  return mapProductRow(throwIfError(result));
}

export async function deleteProduct(productId) {
  const result = await requireSupabase()
    .from("products")
    .delete()
    .eq("id", productId)
    .select("id")
    .single();
  throwIfError(result);
}

export async function fetchOrders() {
  const result = await requireSupabase()
    .from("orders")
    .select(orderColumns)
    .order("created_at", { ascending: false });
  return throwIfError(result);
}

export async function fetchCustomerFeedback() {
  const result = await requireSupabase()
    .from("feedback")
    .select("id,rating,topic,feedback_text,created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  return throwIfError(result);
}

export async function fetchUserStockNotifications(userId) {
  const result = await requireSupabase()
    .from("stock_notifications")
    .select("id,product_id,notified")
    .eq("user_id", userId)
    .eq("notified", false)
    .order("created_at", { ascending: false });
  return throwIfError(result);
}

export async function subscribeToStockNotification(productId) {
  const result = await requireSupabase().rpc("subscribe_stock_notification", {
    p_product_id: productId,
  });
  const rows = throwIfError(result);
  if (!Array.isArray(rows) || !rows[0]) {
    throw new Error("The stock notification could not be activated.");
  }
  return rows[0];
}

export async function markStockNotificationsNotified(notificationIds) {
  if (!notificationIds.length) return [];
  const result = await requireSupabase().rpc("mark_stock_notifications_notified", {
    p_notification_ids: notificationIds,
  });
  return throwIfError(result);
}

export async function fetchStockNotificationCounts() {
  const rows = throwIfError(await requireSupabase().rpc("get_stock_notification_counts"));
  return rows.reduce((counts, row) => {
    counts[row.product_id] = Number(row.waiting_count);
    return counts;
  }, {});
}

export async function fetchOrderById(orderId) {
  const result = await requireSupabase()
    .from("orders")
    .select(orderColumns)
    .eq("id", orderId)
    .maybeSingle();
  return throwIfError(result);
}

export async function hasPreviousOrders(userId) {
  if (!userId) throw new Error("Sign in to check first-order eligibility.");
  const result = await requireSupabase()
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (result.error) throw result.error;
  if (result.count === null) throw new Error("Unable to determine the previous-order count.");
  return result.count > 0;
}

export async function createOrder({ items, shippingAddress, customerName, paymentMethod, couponCode }) {
  const result = await requireSupabase().rpc("create_checkout_order", {
    ...toCheckoutPayload({ items, shippingAddress, customerName, paymentMethod, couponCode }),
  });
  return throwIfError(result);
}

export async function updateOrderStatus(orderId, status) {
  const result = await requireSupabase().rpc("update_order_status", {
    p_order_id: orderId,
    p_status: status,
  });
  return throwIfError(result);
}

export async function cancelCustomerOrder(orderId, reason) {
  const result = await requireSupabase().rpc("cancel_customer_order", {
    p_order_id: orderId,
    p_cancellation_reason: reason || null,
  });
  return throwIfError(result);
}

export async function deleteCancelledOrder(orderId) {
  const result = await requireSupabase().rpc("delete_cancelled_order", {
    p_order_id: orderId,
  });
  return throwIfError(result);
}

export async function undoCancelOrder(orderId) {
  const result = await requireSupabase().rpc("undo_cancel_order", {
    p_order_id: orderId,
  });
  return throwIfError(result);
}

export async function updateOrderDeliveryDetails({ orderId, deliveryPhone, shippingAddress, preferredDeliveryDate, deliveryTimeSlot }) {
  const result = await requireSupabase().rpc("update_order_delivery_details", {
    p_order_id: orderId,
    p_delivery_phone: deliveryPhone,
    p_shipping_address: shippingAddress,
    p_preferred_delivery_date: preferredDeliveryDate,
    p_delivery_time_slot: deliveryTimeSlot,
  });
  return throwIfError(result);
}

export async function rateDeliveredOrder(orderId, rating, review) {
  const result = await requireSupabase().rpc("rate_delivered_order", {
    p_order_id: orderId,
    p_rating: rating,
    p_review: review?.trim() || null,
  });
  return throwIfError(result);
}

export async function submitStoreFeedback({ rating, topic, feedback }) {
  const result = await requireSupabase().rpc("submit_store_feedback", {
    p_rating: rating,
    p_topic: topic,
    p_feedback: feedback,
  });
  return throwIfError(result);
}

export async function submitSupportInquiry({ email, message }) {
  const normalizedEmail = email.trim();
  const normalizedMessage = message.trim();
  if (!normalizedEmail || !normalizedMessage) {
    throw new Error("Provide your email address and a message.");
  }
  const feedbackText = `Contact email: ${normalizedEmail}\n\nInquiry:\n${normalizedMessage}`;
  if (feedbackText.length > 1000) {
    throw new Error("Your inquiry is too long. Please shorten your message.");
  }
  return submitStoreFeedback({
    rating: null,
    topic: "Support Inquiry",
    feedback: feedbackText,
  });
}

export async function uploadProductImage(file) {
  if (!file?.type?.startsWith("image/")) {
    throw new Error("Choose a valid image file.");
  }

  const extension = file.name?.match(/\.([a-z0-9]{1,10})$/i)?.[1]?.toLowerCase();
  const path = `products/${crypto.randomUUID()}${extension ? `.${extension}` : ""}`;
  const client = requireSupabase();
  const bucket = client.storage.from("product-images");
  const { data, error } = await bucket.upload(path, file, {
    cacheControl: "3600",
    contentType: file.type,
    upsert: false,
  });
  if (error) throw error;

  const { data: publicUrlData } = bucket.getPublicUrl(data.path);
  if (!publicUrlData?.publicUrl) {
    throw new Error("The uploaded image's public URL could not be retrieved.");
  }
  return publicUrlData.publicUrl;
}

export { mapProductRow, toProductRow };
