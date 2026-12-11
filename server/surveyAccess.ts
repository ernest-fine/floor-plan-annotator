import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { handleSurveys, type SurveyBucket } from "./sharedSurveys";

interface Environment {
  SHARED_SURVEYS?: SurveyBucket;
  ACCESS_ISSUER?: string;
  ACCESS_AUDIENCE?: string;
}

const issuers = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

export async function verifyTeamIdentity(
  token: string,
  issuer: string,
  audience: string,
  keys: JWTVerifyGetKey,
): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, keys, {
      algorithms: ["RS256"],
      issuer,
      audience,
      requiredClaims: ["exp", "sub"],
    });
    return payload.type === "app" && typeof payload.sub === "string" &&
      !!payload.sub && typeof payload.email === "string" && !!payload.email;
  } catch {
    return false;
  }
}

export function surveyRequest({ request, env }: { request: Request; env: Environment }) {
  const issuer = env.ACCESS_ISSUER?.trim().replace(/\/$/, "");
  const audience = env.ACCESS_AUDIENCE?.trim();
  const configured = issuer && /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/i.test(issuer) && audience;
  if (!configured) return handleSurveys(request, undefined, async () => false);

  return handleSurveys(request, env.SHARED_SURVEYS, async () => {
    const token = request.headers.get("Cf-Access-Jwt-Assertion");
    if (!token) return false;
    let keys = issuers.get(issuer);
    if (!keys) {
      keys = createRemoteJWKSet(new URL("/cdn-cgi/access/certs", issuer), { timeoutDuration: 5000 });
      issuers.set(issuer, keys);
    }
    return verifyTeamIdentity(token, issuer, audience, keys);
  });
}
