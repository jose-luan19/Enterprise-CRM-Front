export interface ConfirmEmailRequest {
  readonly userId: string;
  readonly token: string;
  readonly externalLinkToken?: string;
}
