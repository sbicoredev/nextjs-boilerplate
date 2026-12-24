# Email

The app sends transactional email over SMTP with
[Nodemailer](https://www.nodemailer.com). The templates are React components
rendered by [react-email](https://react.email).

## Files

| File                                              | Role                                                 |
| ------------------------------------------------- | ---------------------------------------------------- |
| `src/server/email/mailer.ts`                      | Nodemailer transport, TLS mode, startup verification |
| `src/server/email/send-email.ts`                  | `sendEmail({ sendTo, subject, react })`              |
| `src/server/email/templates/verify-otp-email.tsx` | The one-time-code email                              |
| `src/instrumentation.ts`                          | Calls `verifyMailer()` once at boot (Node runtime)   |

`sendEmail` renders an HTML body and a plain-text alternative. The plain-text
part helps deliverability, and it's what text-only clients and the e2e helper
read. It logs only the message id, never recipient addresses.

## Configuration

```bash
SMTP_SERVER_HOST=smtp.example.com
SMTP_SERVER_PORT=587
SMTP_SERVER_USERNAME=...
SMTP_SERVER_PASSWORD=...
SMTP_SERVER_TLS=auto
EMAIL_FROM="Startline <no-reply@startline.example>"
```

### TLS modes

| `SMTP_SERVER_TLS` | Behavior                                                           | Typical port |
| ----------------- | ------------------------------------------------------------------ | ------------ |
| `implicit`        | TLS from the first byte (SMTPS)                                    | 465          |
| `starttls`        | plain connect, then a **required** upgrade; a downgrade fails      | 587          |
| `none`            | no TLS. Local catchers such as Mailpit only                        | 1025         |
| `auto` (default)  | `implicit` on port 465, `starttls` in production, `none` otherwise | any          |

`starttls` sets Nodemailer's `requireTLS`. If the server doesn't offer the
upgrade, sending fails instead of quietly going out as clear text. Don't use
`none` outside development.

If you use `docker run --env-file`, remove the quotes around `EMAIL_FROM`. That
flag takes values literally, so the quotes would become part of the address. See
[Docker](../operations/docker.md#environment-files).

### Local development

The compose file runs Mailpit. Its SMTP server listens on `localhost:1025` (no
TLS, any credentials work), and the web UI at <http://localhost:8025> shows
every message. Mailpit also has an HTTP API, which the e2e suite uses to read OTP
codes.

## Startup check

`register()` in `src/instrumentation.ts` calls `verifyMailer()` on the Node
runtime. If the SMTP handshake fails, the app reports the host, port and user
(never the password) and keeps starting. The check doesn't delay startup. It's
skipped when `SKIP_ENV_VALIDATION` is set, for example during a Docker build.

## Which emails the app sends

They all use the same one-time-code template with different wording: email
verification, password reset, sign-in code and email change. The mapping is
`OTP_EMAIL_COPY` in `src/server/auth/better-auth.ts`. See
[Authentication](../architecture/authentication.md#otp-email-types).

Security emails (the codes) are always sent, whatever the user's notification
preferences say.

## Add a new email

1. Create `src/server/email/templates/<name>.tsx` that exports a React component.
   Use `react-email` components and keep the template self-contained.
2. Send it from server code:

   ```ts
   import { sendEmail } from "~/server/email/send-email";
   import WelcomeEmail from "~/server/email/templates/welcome-email";

   await sendEmail({
     sendTo: user.email,
     subject: `Welcome to ${siteConfig.name}`,
     react: WelcomeEmail({ name: user.name }),
   });
   ```

3. For anything that isn't a security email, respect the user's
   `notification_preferences` row (see `getPreferences` in
   `notification-service.ts`).
4. Don't log addresses or message bodies.

To preview a template, trigger the flow locally and open the message in Mailpit
(<http://localhost:8025>). It shows both the HTML and the plain-text parts.

## Production checklist

- A real SMTP provider, with SPF, DKIM and DMARC set up for the `EMAIL_FROM`
  domain.
- Port 587 with `starttls`, or 465 with `implicit`.
- An `EMAIL_FROM` address on a domain you control.
- Watch the logs for `mailer` scope errors after each deploy.
