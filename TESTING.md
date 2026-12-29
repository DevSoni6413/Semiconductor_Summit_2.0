# Local test environment

Try the full participant journey (registration, payment step, login, dashboards and
profile) on your own computer, without touching the live site or the live database.

## Start it

Works from any terminal: VS Code's terminal, Windows Terminal or PowerShell.
First go to the project folder, then start it:

```powershell
cd "G:\My Drive\SS_2026\Semicon-Summit-2.0"
npm run test-env
```

(In VS Code with the project open, the terminal already starts in the project folder,
so `npm run test-env` alone is enough.)

The first run takes a few minutes: it installs the packages and downloads the database
engine once. After that it starts in a few seconds. When it prints **Test environment
ready**, your browser opens **http://localhost:5173** by itself. Nothing else opens.
To start without opening the browser: `npm run test-env -- --no-open`.

Everything runs on this computer only (localhost). Other devices on your network
can't reach it.

Stop it with **Ctrl+C** in the same terminal. That also deletes the test database, so every
start begins with the same clean data: anything you registered or changed is gone, and only
the test accounts below exist again.

If it was cut off instead (the PC shut down, for example), the test database stays on this
computer until the next `npm run test-env`, which deletes it before starting. The saved
emails (in `%LOCALAPPDATA%\semicon-summit-test-emails`) aren't deleted.

**To keep your test data between restarts** (accounts you registered, announcements you
posted), start it with this instead:

```powershell
npm run test-env:keep
```

It reuses the database from the last `test-env:keep` run. Plain `npm run test-env` always
starts clean (and doesn't touch the kept data).

Only what you create **while running `test-env:keep`** is kept. An account registered
during a plain `npm run test-env` run is gone when that run stops, so register it again
under `test-env:keep`. At startup the terminal says which mode it's in, and in keep mode
it lists the accounts it kept.

## The live site

None of this reaches the live site. `scripts/`, `server/dev/` and the one-click sign-in
page are left out of what Vercel and Render run: registration stays closed, emails are
sent normally, and there are no test accounts or test pages.

## Test accounts

These exist only in the temporary test database (see `server/dev/test-accounts.js`):

| Role        | Email                    | Password            |
|-------------|--------------------------|---------------------|
| Faculty (Dr. Upesh Patel)  | `faculty@test.local`  | `Faculty#Test2026`  |
| Faculty (Dr. Arpita Patel) | `faculty2@test.local` | `Faculty#Test2026`  |
| Coordinator | `coordinator@test.local` | `Coord#Test2026`    |
| Participant | `participant@test.local` | `Particip#Test2026` |
| Participant (2nd) | `participant2@test.local` | `Particip#Test2026` |

## Open a dashboard without signing in

Keep `npm run test-env` running. Open a **second** terminal in the project folder and
type the one you want. It opens your browser already signed in:

```powershell
npm run dash:male
npm run dash:female
npm run dash:faculty
npm run dash:faculty2
npm run dash:coordinator
```

| Command | Dashboard |
|---------|-----------|
| `npm run dash:male`        | Participant (male avatar) |
| `npm run dash:female`      | Participant (female avatar) |
| `npm run dash:faculty`     | Faculty, Dr. Upesh Patel (committee photo) |
| `npm run dash:faculty2`    | Faculty, Dr. Arpita Patel (committee photo) |
| `npm run dash:coordinator` | Coordinator |

Nothing runs until you type one. You can also paste
`http://localhost:5173/__test/login-as/male` (or `female`, `faculty`, …) into the browser.
These only work in the test environment; the live site has no such page.

Each browser keeps one sign-in at a time, so opening another dashboard replaces the
previous one. To see two side by side, open the second in a private window by pasting
its address there.

## Trying a registration (and the payment checks)

Payments are checked with Razorpay itself, so a participant can only register with
**their own** successful payment. The test environment has a **fake Razorpay** for this
(no real money): http://localhost:3003/pay

1. Open **http://localhost:5173/register** (registration is open only here) and fill it in.
2. On the payment step, slide to pay. The fake Razorpay page opens. "Pay" with the
   **same email (personal or university) or phone number as in the form**.
3. Copy the Payment ID it shows and download its PDF receipt.
4. Enter the Payment ID, upload the receipt, submit. You get a registration ID and a
   password: sign in with them.

**Try the loopholes** (each must be rejected with a clear message):

| Try this | Result |
|----------|--------|
| Pay on the fake page with an email and phone that match none of the form's (personal email, university email, phone), then register | Rejected: someone else's payment |
| Register a second person with a Payment ID that was already used | Rejected: already used |
| A made-up Payment ID, e.g. `pay_MadeUp12345678` | Rejected: not found |
| `pay_TESTFRIEND0001` | Rejected: someone else's payment |
| `pay_TESTFAILED0001` | Rejected: payment not completed |
| `pay_TESTREFUND0001` | Rejected: refunded |
| `pay_TESTONERUPEE1` | Rejected: less than the fee |
| `pay_TESTOLD2025001` | Rejected: made before registration opened |
| `pay_TESTUSD0000001` | Rejected: not in rupees |

After 10 failed attempts in 15 minutes, registration is blocked for that email address
(not for the whole network, so others on the same Wi-Fi can still register).
Restarting the test environment resets this.

The rules themselves have automated tests: `cd server` then
`npx jest tests/paymentCheck.test.js`.

## Crowd test

With `npm run test-env` running, open a second terminal:

- `npm run crowd-test`: 600 students register at the same moment
- `npm run crowd-test -- 20 3`: 20 students, one every 3 seconds
- `npm run crowd-clear`: delete those test students again

## Payment checks on the live server

Before opening registration for real, move the Render service from Free to a paid plan with
1 CPU and 2 GB: the Free plan (0.1 CPU, sleeps when idle) cannot serve hundreds of people
registering at once. Then set these on the server (Render > Environment):

| Setting | Value |
|---------|-------|
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay Dashboard > Settings > API Keys (live keys) |
| `RAZORPAY_WEBHOOK_SECRET` | the secret set on the Razorpay webhook |
| `REGISTRATION_FEE` | the fee in rupees, e.g. `299` |
| `PAYMENTS_NOT_BEFORE` | the date registration opens, e.g. `2027-01-01` (older payments are refused) |
| `REGISTRATION_OPEN` | `true` only while registration is open |

Without the Razorpay keys, registration refuses everyone (it never accepts unchecked
payments). Without the webhook secret, the Razorpay webhook is ignored.

## Faculty and coordinator accounts (live database)

Faculty and coordinators can't sign up on the website. A signed-in faculty member adds them
on the dashboard: **User Management → Add Faculty / Coordinator**. The website emails them a
temporary password, which they change at the first sign-in.

Faculty can also sign up on `/summit-3/register` with their college Google account, while
registration is open. No approval is needed: Google proves whose account it is, and student and
personal accounts are refused. The test site uses the real Google page too; only the automated
tests use a pretend one (`server/dev/fake-google.js`).

For the very first faculty account, or if nobody can sign in, use the account tool (it sends
no email):

```
npm run account
```

Paste the database connection string when asked (it stays hidden and isn't saved), then:
1 creates a faculty account, 2 a coordinator account, 3 gives someone a new password,
4 lists staff accounts, 5 deletes an account (you type the email twice, with an extra warning
for the last faculty account). Each new password is random, shown once, and must be changed at
the first sign-in. Don't screenshot it: send it to the person privately.

## Forgot password

**Forgot Password?** on the sign-in page emails a temporary password to the account's
own email. It works once, for 30 minutes, and the person then chooses their own password.
Their current password keeps working until then, so nobody can lock someone else out.
It needs email sending set up on the server (`EMAIL_USER`, `GMAIL_CLIENT_ID`,
`GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN` on Render). Until then the popup asks
people to contact the organisers, who can use `npm run account` (option 3).
In the test environment, the email is saved in `%LOCALAPPDATA%\semicon-summit-test-emails`.

## Emails

Nothing is sent. Every email the site would send (login details, password resets,
announcements) is saved as an HTML file in `%LOCALAPPDATA%\semicon-summit-test-emails`. Open one in a browser
to see exactly what the participant would receive.

## What doesn't work locally

- **Real payments:** to test payment properly you'd need a Razorpay test-mode link.
- **Gallery photo uploads** from the dashboards: they need the Cloudinary account details.

## How it works

- The project is on Google Drive, where npm installs fail, so `scripts/test-env.mjs`
  copies it to `%LOCALAPPDATA%\semicon-summit-test-env` and runs it from there.
  Changes to `src/`, `public/` and `index.html` are copied over while it runs, so the
  page updates. Restart it after changing anything in `server/` or the packages.
- `server/dev/test-server.js` runs the real backend against a temporary in-memory
  database, with registration open and emails saved instead of sent.
- None of this affects the live site: registration stays closed there, emails are
  sent normally, and the live database is never used.
