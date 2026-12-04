import type {
  AppErrorCode,
  AppErrorOptions,
  ErrorCodeType,
  HttpStatusCode,
} from "../types/error";

export const ErrorCode = {
  BAD_REQUEST: "BAD_REQUEST",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  UNPROCESSABLE_ENTITY: "UNPROCESSABLE_ENTITY",
  TOO_MANY_REQUESTS: "TOO_MANY_REQUESTS",
  INTERNAL_SERVER_ERROR: "INTERNAL_SERVER_ERROR",
  BAD_GATEWAY: "BAD_GATEWAY",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
  GATEWAY_TIMEOUT: "GATEWAY_TIMEOUT",
} as const satisfies Record<ErrorCodeType, ErrorCodeType>;

export const HttpStatus = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504,
} as const satisfies Record<string, HttpStatusCode>;

/**
 * Base application error carrying HTTP status, machine-readable code, and optional details.
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: AppErrorCode;
  readonly isOperational: boolean;
  readonly details?: unknown;

  constructor(
    message: string,
    statusCode: number = HttpStatus.INTERNAL_SERVER_ERROR,
    code: AppErrorCode = ErrorCode.INTERNAL_SERVER_ERROR,
    options: AppErrorOptions = {},
  ) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = options.isOperational ?? true;
    this.details = options.details;

    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace?.(this, new.target);
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      statusCode: this.statusCode,
      ...(this.details !== undefined ? { details: this.details } : {}),
    };
  }
}

/** 400 Bad Request error for malformed syntax or invalid request parameters. */
export class BadRequestError extends AppError {
  constructor(
    message = "Bad request",
    details?: unknown,
    code: AppErrorCode = ErrorCode.BAD_REQUEST,
  ) {
    super(message, HttpStatus.BAD_REQUEST, code, { details });
  }
}

/** 401 Unauthorized error when authentication is missing or invalid. */
export class UnauthorizedError extends AppError {
  constructor(
    message = "Unauthorized",
    details?: unknown,
    code: AppErrorCode = ErrorCode.UNAUTHORIZED,
  ) {
    super(message, HttpStatus.UNAUTHORIZED, code, { details });
  }
}

/** 403 Forbidden error when an authenticated user lacks permission. */
export class ForbiddenError extends AppError {
  constructor(
    message = "Forbidden",
    details?: unknown,
    code: AppErrorCode = ErrorCode.FORBIDDEN,
  ) {
    super(message, HttpStatus.FORBIDDEN, code, { details });
  }
}

/** 404 Not Found error when a requested resource does not exist. */
export class NotFoundError extends AppError {
  constructor(
    message = "Resource not found",
    details?: unknown,
    code: AppErrorCode = ErrorCode.NOT_FOUND,
  ) {
    super(message, HttpStatus.NOT_FOUND, code, { details });
  }
}

/** 409 Conflict error for duplicate resources or state conflicts. */
export class ConflictError extends AppError {
  constructor(
    message = "Resource conflict",
    details?: unknown,
    code: AppErrorCode = ErrorCode.CONFLICT,
  ) {
    super(message, HttpStatus.CONFLICT, code, { details });
  }
}

/** 422 Validation error for semantically invalid input payloads. */
export class ValidationError extends AppError {
  constructor(
    message = "Validation failed",
    details?: unknown,
    code: AppErrorCode = ErrorCode.VALIDATION_ERROR,
  ) {
    super(message, HttpStatus.UNPROCESSABLE_ENTITY, code, { details });
  }
}

/** 422 Unprocessable Entity error when request payload cannot be processed. */
export class UnprocessableEntityError extends AppError {
  constructor(
    message = "Unprocessable entity",
    details?: unknown,
    code: AppErrorCode = ErrorCode.UNPROCESSABLE_ENTITY,
  ) {
    super(message, HttpStatus.UNPROCESSABLE_ENTITY, code, { details });
  }
}

/** 429 Too Many Requests error for rate-limited callers. */
export class TooManyRequestsError extends AppError {
  constructor(
    message = "Too many requests",
    details?: unknown,
    code: AppErrorCode = ErrorCode.TOO_MANY_REQUESTS,
  ) {
    super(message, HttpStatus.TOO_MANY_REQUESTS, code, { details });
  }
}

/** 500 Internal Server Error for unexpected server failures. */
export class InternalServerError extends AppError {
  constructor(
    message = "Internal server error",
    details?: unknown,
    code: AppErrorCode = ErrorCode.INTERNAL_SERVER_ERROR,
    cause?: unknown,
  ) {
    super(message, HttpStatus.INTERNAL_SERVER_ERROR, code, {
      details,
      isOperational: false,
      cause,
    });
  }
}

/** 502 Bad Gateway error when an upstream dependency returns an invalid response. */
export class BadGatewayError extends AppError {
  constructor(
    message = "Bad gateway",
    details?: unknown,
    code: AppErrorCode = ErrorCode.BAD_GATEWAY,
  ) {
    super(message, HttpStatus.BAD_GATEWAY, code, { details });
  }
}

/** 503 Service Unavailable error when the service or dependency is temporarily unavailable. */
export class ServiceUnavailableError extends AppError {
  constructor(
    message = "Service unavailable",
    details?: unknown,
    code: AppErrorCode = ErrorCode.SERVICE_UNAVAILABLE,
  ) {
    super(message, HttpStatus.SERVICE_UNAVAILABLE, code, { details });
  }
}

/** 504 Gateway Timeout error when an upstream dependency times out. */
export class GatewayTimeoutError extends AppError {
  constructor(
    message = "Gateway timeout",
    details?: unknown,
    code: AppErrorCode = ErrorCode.GATEWAY_TIMEOUT,
  ) {
    super(message, HttpStatus.GATEWAY_TIMEOUT, code, { details });
  }
}

/** Type guard to narrow unknown thrown values to AppError. */
export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
