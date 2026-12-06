import { OAuth2Client } from "google-auth-library";
import { config } from "../config";
import type { GoogleTokenClaims } from "../types/auth";
import { InternalServerError, UnauthorizedError, isAppError } from "./error";

// Reuse one OAuth2Client instance so Google's public JWKS certificates stay cached in memory
const googleClient = new OAuth2Client();

/**
 * Verifies a Google ID token's signature, expiry, issuer, and audience against GOOGLE_CLIENT_ID.
 */
export async function verifyGoogleIdToken(
  idToken: string,
): Promise<GoogleTokenClaims> {
  if (!config.GOOGLE_CLIENT_ID) {
    throw new InternalServerError("Google OAuth client ID is not configured");
  }

  try {
    // audience check prevents tokens issued for other apps from being accepted here
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: config.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email) {
      throw new UnauthorizedError("Google ID token payload is incomplete");
    }

    // Never link or log in an account unless Google has verified ownership of the email
    if (!payload.email_verified) {
      throw new UnauthorizedError("Google account email is not verified");
    }

    const nameParts = payload.name?.trim().split(/\s+/) ?? [];
    const firstName = payload.given_name?.trim() || nameParts[0] || "User";
    const lastName =
      payload.family_name?.trim() || nameParts.slice(1).join(" ") || "";

    return {
      providerId: payload.sub,
      email: payload.email.trim().toLowerCase(),
      firstName,
      lastName,
    };
  } catch (error) {
    if (isAppError(error)) {
      throw error;
    }
    throw new UnauthorizedError("Invalid or expired Google ID token");
  }
}
