# BigZ Store Setup

## Supabase

1. Run the complete `supabase-schema.sql` in the Supabase SQL Editor. It creates drop-alert tables and the private `store_orders` table, and restricts drop publishing to approved store admins. If you ran an older version, run the updated script again to remove its public insert policy.
2. Set `BIGZ_SUPABASE_URL` and the public anon/publishable key in `supabase-config.js`. Never put a `service_role` or payment secret in browser code.
3. Enable Email and Password sign-in in Supabase Auth. If email confirmation is enabled, set the production site URL and allow the deployed `signin.html` URL as a redirect.
4. Sign in once with the owner email, then approve that account as a publisher in the SQL Editor:

   ```sql
   insert into public.drop_publishers (user_id)
   select id from auth.users where email = 'owner@example.com'
   on conflict (user_id) do nothing;
   ```

   Replace `owner@example.com` with the owner's Supabase Auth email. Approved admins can use the post studio and sign in to the admin demo. Only add trusted administrator accounts to `drop_publishers`.

## Paystack checkout

The storefront converts its existing USD catalog prices to NGN at the fixed rate of USD 1 = NGN 1,350. Delivery is free nationwide for now. The server independently checks product names and USD prices against the deployed catalog pages and calculates the amount; it never trusts the browser's price or total.

1. Deploy the site to a public HTTPS URL before enabling checkout. `SITE_URL` must be the deployed site URL, including any path prefix used by the host.
2. Set the Paystack secret and site URL as Supabase Function secrets. Start with a Paystack test key:

   ```powershell
   supabase secrets set PAYSTACK_SECRET_KEY=sk_test_your_key SITE_URL=https://your-store.example
   ```

   Never paste the secret key into chat or put it in `supabase-config.js`, website HTML, browser JavaScript, or a public repository.
3. Deploy the checkout function:

   ```powershell
   supabase functions deploy paystack-orders
   ```

4. In the Paystack dashboard, configure the webhook URL as `https://<project-ref>.supabase.co/functions/v1/paystack-orders` and subscribe to the `charge.success` event. The function verifies the Paystack signature and matches the transaction amount and currency against the saved order. Customers return to `checkout.html` after payment.
5. Test a purchase using Paystack test credentials and confirm it is marked `paid` in `public.store_orders`. Switch to live credentials only after verifying the Paystack business account and fulfillment process.

## Current launch limitations

- The catalog is static. Products added through the browser-based admin demo are local to that browser, do not update live inventory, and cannot be purchased. Publish new products in the storefront HTML and redeploy them.
- Inventory counts, customer order emails, refunds, and order management in the admin page are not implemented. Orders and delivery details are stored privately in Supabase; review them in the Supabase dashboard.
- Delivery is currently free across Nigeria. Configure a real delivery policy before changing that price.
- Confirm every converted NGN price is commercially correct before accepting live payments; the exchange rate is fixed, not automatically updated.

## Optional drop-alert email setup

Drop-alert signup stores preferences in `drop_subscriptions`. Email is sent by the `send-drop-alert` Edge Function through Resend; the browser does not send mail.

1. Verify a sending domain in Resend.
2. Set the function secrets:

   ```powershell
   supabase secrets set RESEND_API_KEY=your_resend_key DROP_ALERT_FROM_EMAIL="BigZ Drip <alerts@your-domain>" SITE_URL=https://your-store.example DROP_ALERT_WEBHOOK_SECRET=your_long_random_secret
   ```

3. Deploy the function:

   ```powershell
   supabase functions deploy send-drop-alert
   ```

4. In Supabase Database Webhooks, create an `INSERT` webhook for `public.drop_posts`. Set its endpoint to `https://<project-ref>.supabase.co/functions/v1/send-drop-alert` and add the `x-drop-alert-secret` header with the same secret used above.
