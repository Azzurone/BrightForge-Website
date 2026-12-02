# BrightForge SMP Website

Responsive static website with a dark, pixel-inspired visual theme.

## Included
- `index.html` — website sections and server connection details
- `style.css` — responsive layout and styling
- `script.js` — copy buttons, mobile navigation and live Java server status

## Before publishing
1. Paste the BrightForge Discord invite URL into the `DISCORD_INVITE` value in `script.js`.
2. Add real server screenshots to replace the CSS showcase placeholders when ready.
3. Verify the server address and port if they change.

## Free hosting
This static site can be hosted on GitHub Pages or Cloudflare Pages using a free platform-provided subdomain.

## Community Hub
- `community.html` — official announcements/changelog and member feedback.
- `community.js` — Supabase-backed updates, feedback submissions and owner moderation.
- `community-hub-migration.sql` — database tables and row-level security policies required by the Community Hub.

The Community Hub requires the migration to be run once in the Supabase SQL Editor. The owner account (profile username `Azzurone`) can publish updates and respond to feedback. Visitors can read published updates; signed-in builders can submit and track their own feedback.
