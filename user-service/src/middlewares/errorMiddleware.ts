import type {
  ErrorRequestHandler,
  NextFunction,
  Request,
  RequestHandler,
  Response,
} from "express";
import { config } from "../config";
import type { AppErrorCode, ErrorPayload } from "../types/error";
import { ErrorCode, HttpStatus, NotFoundError, isAppError } from "../utils/error";

function isMalformedJsonError(
  error: unknown,
): error is SyntaxError & { status: number } {
  return (
    error instanceof SyntaxError &&
    "status" in error &&
    error.status === HttpStatus.BAD_REQUEST &&
    "body" in error
  );
}

function sendErrorResponse(
  res: Response,
  statusCode: number,
  code: AppErrorCode,
  message: string,
  details?: unknown,
  stack?: string,
): void {
  const payload: ErrorPayload = {
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
      ...(stack !== undefined ? { stack } : {}),
    },
  };

  res.status(statusCode).json(payload);
}

/**
 * Fallback middleware for unmatched routes; forwards a 404 NotFoundError.
 */
export const notFoundMiddleware: RequestHandler = (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
};

/**
 * Global Express error-handling middleware that normalizes AppError and unexpected errors.
 */
export const errorHandler: ErrorRequestHandler = (
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  const isDev = config.NODE_ENV !== "production";

  if (isAppError(err)) {
    if (
      !err.isOperational ||
      err.statusCode >= HttpStatus.INTERNAL_SERVER_ERROR
    ) {
      console.error(`[${req.method} ${req.originalUrl}]`, err);
    }

    sendErrorResponse(
      res,
      err.statusCode,
      err.code,
      err.message,
      err.details,
      isDev && !err.isOperational ? err.stack : undefined,
    );
    return;
  }

  if (isMalformedJsonError(err)) {
    sendErrorResponse(
      res,
      HttpStatus.BAD_REQUEST,
      ErrorCode.BAD_REQUEST,
      "Invalid JSON payload",
    );
    return;
  }

  console.error(`[${req.method} ${req.originalUrl}] Unhandled error:`, err);

  const message =
    isDev && err instanceof Error ? err.message : "Internal server error";
  const stack = isDev && err instanceof Error ? err.stack : undefined;

  sendErrorResponse(
    res,
    HttpStatus.INTERNAL_SERVER_ERROR,
    ErrorCode.INTERNAL_SERVER_ERROR,
    message,
    undefined,
    stack,
  );
};
