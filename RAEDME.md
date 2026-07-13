
currently this is all of my archture but this folder is only for production site so do the prodctuion part only


------------------------------------------------------------------------------------------------------

all three project .env.example 

Repo 1: Production Site (Customer-Facing Next.js)
This site is exposed to the public. It must never hold the Service Role Key.

Plaintext
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
Repo 2: Admin Dashboard (Next.js)
Since this handles admin tasks, it needs both keys. Use the Anon key for standard user login, and the Service Role key strictly in Server Actions or API routes to bypass Row Level Security (RLS) for stock overrides.

Plaintext
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ... 


Whenever you change a column in Supabase (like adding the transaction_amount), open your terminal and run your Supabase CLI command in each of the three repositories:

Bash
npx supabase gen types typescript --project-id YOUR_PROJECT_ID > src/types/database.ts
--------------------------------------------------------------------------------------------------------


details flow for all 3 site 

**PROJECT HANDOVER DOCUMENT: E-COMMERCE SYSTEM ARCHITECTURE & LOGIC FLOW**

**1. SYSTEM OVERVIEW**
This project is a custom e-commerce platform selling both physical and digital goods (game items, gift cards), utilizing a manual QR-code payment verification flow. The architecture consists of three entirely separate codebases (repositories) hosted independently, communicating exclusively through a single shared Supabase backend. 

**2. THE THREE REPOSITORIES**
*   **Repo 1: Production Site (Customer-Facing)** - Next.js app where users browse, add to cart, input Game IDs for digital goods, checkout, and upload payment QR screenshots.
*   **Repo 2: Admin Dashboard (Seller-Facing)** - Next.js app where sellers manage products (pricing, discounts, stock for physical items, game ID settings for digital items) and manually approve/reject payments.
*   **Repo 3: Telegram Bot Service** - A Node.js/Telegraf bot that acts as a mobile notification center. It receives alerts when payments are uploaded and allows the seller to approve/reject orders directly via Telegram inline buttons.

**3. THE SHARED BACKBONE: SUPABASE**
There are NO direct API calls between the three repos. They connect exclusively via the Supabase instance (Database, Auth, Storage, and Edge Functions). All three repos use the same Supabase URL and Anon Key. The Admin Dashboard and Telegram Bot also use the Supabase Service Role Key to bypass Row Level Security (RLS) when performing administrative updates.

**4. CORE BUSINESS RULE: PHYSICAL VS. DIGITAL**
The entire system's logic branches based on the `product_type` column in the `products` table.
*   **PHYSICAL:** Has a `stock_quantity` field. When an order is approved, the system MUST subtract the purchased quantity from the stock and log this in the `stock_history` table.
*   **DIGITAL:** Does not track stock (treated as infinite). Has fields like `requires_game_id`, `game_id_label`, and `digital_delivery_type`. When an order is approved, the system MUST NOT touch any stock tables. It only needs to flag the digital item as ready for manual delivery by the seller.

**5. REPO 1 LOGIC: PRODUCTION SITE (CUSTOMER FLOW)**
1.  **Browsing:** The site fetches active products from the `products` table.
2.  **Cart & Checkout:** The user proceeds to checkout. If the cart contains a digital product where `requires_game_id` is true, the UI forces the user to type their Game ID (using the custom `game_id_label` as the input label, e.g., "Enter your Epic Games ID") before proceeding.
3.  **Order Creation:** The site inserts a record into the `orders` table (Status: `PENDING_PAYMENT`) and an empty record into the `payments` table (Status: `PENDING`). The Game ID provided by the user is saved to the `order_items` table.
4.  **Payment Upload Page:** The user is shown the order details and a file upload input.
5.  **QR Image Upload:** When the user uploads a screenshot of their bank QR transfer:
    *   The image is uploaded to the Supabase Storage bucket named `payment-qr`. This bucket is PRIVATE.
    *   The file path is structured as `{user_id}/{order_id}/{timestamp}.jpg`.
    *   The system generates a Signed URL (valid for 24 hours) for this private image.
    *   The `payments` table is updated with the image path, the Signed URL, and the status changes to `UPLOADED`.
    *   The `orders` table status changes to `PAYMENT_UPLOADED`.
6.  **Triggering Notification:** Once the database is updated, the Production Site invokes a Supabase Edge Function named `notify-seller`, passing the `order_id`.

**6. THE GLUE: SUPABASE EDGE FUNCTION (`notify-seller`)**
When the Edge Function receives the `order_id` from the Production Site:
1.  It queries the `orders` table, joins with `order_items` to find the `seller_id`.
2.  It queries the `seller_profiles` table using that `seller_id` to get the seller's `telegram_chat_id`.
3.  It formats a message containing the order number, total amount, item list, and includes the Signed URL of the payment QR image.
4.  It sends an HTTP POST request to the Telegram Bot API to deliver this message with inline keyboard buttons: [Approve] and [Reject].

**7. REPO 3 LOGIC: TELEGRAM BOT (SELLER MOBILE FLOW)**
1.  **Receiving Alert:** The bot displays the order details and the QR image to the seller.
2.  **Approve Action:** If the seller clicks [Approve], the bot (using the Supabase Service Role Key) executes the approval logic:
    *   Updates `payments.status` to `APPROVED`.
    *   Updates `orders.status` to `PAYMENT_VERIFIED` and sets the `paid_at` timestamp.
    *   **STOCK LOGIC:** Loops through the `order_items` for this order. If `product_type == 'PHYSICAL'`, it calculates the new stock, updates the `products` table, and inserts a record into `stock_history`. If `product_type == 'DIGITAL'`, it skips this step entirely.
    *   Edits the Telegram message to remove the buttons and adds a "✅ Approved" text.
3.  **Reject Action:** If the seller clicks [Reject], the bot prompts the seller to reply with a text reason. Once received:
    *   Updates `payments.status` to `REJECTED` and saves the reason.
    *   Updates `orders.status` to `CANCELLED`.
    *   **NO STOCK LOGIC:** Stock is never touched on rejection.

**8. REPO 2 LOGIC: ADMIN DASHBOARD (SELLER DESKTOP FLOW)**
This repo acts as an alternative to the Telegram bot for sellers who prefer a web interface, plus it handles product management.
1.  **Authentication:** Sellers log in via Supabase Auth. The system checks if their `user_id` exists in the `seller_profiles` table to grant access.
2.  **Product Management:**
    *   Sellers can create new products. The UI forces them to choose between "Physical" and "Digital" upfront.
    *   If "Physical" is chosen, the form shows Stock Quantity and Low Stock Threshold fields.
    *   If "Digital" is chosen, the form hides stock fields and instead shows Delivery Type (Game Item, Gift Card, etc.), a checkbox for "Requires Game ID", and text inputs for the Game ID label/placeholder.
    *   Sellers can edit existing products to adjust `base_price`, `discount_price`, and `stock_quantity` (for physical only).
3.  **Order/Payment Management:**
    *   The dashboard fetches orders where `status == 'PAYMENT_UPLOADED'`.
    *   Because the Signed URL generated during upload expires after 24 hours, the Dashboard Server-Side code must generate a *new* Signed URL using the Service Role Key to display the QR image to the seller.
    *   When the seller clicks "Approve" or "Reject" in the dashboard, it executes the exact same database update and physical-stock-reduction logic defined in Step 7.2.
    

**9. REAL-TIME CUSTOMER UPDATES (Optional but recommended)**
To complete the loop, the Production Site should utilize Supabase Realtime subscriptions. It subscribes to changes on the `orders` table for the specific customer. When the Admin Dashboard or Telegram Bot updates the order status to `PAYMENT_VERIFIED`, the Production Site receives this event instantly and updates the UI to show "Payment Approved" without requiring the customer to refresh the page.

**10. CRITICAL DEVELOPMENT GOTCHAS TO REMEMBER**
*   **Never reduce stock for digital items.** Always check `product_type` before running stock subtraction logic.
*   **Private Storage Security:** Payment QR images contain sensitive bank info. The `payment-qr` bucket must be private. Never expose the direct storage URL. Always use Signed URLs generated either at upload time (for the edge function) or on-the-fly server-side (for the admin dashboard).
*   **Type Synchronization:** Because the repos are separate, TypeScript types for the database schema must be manually kept in sync across all three repositories, or generated via `supabase gen types` in each repo independently.

-------------
this is also updating side things in thsi logic 

Updating the Payment Upload Flow (Production Site)
To allow buyers to upload their specific transaction amount along with the QR code, you just need a small tweak to your database and Next.js frontend.

Database Update: Add a new column to your payments table called transaction_amount (type: numeric or integer, depending on your currency).

Production Site UI (Repo 1): On the Payment Upload Page, add a text/number input field right next to the file upload button asking for the "Exact Amount Transferred".

Upload Logic: When the buyer hits submit, your Next.js app will upload the QR image to the payment-qr bucket, generate the path, and then update the payments table with both the image path and the transaction_amount.

Buyer Visibility: Because this amount is now saved in the payments table, your "My Orders" page can simply fetch orders joined with payments to display the exact amount they claimed to have paid.

2. Admin Dashboard: Payment History & Manual Stock Override
Since you want to handle manual refunds and stock corrections without touching the standard flow, adding a dedicated area in your Admin Dashboard is the perfect solution.

The Payment History Tab: Create a new page in your Admin Dashboard (Repo 2). Fetch a list of all data from the payments table, joined with the orders and order_items tables. This gives you a complete log of every transaction.

The Override Button: Next to each physical item in this history list, add a "Correct Stock" or "Re-add Stock" button.

The Override Logic: When the admin clicks this button, a modal pops up asking "How much stock to return?". When submitted, your Admin Dashboard uses the Supabase Service Role Key to directly update the products table: UPDATE products SET stock_quantity = stock_quantity + [amount] WHERE id = [product_id].

Why this is better: It completely detaches the refund process from the order status. The order remains "Cancelled" or "Approved", but you manually correct the database stock with one click. No confusing automated loops.

3. Refined Logic Mapping (How the 3 Repos use this SQL)
How transaction_amount flows (Repo 1 -> Repo 2/3):

Repo 1 (Production): On the upload screen, the user types "45500" into the new input field. When the file is uploaded to the payment-qr bucket, the app fires an UPDATE on the payments table. Because of the strict RLS policy (WITH CHECK), the database forces the status to be UPLOADED and requires transaction_amount to be present.
Repo 3 (Telegram Bot): When sending the alert to the seller, the Edge Function queries the payment. The bot message now formats as: "System Total: 45,000 MMK | Buyer Claimed: 45,500 MMK". This allows the seller to spot underpayments or overpayments instantly before approving.
Repo 2 (Admin Dashboard): The "Payment History" tab displays both amount and transaction_amount side-by-side for auditing.
How Manual Stock Overrides flow (Repo 2):

Scenario: A physical order was approved, stock reduced, but later the seller had to refund the customer. The order status is CANCELLED, but the stock needs to be returned.
Repo 2 (Admin Dashboard): The seller goes to the "Payment History" or "Products" tab and clicks "Correct Stock" next to the item.
Database Action: The Dashboard (using the Service Role Key) runs two queries:
UPDATE products SET stock_quantity = stock_quantity + X WHERE id = Y;
INSERT INTO stock_history (product_id, order_id, change_type, quantity, previous_stock, new_stock, changed_by, note) VALUES (Y, NULL, 'CORRECTION', X, old_stock, new_stock, seller_id, 'Manual stock re-add after refund');
Result: The stock is fixed, and a permanent, auditable log exists in stock_history without breaking the standard REDUCE flow logic. Notice order_id is passed as NULL here to signify this wasn't a standard checkout reduction.
How Physical vs Digital approval logic works (Repo 2 & 3):
When the Admin or Telegram Bot runs the approval logic, they query: SELECT product_type FROM order_items WHERE order_id = 'XYZ'.

If row returns 'PHYSICAL': The bot/dashboard calculates new_stock = current_stock - item_quantity. It updates the products table and inserts a stock_history row with change_type = 'REDUCE'.
If row returns 'DIGITAL': The bot/dashboard completely skips the above block. It optionally updates order_items.digital_delivered = TRUE if the seller pastes the digital code into the bot/dashboard. stock_history is never touched for this item.
Type Synchronization Execution:
Whenever you run the SQL above to modify your database, you must open 3 terminal windows (one for each repo) and run:
npx supabase gen types typescript --project-id YOUR_PROJECT_ID > src/types/database.ts
This guarantees Repo 1, Repo 2, and Repo 3 all have perfectly matching TypeScript interfaces for these tables.
------------------------------------------------------------------------------------------------------------

 REPO 1 (PRODUCTION SITE - CUSTOMER)
Context: You are building the customer-facing Next.js frontend for a single, private e-commerce store. Customers browse, buy physical/digital goods, and upload payment proof. There is NO Telegram bot integration; the admin checks orders manually on their dashboard.

Database & Auth Setup:

Connect using NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.
Users sign up/login into customer_profiles.
There is only ONE store owner. Customers cannot become sellers or access admin features.
Product Data Logic:

Fetch products where is_active = true.
Images: Product images are stored as a TEXT[] array containing external URLs (e.g., Dropbox direct links). Render them directly in <img src="..."> tags. Do NOT use Supabase Storage for products.
Digital Products: If product_type === 'DIGITAL' AND requires_game_id === true, you MUST show an input field asking for the customer's Game ID (use game_id_label as the input label/placeholder). Save this into order_items.game_id upon order creation.
Physical Products: Check stock_quantity > 0 before allowing add-to-cart.
Payment Upload Logic (CRITICAL):

The ONLY thing uploaded to Supabase Storage is the customer's payment slip.
Bucket name: payment-qr (This is a private bucket).
File path format: {customer_user_id}/{order_id}/{timestamp}.jpg
When updating the payments table, you MUST include the transaction_amount (the exact amount the customer claims they transferred) and the qr_image_path.
RLS strictly prevents the customer from setting the status to anything other than UPLOADED.
No Webhooks: After a successful upload and updating the order status to PAYMENT_UPLOADED, you are done. The admin will see it on their end.
Realtime (Optional but recommended):

Subscribe to the orders table filtered by the customer's ID to update the UI instantly when the admin approves their payment on the dashboard.