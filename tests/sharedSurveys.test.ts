import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { emptyProject } from "../src/features/annotator/domain/annotations";
import { handleSurveys, type SurveyBucket } from "../server/sharedSurveys";
import { verifyTeamIdentity } from "../server/surveyAccess";

function fixture() {
  type ObjectRecord = Awaited<ReturnType<SurveyBucket["get"]>>;
  const records = new Map<string, NonNullable<ObjectRecord> & { payload: string }>();
  let revision = 0;
  const bucket: SurveyBucket = {
    async list(options) {
      const objects = [...records.values()].filter((entry) => entry.key.startsWith(options.prefix));
      const index = Number(options.cursor ?? 0);
      return index + 1 < objects.length
        ? { objects: objects.slice(index, index + 1), truncated: true, cursor: String(index + 1) }
        : { objects: objects.slice(index), truncated: false };
    },
    async get(key) {
      const existing = records.get(key);
      return existing ? { ...existing, body: new Response(existing.payload).body! } : null;
    },
    async put(key, payload, { onlyIf, customMetadata }) {
      const existing = records.get(key);
      if (onlyIf.get("if-none-match") === "*" && existing) return null;
      if (onlyIf.has("if-match") && onlyIf.get("if-match") !== existing?.httpEtag) return null;
      const record = {
        key,
        payload,
        httpEtag: `"rev-${++revision}"`,
        uploaded: new Date(revision * 1_000),
        body: new Response(payload).body!,
        customMetadata,
      };
      records.set(key, record);
      return record;
    },
  };
  return {
    request(method: string, id = "", data?: unknown, revision?: string, authorized = true) {
      const url = "https://app.example/api/surveys" + (id ? "/" + id : "");
      return handleSurveys(new Request(url, {
        method,
        headers: {
          ...(data === undefined ? {} : { "Content-Type": "application/json" }),
          ...(revision ? { "If-Match": revision } : {}),
        },
        body: data === undefined ? undefined : JSON.stringify(data),
      }), bucket, async () => authorized);
    },
  };
}

const project = {
  ...emptyProject(),
  title: "Walk test",
  image: { src: "data:image/png;base64,AAAA", name: "plan.png", width: 12, height: 10 },
};
const draft = { site: "West campus", floor: "Level 2", project };

describe("shared survey API", () => {
  it("rejects unauthenticated reads and writes and invalid projects", async () => {
    const { request } = fixture();
    expect((await request("GET", "", undefined, undefined, false)).status).toBe(401);
    expect((await request("POST", "", draft, undefined, false)).status).toBe(401);
    expect((await request("POST", "", { ...draft, project: emptyProject() })).status).toBe(422);
    expect(await (await request("GET")).json()).toEqual({ surveys: [] });
  });

  it("rejects a write initiated by another origin", async () => {
    const bucket = { put: () => { throw new Error("Cross-origin request reached storage"); } };
    const response = await handleSurveys(new Request("https://app.example/api/surveys", {
      method: "POST",
      headers: { Origin: "https://another.example", "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    }), { ...bucket, get: async () => null, list: async () => ({ truncated: false, objects: [] }) }, async () => true);
    expect(response.status).toBe(403);
  });

  it("keeps separate editable runs, lists the latest first, and rejects stale edits", async () => {
    const { request } = fixture();
    const create = await request("POST", "", draft);
    expect(create.status).toBe(201);
    const first = await create.json();
    const second = await (await request("POST", "", draft)).json();
    expect(first.id).not.toBe(second.id);
    const index = await (await request("GET")).json();
    expect(index.surveys.map((survey: { id: string }) => survey.id)).toEqual([second.id, first.id]);

    const read = await request("GET", first.id);
    expect(await read.json()).toEqual(draft);
    expect(read.headers.get("ETag")).toBe(first.revision);
    const edit = { ...draft, project: { ...project, title: "Corrected walk test" } };
    expect((await request("PUT", first.id, edit)).status).toBe(428);
    const saved = await request("PUT", first.id, edit, first.revision);
    expect(saved.status).toBe(200);
    expect((await request("PUT", first.id, draft, first.revision)).status).toBe(409);
    expect(await (await request("GET", first.id)).json()).toEqual(edit);
    expect(await (await request("GET", second.id)).json()).toEqual(draft);
  });
});

describe("shared survey Access identity", () => {
  it("requires a matching signature, issuer, audience, and a live user token", async () => {
    const issuer = "https://team.cloudflareaccess.com";
    const audience = "survey-audience";
    const { privateKey, publicKey } = await generateKeyPair("RS256");
    const keys = createLocalJWKSet({ keys: [await exportJWK(publicKey)] });
    const token = await new SignJWT({ type: "app", email: "teammate@example.test" })
      .setProtectedHeader({ alg: "RS256" })
      .setIssuer(issuer).setAudience(audience).setSubject("teammate")
      .setExpirationTime("5m").sign(privateKey);
    expect(await verifyTeamIdentity(token, issuer, audience, keys)).toBe(true);
    expect(await verifyTeamIdentity(token, issuer, "another-app", keys)).toBe(false);
    const [header, payload, signature] = token.split(".");
    const corrupted = `${header}.${payload}.${signature[0] === "A" ? "B" : "A"}${signature.slice(1)}`;
    expect(await verifyTeamIdentity(corrupted, issuer, audience, keys)).toBe(false);
    const expired = await new SignJWT({ type: "app", email: "teammate@example.test" })
      .setProtectedHeader({ alg: "RS256" }).setIssuer(issuer).setAudience(audience)
      .setSubject("teammate").setExpirationTime(1).sign(privateKey);
    expect(await verifyTeamIdentity(expired, issuer, audience, keys)).toBe(false);
  });
});
