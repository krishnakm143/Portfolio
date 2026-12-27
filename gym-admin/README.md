# Gym admin

Front desk software for one gym: members, memberships, payments with receipts, dues, enquiries, follow-up calls and WhatsApp messages. It works on a phone and on a computer.

## Try it with an invented gym

```bash
npm install
GYM_DB=memory GYM_SAMPLE=1 npm run dev
```

Open http://localhost:5173 and log in as `owner` / `owner-pass-1`, or as staff with `desk` / `desk-pass-1`. The data is gone when you stop.

Without those two settings the data is kept in the `.data` folder on your computer. The first visit asks for the setup key, which is `setup-key` there.

```bash
npm test
npm run build      # output in build/
```

## Put it online (Netlify)

This folder is its own site, separate from the portfolio in the same repository.

1. In Netlify, add a new site from this repository and set **Base directory** to `gym-admin`.
2. Create a Postgres database. In Netlify, open the project's **Database** page and create one by hand. It then sets `NETLIFY_DB_URL` itself. For any other Postgres, such as Neon or Supabase, set `DATABASE_URL` to its address.
3. Set `SETUP_KEY` to a long random text, for example from `openssl rand -hex 24`. Mark it as secret.
4. Deploy, open the site, and create the owner's login with that key. The tables are made on the first visit. After the owner exists the setup page stays closed, and you can delete `SETUP_KEY`.
5. In the app, open **More** and fill in the gym's name, UPI ID and plans, then add a login for each staff member.

Turn on backups at the database provider. The CSV downloads are for Excel and are not a full backup.

## Who can do what

| | Owner | Staff |
| --- | --- | --- |
| Members, renewals, payments, calls, enquiries, attendance | yes | yes |
| Cancel a payment or membership, delete a person | yes | no |
| Plans, prices, settings, logins, CSV downloads | yes | no |

## How the money works

- Amounts are whole rupees. What a member owes is every membership (price minus discount) minus every payment. Cancelled ones do not count.
- Payments are never changed or deleted. A wrong one is cancelled with a reason, and its receipt number stays.
- Deleting a member removes their name, phone, notes, visits and call history, and keeps the payments without the name.
- The UPI QR code only opens the payer's app with the amount filled in. The software does not know whether the money arrived, so check your bank app before you save the payment.

## WhatsApp and calls

The buttons open WhatsApp or the phone's dialer with the message ready, and a person presses send. Nothing goes out by itself. Automatic messages would need the paid WhatsApp Business API.

## Good to know

- Five wrong passwords pause that username for up to 15 minutes. Twenty wrong ones from one internet address pause new logins from there. People who are logged in are not affected.
- The login works over `https` and on `localhost`. It does not hold over plain `http://192.168...`, so try it on a phone with the Netlify address.
- To run the server tests on a real Postgres, set `GYM_TEST_PG` to the address of a test server. The tests create and drop their own databases there.

## Where things are

- `shared/` rules for dates, money, phone numbers and messages, used by both sides
- `server/` the API, `server/migrations/` the tables
- `netlify/functions/api.mjs` the same API on Netlify
- `src/` the screens
