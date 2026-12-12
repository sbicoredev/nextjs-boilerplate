import "server-only";

import nodemailer from "nodemailer";

import { serverEnv } from "~/env/server";
import { reportError } from "~/lib/error-reporter";

type TlsMode = "implicit" | "starttls" | "none";

function resolveTlsMode(): TlsMode {
  const configured = serverEnv.SMTP_SERVER_TLS;
  if (configured !== "auto") {
    return configured;
  }
  if (serverEnv.SMTP_SERVER_PORT === 465) {
    return "implicit";
  }
  return serverEnv.NODE_ENV === "production" ? "starttls" : "none";
}

const tlsMode = resolveTlsMode();

/**
 * Nodemailer: `secure: true` means TLS from the first byte and is only right
 * for SMTPS (port 465); on 587 the connection starts in plain text and is
 * upgraded with STARTTLS, which `requireTLS` makes mandatory so a downgrade
 * fails instead of silently sending in the clear.
 * https://www.nodemailer.com/smtp
 */
export const transporter = nodemailer.createTransport({
  host: serverEnv.SMTP_SERVER_HOST,
  port: serverEnv.SMTP_SERVER_PORT,
  secure: tlsMode === "implicit",
  requireTLS: tlsMode === "starttls",
  ignoreTLS: tlsMode === "none",
  auth: {
    user: serverEnv.SMTP_SERVER_USERNAME,
    pass: serverEnv.SMTP_SERVER_PASSWORD,
  },
});

/** Checks the SMTP connection/credentials once at startup (see
 * src/instrumentation.ts). Never include credentials in the report. */
export const verifyMailer = async () => {
  try {
    await transporter.verify();
  } catch (error) {
    reportError(error, {
      scope: "mailer",
      smtpHost: serverEnv.SMTP_SERVER_HOST,
      smtpPort: serverEnv.SMTP_SERVER_PORT,
      smtpUser: serverEnv.SMTP_SERVER_USERNAME,
    });
  }
};
