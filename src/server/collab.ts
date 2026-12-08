import {
  Server as HocuspocusServer,
  type onAuthenticatePayload,
  type onLoadDocumentPayload,
  type onStoreDocumentPayload,
} from "@hocuspocus/server";
import * as Y from "yjs";

import {
  setCollaborationRuntime,
  type CollaborationStatus,
} from "./collab-control";
import { getNotesRepository } from "./notes";
import { normalizeOrigin } from "./env";
import { isAllowedRequestOrigin } from "./origin";
import {
  decodeNoteDocument,
  hydrateNoteDocument,
} from "./yjs";

export type CollaborationContext = {
  noteId: string;
  origin: string;
};

export type CollaborationStartOptions = {
  host: string;
  port: number;
  allowedOrigins: string[];
};

const MAX_WEBSOCKET_PAYLOAD_BYTES = 8 * 1024 * 1024;

function requestOrigin(payload: {
  requestHeaders: Headers;
}): string | null {
  const origin = payload.requestHeaders.get("origin");
  return origin ? normalizeOrigin(origin) : null;
}

function assertAllowedOrigin(
  origin: string | null,
  host: string | null,
  allowedOrigins: string[],
): asserts origin is string {
  if (!isAllowedRequestOrigin(origin, host, allowedOrigins)) {
    throw new Error("Connection origin is not allowed");
  }
}

function noteIdFromDocumentName(documentName: string): string {
  const noteId = documentName.trim();
  if (!noteId || noteId.length > 128 || /\s/.test(noteId)) {
    throw new Error("Invalid note document name");
  }

  return noteId;
}

export function createCollaborationServer(
  options: CollaborationStartOptions,
): HocuspocusServer<CollaborationContext> {
  const allowedOrigins = options.allowedOrigins.map(normalizeOrigin);
  const repository = getNotesRepository();

  return new HocuspocusServer<CollaborationContext>({
    name: "AstraNote",
    address: options.host,
    port: options.port,
    stopOnSignals: false,
    quiet: process.env.NODE_ENV === "production",
    debounce: 300,
    maxDebounce: 1_000,
    unloadImmediately: true,
    websocketOptions: {
      maxPayload: MAX_WEBSOCKET_PAYLOAD_BYTES,
    },

    async onAuthenticate(payload: onAuthenticatePayload<CollaborationContext>) {
      const origin = requestOrigin(payload);
      assertAllowedOrigin(
        origin,
        payload.requestHeaders.get("host"),
        allowedOrigins,
      );

      const noteId = noteIdFromDocumentName(payload.documentName);
      const note = repository.get(noteId);
      if (!note || note.deletedAt !== null) {
        throw new Error("Note not found");
      }

      return { noteId, origin };
    },

    async onLoadDocument(payload: onLoadDocumentPayload<CollaborationContext>) {
      const noteId = noteIdFromDocumentName(payload.documentName);
      const note = repository.getActive(noteId);
      if (!note) {
        throw new Error("Note not found");
      }

      const state = repository.getState(noteId);
      if (state) {
        Y.applyUpdate(payload.document, state);
        return;
      }

      hydrateNoteDocument(payload.document, {
        title: note.title,
        content: note.content,
        format: note.format,
      });
    },

    async onStoreDocument(payload: onStoreDocumentPayload<CollaborationContext>) {
      const noteId = noteIdFromDocumentName(payload.documentName);
      const note = repository.getActive(noteId);
      if (!note) {
        return;
      }

      const document = decodeNoteDocument(payload.document, note.format);
      repository.storeMaterializedDocument(noteId, document);
    },
  });
}

export class CollaborationControl {
  private server: HocuspocusServer<CollaborationContext> | null = null;
  private activeHost: string | null = null;
  private activePort: number | null = null;

  async start(options: CollaborationStartOptions): Promise<void> {
    if (this.server) {
      if (
        this.activeHost !== options.host ||
        this.activePort !== options.port
      ) {
        throw new Error(
          "Collaboration server is already running on another address",
        );
      }
      return;
    }

    const server = createCollaborationServer(options);
    try {
      await server.listen(options.port);
      this.server = server;
      this.activeHost = options.host;
      this.activePort = options.port;
    } catch (error) {
      await server.destroy().catch(() => undefined);
      throw error;
    }
  }

  async stop(): Promise<void> {
    const server = this.server;
    this.server = null;
    this.activeHost = null;
    this.activePort = null;

    if (server) {
      await server.destroy();
    }
  }

  closeNoteConnections(noteId: string): void {
    this.server?.hocuspocus.closeConnections(noteId);
  }

  status(): CollaborationStatus {
    return {
      state: this.server ? "running" : "stopped",
      port: this.activePort,
      documents: this.server?.hocuspocus.getDocumentsCount() ?? 0,
      connections: this.server?.hocuspocus.getConnectionsCount() ?? 0,
    };
  }
}

export const collaborationControl = new CollaborationControl();

setCollaborationRuntime({
  closeNoteConnections: (noteId) =>
    collaborationControl.closeNoteConnections(noteId),
  status: () => collaborationControl.status(),
});
