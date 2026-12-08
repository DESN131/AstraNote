export type CollaborationStatus = {
  state: "stopped" | "running";
  port: number | null;
  documents: number;
  connections: number;
};

export type CollaborationRuntime = {
  closeNoteConnections: (noteId: string) => void;
  status: () => CollaborationStatus;
};

declare global {
  var __astranoteCollaborationRuntime: CollaborationRuntime | undefined;
}

const stoppedStatus: CollaborationStatus = {
  state: "stopped",
  port: null,
  documents: 0,
  connections: 0,
};

export function setCollaborationRuntime(runtime: CollaborationRuntime): void {
  globalThis.__astranoteCollaborationRuntime = runtime;
}

export function getCollaborationStatus(): CollaborationStatus {
  return globalThis.__astranoteCollaborationRuntime?.status() ?? stoppedStatus;
}

export function closeCollaborationNoteConnections(noteId: string): void {
  globalThis.__astranoteCollaborationRuntime?.closeNoteConnections(noteId);
}
