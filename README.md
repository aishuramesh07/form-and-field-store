# Form & Field — Full-Stack E-Commerce & Inventory Management System

A minimalist, full-stack e-commerce storefront and studio inventory management platform built with **React**, **Vite**, **Supabase (PostgreSQL)**, and deployed on **Vercel**.

🌐 **Live Demo:** https://form-and-field-store-seven.vercel.app/

---

## ✨ Key Features

- **Multi-Category Storefront:** 65+ products organized across A–Z sorted categories & sub-categories with real-time search, quick clear, dynamic size selectors, wishlist, rating badges, and MRP savings breakdowns.
- **Streamlined "Buy Now" & Smart INR Bag:** One-click "Buy Now" navigation to bag summary & checkout, always-visible quantity controls, promo code engine (`FIRST25`, `WELCOME10`, `SAVE50`), automatic free shipping above ₹250, and atomic stock deduction via Supabase RPCs.
- **Live Order Tracking & Lifecycle:** Real-time order status timeline, interactive truck tracker with delivery OTP, order cancellation with a 2-minute Undo window, delivery slot/address updates, and post-delivery star ratings.
- **Back-in-Stock Alerts:** Customer waitlist notifications when out-of-stock products are restocked.
- **Contact Support & Feedback:** Interactive support modal saving customer inquiries directly to Supabase.
- **Studio Admin Dashboard:** Protected Admin Access with live revenue & order analytics, full product CRUD (with direct image uploads via Supabase Storage), order fulfillment controls, and feedback management.

---

## 🛠️ Tech Stack

- **Frontend:** React, Vite, CSS3
- **Backend & Database:** Supabase (PostgreSQL, Row-Level Security, Storage, RPCs)
- **Deployment:** Vercel

---

## 🚀 Local Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/aishuramesh07/form-and-field-store
   cd form-and-field-store
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure environment variables (copy `.env.example` to `.env` and add your Supabase URL and Anon Key).
4. Start the development server:
   ```bash
   npm run dev
   ```
