# BrightForge account backend setup

The website's login and player-profile interface is already in the repository. GitHub Pages is static hosting, so Supabase supplies the secure authentication and database.

## 1. Create the Supabase project
1. Open https://supabase.com/ and create a free project (use an account you're permitted to manage; ask a parent/guardian to help if the service requires an adult account).
2. Name it `brightforge-accounts`.
3. Choose a database password and keep it private. It is not used in the website.
4. Wait for the project to finish provisioning.

## 2. Create the profile table
1. In the Supabase dashboard, open **SQL Editor**.
2. Choose **New query**.
3. Open `supabase-schema.sql` from this GitHub repository, copy the whole file into the SQL editor, and run it.
4. The script creates the public profile table, signup trigger and row-level security policies.

## 3. Set the authentication URLs
In **Authentication → URL Configuration**:
- Site URL: `https://azzurone.github.io/BrightForge-Website/`
- Add Redirect URL: `https://azzurone.github.io/BrightForge-Website/account.html`

Keep email confirmation enabled. Supabase's built-in email sender is suitable for initial testing, but has sending limits.

## 4. Add the public browser credentials
In **Project Settings → API** (or **Connect**, depending on the dashboard):
- Copy the Project URL.
- Copy the **publishable** key (or legacy **anon/public** key).

Put those two values into `supabase-config.js`:
- Replace `YOUR_SUPABASE_PROJECT_URL` with the Project URL.
- Replace `YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY` with the publishable/anon key.

The publishable/anon key is intended for browser use; database row-level security protects profiles. **Never put the secret key or service_role key in this repository or any browser code.** Never share your database password.

## 5. Test
After GitHub Pages publishes the changes, open:
`https://azzurone.github.io/BrightForge-Website/account.html`

Create a test account, confirm the email, log in, edit the profile, then open the public profile link. Public profiles show only display name, username, Minecraft names, bio and avatar URL; email and password are not public.

## Notes
- Accounts are separate from server applications. Creating a website account does not grant Minecraft server access.
- Avatar support currently uses an HTTPS image URL; image uploads are not configured.
- This is a community profile system, not a payment or membership system.


## 6. Enable the Community Hub
1. Open the Supabase Dashboard for the same project.
2. Open **SQL Editor → New query**.
3. Copy and run the complete `community-hub-migration.sql` file from this repository.
4. Open `community.html` on the published site. Everyone can read published announcements; signed-in builders can send feedback and track replies.
5. Sign in with the BrightForge owner profile (`Azzurone`) to see the private publishing and feedback-review tools.

The migration uses row-level security. Builders can read only their own feedback; only the owner profile can review all submissions and publish announcements. Do not add a Supabase service-role key to the website.
