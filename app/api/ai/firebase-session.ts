import { createRemoteJWKSet, jwtVerify } from "jose";
import firebaseConfig from "../../../firebase-applet-config.json" with { type: "json" };

const { projectId } = firebaseConfig;
const signingKeys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);

export async function getFirebaseUserId(authorization: string | null): Promise<string | null> {
  const token = authorization?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return null;

  try {
    const { payload, protectedHeader } = await jwtVerify(token, signingKeys, {
      algorithms: ["RS256"],
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      requiredClaims: ["exp", "iat", "sub", "auth_time"],
    });
    const now = Math.floor(Date.now() / 1000);
    return (
      Boolean(protectedHeader.kid) &&
      payload.aud === projectId &&
      typeof payload.sub === "string" &&
      payload.sub.length > 0 &&
      payload.sub.length <= 128 &&
      typeof payload.iat === "number" &&
      payload.iat <= now &&
      typeof payload.auth_time === "number" &&
      payload.auth_time <= now
    ) ? payload.sub : null;
  } catch {
    return null;
  }
}
