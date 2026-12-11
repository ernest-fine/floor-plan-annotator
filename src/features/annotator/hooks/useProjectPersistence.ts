import { useCallback, useEffect, useRef, useState } from "react";
import type { Notify } from "@/shared/types/notice";
import type { Project } from "../domain/types";
import type { ProjectDocument } from "./useProjectDocument";
import { isRecord } from "../domain/projectSchema";
import { restoreProject } from "../io/projectFiles";
import { AUTOSAVE_REVISION_KEY, AutosaveConflict } from "../persistence/autosaveConflict";
import {
  readAutosaveConflict,
  readSavedProject,
  saveProjectLocally,
} from "../persistence/projectRepository";

export default function useProjectPersistence(
  { project, getProject, getRevision, load }: ProjectDocument,
  notify: Notify,
) {
  const [ready, setReady] = useState(false);
  const [saveStatus, setSaveStatus] = useState("Local files only");
  const [storageError, setStorageError] = useState(false);
  const [conflict, setConflict] = useState<AutosaveConflict | null>(null);
  const [replacing, setReplacing] = useState(false);
  const lastSaved = useRef<Project | null>(null);
  const activeConflict = useRef<AutosaveConflict | null>(null);
  const replacingNow = useRef(false);

  const pause = useCallback((error: AutosaveConflict) => {
    const wasPaused = !!activeConflict.current;
    activeConflict.current = error;
    setConflict(error);
    if (!wasPaused) notify("Autosave paused. Open Files to review the saved version.", true);
  }, [notify]);

  const save = useCallback(async (snapshot: Project, replaceRevision?: string | null) => {
    if (!snapshot.image || (replaceRevision === undefined &&
      (activeConflict.current || replacingNow.current || lastSaved.current === snapshot))) return;
    try {
      await saveProjectLocally(snapshot, replaceRevision);
      lastSaved.current = snapshot;
      if (replaceRevision !== undefined) {
        activeConflict.current = null;
        setConflict(null);
      }
      if (getProject() === snapshot) {
        setSaveStatus("Saved in this browser");
        setStorageError(false);
      }
    } catch (error) {
      if (error instanceof AutosaveConflict) pause(error);
      else setStorageError(true);
    }
  }, [getProject, pause]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const saved = await readSavedProject();
        if (isRecord(saved) && saved.image && active && getRevision() === 0) {
          const restored = await restoreProject(saved);
          if (active && getRevision() === 0) {
            lastSaved.current = restored;
            load(restored);
            setSaveStatus("Saved in this browser");
            notify("Previous project restored.");
          }
        }
      } catch {
        if (active) setStorageError(true);
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => { active = false; };
  }, [notify, getRevision, load]);

  useEffect(() => {
    if (!ready || !project.image || conflict || project === lastSaved.current) return;
    setSaveStatus("Saving on this device…");
    const timer = setTimeout(() => void save(project), 350);
    return () => clearTimeout(timer);
  }, [ready, project, conflict, save]);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    const saveCurrent = () => void save(getProject());
    const onVisibility = () => {
      if (document.visibilityState === "hidden") saveCurrent();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== AUTOSAVE_REVISION_KEY) return;
      void readAutosaveConflict().then((error) => {
        if (active && error && !replacingNow.current) pause(error);
      }).catch(() => {});
    };
    window.addEventListener("pagehide", saveCurrent);
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      active = false;
      window.removeEventListener("pagehide", saveCurrent);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [ready, getProject, save, pause]);

  async function replaceAutosave() {
    const conflict = activeConflict.current;
    const snapshot = getProject();
    if (!conflict || !snapshot.image || replacingNow.current || !confirm(
      "Replace the browser autosave with this tab’s project? Cancel and download a project copy first if you want a separate backup.",
    )) return;
    replacingNow.current = true;
    setReplacing(true);
    try {
      await save(snapshot, conflict.revision);
    } finally {
      replacingNow.current = false;
      setReplacing(false);
    }
  }
  return { saveStatus, storageError, autosavePaused: !!conflict, replacingAutosave: replacing, replaceAutosave };
}
