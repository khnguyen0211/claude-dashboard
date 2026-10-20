// The folder dialog of the computer the app runs on: the owner picks a project folder instead of typing it.

export interface FolderPicker {
  /**
   * Shows the dialog (starting in `start` when given) and resolves with the chosen folder, or null when the
   * owner cancelled. Rejects when the dialog cannot be shown.
   */
  pick(start: string | null): Promise<string | null>;
}
