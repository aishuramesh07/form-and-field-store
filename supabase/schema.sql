create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  phone text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key,
  name text not null,
  category text not null,
  subcategory text,
  price numeric(10, 2) not null check (price > 0),
  mrp numeric(10, 2),
  description text not null default '',
  image_url text not null,
  color text not null default '',
  badge text,
  active boolean not null default true,
  stock integer not null default 10,
  rating numeric(2, 1) not null default 4.8,
  reviews_count integer not null default 120,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products add column if not exists stock integer not null default 10;
alter table public.products add column if not exists subcategory text;
update public.products
set subcategory = category,
    category = 'Electronics'
where category in ('Laptops', 'Phones', 'Tablets');
alter table public.products add column if not exists rating numeric(2, 1) not null default 4.8;
alter table public.products add column if not exists reviews_count integer not null default 120;
alter table public.products add column if not exists mrp numeric(10, 2);
alter table public.products drop constraint if exists products_stock_check;
alter table public.products add constraint products_stock_check check (stock >= 0);
alter table public.products drop constraint if exists products_rating_check;
alter table public.products add constraint products_rating_check check (rating >= 0 and rating <= 5);
alter table public.products drop constraint if exists products_reviews_count_check;
alter table public.products add constraint products_reviews_count_check check (reviews_count >= 0);
alter table public.products drop constraint if exists products_mrp_check;
alter table public.products add constraint products_mrp_check check (mrp is null or mrp >= price);

create table if not exists public.stock_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  user_email text,
  product_id text not null references public.products (id) on delete cascade,
  notified boolean not null default false,
  created_at timestamptz not null default now(),
  constraint stock_notifications_user_product_unique unique (user_id, product_id)
);

create index if not exists stock_notifications_product_pending_idx
on public.stock_notifications (product_id)
where notified = false;

create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  reviewer_name text not null default 'Form & Field customer',
  rating smallint not null check (rating between 1 and 5),
  review_text text not null check (char_length(btrim(review_text)) between 10 and 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_reviews_product_user_unique unique (product_id, user_id)
);

create index if not exists product_reviews_product_created_at_idx
on public.product_reviews (product_id, created_at desc);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  rating smallint check (rating between 1 and 5),
  topic text not null check (topic in ('Product Quality', 'Delivery Experience', 'Website & App', 'Suggestion', 'Support Inquiry')),
  feedback_text text not null check (char_length(btrim(feedback_text)) between 10 and 1000),
  created_at timestamptz not null default now()
);

alter table public.feedback alter column rating drop not null;
alter table public.feedback drop constraint if exists feedback_topic_check;
alter table public.feedback add constraint feedback_topic_check
check (topic in ('Product Quality', 'Delivery Experience', 'Website & App', 'Suggestion', 'Support Inquiry'));

update public.products
set price = case id
  when 'ceramic-mug' then 299
  when 'linen-tote' then 499
  when 'glass-carafe' then 399
  when 'wool-throw' then 1299
  when 'daily-notebook' then 199
  when 'table-vase' then 799
end
where (id = 'ceramic-mug' and price = 28)
   or (id = 'linen-tote' and price = 42)
   or (id = 'glass-carafe' and price = 36)
   or (id = 'wool-throw' and price = 118)
   or (id = 'daily-notebook' and price = 24)
   or (id = 'table-vase' and price = 54);

update public.products
set mrp = case id
  when 'ceramic-mug' then 449
  when 'linen-tote' then 599
  when 'glass-carafe' then 549
  when 'wool-throw' then 1499
  when 'daily-notebook' then 299
  when 'table-vase' then 1199
end
where id in ('ceramic-mug', 'linen-tote', 'glass-carafe', 'wool-throw', 'daily-notebook', 'table-vase')
  and mrp is null;

update public.products
set mrp = 699
where name = 'Stoneware Pour-Over Dripper'
  and mrp is null;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete restrict,
  customer_name text not null,
  customer_email text not null,
  shipping_address jsonb not null,
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  subtotal numeric(10, 2) not null check (subtotal >= 0),
  discount numeric(10, 2) not null default 0,
  shipping numeric(10, 2) not null check (shipping >= 0),
  total numeric(10, 2) not null,
  coupon_code text,
  payment_method text not null default 'cash_on_delivery',
  status text not null default 'order_placed'
    check (status in ('order_placed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled')),
  order_placed_at timestamptz not null default now(),
  packed_at timestamptz,
  shipped_at timestamptz,
  out_for_delivery_at timestamptz,
  delivered_at timestamptz,
  cancellation_reason text,
  cancelled_at timestamptz,
  delivery_phone text,
  preferred_delivery_date date,
  delivery_time_slot text,
  delivery_updated_at timestamptz,
  order_rating smallint,
  order_review text,
  rated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_discount_check check (discount >= 0 and discount <= subtotal),
  constraint orders_total_check check (total = subtotal - discount + shipping),
  constraint orders_coupon_code_check
    check (coupon_code is null or coupon_code in ('WELCOME10', 'SAVE50', 'FREESHIP', 'FIRST25', 'SAVE20')),
  constraint orders_payment_method_check
    check (payment_method in ('cash_on_delivery', 'upi', 'credit_debit_card')),
  constraint orders_cancellation_reason_check
    check (cancellation_reason is null or cancellation_reason in ('Ordered by mistake', 'Changed my mind', 'Found a better price', 'Need to change address')),
  constraint orders_delivery_phone_check
    check (delivery_phone is null or delivery_phone ~ '^[0-9]{10}$'),
  constraint orders_delivery_time_slot_check
    check (delivery_time_slot is null or delivery_time_slot in ('Morning (9 AM - 1 PM)', 'Afternoon (1 PM - 5 PM)', 'Evening (5 PM - 9 PM)'))
);

create index if not exists orders_user_id_created_at_idx
on public.orders (user_id, created_at desc);

alter table public.orders add column if not exists order_placed_at timestamptz;
alter table public.orders add column if not exists packed_at timestamptz;
alter table public.orders add column if not exists shipped_at timestamptz;
alter table public.orders add column if not exists out_for_delivery_at timestamptz;
alter table public.orders add column if not exists delivered_at timestamptz;
alter table public.orders add column if not exists cancellation_reason text;
alter table public.orders add column if not exists cancelled_at timestamptz;
alter table public.orders add column if not exists delivery_phone text;
alter table public.orders add column if not exists preferred_delivery_date date;
alter table public.orders add column if not exists delivery_time_slot text;
alter table public.orders add column if not exists delivery_updated_at timestamptz;
alter table public.orders add column if not exists order_rating smallint;
alter table public.orders add column if not exists order_review text;
alter table public.orders add column if not exists rated_at timestamptz;

alter table public.orders drop constraint if exists orders_order_rating_check;
alter table public.orders
add constraint orders_order_rating_check
check (order_rating is null or order_rating between 1 and 5);

alter table public.orders drop constraint if exists orders_order_review_check;
alter table public.orders
add constraint orders_order_review_check
check (order_review is null or char_length(btrim(order_review)) <= 1000);

alter table public.orders drop constraint if exists orders_delivery_phone_check;
alter table public.orders
add constraint orders_delivery_phone_check
check (delivery_phone is null or delivery_phone ~ '^[0-9]{10}$');

alter table public.orders drop constraint if exists orders_delivery_time_slot_check;
alter table public.orders
add constraint orders_delivery_time_slot_check
check (delivery_time_slot is null or delivery_time_slot in ('Morning (9 AM - 1 PM)', 'Afternoon (1 PM - 5 PM)', 'Evening (5 PM - 9 PM)'));

alter table public.orders drop constraint if exists orders_status_check;
update public.orders set packed_at = updated_at where status in ('processing', 'packed') and packed_at is null;
update public.orders set shipped_at = updated_at where status = 'shipped' and shipped_at is null;
update public.orders set out_for_delivery_at = updated_at where status = 'out_for_delivery' and out_for_delivery_at is null;
update public.orders set delivered_at = updated_at where status = 'delivered' and delivered_at is null;
update public.orders set cancelled_at = updated_at where status = 'cancelled' and cancelled_at is null;
update public.orders set order_placed_at = created_at where order_placed_at is null;
update public.orders
set status = case status
  when 'pending' then 'order_placed'
  when 'processing' then 'packed'
  else status
end
where status in ('pending', 'processing');
alter table public.orders alter column status set default 'order_placed';
alter table public.orders
add constraint orders_status_check
check (status in ('order_placed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'));
alter table public.orders alter column order_placed_at set default now();
alter table public.orders alter column order_placed_at set not null;

alter table public.orders
add column if not exists discount numeric(10, 2) not null default 0;

alter table public.orders
add column if not exists coupon_code text;

alter table public.orders drop constraint if exists orders_discount_check;
alter table public.orders
add constraint orders_discount_check check (discount >= 0 and discount <= subtotal);

alter table public.orders drop constraint if exists orders_total_check;
alter table public.orders
add constraint orders_total_check check (total = subtotal - discount + shipping);

alter table public.orders drop constraint if exists orders_coupon_code_check;
alter table public.orders
add constraint orders_coupon_code_check
check (coupon_code is null or coupon_code in ('WELCOME10', 'SAVE50', 'FREESHIP', 'FIRST25', 'SAVE20'));

alter table public.orders
add column if not exists payment_method text not null default 'cash_on_delivery'
constraint orders_payment_method_check
check (payment_method in ('cash_on_delivery', 'upi', 'credit_debit_card'));

alter table public.orders drop constraint if exists orders_cancellation_reason_check;
alter table public.orders
add constraint orders_cancellation_reason_check
check (cancellation_reason is null or cancellation_reason in ('Ordered by mistake', 'Changed my mind', 'Found a better price', 'Need to change address'));

create table if not exists public.store_state (
  id boolean primary key default true check (id is true),
  catalog_seeded boolean not null default false
);
insert into public.store_state (id, catalog_seeded)
values (true, false)
on conflict (id) do nothing;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists product_reviews_set_updated_at on public.product_reviews;
create trigger product_reviews_set_updated_at
before update on public.product_reviews
for each row execute function public.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.subscribe_stock_notification(p_product_id text)
returns table (id uuid, product_id text, notified boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_stock integer;
begin
  if v_user_id is null then
    raise exception 'Sign in to receive stock notifications.';
  end if;

  select p.stock into v_stock
  from public.products p
  where p.id = p_product_id and p.active;

  if not found then
    raise exception 'This product is not available for stock notifications.';
  end if;
  if v_stock > 0 then
    raise exception 'This product is already in stock.';
  end if;

  insert into public.stock_notifications as existing (user_id, user_email, product_id, notified)
  values (v_user_id, auth.jwt() ->> 'email', p_product_id, false)
  on conflict (user_id, product_id) do update
  set user_email = excluded.user_email,
      notified = false
  returning existing.id, existing.product_id, existing.notified
  into id, product_id, notified;

  return next;
end;
$$;

revoke all on function public.subscribe_stock_notification(text) from public, anon;
grant execute on function public.subscribe_stock_notification(text) to authenticated;

create or replace function public.mark_stock_notifications_notified(p_notification_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to update stock notifications.';
  end if;

  update public.stock_notifications n
  set notified = true
  from public.products p
  where n.id = any(coalesce(p_notification_ids, array[]::uuid[]))
    and n.user_id = auth.uid()
    and not n.notified
    and p.id = n.product_id
    and p.stock > 0;
end;
$$;

revoke all on function public.mark_stock_notifications_notified(uuid[]) from public, anon;
grant execute on function public.mark_stock_notifications_notified(uuid[]) to authenticated;

create or replace function public.get_stock_notification_counts()
returns table (product_id text, waiting_count bigint)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'Only store administrators can view stock notification counts.';
  end if;

  return query
  select n.product_id, count(*) as waiting_count
  from public.stock_notifications n
  where not n.notified
  group by n.product_id;
end;
$$;

revoke all on function public.get_stock_notification_counts() from public, anon;
grant execute on function public.get_stock_notification_counts() to authenticated;

insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists product_images_admin_insert on storage.objects;
create policy product_images_admin_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'product-images'
  and name like 'products/%'
  and (select public.is_admin())
);

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.store_state enable row level security;
alter table public.product_reviews enable row level security;
alter table public.feedback enable row level security;
alter table public.stock_notifications enable row level security;

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (full_name, phone) on table public.profiles to authenticated;
drop policy if exists profiles_read_own_or_admin on public.profiles;
create policy profiles_read_own_or_admin on public.profiles
for select to authenticated
using (id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

revoke all on table public.products from anon, authenticated;
grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;
drop policy if exists products_public_read on public.products;
create policy products_public_read on public.products
for select to anon, authenticated
using (active or (select public.is_admin()));
drop policy if exists products_admin_manage on public.products;
create policy products_admin_manage on public.products
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

revoke all on table public.product_reviews from public, anon, authenticated;
grant select (id, product_id, reviewer_name, rating, review_text, created_at)
on public.product_reviews to anon, authenticated;
drop policy if exists product_reviews_public_read on public.product_reviews;
create policy product_reviews_public_read on public.product_reviews
for select to anon, authenticated
using (true);

revoke all on table public.feedback from public, anon, authenticated;
grant select on table public.feedback to authenticated;
drop policy if exists feedback_admin_read on public.feedback;
create policy feedback_admin_read on public.feedback
for select to authenticated
using ((select public.is_admin()));

revoke all on table public.stock_notifications from public, anon, authenticated;
grant select on table public.stock_notifications to authenticated;
drop policy if exists stock_notifications_read_own_or_admin on public.stock_notifications;
drop policy if exists stock_notifications_read_own on public.stock_notifications;
create policy stock_notifications_read_own on public.stock_notifications
for select to authenticated
using (user_id = (select auth.uid()));

revoke all on table public.orders from anon, authenticated;
grant select on table public.orders to authenticated;
drop policy if exists orders_read_own_or_admin on public.orders;
create policy orders_read_own_or_admin on public.orders
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
    ) then
      alter publication supabase_realtime add table public.orders;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'products'
    ) then
      alter publication supabase_realtime add table public.products;
    end if;
  end if;
end;
$$;

revoke all on table public.store_state from public, anon, authenticated;

create or replace function public.ensure_initial_products()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_seeded boolean;
begin
  select catalog_seeded into v_seeded
  from public.store_state
  where id = true
  for update;

  if not found then
    raise exception 'Store state is not initialized.';
  end if;

  if not v_seeded then
    if not exists (select 1 from public.products) then
      insert into public.products (id, name, category, price, description, image_url, color, badge, mrp)
      values
        ('ceramic-mug', 'Everyday Ceramic Mug', 'Kitchen', 299,
          'A hand-finished stoneware mug with a comfortable shape and a quietly speckled glaze. Made for slow mornings and long conversations.',
          'https://images.pexels.com/photos/302899/pexels-photo-302899.jpeg?auto=compress&cs=tinysrgb&w=1200', 'Warm white', 'Bestseller', 449),
        ('linen-tote', 'Market Linen Tote', 'Accessories', 499,
          'A sturdy, roomy carryall cut from durable washed linen. It folds flat, holds its shape, and gets softer with every trip.',
          'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=1000&q=85', 'Natural flax', null, 599),
        ('glass-carafe', 'Ridge Glass Carafe', 'Kitchen', 399,
          'A clear borosilicate glass carafe with subtle ridged detailing. A simple, beautiful way to keep water close at the table.',
          'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=1000&q=85', 'Clear', 'New', 549),
        ('wool-throw', 'Soft Wool Throw', 'Home', 1299,
          'A lightweight, generously sized wool throw with a tactile weave and softly fringed edges. Made for cool evenings at home.',
          'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=85', 'Oatmeal', null, 1499),
        ('daily-notebook', 'Daily Linen Notebook', 'Stationery', 199,
          'A clothbound notebook with smooth, responsibly sourced paper. A welcoming blank page for lists, sketches, and big ideas.',
          'https://images.unsplash.com/photo-1531346878377-a5be20888e57?auto=format&fit=crop&w=1000&q=85', 'Olive', null, 299),
        ('table-vase', 'Sculpted Table Vase', 'Home', 799,
          'A sculptural ceramic vase with a softly curved silhouette. Looks just as lovely with a single stem as it does on its own.',
          'https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=1000&q=85', 'Terracotta', null, 1199);
    end if;
    update public.store_state set catalog_seeded = true where id = true;
  end if;
end;
$$;

revoke all on function public.ensure_initial_products() from public;
grant execute on function public.ensure_initial_products() to anon, authenticated;

create or replace function public.submit_product_review(
  p_product_id text,
  p_rating smallint,
  p_review_text text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_review_text text := trim(coalesce(p_review_text, ''));
  v_average numeric(2, 1);
  v_review_count integer;
  v_previous_rating smallint;
  v_had_review boolean;
  v_review public.product_reviews%rowtype;
begin
  if v_user_id is null then
    raise exception 'Sign in to leave a product review.';
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Choose a rating from 1 to 5 stars.';
  end if;
  if char_length(v_review_text) < 10 or char_length(v_review_text) > 500 then
    raise exception 'Write a review between 10 and 500 characters.';
  end if;

  select rating, reviews_count
  into v_average, v_review_count
  from public.products
  where id = p_product_id and active = true
  for update;
  if not found then
    raise exception 'This product is not available for review.';
  end if;

  select rating
  into v_previous_rating
  from public.product_reviews
  where product_id = p_product_id and user_id = v_user_id;
  v_had_review := found;

  insert into public.product_reviews (product_id, user_id, rating, review_text)
  values (p_product_id, v_user_id, p_rating, v_review_text)
  on conflict (product_id, user_id)
  do update set rating = excluded.rating, review_text = excluded.review_text
  returning * into v_review;

  if v_had_review then
    v_review_count := greatest(v_review_count, 1);
    v_average := round(((v_average * v_review_count) - v_previous_rating + p_rating)::numeric / v_review_count, 1);
  else
    v_review_count := v_review_count + 1;
    v_average := case
      when v_review_count = 1 then p_rating::numeric
      else round(((v_average * (v_review_count - 1)) + p_rating)::numeric / v_review_count, 1)
    end;
  end if;

  update public.products
  set rating = v_average,
      reviews_count = v_review_count
  where id = p_product_id;

  return jsonb_build_object(
    'review', to_jsonb(v_review) - 'user_id' - 'updated_at',
    'rating', v_average,
    'reviews_count', v_review_count
  );
end;
$$;

revoke all on function public.submit_product_review(text, smallint, text) from public, anon;
grant execute on function public.submit_product_review(text, smallint, text) to authenticated;

create or replace function public.submit_store_feedback(
  p_rating smallint,
  p_topic text,
  p_feedback text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_feedback public.feedback%rowtype;
  v_text text := trim(coalesce(p_feedback, ''));
begin
  if p_topic is null or p_topic not in (
    'Product Quality',
    'Delivery Experience',
    'Website & App',
    'Suggestion',
    'Support Inquiry'
  ) then
    raise exception 'Choose a supported feedback topic.';
  end if;
  if p_topic = 'Support Inquiry' then
    if p_rating is not null then
      raise exception 'Support inquiries do not include a rating.';
    end if;
  elsif p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Choose a rating from 1 to 5 stars.';
  end if;
  if char_length(v_text) < 10 or char_length(v_text) > 1000 then
    raise exception 'Write feedback between 10 and 1000 characters.';
  end if;

  insert into public.feedback (user_id, rating, topic, feedback_text)
  values ((select auth.uid()), p_rating, p_topic, v_text)
  returning * into v_feedback;

  return jsonb_build_object(
    'id', v_feedback.id,
    'rating', v_feedback.rating,
    'topic', v_feedback.topic,
    'feedback_text', v_feedback.feedback_text,
    'created_at', v_feedback.created_at
  );
end;
$$;

revoke all on function public.submit_store_feedback(smallint, text, text) from public, anon, authenticated;
grant execute on function public.submit_store_feedback(smallint, text, text) to anon, authenticated;

create or replace function public.rate_delivered_order(
  p_order_id uuid,
  p_rating smallint,
  p_review text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_review text := nullif(trim(coalesce(p_review, '')), '');
  v_order public.orders%rowtype;
begin
  if v_user_id is null then
    raise exception 'Sign in before rating a delivered order.';
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Choose a rating from 1 to 5 stars.';
  end if;
  if char_length(coalesce(v_review, '')) > 1000 then
    raise exception 'Keep your review under 1000 characters.';
  end if;

  update public.orders
  set order_rating = p_rating,
      order_review = v_review,
      rated_at = statement_timestamp()
  where id = p_order_id
    and user_id = v_user_id
    and status = 'delivered'
    and order_rating is null
  returning * into v_order;

  if not found then
    raise exception 'Only your delivered orders can be rated, and each order may be rated once.';
  end if;

  return to_jsonb(v_order);
end;
$$;

revoke all on function public.rate_delivered_order(uuid, smallint, text) from public, anon;
grant execute on function public.rate_delivered_order(uuid, smallint, text) to authenticated;

drop function if exists public.create_checkout_order(jsonb, jsonb, text);
drop function if exists public.create_checkout_order(jsonb, jsonb, text, text);

create or replace function public.create_checkout_order(
  p_items jsonb,
  p_shipping_address jsonb,
  p_customer_name text,
  p_payment_method text,
  p_coupon_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_line jsonb;
  v_product public.products%rowtype;
  v_quantity integer;
  v_size text;
  v_subtotal numeric(10, 2) := 0;
  v_discount numeric(10, 2) := 0;
  v_shipping numeric(10, 2);
  v_coupon_code text;
  v_items jsonb := '[]'::jsonb;
  v_order public.orders%rowtype;
  v_user_id uuid;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Sign in before placing an order.';
  end if;
  -- Serialize this user's checkouts so first-order eligibility cannot race.
  perform 1 from auth.users where id = v_user_id for update;
  if not found then
    raise exception 'The signed-in user account could not be found.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Choose between 1 and 50 order items.';
  end if;
  if jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then
    raise exception 'Choose between 1 and 50 order items.';
  end if;
  perform product.id
  from public.products as product
  where product.id in (
    select item.value ->> 'id'
    from jsonb_array_elements(p_items) as item(value)
  )
  order by product.id
  for update;
  if p_shipping_address is null or jsonb_typeof(p_shipping_address) <> 'object'
    or coalesce(trim(p_shipping_address ->> 'line1'), '') = ''
    or coalesce(trim(p_shipping_address ->> 'city'), '') = ''
    or coalesce(trim(p_shipping_address ->> 'region'), '') = ''
    or coalesce(trim(p_shipping_address ->> 'postal_code'), '') = ''
    or coalesce(trim(p_shipping_address ->> 'country'), '') = '' then
    raise exception 'Enter a complete shipping address.';
  end if;
  if coalesce(trim(p_customer_name), '') = '' then
    raise exception 'Enter the customer name.';
  end if;
  if p_payment_method is null
    or p_payment_method not in ('cash_on_delivery', 'upi', 'credit_debit_card') then
    raise exception 'Choose a supported payment method.';
  end if;
  v_coupon_code := nullif(upper(trim(coalesce(p_coupon_code, ''))), '');

  for v_line in select value from jsonb_array_elements(p_items)
  loop
    if coalesce(v_line ->> 'id', '') = ''
      or coalesce(v_line ->> 'quantity', '') !~ '^[1-9][0-9]{0,2}$' then
      raise exception 'An order item has an invalid product or quantity.';
    end if;
    v_quantity := (v_line ->> 'quantity')::integer;
    if v_quantity > 99 then
      raise exception 'A maximum of 99 of each product may be ordered.';
    end if;

    select * into v_product
    from public.products
    where id = v_line ->> 'id' and active = true
    for update;
    if not found then
      raise exception 'A selected product is no longer available.';
    end if;
    v_size := nullif(trim(coalesce(v_line ->> 'size', '')), '');
    if v_product.category = 'Dresses' and v_product.subcategory = 'Womens' then
      if v_size is null or v_size not in ('S', 'M', 'L', 'XL', 'XXL') then
        raise exception 'Choose a valid size for "%".', v_product.name;
      end if;
    elsif v_product.category = 'Dresses' and v_product.subcategory = 'Mens' then
      if v_size is null or v_size not in ('28', '30', '32', '34', '36', '38') then
        raise exception 'Choose a valid size for "%".', v_product.name;
      end if;
    elsif v_product.category = 'Dresses' and v_product.subcategory = 'Kids' then
      if v_size is null or v_size not in ('2-3 Yrs', '4-5 Yrs', '6-7 Yrs', '8-9 Yrs', '10-12 Yrs') then
        raise exception 'Choose a valid size for "%".', v_product.name;
      end if;
    elsif v_size is not null then
      raise exception 'This product does not have selectable sizes.';
    end if;
    if v_product.stock < v_quantity then
      raise exception 'Only % units of "%" are available.', v_product.stock, v_product.name;
    end if;

    v_subtotal := v_subtotal + v_product.price * v_quantity;
    update public.products
    set stock = stock - v_quantity
    where id = v_product.id;
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'id', v_product.id,
      'name', v_product.name,
      'price', v_product.price,
      'image', v_product.image_url,
      'color', v_product.color,
      'size', v_size,
      'quantity', v_quantity,
      'line_total', v_product.price * v_quantity
    ));
  end loop;

  if v_coupon_code is not null and v_coupon_code not in ('WELCOME10', 'SAVE50', 'FREESHIP', 'FIRST25') then
    raise exception 'That promo code is not recognized.';
  end if;
  if v_coupon_code = 'FIRST25' and exists (
    select 1 from public.orders where user_id = v_user_id
  ) then
    raise exception 'FIRST25 is valid only on your first order';
  end if;
  if v_coupon_code is not null and v_coupon_code <> 'FIRST25' and v_subtotal <= 350 then
    raise exception 'Coupon codes apply to orders over INR 350.';
  end if;
  if v_coupon_code = 'WELCOME10' then
    v_discount := round(v_subtotal * 0.10, 2);
  elsif v_coupon_code = 'SAVE50' then
    v_discount := 50;
  elsif v_coupon_code = 'FIRST25' then
    v_discount := round(v_subtotal * 0.25, 2);
  end if;

  v_shipping := case
    when v_coupon_code = 'FREESHIP' or v_subtotal > 250 then 0
    else 40
  end;
  insert into public.orders (
    user_id, customer_name, customer_email, shipping_address, items,
    subtotal, discount, shipping, total, coupon_code, payment_method
  )
  values (
    v_user_id,
    trim(p_customer_name),
    coalesce((select auth.jwt() ->> 'email'), ''),
    p_shipping_address,
    v_items,
    v_subtotal,
    v_discount,
    v_shipping,
    v_subtotal - v_discount + v_shipping,
    v_coupon_code,
    p_payment_method
  )
  returning * into v_order;

  return to_jsonb(v_order);
end;
$$;

revoke all on function public.create_checkout_order(jsonb, jsonb, text, text, text) from public, anon;
grant execute on function public.create_checkout_order(jsonb, jsonb, text, text, text) to authenticated;

create or replace function public.cancel_customer_order(
  p_order_id uuid,
  p_cancellation_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_reason text := nullif(trim(coalesce(p_cancellation_reason, '')), '');
  v_order public.orders%rowtype;
begin
  if v_user_id is null then
    raise exception 'Sign in before cancelling an order.';
  end if;
  if v_reason is not null and v_reason not in (
    'Ordered by mistake',
    'Changed my mind',
    'Found a better price',
    'Need to change address'
  ) then
    raise exception 'Choose a supported cancellation reason.';
  end if;

  update public.orders
  set status = 'cancelled',
      cancellation_reason = v_reason,
      cancelled_at = statement_timestamp()
  where id = p_order_id
    and user_id = v_user_id
    and status in ('order_placed', 'packed')
  returning * into v_order;

  if not found then
    raise exception 'This order cannot be cancelled. It may have shipped or may not belong to your account.';
  end if;
  return to_jsonb(v_order);
end;
$$;

revoke all on function public.cancel_customer_order(uuid, text) from public, anon;
grant execute on function public.cancel_customer_order(uuid, text) to authenticated;

create or replace function public.delete_cancelled_order(p_order_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_deleted_order_id uuid;
begin
  if v_user_id is null then
    raise exception 'Sign in before removing an order from your history.';
  end if;

  delete from public.orders
  where id = p_order_id
    and user_id = v_user_id
    and status = 'cancelled'
    and cancelled_at <= statement_timestamp() - interval '2 minutes'
  returning id into v_deleted_order_id;

  if v_deleted_order_id is null then
    raise exception 'This cancelled order is not eligible for removal.';
  end if;

  return v_deleted_order_id;
end;
$$;

revoke all on function public.delete_cancelled_order(uuid) from public, anon;
grant execute on function public.delete_cancelled_order(uuid) to authenticated;

create or replace function public.undo_cancel_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders%rowtype;
  v_has_cancellation_phone boolean;
  v_sql text;
  v_updated_rows bigint;
begin
  if v_user_id is null then
    raise exception 'Sign in before restoring a cancelled order.';
  end if;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'orders'
      and column_name = 'cancellation_phone'
  ) into v_has_cancellation_phone;

  v_sql := 'update public.orders
    set status = $1,
        cancelled_at = null,
        cancellation_reason = null,
        packed_at = null';
  if v_has_cancellation_phone then
    v_sql := v_sql || ', cancellation_phone = null';
  end if;
  v_sql := v_sql || '
    where id = $2
      and user_id = $3
      and status = ''cancelled''
      and cancelled_at > statement_timestamp() - interval ''2 minutes''
      and cancelled_at <= statement_timestamp()
    returning *';

  execute v_sql into v_order using 'order_placed', p_order_id, v_user_id;
  get diagnostics v_updated_rows = row_count;

  if v_updated_rows = 0 then
    raise exception 'This order can no longer be restored. It may not belong to your account or the two-minute window may have expired.';
  end if;

  return to_jsonb(v_order);
end;
$$;

revoke all on function public.undo_cancel_order(uuid) from public, anon;
grant execute on function public.undo_cancel_order(uuid) to authenticated;

create or replace function public.update_order_delivery_details(
  p_order_id uuid,
  p_delivery_phone text,
  p_shipping_address jsonb,
  p_preferred_delivery_date date,
  p_delivery_time_slot text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders%rowtype;
  v_address jsonb;
begin
  if v_user_id is null then
    raise exception 'Sign in before updating delivery details.';
  end if;
  if p_delivery_phone is null or p_delivery_phone !~ '^[0-9]{10}$' then
    raise exception 'Enter a valid 10-digit phone number.';
  end if;
  if p_shipping_address is null or jsonb_typeof(p_shipping_address) <> 'object' then
    raise exception 'Provide a complete shipping address.';
  end if;
  if nullif(trim(p_shipping_address ->> 'line1'), '') is null
    or nullif(trim(p_shipping_address ->> 'country'), '') is null
    or nullif(trim(p_shipping_address ->> 'region'), '') is null
    or nullif(trim(p_shipping_address ->> 'city'), '') is null
    or nullif(trim(p_shipping_address ->> 'postal_code'), '') is null then
    raise exception 'Complete the street, country, state, city, and postal code fields.';
  end if;
  if p_preferred_delivery_date is null
    or p_preferred_delivery_date < current_date + 1
    or p_preferred_delivery_date > current_date + 7 then
    raise exception 'Choose a delivery date from tomorrow through the next seven days.';
  end if;
  if p_delivery_time_slot is null or p_delivery_time_slot not in (
    'Morning (9 AM - 1 PM)',
    'Afternoon (1 PM - 5 PM)',
    'Evening (5 PM - 9 PM)'
  ) then
    raise exception 'Choose a supported preferred delivery time slot.';
  end if;

  v_address := jsonb_build_object(
    'line1', trim(p_shipping_address ->> 'line1'),
    'country', trim(p_shipping_address ->> 'country'),
    'region', trim(p_shipping_address ->> 'region'),
    'city', trim(p_shipping_address ->> 'city'),
    'postal_code', trim(p_shipping_address ->> 'postal_code')
  );

  update public.orders
  set delivery_phone = p_delivery_phone,
      shipping_address = v_address,
      preferred_delivery_date = p_preferred_delivery_date,
      delivery_time_slot = p_delivery_time_slot,
      delivery_updated_at = statement_timestamp(),
      updated_at = statement_timestamp()
  where id = p_order_id
    and user_id = v_user_id
    and status in ('order_placed', 'packed', 'shipped')
  returning * into v_order;

  if not found then
    raise exception 'Delivery details can no longer be changed for this order.';
  end if;

  return to_jsonb(v_order);
end;
$$;

revoke all on function public.update_order_delivery_details(uuid, text, jsonb, date, text) from public, anon;
grant execute on function public.update_order_delivery_details(uuid, text, jsonb, date, text) to authenticated;

create or replace function public.update_order_status(p_order_id uuid, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
begin
  if not (select public.is_admin()) then
    raise exception 'Admin access is required to update order status.';
  end if;
  if p_status is null or p_status not in ('order_placed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled') then
    raise exception 'Unsupported order status.';
  end if;

  update public.orders
  set status = p_status,
      packed_at = case
        when p_status = 'order_placed' then null
        when p_status = 'packed' then case when status <> p_status then now() else coalesce(packed_at, now()) end
        else packed_at
      end,
      shipped_at = case
        when p_status in ('order_placed', 'packed') then null
        when p_status = 'shipped' then case when status <> p_status then now() else coalesce(shipped_at, now()) end
        else shipped_at
      end,
      out_for_delivery_at = case
        when p_status in ('order_placed', 'packed', 'shipped') then null
        when p_status = 'out_for_delivery' then case when status <> p_status then now() else coalesce(out_for_delivery_at, now()) end
        else out_for_delivery_at
      end,
      delivered_at = case
        when p_status in ('order_placed', 'packed', 'shipped', 'out_for_delivery') then null
        when p_status = 'delivered' then case when status <> p_status then now() else coalesce(delivered_at, now()) end
        else delivered_at
      end,
      cancellation_reason = case when p_status = 'cancelled' then cancellation_reason else null end,
      cancelled_at = case
        when p_status = 'cancelled' then case when status <> p_status then now() else coalesce(cancelled_at, now()) end
        else null
      end
  where id = p_order_id
  returning * into v_order;
  if not found then
    raise exception 'Order not found.';
  end if;
  return to_jsonb(v_order);
end;
$$;

revoke all on function public.update_order_status(uuid, text) from public, anon;
grant execute on function public.update_order_status(uuid, text) to authenticated;
