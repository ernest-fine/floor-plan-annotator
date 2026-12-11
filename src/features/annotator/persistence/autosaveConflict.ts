export const AUTOSAVE_REVISION_KEY = "floor-map-studio:autosave-revision";

export class AutosaveConflict extends Error {
  constructor(public readonly revision: string | null) {
    super("The browser autosave changed in another tab.");
  }
}
