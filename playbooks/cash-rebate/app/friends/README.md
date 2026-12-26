# Ines finance for friends

The same app for up to 15 friends, with its own database. A friend needs an invite to join and can see only their own data.

- **Address:** https://morimori-ki.github.io/ines-insiders/friends/
- **Separate from Ines' app:** its own Supabase project (`config.js` here). The build stops if it points at Ines'.
- **Build:** `node playbooks/cash-rebate/app/build.js` makes both apps.

## Open it (once, about 10 minutes)

1. At supabase.com, create a project named `ines-finance-friends` in Singapore.
2. In SQL Editor → New query, paste `../supabase/friends.sql` and choose Run. It ends with 15 invite links.
3. In Authentication → Sign In / Providers → Email, turn off **Confirm email**. Supabase's free email only reaches your own team. Leave **Allow new users to sign up** on; the invite code is the lock.
4. In Project Settings → API Keys, copy the **Project URL** and **publishable key** into `config.js`. Never use the secret key.
5. Build, merge, then send each friend one link.

## Look after it (SQL Editor)

| When | Run |
|---|---|
| A friend forgot their password | `select private.set_password('email', 'temporary-password');` |
| You need another invite | `select private.new_invite('Name');` |
| See who has joined | `select * from private.invites;` |
| Read friends' feedback | `select * from private.feedback;` |
| See cards friends asked for | `select * from private.card_requests;` |

## Limits

- A free Supabase project pauses after a week with no use. Restore it from the dashboard.
- The free plan has no backups. Friends can export their own under Your data and backup.
- Whoever runs the Supabase project can open friends' data there. The app tells them so.
