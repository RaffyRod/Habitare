import nodemailer from "nodemailer";
import type { Mailer, SendMailInput } from "../../domain/mailer.js";

/**
 * Gmail SMTP via app password (smtp.gmail.com:465).
 */
export class NodemailerGmailMailer implements Mailer {
  constructor(
    private readonly user: string,
    private readonly appPassword: string,
  ) {}

  async send(input: SendMailInput): Promise<void> {
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: this.user,
        pass: this.appPassword.replace(/\s+/g, ""),
      },
    });
    await transporter.sendMail({
      from: input.from,
      to: input.to,
      subject: input.subject,
      text: input.text,
    });
  }
}

export class NoopMailer implements Mailer {
  async send(_input: SendMailInput): Promise<void> {
    /* intentionally empty — mail not configured */
  }
}
