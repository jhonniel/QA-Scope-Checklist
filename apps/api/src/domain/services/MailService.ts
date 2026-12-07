/**
 * Outbound mail boundary. Development defaults to the console transport;
 * production uses Resend when `RESEND_API_KEY` (and `MAIL_FROM`) are set.
 */

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  /** Optional HTML body (Resend). Plain-text `text` remains required for clients without HTML. */
  html?: string;
}

export interface MailService {
  send(message: MailMessage): Promise<void>;
}

export class ConsoleMailService implements MailService {
  constructor(private readonly log: (msg: string) => void = console.log) {}

  async send(message: MailMessage): Promise<void> {
    this.log(`\n[mail] To: ${message.to}\n[mail] Subject: ${message.subject}\n${message.text}\n`);
  }
}

/** Real delivery through https://resend.com — drop-in for `MailService`. */
export class ResendMailService implements MailService {
  private readonly clientPromise: Promise<import("resend").Resend>;

  constructor(
    apiKey: string,
    private readonly from: string,
    private readonly log: (msg: string) => void = console.error,
  ) {
    // Dynamic import keeps the console path free of the SDK when unused.
    this.clientPromise = import("resend").then(({ Resend }) => new Resend(apiKey));
  }

  async send(message: MailMessage): Promise<void> {
    const client = await this.clientPromise;
    const { data, error } = await client.emails.send({
      from: this.from,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      ...(message.html ? { html: message.html } : {}),
    });
    if (error) {
      this.log(`[mail] Resend failed for ${message.to}: ${error.message}`);
      throw new Error(`Failed to send e-mail: ${error.message}`);
    }
    this.log(`[mail] Resend accepted ${message.to}${data?.id ? ` (id=${data.id})` : ""}`);
  }
}

export interface MailServiceOptions {
  driver: "console" | "resend";
  from: string;
  apiKey: string;
}

/** Pick the transport from config — console when no Resend key is configured. */
export function createMailService(options: MailServiceOptions, log?: (msg: string) => void): MailService {
  if (options.driver === "resend") {
    return new ResendMailService(options.apiKey, options.from, log);
  }
  return new ConsoleMailService(log ?? console.log);
}
