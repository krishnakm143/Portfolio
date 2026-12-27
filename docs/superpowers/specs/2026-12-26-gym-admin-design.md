# Gym admin software: design

## Why

A small gym loses money in two quiet ways: fees nobody asked for, and enquiries nobody called back. The paper register shows neither.
This software opens on the answer: **who to call or message right now**, each with a Call and a WhatsApp button.

For: the gym owner and front-desk staff, on a phone or the reception laptop. Copy in simple Hinglish.

## Goals

1. **Aaj (home).** Fees due, memberships ending in 7 days or already ended, follow-ups for today, members missing for 7 days or more, birthdays. Each row has Call, WhatsApp and the next action. Small totals: collected today and this month, total due, active members.
2. **Members.** Add, view, edit, search, filter, archive, restore, delete. One page per member with membership, payments, due, attendance and contact history.
3. **Plans.** Add, edit, switch off. For example "3 mahine, Rs 2,700".
4. **Payments.** Record cash, UPI, card or bank, in full or part. Renewals extend from the current end date. Receipt to print or send on WhatsApp. UPI QR code with the amount filled in. Mistakes are cancelled with a reason, never erased. CSV export.
5. **Enquiries and follow-up calls.** Name, phone, source, interest. After each call: what happened and when to call next. One tap turns an enquiry into a member.
6. **WhatsApp.** Opens WhatsApp with the message ready: fee due, ending soon, ended, welcome, receipt, birthday, missing, enquiry. The owner can edit every message.
7. **Attendance.** One tap: "Aaj aaya".
8. **Login.** Owner and staff. Staff cannot delete, cancel payments, change plans, messages, settings or logins.

## Non-goals (first version)

- Automatic WhatsApp sending. It needs the paid WhatsApp Business API and Meta approval; here a person taps send.
- A payment gateway. UPI goes straight to the gym's own UPI ID and staff confirm it arrived.
- Biometric devices, salaries, stock, several branches, import from Excel, member login.

## Anti-goals

- Money that does not add up. Due is always calculated from memberships and payments, never typed in.
- A dashboard of charts that needs study before the next call.

## Money and date rules

- Whole rupees. `due = sum(price - discount of memberships not cancelled) - sum(payments not cancelled)`. Below zero shows as advance.
- The last day is included. One month from 5 Jan ends 4 Feb. One month from 31 Jan ends 28 Feb (29 in a leap year).
- A renewal starts the day after the current end date if that is today or later, otherwise today. It can be changed.
- "Today" is the date in India (`GYM_TZ`, default `Asia/Kolkata`).
- Double taps never record twice: each payment and membership carries a request ID.

## Approaches

- **A. Everything in one browser.** Nothing to set up, but one lost laptop loses the business, and phone and laptop differ.
- **B. Small server with Postgres and logins.** Same data on every device, staff permissions, safe money rules. **Chosen.**
- **C. Google Sheets behind a form.** Cheap, but no permissions and easy to break.

The user asked to go straight ahead, so B is the builder's call.

## Security

- Passwords hashed with scrypt. Sessions are random tokens in an HttpOnly, SameSite=Strict cookie, stored hashed, valid 30 days, removed at logout, password change and when a login is switched off.
- Login slows down after 5 wrong tries per username and per address in 15 minutes.
- The first owner account needs `SETUP_KEY` from the server settings.
- Every write checks the role on the server and accepts JSON only. SQL is always parameterised. CSV cells that start with `= + - @` are made safe.
- Personal data stays out of logs. Deleting a member removes name, phone, address, notes, attendance and contact history. Payment amounts stay, under "Hataya gaya member", so totals remain right.

## Look

The gym's register, made quick. **The call list is the design:** big readable rows, one person each, the amount or days in heavy condensed numerals on the left, name in the middle, Call and WhatsApp as real buttons on the right. No stat cards above it; totals are one quiet line.

- Same family as the member app: concrete `#dfe4e8`, chalk `#f7f9fa`, ink navy `#16233a`, plate blue `#1450b4` for actions, plate red `#c62330` overdue, plate yellow `#f3b61f` ending soon, plate green `#1d8348` paid and active. State is always written too, never colour alone.
- Type: Anek Latin variable (with its width axis) and Anek Devanagari, from an Indian foundry, so Hindi names look right next to English ones.
- Phone: tabs at the bottom (Aaj, Members, Enquiry, Paisa, More). Laptop: the same tabs down the left side, and list plus detail side by side.
- No shadowed card grid, no all-caps labels, no gradients.
