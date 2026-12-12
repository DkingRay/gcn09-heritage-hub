// Sends email through Resend's HTTP API (https://resend.com).
// Needs RESEND_API_KEY and EMAIL_FROM, e.g. "GCN 09 Set Alumni <noreply@gcn09set.org>".
// Without them (e.g. local development), the message is printed to the server log instead.

export async function sendEmail(message: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}) {
  const apiKey = process.env["RESEND_API_KEY"];
  const from = process.env["EMAIL_FROM"];

  if (!apiKey || !from) {
    if (process.env["NODE_ENV"] === "production") {
      throw new Error("Email is not configured: set RESEND_API_KEY and EMAIL_FROM.");
    }
    console.info(
      `[email: not sent, no RESEND_API_KEY] To: ${message.to}\nSubject: ${message.subject}\n\n${message.text}`,
    );
    return;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, ...message }),
  });
  if (!res.ok) {
    throw new Error(`Email could not be sent (${res.status}): ${await res.text()}`);
  }
}

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
