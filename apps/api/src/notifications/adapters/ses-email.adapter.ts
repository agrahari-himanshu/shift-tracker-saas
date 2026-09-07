import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { EmailAdapter } from './email-adapter.interface';

/** TDD §6.6 — the only module that talks to AWS SES directly. */
@Injectable()
export class SesEmailAdapter implements EmailAdapter {
  private readonly client: SESClient;
  private readonly from: string;

  constructor(private readonly config: ConfigService) {
    this.client = new SESClient({ region: config.get('AWS_REGION', 'us-east-1') });
    this.from = config.get('EMAIL_FROM', 'no-reply@shift-tracker.example.com');
  }

  async sendEmail(to: string, subject: string, text: string): Promise<void> {
    await this.client.send(
      new SendEmailCommand({
        Source: this.from,
        Destination: { ToAddresses: [to] },
        Message: {
          Subject: { Data: subject },
          Body: { Text: { Data: text } },
        },
      }),
    );
  }
}
