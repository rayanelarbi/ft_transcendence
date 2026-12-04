# Sending emails

The backend sends emails (account confirmation and password reset links) through **SMTP** with
nodemailer. Where they go only depends on the `SMTP_*` and `MAIL_FROM` variables:
switching from one service to another needs no code change.

| Stack | Where emails go |
| --- | --- |
| `make up-dev` | **Mailpit**, always. Nothing leaves your machine. |
| `make up` | The SMTP service configured in `.env` (Gmail, Brevo...) |

## Development: Mailpit

> **Mailpit is for development only.** It never delivers anything: it catches
> every email so you can read it locally. Never use it to send mail to real users.

`make up-dev` starts Mailpit and points the backend to it, whatever `.env` says.
Open <http://localhost:8025> to read the emails the backend sent.

This keeps tests from sending real emails or using up the daily quota of a real
service.

## Real emails

To send emails people receive in their own inbox, fill the variables below in the
root `.env` and start the stack with `make up`. The backend refuses to start if
`SMTP_HOST`, `SMTP_PORT` or `MAIL_FROM` is empty.

| Variable | Meaning |
| --- | --- |
| `SMTP_HOST` | Server of the mail service |
| `SMTP_PORT` | `587` (STARTTLS) or `465` (TLS) |
| `SMTP_USER` | Login given by the service |
| `SMTP_PASS` | Password or key given by the service. **Never commit it.** |
| `MAIL_FROM` | Sender shown to the recipient, for example `Peerly <peerly.project@gmail.com>` |

Two free options fit this project. Pick **one**.

### Option 1: Gmail (quickest)

A Gmail account can send emails over SMTP with an *app password*.

1. Create a Gmail account **only for the project** (for example
   `peerly.project@gmail.com`). Do not use a personal account: an app password
   gives full access to the mailbox.
2. Turn on 2-Step Verification on that account (required for app passwords).
3. Create an app password at <https://myaccount.google.com/apppasswords>. Google
   shows a 16-character password once: copy it.
4. Fill `.env`:

   ```sh
   SMTP_HOST="smtp.gmail.com"
   SMTP_PORT="587"
   SMTP_USER="peerly.project@gmail.com"
   SMTP_PASS="<the 16-character app password, without spaces>"
   MAIL_FROM="Peerly <peerly.project@gmail.com>"
   ```

| Pros | Cons |
| --- | --- |
| Free, ready in a few minutes | Emails come from a `@gmail.com` address |
| Good deliverability (Google's servers) | About 500 emails per day |
| No domain or DNS needed | Google can block the account if it looks like spam |

`MAIL_FROM` must be the Gmail address itself: Gmail replaces any other sender.

### Option 2: Brevo (made for application emails)

[Brevo](https://www.brevo.com) is a transactional email service with a free plan
of **300 emails per day**.

1. Create a free Brevo account.
2. Add a sender: **Senders, Domains & Dedicated IPs → Senders**, then confirm the
   address with the email Brevo sends to it. With your own domain, authenticate the
   domain instead (Brevo gives the DNS records to add): emails then land in inboxes
   much more reliably.
3. Create an SMTP key: **SMTP & API → SMTP keys**. The same page shows the SMTP
   server and your SMTP login (it is not your account email).
4. Fill `.env`:

   ```sh
   SMTP_HOST="smtp-relay.brevo.com"
   SMTP_PORT="587"
   SMTP_USER="<SMTP login shown by Brevo>"
   SMTP_PASS="<SMTP key>"
   MAIL_FROM="Peerly <the address verified in step 2>"
   ```

| Pros | Cons |
| --- | --- |
| Free, 300 emails per day | Takes a little longer to set up |
| Delivery logs and statistics in the dashboard | Without your own domain, emails sent "from" a Gmail or Outlook address often land in spam |
| Works with your own domain later without code changes | One more account to manage |

### Which one?

- **No domain, just need it to work:** Gmail.
- **The project gets its own domain or is deployed publicly:** Brevo, with the
  domain authenticated.

## Before testing with real recipients

- **Links in emails** use `FRONTEND_URL`. With `http://localhost:...`, a link only
  works on the machine running the app. For someone else to open it, the app must
  be reachable at that address.
- **Share credentials safely.** Every teammate and the evaluators need their own
  `.env`. Send the SMTP password through a private channel, never in git, an issue
  or a public chat.
- **If a password leaks**, revoke it right away (Google account → App passwords, or
  Brevo → SMTP keys) and create a new one.
