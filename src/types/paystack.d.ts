declare module '@paystack/inline-js' {
  export interface PaystackSuccessResponse {
    id?: number;
    reference: string;
    message?: string;
    status?: string;
  }

  export interface PaystackLoadResponse {
    id?: number;
    accessCode?: string;
    customer?: Record<string, unknown>;
  }

  export interface PaystackErrorResponse {
    message?: string;
    status?: boolean;
  }

  export interface PaystackResumeCallbacks {
    onSuccess?: (transaction: PaystackSuccessResponse) => void;
    onLoad?: (data: PaystackLoadResponse) => void;
    onCancel?: () => void;
    onError?: (error: PaystackErrorResponse) => void;
  }

  export default class PaystackPop {
    resumeTransaction(accessCode: string, callbacks?: PaystackResumeCallbacks): unknown;
    cancelTransaction(idOrTx: unknown): void;
  }
}
