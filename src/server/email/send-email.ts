import "server-only";

import type { JSX } from "react";
import { render } from "react-email";

import { serverEnv } from "~/env/server";

import { transporter } from "./mailer";

export async function sendEmail({
  sendTo,
  subject,
  react,
}: {
  sendTo: string;
  subject: string;
  react: JSX.Element;
}) {
  // Send both parts: the plain-text alternative improves deliverability and
  // is what text-only clients (and the e2e Mailpit helper) read.
  const [html, text] = await Promise.all([
    render(react),
    render(react, { plainText: true }),
  ]);

  const info = await transporter.sendMail({
    from: serverEnv.EMAIL_FROM,
    to: sendTo,
    subject,
    html,
    text,
  });

  // Message id only: recipient addresses are personal data and don't belong
  // in application logs.
  console.info("Email sent", info.messageId);
  return info;
}
