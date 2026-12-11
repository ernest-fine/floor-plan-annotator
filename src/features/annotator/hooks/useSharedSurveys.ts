import { useCallback, useRef, useState } from "react";
import type { SurveyLocation, SurveySummary } from "../domain/sharedSurvey";
import { listSharedSurveys, openSharedSurvey, saveSharedSurvey } from "../io/sharedSurveyApi";
import type { ProjectDocument } from "./useProjectDocument";

export default function useSharedSurveys(document: ProjectDocument, onOpened: () => void) {
  const [surveys, setSurveys] = useState<SurveySummary[] | null>(null);
  const [active, setActive] = useState<Pick<SurveySummary, "id" | "site" | "floor" | "revision">>();
  const [pending, setPending] = useState("");
  const [feedback, setFeedback] = useState<{ message: string; error: boolean }>();
  const working = useRef(false);
  const generation = useRef(0);
  const clearActive = useCallback(() => {
    generation.current++;
    setActive(undefined);
  }, []);

  async function run(label: string, action: () => Promise<void>) {
    if (working.current) return false;
    working.current = true;
    setPending(label);
    setFeedback(undefined);
    try {
      await action();
      return true;
    } catch (error) {
      setFeedback({ message: error instanceof Error ? error.message : "The survey request failed.", error: true });
      return false;
    } finally {
      setPending("");
      working.current = false;
    }
  }

  function refresh() {
    return run("Loading shared surveys…", async () => {
      setSurveys(await listSharedSurveys());
    });
  }

  function open(id: string) {
    return run("Opening shared survey…", async () => {
      const revision = document.getRevision();
      const { survey, project } = await openSharedSurvey(id);
      if (document.getRevision() !== revision) {
        throw new Error("The current map changed while this survey was opening. Open it again when you are ready.");
      }
      if (document.getProject().image && !confirm(
        "Replace the current map and annotations with this shared survey? To keep a backup, cancel and choose Download project copy from Files.",
      )) return;
      generation.current++;
      document.load(project);
      setActive(survey);
      onOpened();
    });
  }

  function save(location: SurveyLocation, update = false) {
    return run(update ? "Saving changes…" : "Saving new survey…", async () => {
      const project = document.getProject();
      if (!project.image) throw new Error("Open a floor plan before saving a survey.");
      const current = update ? active : undefined;
      if (update && !current) throw new Error("Open a shared survey before saving changes to it.");
      const started = generation.current;
      const saved = await saveSharedSurvey(current ?? location, project, current);
      if (generation.current === started) setActive(saved);
      setSurveys((list) => [saved, ...(list ?? []).filter((record) => record.id !== saved.id)]);
      setFeedback({ message: update ? "Shared survey saved." : "New shared survey saved.", error: false });
    });
  }

  return { active, surveys, pending, feedback, open, save, refresh, clearActive };
}
export type SharedSurveysState = ReturnType<typeof useSharedSurveys>;
