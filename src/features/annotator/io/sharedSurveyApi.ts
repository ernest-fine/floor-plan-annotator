import type { SurveyLocation, SurveySummary } from "../domain/sharedSurvey";
import type { LoadedProject, Project } from "../domain/types";
import { restoreProject } from "./projectFiles";

const endpoint = "/api/surveys";

async function response(path = "", options?: RequestInit): Promise<Response> {
  let result: Response;
  try {
    result = await fetch(endpoint + path, { cache: "no-store", ...options });
  } catch {
    throw new Error("Could not reach shared surveys. Check your connection and team sign-in.");
  }
  if (!result.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) {
    throw new Error("Shared surveys are unavailable on this deployment or your team sign-in has expired.");
  }
  if (!result.ok) {
    const body: { error?: string } = await result.json();
    throw new Error(body.error ?? "The shared survey request failed.");
  }
  return result;
}

export async function listSharedSurveys(): Promise<SurveySummary[]> {
  const result: { surveys: SurveySummary[] } = await (await response()).json();
  return result.surveys;
}

export async function openSharedSurvey(id: string): Promise<{
  survey: Pick<SurveySummary, "id" | "site" | "floor" | "revision">;
  project: LoadedProject;
}> {
  const result = await response("/" + encodeURIComponent(id));
  const revision = result.headers.get("ETag");
  if (!revision) throw new Error("The server did not provide the survey revision.");
  const body: SurveyLocation & { project: unknown } = await result.json();
  return {
    survey: { id, site: body.site, floor: body.floor, revision },
    project: await restoreProject(body.project),
  };
}

export async function saveSharedSurvey(
  location: SurveyLocation,
  project: Project,
  current?: Pick<SurveySummary, "id" | "revision">,
): Promise<SurveySummary> {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (current) headers.set("If-Match", current.revision);
  const result = await response(current ? "/" + encodeURIComponent(current.id) : "", {
    method: current ? "PUT" : "POST",
    headers,
    body: JSON.stringify({ ...location, project }),
  });
  return result.json();
}
