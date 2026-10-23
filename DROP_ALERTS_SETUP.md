# BigZ Drop Alerts Setup

Drop-alert accounts use Supabase email and password authentication. Names are saved as Supabase Auth user metadata. Subscriber choices are stored in `drop_subscriptions`; announcement emails are sent by the `send-drop-alert` Edge Function through Resend. No email is sent from the browser.

## Configure Supabase

1. Run `supabase-schema.sql` in the Supabase SQL editor.
2. Set `BIGZ_SUPABASE_URL` and `BIGZ_SUPABASE_ANON_KEY` in `supabase-config.js`.
3. Enable Email and Password sign-in in Supabase Auth. If email confirmation is enabled, set the production site URL and allow the production `signin.html` URL as a redirect URL.
4. Sign in to the site once with the owner email, then approve that account as a publisher in the SQL editor:

   ```sql
   insert into public.drop_publishers (user_id)
   select id from auth.users where email = 'owner@example.com'
   on conflict (user_id) do nothing;
   ```

   Replace `owner@example.com` with the owner's Supabase Auth email. Only accounts in this table can publish live drops and trigger emails.

The admin page is a client-side demo. It uses a JavaScript password check and stores products and sales in the current browser's local storage. It does not use Supabase and is not secure: visitors can inspect or bypass the password, and data does not sync to other devices. Sales entries are manual because checkout is not connected to a payment provider.
5. Install the Supabase CLI, then deploy the function:
6. Verify a sending domain in Resend, then set the function secrets:
7. In Supabase Database Webhooks, create an `INSERT` webhook for `public.drop_posts`. Set its endpoint to `https://<project-ref>.supabase.co/functions/v1/send-drop-alert` and add the header `x-drop-alert-secret` with the same secret used above. The function config disables platform JWT verification because database webhooks use the shared secret header instead.

   ```powershell
   supabase functions deploy send-drop-alert
   ```

5. Verify a sending domain in Resend, then set the function secrets:

   ```powershell
   supabase secrets set RESEND_API_KEY=<resend-key> DROP_ALERT_FROM_EMAIL="BigZ Drip <alerts@your-domain>" SITE_URL=https://your-site.example DROP_ALERT_WEBHOOK_SECRET=<long-random-secret>
   ```

6. In Supabase Database Webhooks, create an `INSERT` webhook for `public.drop_posts`. Set its endpoint to `https://<project-ref>.supabase.co/functions/v1/send-drop-alert` and add the header `x-drop-alert-secret` with the same secret used above. The function config disables platform JWT verification because database webhooks use the shared secret header instead.

## Publishing

On `post.html`, choose **Clothing drop** when announcing a new product release or **Post drop** for a journal/community post. Supabase inserts trigger the webhook and send only to buyers who selected that category. The existing product catalog is static, so adding a clothing announcement does not add the product card; update the catalog separately as part of the release.

When Supabase is not configured, sign-in and email delivery are unavailable. Local-only posts are saved in the browser and do not send emails. Run the updated `supabase-schema.sql` to create the product and sales tables.
