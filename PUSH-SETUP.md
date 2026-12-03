# BrightForge phone DM notifications

The website code is prepared, but push delivery needs one-time Supabase setup. The VAPID public key is already placed in `chat.js`; the private key must stay in Supabase and must never be committed to GitHub.

## 1. Create the subscription table
Open the Supabase SQL Editor for the BrightForge project, copy all of `push-notifications-migration.sql`, and run it.

## 2. Create the Edge Function
In Supabase Dashboard, open **Edge Functions** and create a function named `send-dm-push`. Paste the complete contents of `supabase/functions/send-dm-push/index.ts` and deploy it.

## 3. Add function secrets
In the function's Secrets settings, add:
- `VAPID_PUBLIC_KEY` = `BD0y6p__VIJagcOYSkJQHYX-vScI5NqNWVwBQq-e9vnhYnSZ8bb2cCYYEHZAxRXNvhOnfYljbDYMcMIjf3HruCk`
- `VAPID_PRIVATE_KEY` = the private key supplied separately in the setup instructions.

Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions in its hosted environment. If your project dashboard does not show them as preconfigured, add the matching project values as function secrets. Never put the service-role key in website JavaScript or GitHub.

## 4. Enable notifications on each phone
Deploy the website, sign in, open Chat, and tap **ENABLE PHONE NOTIFICATIONS**. Allow the browser notification permission. Each member must do this on each device where they want notifications.

## Important
- Notifications are opt-in and only sent for direct messages, not Global Chat.
- A notification tap opens the sender's DM.
- Android Chrome supports push for installed PWAs. Battery saver, browser notification settings, and device-level restrictions can delay or suppress delivery.
- The sender name and a generic message preview are shown; message contents are not exposed on the lock screen.
