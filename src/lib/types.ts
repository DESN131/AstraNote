export type NoteFormat = "plain" | "markdown";

export type Note = {
  id: string;
  title: string;
  content: string;
  format: NoteFormat;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
};

export type NoteSummary = Omit<Note, "content"> & {
  excerpt: string;
};

export type NoteView = "active" | "trash";

export type NoteListResponse = {
  notes: NoteSummary[];
};

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "NOT_FOUND"
  | "CONFLICT"
  | "IMPORT_FAILED"
  | "INTERNAL_ERROR";

export type ApiError = {
  error: {
    code: ApiErrorCode;
    message: string;
  };
};

export type CollabConnectionState =
  | "connecting"
  | "connected"
  | "disconnected";

export type PresenceState = {
  clientId: number;
  deviceId: string;
  deviceName: string;
  color: string;
};

export type RuntimeConfig = {
  collabUrl: string | null;
};
