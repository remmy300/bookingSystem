// Check that Resend works, without touching any booking:
//   npm run email:test -- you@example.com
// Use the email address of your Resend account unless you have verified your own domain.
import { Resend } from "resend";

const to = process.argv[2];
if (!to) {
  console.error("Usage: npm run email:test -- you@example.com");
  process.exit(1);
}
if (!process.env.RESEND_API_KEY) {
  console.error("RESEND_API_KEY is missing from .env");
  process.exit(1);
}

const from = process.env.EMAIL_FROM || "Bookly <onboarding@resend.dev>";
const resend = new Resend(process.env.RESEND_API_KEY);
const { data, error } = await resend.emails.send({
  from,
  to,
  subject: "Bookly test email",
  text: "If you can read this, Resend is working with Bookly.",
  html: "<p>If you can read this, <strong>Resend is working</strong> with Bookly.</p>",
});

if (error) {
  console.error(`FAILED: ${error.message}`);
  if (/own email|verify|domain/i.test(error.message)) {
    console.error("Hint: until you verify a domain in Resend, you can only send to your own account's email address.");
  }
  if (/api key/i.test(error.message)) console.error("Hint: check RESEND_API_KEY in .env, then restart.");
  process.exit(1);
}
console.log(`OK: Resend accepted the email (id ${data.id}). Now check the inbox, and https://resend.com/emails for its delivery status.`);
