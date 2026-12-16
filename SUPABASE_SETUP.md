# Supabase setup

1. In the Supabase project dashboard, open **SQL Editor**, paste in [`supabase/schema.sql`](./supabase/schema.sql), and run it. This creates the profile, product, order, and store-state tables, row-level security policies, and the checkout/admin RPC functions.
2. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from **Project Settings → API**. Optionally set `VITE_DELIVERY_DRIVER_PHONE` to the authorized driver's Indian number in international format (`+91` followed by 10 digits) to enable the tracker’s Call Driver and WhatsApp links. Restart the Vite dev server after changing environment variables. Never put a service-role key in the browser app.
3. Sign up through the app. A `profiles` row is created automatically when the auth user is created. The first catalog request seeds the six starter products only once; deleting all products later will not re-seed them.
4. To grant Studio access, run this statement in the SQL Editor for the account you want to promote:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'admin@example.com');
   ```

   Replace the email with the exact address used to register. Admin role changes are intentionally not available through the customer profile form.

Products can be read publicly; only admins can create, edit, or delete them. Customers can read only their own orders. Prices and order totals are denominated in Indian Rupees (INR). Checkout requires sign-in and the database calculates prices and shipping from current active products; admins change order status through the checked RPC function.

Products include `stock` (default 10), `rating` (default 4.8), `reviews_count` (default 120), and an optional editable `mrp`. Seed products receive their provided MRP values; a blank MRP is displayed using the approved `Math.round(price * 1.4)` fallback. The storefront subscribes to Supabase Realtime product updates for live stock availability, and Studio can edit stock and MRP. `create_checkout_order` locks selected product rows, rejects quantities above available stock, and decrements inventory in the same transaction as order creation.

Product reviews are publicly readable and submitted through the authenticated `submit_product_review` RPC. The RPC permits one review per user/product, validates ratings and review length, and updates the product rating/review aggregate. Re-run `supabase/schema.sql` to migrate existing projects with stock, MRP, and review support and enable product updates in Realtime.

## Payment method migration

The schema creates `orders.payment_method` and updates the checkout RPC. For an existing database, re-run the updated `supabase/schema.sql`. If you need to add the column separately, run:

```sql
alter table public.orders
add column if not exists payment_method text not null default 'cash_on_delivery'
constraint orders_payment_method_check
check (payment_method in ('cash_on_delivery', 'upi', 'credit_debit_card'));
```

Re-run the schema after this column-only change so `create_checkout_order` accepts and stores the selected method. Existing orders receive `cash_on_delivery` as their default. UPI and card choices are recorded only; an online payment gateway is not configured.

## Coupons and delivery

The Bag accepts `WELCOME10` (10% off), `SAVE50` (₹50 off), and `FREESHIP` (free shipping). All coupons require a merchandise subtotal strictly above ₹350. Eligible signed-in customers with no previous orders can also use `FIRST25` for 25% off; both the Bag and checkout RPC verify order history. Shipping is ₹40 for subtotals of ₹250 or less, and free above ₹250 or with `FREESHIP`. The checkout RPC recalculates coupon eligibility, discount, shipping, and total from current database prices before saving `discount` and `coupon_code`.

For an existing database, run the updated `supabase/schema.sql` so the `discount` and `coupon_code` columns, total constraint, and checkout RPC are migrated together. Existing orders receive a zero discount and a null coupon code. The schema also updates starter-product prices only when they still match the original sample prices; other catalog prices are left unchanged. `SAVE20` remains accepted only by the order table constraint for historical rows and cannot be used for new checkouts.

## Order tracking

Re-run `supabase/schema.sql` to migrate orders to the `Order Placed`, `Packed`, `Shipped`, `Out for Delivery`, and `Delivered` stages, add stage timestamps, and enable the `orders` table in Supabase Realtime. Studio updates stage timestamps through the checked `update_order_status` RPC. Customers can cancel only their own `Order Placed` or `Packed` orders through the checked `cancel_customer_order` RPC, which stores an optional reason and cancellation timestamp. Within two minutes, customers may restore their own cancelled order through `undo_cancel_order`; after that window, customers may permanently remove only their own cancelled orders by confirming through the `delete_cancelled_order` RPC. The database enforces ownership, status, and elapsed-time checks for both actions. `Cancelled` remains a separate terminal outcome until restored or explicitly removed. Existing orders retain their creation time and get a timestamp for their current known stage; historical intermediate stage times cannot be reconstructed and display as unrecorded.

Customers can update the phone number, shipping address, and preferred delivery date/time while an order is `Order Placed`, `Packed`, or `Shipped`. Re-run `supabase/schema.sql` to add the `delivery_phone`, `preferred_delivery_date`, `delivery_time_slot`, and `delivery_updated_at` columns and the owner/status/date-validated `update_order_delivery_details` RPC. The RPC accepts a 10-digit phone number, a date from tomorrow through seven days ahead, and one of the three supported delivery time slots; it rejects updates for other customers and orders that have progressed to `Out for Delivery`, `Delivered`, or `Cancelled`. The customer order card, tracking drawer, and Studio orders section read the saved values from the same order record.
