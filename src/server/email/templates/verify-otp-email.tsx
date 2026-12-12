// @ts-expect-error
// biome-ignore lint/correctness/noUnusedImports: explain
import React from "react";
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Preview,
  Section,
  Tailwind,
  Text,
} from "react-email";

type Props = {
  appName: string;
  appUrl: string;
  code: string;
  /** Headline shown above the code, e.g. "Reset your password". */
  heading?: string;
  companyAddr?: string;
  companyName?: string;
  /** Lifetime of the code, in seconds. */
  expiration: number;
};

const VerifyOTPEmail = ({
  code,
  appUrl,
  appName,
  heading = "Verification Code",
  expiration,
  companyName,
  companyAddr,
}: Props) => (
  <Html>
    <Head />
    <Preview>{code} is your verification code</Preview>
    <Tailwind>
      <Body className="bg-gray-100 p-6 font-sans text-primary-foreground">
        <Container className="mx-auto max-w-150 rounded bg-white p-8">
          <Section className="mb-10">
            <Img
              alt={`${appName} logo`}
              className="mx-auto my-0"
              height="48"
              // PNG on purpose: Gmail and Outlook don't render SVG images.
              src={`${appUrl}/icon-192.png`}
              width="48"
            />
          </Section>
          <Heading className="text-xl font-bold">{heading}</Heading>
          <Text>Enter the following verification code when prompted:</Text>
          <Text className="text-3xl font-black">{code}</Text>
          <Text className="font-bold">
            This code will expire in {Math.max(Math.round(expiration / 60), 1)}{" "}
            minutes.
          </Text>
          <Text>
            To protect your account, do not share this code.
            <br />
            If you didn't request this email, please ignore it.
          </Text>
          <Section className="mt-10">
            <Hr />
            <Text className="text-center text-sm text-gray-500">
              © {new Date().getFullYear()} {companyName ?? appName}. All rights
              reserved.
              {companyAddr ? (
                <>
                  <br /> {companyAddr}
                </>
              ) : null}
            </Text>
          </Section>
        </Container>
      </Body>
    </Tailwind>
  </Html>
);

export default VerifyOTPEmail;

VerifyOTPEmail.PreviewProps = {
  code: "123456",
  appUrl: "http://localhost:3000",
  appName: "Acme",
  expiration: 1,
  companyName: "Acme. inc",
  companyAddr: "123 Main St, Anytown, ST 12345",
} as Props;
