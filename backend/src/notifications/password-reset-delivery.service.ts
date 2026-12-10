import { Injectable, Logger } from '@nestjs/common';

export interface PasswordResetDispatchInput {
  userId: string;
  recipientEmail: string;
  expiresAt: Date;
}

export interface PasswordResetDispatchResult {
  dispatched: boolean;
  channel: 'development-preview-only' | 'email-provider';
  note: string;
}

export abstract class PasswordResetDeliveryPort {
  abstract sendPasswordReset(
    input: PasswordResetDispatchInput,
  ): Promise<PasswordResetDispatchResult>;
}

/**
 * MVP delivery abstraction that never claims an external email or SMS was sent.
 * Replace with a real email/SMS provider in a later phase without changing AuthService.
 */
@Injectable()
export class LocalPasswordResetDeliveryService extends PasswordResetDeliveryPort {
  private readonly logger = new Logger(LocalPasswordResetDeliveryService.name);

  async sendPasswordReset(
    input: PasswordResetDispatchInput,
  ): Promise<PasswordResetDispatchResult> {
    this.logger.log(
      `Password reset token prepared for userId=${input.userId} (expiresAt=${input.expiresAt.toISOString()}, external provider not configured in MVP)`,
    );

    return {
      dispatched: false,
      channel: 'development-preview-only',
      note: 'No external SMS/email provider is configured in this MVP environment.',
    };
  }
}
