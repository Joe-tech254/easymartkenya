# Easymart with Supabase

The storefront uses Supabase for products, POS sales, orders, payment records, and contact messages. M-Pesa STK Push initiation, payment-status checks, and Safaricom callbacks run through the `mpesa` Supabase Edge Function; Daraja credentials and the service-role key stay in Edge Function secrets. `server.js` can serve the static site but is not required for M-Pesa payments. The admin dashboard includes an Orders tab for progressing paid orders from received, through approval and delivery, to delivered. Unfinished orders are listed before delivered orders.

The cart checkout also includes a default **Simulated payment (testing)** mode. It creates a clearly marked test order in this browser's local storage so you can exercise the admin status workflow without sending a payment request or changing inventory. This demo order is not shared across devices. Use **Daraja sandbox M-Pesa** for the existing database-backed sandbox order flow; customer tracking reads its latest delivery status from Supabase. Re-apply `supabase-schema.sql` after these order updates to add the admin status-update permissions and public order-status lookup.

## Daraja setup

1. Create/configure a Daraja app for the environment you intend to use. Production requires approved production credentials, shortcode, and passkey; sandbox credentials only work with sandbox.
2. Deploy `supabase/functions/mpesa` as the `mpesa` Edge Function. In Supabase Function secrets, set `DARAJA_ENVIRONMENT=production` for live payments (or `sandbox` for testing), plus the matching `DARAJA_CONSUMER_KEY`, `DARAJA_CONSUMER_SECRET`, `DARAJA_SHORTCODE` (or `DARAJA_BUSINESS_SHORTCODE`), and `DARAJA_PASSKEY`. The function uses Supabase's `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` secrets for its database RPCs.
3. Set the Daraja app callback URL to `https://<project-ref>.supabase.co/functions/v1/mpesa?action=callback`. This is a public Safaricom callback endpoint; configure the `mpesa` Edge Function with JWT verification disabled in `supabase/config.toml`. The function validates successful callbacks against Daraja's STK Push Query API before recording payment.
4. Apply `supabase-schema.sql` in the Supabase SQL Editor. It creates the private transaction records and server-only RPCs used to quote orders, verify callback amounts, and record completed orders.
5. Use a phone number eligible for the selected environment. The customer must approve the STK prompt. Successful callbacks create the order and store the M-Pesa receipt; declined requests do not create an order.

The checkout amount is recalculated from the database, not trusted from the browser. Sandbox transactions do not move real money. Before accepting live payments, review inventory reservation, callback monitoring, reconciliation, rate limiting, and payment/refund operations.

The `.env.example` contains placeholders only. The previous version included non-placeholder Daraja and Supabase credentials; revoke and rotate any exposed credentials in their provider dashboards before reuse.


## Connect your Supabase project

1. Create a Supabase project.
2. Run `supabase-schema.sql` in the Supabase SQL Editor. It creates the tables, starter catalog, row-level security (RLS) policies, and checkout/POS RPC functions.
3. In `supabase-config.js`, replace the placeholders with your project URL and **publishable/anon key**. Never put a `service_role` or secret key in browser JavaScript.
4. Create the administrator account in Supabase Dashboard → Authentication → Users (invite or create it there; do not use the local profile popup). Set a strong password.
5. In the SQL Editor, assign that Auth account the admin role. Replace the example email with the account's exact email:

   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where email = 'josemwaurangugi123@gmail.com';
   ```

   This role is stored in protected **app metadata**, so the user cannot grant admin access to themselves.
6. Open `admin.html`, enter the same Auth email and password, and select **Login**. Supabase Auth checks the credentials; the page then checks the signed-in user's admin claim before opening the dashboard. If the role was just added while already signed in, log out and back in so Supabase issues a fresh token.

The schema also creates `public.users`, a profile table linked to `auth.users`. It stores each user's ID, email, display name, avatar URL, email-verification timestamp, and account timestamps; a database trigger creates/updates profiles, including for Auth users who already existed when the schema ran. Signed-in users can read their own profile and update their own display name and avatar URL. Admins can read profiles for the dashboard's **Signups** tab, which shows new signup and email-verification notifications in real time. It never receives or displays OTP codes or passwords. The schema adds `public.users` to Supabase Realtime; re-apply `supabase-schema.sql` after these changes, then ensure Realtime is enabled for the project. **This table is not the login system**: passwords remain managed by Supabase Auth, and admin permissions come only from `auth.users.raw_app_meta_data`, not from a role field in `public.users`.

## EmailJS OTP signup and Google sign-in

- Email/password signup first verifies the address using the EmailJS OTP flow (`send-otp` and `verify-otp`); the Supabase Auth account is created only after the code is accepted. A database trigger then creates the linked `public.users` profile with the signup name and email. Passwords and OTP codes are not stored in browser storage.
- In Supabase Dashboard → Authentication → Providers → Email, **disable Confirm email**. This prevents Supabase Auth from sending a second OTP and allows the app to sign the customer in after the custom code is accepted. Supabase Auth still manages account passwords and sessions; the `public.users` profile is created by the database trigger when the verified signup creates its Auth account.
- To enable **Continue with Google**, enable the Google provider under Authentication → Providers and add your Google OAuth client credentials. Add your site's URL to Supabase's allowed redirect URLs; the app redirects back to the current page after Google sign-in. Google OAuth credentials are configured in Supabase, not in browser code.
- The admin Signups tab shows account creation and email-confirmation timestamps in real time; it never receives or displays OTP codes or passwords.
- Profile pictures selected during signup or from **Edit profile** are resized, uploaded to the Supabase Storage `profile-pictures` bucket, and linked to the signed-in user's `public.users.avatar_url` profile field. The bucket is public so avatar images can display in the storefront, while upload/update/delete policies restrict changes to each user's own folder. Re-apply `supabase-schema.sql` to create the bucket, policies, and profile column. During signup, the selected image stays staged in that browser until EmailJS OTP verification and sign-in, then is uploaded securely.

## Contact feedback

Contact-page submissions are saved in `public.contact_messages` and displayed in the admin dashboard's **Feedback** tab. Feedback is not emailed; admins can review it in the dashboard.

## EmailJS OTP setup

The signup and checkout flows use `supabase/functions/send-otp` and `supabase/functions/verify-otp`; all OTP delivery is via EmailJS. These functions send a 6-digit, 10-minute code, store only a keyed hash in the private `custom_otps` table, enforce a 60-second resend cooldown and at most five verification attempts, then consume a successful code once.

1. In EmailJS, create an email service and a template. Set the template's **To Email** field to `{{to_email}}` (or `{{user_email}}`) and use `{{otp_code}}` for the code. `emailjs-otp-template.html` is the template body. Set the **From Name** to `Easymart`, use only an EmailJS-verified sender address for **From Email** (never the visitor's address), and set **Reply-To** to `easymartkenya90@gmail.com`. Enable API requests for non-browser applications and obtain the public key and private access token. For production delivery, authenticate the sending domain with SPF and DKIM and publish a DMARC policy; use a sender domain you control and keep it aligned with the From address. These settings must be completed with your mail provider—HTML changes alone cannot guarantee inbox placement or remove a provider's phishing warning.
2. Apply the custom OTP section at the end of `supabase-schema.sql` in the Supabase SQL Editor. The table has RLS enabled and no client policies; its RPCs are callable only with the service-role key.
3. Deploy both folders under `supabase/functions/` as Supabase Edge Functions. Set these function secrets in the Supabase project: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, `EMAILJS_PUBLIC_KEY`, `EMAILJS_PRIVATE_KEY`, and a long random `OTP_HASH_SECRET`. Never put EmailJS's private key, the service-role key, or the hash secret in browser code.
4. Signup and cart checkout call the `send-otp` and `verify-otp` Edge Functions through the browser Supabase client. Add the function secrets in the Supabase project before testing. A request inside the 60-second cooldown now returns an explicit error instead of reporting that an email was sent. The checkout UI requires the entered email to be verified before proceeding.

The verification result is for application logic; it is not a Supabase Auth session or a durable checkout authorization. Before using it to authorize a protected action, have that action's server endpoint independently enforce the verified state. Add CAPTCHA/IP-based rate limiting and monitoring before public production use; the included cooldown and attempt cap are per email.

## Access controls and limitations

Public visitors can read active products and submit contact messages. Customer orders are recorded only after a verified Daraja callback processed by the `mpesa` Edge Function. Product management, POS sales, and sales/order/payment reporting require an authenticated user whose Supabase **app metadata** contains `role: admin`. The SQL policies use app metadata because users cannot set it themselves; never grant that role to an untrusted account. The browser checks are for usability only—RLS and the protected RPCs are the actual authorization boundary.

Checkout uses the Daraja sandbox STK Push flow through the `mpesa` Edge Function. Sandbox payments are not real charges. The payment-start function is publicly callable; add suitable rate limiting, monitoring, and payment-provider verification before operating a public production store. Review the policies and business requirements before deployment.

Without valid Supabase settings or if the project is unreachable, the product UI can show its bundled sample catalog, but database writes require a working Supabase connection.



The Daraja sandbox STK Push checkout runs through Supabase Edge Functions. Secrets remain server-side, the amount is calculated from the database, callbacks are verified with Daraja, and orders are created only after payment confirmation. The checkout shows payment status and the M-Pesa receipt.

Configure the Edge Function secrets, deploy the `mpesa` function with the callback URL above, apply `supabase-schema.sql`, and use a registered Daraja sandbox test number. Sandbox payments do not move real money.

Security note: I removed an exposed OpenAI key from .env and .env.example. Revoke or rotate that key in your provider dashboard before using it again.