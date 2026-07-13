Production Site: Architecture & Logic Handover

1. System Overview
This is the customer-facing Next.js frontend for a single, private e-commerce store (not a multi-vendor marketplace). Customers browse physical and digital goods (game items, gift cards), add them to a cart, and complete purchases via a manual QR-code payment verification flow.

This repository communicates exclusively with a shared Supabase backend. It does not handle inventory management, payment approvals, or admin tasks—that is handled by a separate Admin Dashboard repository connecting to the same database.

2. Environment Variables
This site is exposed to the public. It MUST NEVER hold the Supabase Service Role Key. All database interactions are strictly governed by Row Level Security (RLS).

env

# .env.example
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
3. Core Business Rule: Physical vs. Digital
The entire frontend logic branches based on the product_type column in the products table:

PHYSICAL: Has a stock_quantity field. The frontend must check if stock_quantity > 0 before allowing the user to add an item to the cart.
DIGITAL: Treated as infinite stock. If requires_game_id === true, the frontend MUST force the user to provide their Game ID before checkout.
4. Product Data & Image Handling
Fetching: Only fetch products where is_active = true.
Images: Product images are NOT hosted on Supabase Storage. They are stored in the database as a TEXT[] array containing external URLs (e.g., Dropbox direct links, Imgur).
Rendering: Simply map over the images array and render standard <img src="..."> tags. Do not build any Supabase Storage upload logic for products.
5. Customer Flow & Payment Logic
Step 1: Cart & Checkout
If the cart contains a digital product where requires_game_id === true, the UI must display an input field. Use the database field game_id_label as the input label/placeholder (e.g., "Enter your Epic Games ID").
This Game ID must be saved into the order_items.game_id column during order creation.
Step 2: Order Creation
Insert a record into the orders table with status PENDING_PAYMENT.
Insert an empty record into the payments table with status PENDING.
Step 3: Payment Upload Page (CRITICAL)
The user is shown order details and asked to upload their bank transfer screenshot.

Input Required: Add a number input asking for the "Exact Amount Transferred". This maps to the transaction_amount column in the database.
File Upload: The ONLY thing uploaded to Supabase Storage is the payment slip.
Bucket: payment-qr (This is a private bucket).
Path Format: {customer_user_id}/{order_id}/{timestamp}.jpg
Database Update: When the user clicks submit:
Upload the image to the storage bucket.
Generate a Signed URL for the image.
UPDATE the payments table setting: qr_image_path, transaction_amount (the amount the user typed), uploaded_at = NOW(), and status = 'UPLOADED'.
UPDATE the orders table setting: status = 'PAYMENT_UPLOADED'.
Security: RLS strictly prevents the customer from setting the payment status to APPROVED or REJECTED. If the UPDATE tries to set anything other than UPLOADED, the database will block it.
Completion: Once the status is PAYMENT_UPLOADED, the frontend is done. There are no webhooks to call. The admin will see the order on their separate dashboard.
6. Real-Time Order Updates (Optional but recommended)
To provide a good UX without requiring the user to refresh the page:

Utilize Supabase Realtime subscriptions on the orders table.
Filter the subscription by the specific customer's customer_id.
When the Admin Dashboard updates the order status to PAYMENT_VERIFIED, the Production Site will instantly receive the event and update the UI to show "Payment Approved & Processing".
7. Type Synchronization
Whenever a column is added or changed in the shared Supabase database (like the transaction_amount refinement), regenerate the local TypeScript types by running this command in the terminal:

bash

npx supabase gen types typescript --project-id YOUR_PROJECT_ID > src/types/database.ts
8. Critical Development Rules for this Repo
No Product Uploads: Never write code that tries to upload files to a product-images bucket. Products use external URL strings.
No Stock Math: Never write logic to subtract stock. Stock reduction is handled purely by the Admin Dashboard via secure database functions.
No Status Forging: Never attempt to bypass RLS to approve an order from the frontend. The frontend's sole job is to set the payment status to UPLOADED.
Private Storage Security: Never expose the raw Supabase storage URL for payment QRs. Always use Signed URLs.