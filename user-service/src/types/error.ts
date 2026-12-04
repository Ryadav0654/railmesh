export type ErrorCodeType =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION_ERROR"
  | "UNPROCESSABLE_ENTITY"
  | "TOO_MANY_REQUESTS"
  | "INTERNAL_SERVER_ERROR"
  | "BAD_GATEWAY"
  | "SERVICE_UNAVAILABLE"
  | "GATEWAY_TIMEOUT";

export type AppErrorCode = ErrorCodeType | (string & {});

export type HttpStatusCode =
  | 400
  | 401
  | 403
  | 404
  | 409
  | 422
  | 429
  | 500
  | 502
  | 503
  | 504;

export interface AppErrorOptions {
  details?: unknown;
  isOperational?: boolean;
  cause?: unknown;
}

export interface ErrorPayload {
  success: false;
  error: {
    code: AppErrorCode;
    message: string;
    details?: unknown;
    stack?: string;
  };
}
