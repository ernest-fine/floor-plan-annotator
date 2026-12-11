import { useRef, useState } from "react";
import type { Notify } from "@/shared/types/notice";
import { download } from "@/shared/lib/download";
import { fileBase } from "../io/projectFileName";
import { projectFromFile, projectFromImage } from "../io/projectFiles";
import type { ProjectDocument } from "./useProjectDocument";
export default function useProjectFiles(
  document: ProjectDocument,
  notify: Notify,
  onImported: () => void,
  onClose: () => void,
  busy: boolean,
) {
  const imageInput = useRef<HTMLInputElement>(null),
    projectInput = useRef<HTMLInputElement>(null),
    importing = useRef(false),
    requests = useRef(0);
  const [opening, setOpening] = useState<"image" | "project" | null>(null);
  async function importFile(file: File | undefined, kind: "image" | "project") {
    if (!file || busy) return;
    const request = ++requests.current;
    importing.current = true;
    setOpening(kind);
    document.beginImport();
    try {
      const next = await (kind === "project"
        ? projectFromFile(file)
        : projectFromImage(file));
      if (request !== requests.current) return;
      if (
        document.getProject().image &&
        !confirm(
          "Replace the current map and annotations? To keep a backup, cancel and choose Download project copy from Files.",
        )
      )
        return;
      document.load(next);
      onImported();
      notify(kind === "project" ? "Project loaded." : "Map loaded.");
    } catch (error) {
      if (request !== requests.current) return;
      const message = error instanceof Error ? error.message : String(error);
      notify(kind === "project"
        ? `${message} Choose a .floor-map.json project copy, or use Start new map from image for a JPEG or PNG.`
        : message, true);
    } finally {
      if (request === requests.current) {
        importing.current = false;
        setOpening(null);
      }
    }
  }
  function save() {
    const project = document.getProject();
    if (!project.image) return;
    download(
      new Blob([JSON.stringify(project)], { type: "application/json" }),
      fileBase(project) + ".floor-map.json",
    );
    notify("Project JSON downloaded.");
    onClose();
  }
  return {
    opening,
    imageInput,
    projectInput,
    upload: (file: File | undefined) => importFile(file, "image"),
    open: (file: File | undefined) => importFile(file, "project"),
    save,
    chooseImage: () => {
      if (busy || importing.current) return;
      onClose();
      imageInput.current?.click();
    },
    chooseProject: () => {
      if (busy || importing.current) return;
      onClose();
      projectInput.current?.click();
    },
  };
}
