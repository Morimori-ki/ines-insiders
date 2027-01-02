# Moolah for friends

The same app for up to 15 friends, with its own database. A friend needs an invite to join and can see only their own data.

- **Address:** https://morimori-ki.github.io/ines-insiders/friends/
- **Usage dashboard (Ines only):** https://morimori-ki.github.io/ines-insiders/friends/usage/
- **Separate from Ines' app:** its own Supabase project (`config.js` here). The build stops if it points at Ines'.
- **Build:** `node playbooks/cash-rebate/app/build.js` makes both apps.

## Open it (once, about 10 minutes)

1. At supabase.com, create a project named `ines-finance-friends` in Singapore.
2. In SQL Editor → New query, paste `../supabase/friends.sql` and choose Run. It ends with 16 invite links: one for you, 15 for friends.
3. In Authentication → Sign In / Providers → Email, turn off **Confirm email**. Supabase's free email only reaches your own team. Leave **Allow new users to sign up** on; the invite code is the lock.
4. In Project Settings → API Keys, copy the **Project URL** and **publishable key** into `config.js`. Never use the secret key.
5. Build and merge. Open one link yourself, join, then run `select private.make_admin('your email');` so the usage dashboard opens for you.
6. Send each friend one link.

## Look after it (SQL Editor)

| When | Run |
|---|---|
| A friend forgot their password | `select private.set_password('email', 'temporary-password');` |
| You need another invite | `select private.new_invite('Name');` |
| See who has joined | `select * from private.invites;` |
| The same numbers as the dashboard | `select * from private.metrics;` |
| Day by day | `select * from private.daily;` |
| Day by day, per friend | `select * from private.daily_friends;` |
| Which features get used | `select * from private.features;` |
| Totals per friend | `select * from private.usage;` |
| Read friends' feedback | `select * from private.feedback;` |
| See cards friends asked for | `select * from private.card_requests;` |
| Check that card alerts arrive | `select * from private.card_alert_check;` |

## Get an alert for each new card request (once, about 3 minutes)

Claude tells you, reads the card's terms and opens a pull request. Only the card's name leaves the database.

1. At [claude.ai/code/routines](https://claude.ai/code/routines), open **New card request in Moolah** → **Edit** → Trigger **+** → **API** → **Generate token**. Copy it.
2. In SQL Editor → New query, paste `../supabase/card-alerts.sql`, put the token in the last line and choose Run. A test alert arrives in your Claude project.

To stop the alerts, delete the token in step 1's dialog.

## Limits

- A free Supabase project pauses after a week with no use. Restore it from the dashboard.
- The free plan has no backups. Friends can export their own under Account and backup.
- Usage is counted per day: opens, card checks, which parts of the app are used, and whether friends paid with the suggested card. Never amounts, shops or card names.
- Whoever runs the Supabase project can open friends' data there. The app doesn't say so (Agnes, 27 Dec 2026), so tell friends yourself. Add a privacy notice before opening it to the public.
