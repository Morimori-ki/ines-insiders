# Moolah app (web + phone)

The same screens as the Claude page, as an app that runs in any browser and installs on a phone's home screen. Your data syncs between devices through your own Supabase project, and every row is locked to your login.

- **Address:** https://morimori-ki.github.io/ines-insiders/cash-rebate/ (GitHub Pages, from `docs/cash-rebate/`)
- **Build:** `node playbooks/cash-rebate/app/build.js` copies the live Claude page (`page/dist/index.html`) into `docs/cash-rebate/`, and into `docs/friends/` for the [friends' app](friends/README.md).
- **Storage:** `ines_docs` table in Supabase (`supabase/schema.sql`). Row Level Security means each row can only be read or changed by its owner, and the anonymous role has no access. The app also keeps a copy on the device, so it opens and logs purchases offline; changes sync when you're back online.
- **Keep my data private** (optional, off by default): scrambles saved data on the device, so Supabase holds only unreadable text. A new device needs the recovery code once. Lose the code and every device that has it, and the data is gone.
- **Without Supabase** (`config.js` empty, or "Use on this device only"): data stays on that device.

## One-time setup

1. **Create the project.** Sign up at supabase.com and create a new project (region: Singapore is closest to Hong Kong). Keep the database password in your password manager.
2. **Create the table.** In SQL Editor, choose New query, paste `supabase/schema.sql` and choose Run. The last line should show `rls_enabled = true` and `policies = 4`.
3. **Give Claude two public values.** From Project Settings → API Keys (or Data API), copy the **Project URL** and the **publishable key** (starts `sb_publishable_`; older projects call it the `anon` key). These are safe to share. **Never share the secret / service_role key.** Claude puts them in `config.js`.
4. **Tell Supabase where the app lives.** In Authentication → URL Configuration, set the Site URL to `https://morimori-ki.github.io/ines-insiders/cash-rebate/`.
5. **Turn on GitHub Pages.** In the repo's Settings → Pages, set Source to "Deploy from a branch", choose the branch and the `/docs` folder, and Save.
6. **Create your account.** Open the app, enter your email and a strong password, and choose **Create account**. Confirm the email, then sign in.
7. **Lock the door behind you.** In Supabase, go to Authentication → Sign In / Providers and turn off **Allow new users to sign up**. Then turn on two-factor sign-in for your Supabase account (Account → Security).
8. **Move your data across.** In the Claude page, go to Wallet → Settings and backup → Export backup. In the app, use Import backup in the same place.
9. **Install it on your phone:**
   - iPhone: open the address in Safari, then Share → Add to Home Screen.
   - Android: open it in Chrome, then ⋮ → Install app.

## What isn't in the app (yet)

- The **Check** button (Claude double-checks a description) needs Claude, so it only works in the Claude page. Statements are read by a simpler reader here: a CSV works best.
- **Claude in chat can't read the app's data yet.** Giving the agent its own revocable access is the next step. Until then, use Export backup to hand data to Claude.
- **Offer updates** reach the app when the repo's rules change and the app is rebuilt and published (the twice-weekly refresh does this through a PR).
