import { isRecord, validateProject } from "../src/features/annotator/domain/projectSchema";
import { MAX_SURVEY_BYTES, MAX_SURVEY_LOCATION_LENGTH, type SurveySummary } from "../src/features/annotator/domain/sharedSurvey";

const prefix = "surveys/";
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const revisionPattern = /^"[0-9A-Za-z_-]{1,128}"$/;
const responseHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

interface SurveyObject {
  key: string;
  httpEtag: string;
  uploaded: Date;
  customMetadata?: Record<string, string>;
}

export interface SurveyBucket {
  list(options: { prefix: string; include: ["customMetadata"]; cursor?: string }): Promise<
    { objects: SurveyObject[] } & ({ truncated: false } | { truncated: true; cursor: string })
  >;
  get(key: string): Promise<(SurveyObject & { body: ReadableStream<Uint8Array> }) | null>;
  put(key: string, body: string, options: {
    onlyIf: Headers;
    customMetadata: Record<string, string>;
  }): Promise<SurveyObject | null>;
}

function problem(status: number, message: string): Response {
  return Response.json({ error: message }, { status, headers: responseHeaders });
}

function summarize(object: SurveyObject): SurveySummary {
  return {
    id: object.key.slice(prefix.length),
    site: object.customMetadata?.site ?? "",
    floor: object.customMetadata?.floor ?? "",
    title: object.customMetadata?.title ?? "Survey",
    updatedAt: object.uploaded.toISOString(),
    revision: object.httpEtag,
  };
}

async function listSurveys(bucket: SurveyBucket): Promise<SurveySummary[]> {
  const surveys: SurveySummary[] = [];
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix, include: ["customMetadata"], cursor });
    for (const object of page.objects) {
      if (uuid.test(object.key.slice(prefix.length))) surveys.push(summarize(object));
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return surveys.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
}

class PayloadTooLarge extends Error {}

async function readPayload(request: Request): Promise<string> {
  if (Number(request.headers.get("Content-Length")) > MAX_SURVEY_BYTES) throw new PayloadTooLarge();
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const chunks: string[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_SURVEY_BYTES) {
        await reader.cancel();
        throw new PayloadTooLarge();
      }
      chunks.push(decoder.decode(value, { stream: true }));
    }
    chunks.push(decoder.decode());
    return chunks.join("");
  } finally {
    reader.releaseLock();
  }
}

function locationLabel(value: unknown): string {
  const label = typeof value === "string" ? value.trim() : "";
  if (!label || label.length > MAX_SURVEY_LOCATION_LENGTH || /[\x00-\x1F\x7F]/.test(label)) {
    throw new Error("Enter a site and floor plan name of up to 80 characters each.");
  }
  return label;
}

async function saveSurvey(request: Request, bucket: SurveyBucket, id?: string): Promise<Response> {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  if (origin !== null && origin !== url.origin) return problem(403, "Open the survey in the annotator to save it.");
  if (request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") {
    return problem(415, "Send a JSON survey.");
  }
  const revision = request.headers.get("If-Match");
  if (id && (!revision || !revisionPattern.test(revision))) {
    return problem(428, "Open the survey again to get its current revision.");
  }

  let payload: string;
  let metadata: Record<string, string>;
  try {
    payload = await readPayload(request);
    const input: unknown = JSON.parse(payload);
    if (!isRecord(input)) throw new Error("Invalid survey.");
    const site = locationLabel(input.site);
    const floor = locationLabel(input.floor);
    const project = validateProject(input.project, { copyAnnotations: false });
    metadata = { site, floor, title: project.title.trim() || project.image.name || "Survey" };
  } catch (error) {
    return error instanceof PayloadTooLarge
      ? problem(413, "The shared survey is larger than 40 MB.")
      : problem(422, error instanceof SyntaxError || !(error instanceof Error)
        ? "The survey JSON could not be read." : error.message);
  }

  const key = prefix + (id ?? crypto.randomUUID());
  const onlyIf = id ? new Headers({ "If-Match": revision! }) : new Headers({ "If-None-Match": "*" });
  const saved = await bucket.put(key, payload, { onlyIf, customMetadata: metadata });
  if (!saved) {
    return problem(409, "This survey has changed. Reopen it for the latest version, or save your edits as a new survey.");
  }
  return Response.json(summarize(saved), { status: id ? 200 : 201, headers: responseHeaders });
}

export async function handleSurveys(
  request: Request,
  bucket: SurveyBucket | undefined,
  authorize: () => Promise<boolean>,
): Promise<Response> {
  if (!bucket) return problem(503, "Shared surveys are unavailable on this deployment.");
  try {
    if (!await authorize()) return problem(401, "Sign in with your team account to open shared surveys.");
    const path = new URL(request.url).pathname.replace(/\/$/, "");
    const id = path.slice("/api/surveys/".length);
    if (path === "/api/surveys") {
      if (request.method === "GET") {
        return Response.json({ surveys: await listSurveys(bucket) }, { headers: responseHeaders });
      }
      if (request.method === "POST") return await saveSurvey(request, bucket);
      return problem(405, "Use GET or POST for shared surveys.");
    }
    if (!path.startsWith("/api/surveys/") || !uuid.test(id)) return problem(404, "Survey not found.");
    if (request.method === "PUT") return await saveSurvey(request, bucket, id);
    if (request.method !== "GET") return problem(405, "Use GET or PUT for a saved survey.");
    const survey = await bucket.get(prefix + id);
    if (!survey) return problem(404, "Survey not found.");
    return new Response(survey.body, {
      headers: { ...responseHeaders, "Content-Type": "application/json", ETag: survey.httpEtag },
    });
  } catch {
    return problem(503, "Shared surveys are temporarily unavailable. Your local work is still available.");
  }
}
