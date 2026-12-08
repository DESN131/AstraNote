"use client";

import {
  HocuspocusProvider,
  type StatesArray,
} from "@hocuspocus/provider";
import { useCallback, useEffect, useRef, useState } from "react";
import { IndexeddbPersistence } from "y-indexeddb";
import * as Y from "yjs";

import type {
  CollabConnectionState,
  Note,
  NoteFormat,
  PresenceState,
  RuntimeConfig,
} from "@/lib/types";

export type NoteChangePatch = Partial<
  Pick<Note, "title" | "content" | "format" | "updatedAt">
>;

export type CollaborativeAwareness = NonNullable<
  HocuspocusProvider["awareness"]
>;

type UseCollaborativeNoteOptions = {
  note: Note;
  onNoteChange?: (patch: NoteChangePatch) => void;
  onConnectionStateChange?: (state: CollabConnectionState) => void;
  onPresenceChange?: (presence: PresenceState[]) => void;
};

export type UseCollaborativeNoteResult = {
  doc: Y.Doc | null;
  contentText: Y.Text | null;
  awareness: CollaborativeAwareness | null;
  title: string;
  content: string;
  format: NoteFormat;
  ready: boolean;
  localPersistenceReady: boolean;
  connectionState: CollabConnectionState;
  presence: PresenceState[];
  setTitle: (title: string) => void;
  setContent: (content: string) => void;
  setFormat: (format: NoteFormat) => void;
};

function fallbackCollaborationUrl() {
  if (typeof window !== "undefined") {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const collabPort =
      process.env.NEXT_PUBLIC_COLLAB_PORT?.trim() || "1234";
    return `${protocol}//${window.location.hostname}:${collabPort}`;
  }

  return "ws://localhost:1234";
}

let runtimeCollabUrlPromise: Promise<string | null> | null = null;

function getRuntimeCollaborationUrl(): Promise<string | null> {
  runtimeCollabUrlPromise ??= fetch("/api/config", {
    cache: "no-store",
  })
    .then(async (response) => {
      if (!response.ok) {
        runtimeCollabUrlPromise = null;
        return null;
      }

      const config = (await response.json()) as RuntimeConfig;
      return typeof config.collabUrl === "string"
        ? config.collabUrl
        : null;
    })
    .catch(() => {
      runtimeCollabUrlPromise = null;
      return null;
    });

  return runtimeCollabUrlPromise;
}

const LOCAL_LOAD_TIMEOUT_MS = 1800;
const INITIAL_TRANSPORT_WAIT_MS = 700;
const DEVICE_ID_STORAGE_KEY = "astranote-device-id";
const BOOTSTRAP_ORIGIN = Symbol("astranote-bootstrap");

const DEVICE_COLORS = [
  "#5f8fdf",
  "#58b98b",
  "#d8a657",
  "#e07171",
  "#9d82d8",
  "#4aa8b8",
  "#cb7ca4",
  "#8ca154",
] as const;

type CallbackSet = Pick<
  UseCollaborativeNoteOptions,
  "onNoteChange" | "onConnectionStateChange" | "onPresenceChange"
>;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number) {
  return new Promise<T | undefined>((resolve) => {
    const timeout = window.setTimeout(() => resolve(undefined), timeoutMs);

    promise.then(
      (value) => {
        window.clearTimeout(timeout);
        resolve(value);
      },
      () => {
        window.clearTimeout(timeout);
        resolve(undefined);
      },
    );
  });
}

function createFallbackId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function getOrCreateDeviceId() {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing) {
      return existing;
    }

    const next =
      typeof window.crypto?.randomUUID === "function"
        ? window.crypto.randomUUID()
        : createFallbackId();
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, next);
    return next;
  } catch {
    return createFallbackId();
  }
}

function getBrowserName(userAgent: string) {
  if (/Edg\//i.test(userAgent)) return "Edge";
  if (/OPR\//i.test(userAgent)) return "Opera";
  if (/Firefox\//i.test(userAgent)) return "Firefox";
  if (/Chrome\//i.test(userAgent)) return "Chrome";
  if (/Safari\//i.test(userAgent)) return "Safari";
  return "浏览器";
}

function getPlatformName(userAgent: string, platform: string) {
  if (/Windows/i.test(userAgent) || /Win/i.test(platform)) return "Windows";
  if (/Android/i.test(userAgent)) return "Android";
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "iOS";
  if (/Mac/i.test(userAgent) || /Mac/i.test(platform)) return "macOS";
  if (/Linux/i.test(userAgent) || /Linux/i.test(platform)) return "Linux";
  return platform || "未知设备";
}

function getDeviceName() {
  const userAgent = window.navigator.userAgent;
  return `${getBrowserName(userAgent)} · ${getPlatformName(
    userAgent,
    window.navigator.platform,
  )}`;
}

function colorForClient(clientId: number) {
  return DEVICE_COLORS[Math.abs(clientId) % DEVICE_COLORS.length];
}

function isNoteFormat(value: unknown): value is NoteFormat {
  return value === "plain" || value === "markdown";
}

function readRecord(value: unknown): Record<string, unknown> | undefined {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return undefined;
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function buildPresence(states: StatesArray): PresenceState[] {
  const devices = new Map<string, PresenceState>();

  for (const state of states) {
    const user = readRecord(state.user);
    const device = readRecord(state.device);
    const deviceId =
      readString(device?.id) ?? `client-${String(state.clientId)}`;
    const deviceName =
      readString(device?.name) ??
      readString(user?.name) ??
      `设备 ${state.clientId}`;
    const color =
      readString(user?.color) ?? colorForClient(state.clientId);

    if (!devices.has(deviceId)) {
      devices.set(deviceId, {
        clientId: state.clientId,
        deviceId,
        deviceName,
        color,
      });
    }
  }

  return Array.from(devices.values()).sort(
    (left, right) => left.deviceName.localeCompare(right.deviceName),
  );
}

function presenceSignature(presence: PresenceState[]) {
  return presence
    .map(
      (device) =>
        `${String(device.clientId)}:${device.deviceId}:${device.deviceName}:${device.color}`,
    )
    .join("|");
}

function hasDocumentState(doc: Y.Doc) {
  return doc.store.clients.size > 0;
}

function readFormat(meta: Y.Map<unknown>, fallback: NoteFormat) {
  const value = meta.get("format");
  return isNoteFormat(value) ? value : fallback;
}

function seedDocument(
  doc: Y.Doc,
  titleText: Y.Text,
  contentText: Y.Text,
  meta: Y.Map<unknown>,
  note: Note,
) {
  doc.transact(() => {
    if (!hasDocumentState(doc)) {
      if (note.title) titleText.insert(0, note.title);
      if (note.content) contentText.insert(0, note.content);
      meta.set("format", note.format);
      return;
    }

    if (!isNoteFormat(meta.get("format"))) {
      meta.set("format", note.format);
    }
  }, BOOTSTRAP_ORIGIN);
}

function applyTextDiff(text: Y.Text, nextValue: string) {
  const currentValue = text.toString();
  if (currentValue === nextValue) {
    return;
  }

  let prefixLength = 0;
  const maxPrefix = Math.min(currentValue.length, nextValue.length);
  while (
    prefixLength < maxPrefix &&
    currentValue[prefixLength] === nextValue[prefixLength]
  ) {
    prefixLength += 1;
  }

  let suffixLength = 0;
  const maxSuffix = Math.min(
    currentValue.length - prefixLength,
    nextValue.length - prefixLength,
  );
  while (
    suffixLength < maxSuffix &&
    currentValue[currentValue.length - suffixLength - 1] ===
      nextValue[nextValue.length - suffixLength - 1]
  ) {
    suffixLength += 1;
  }

  const deleteLength =
    currentValue.length - prefixLength - suffixLength;
  const insertText = nextValue.slice(
    prefixLength,
    nextValue.length - suffixLength,
  );

  text.doc?.transact(() => {
    if (deleteLength > 0) {
      text.delete(prefixLength, deleteLength);
    }
    if (insertText) {
      text.insert(prefixLength, insertText);
    }
  });
}

export function useCollaborativeNote({
  note,
  onNoteChange,
  onConnectionStateChange,
  onPresenceChange,
}: UseCollaborativeNoteOptions): UseCollaborativeNoteResult {
  const [doc, setDoc] = useState<Y.Doc | null>(null);
  const [contentText, setContentText] = useState<Y.Text | null>(null);
  const [awareness, setAwareness] =
    useState<CollaborativeAwareness | null>(null);
  const [title, setTitleValue] = useState(note.title);
  const [content, setContentValue] = useState(note.content);
  const [format, setFormatValue] = useState<NoteFormat>(note.format);
  const [ready, setReady] = useState(false);
  const [localPersistenceReady, setLocalPersistenceReady] = useState(false);
  const [connectionState, setConnectionState] =
    useState<CollabConnectionState>("connecting");
  const [presence, setPresence] = useState<PresenceState[]>([]);

  const noteRef = useRef(note);
  const callbacksRef = useRef<CallbackSet>({
    onNoteChange,
    onConnectionStateChange,
    onPresenceChange,
  });
  const titleTextRef = useRef<Y.Text | null>(null);
  const contentTextRef = useRef<Y.Text | null>(null);
  const metaRef = useRef<Y.Map<unknown> | null>(null);

  useEffect(() => {
    noteRef.current = note;
    callbacksRef.current = {
      onNoteChange,
      onConnectionStateChange,
      onPresenceChange,
    };
  }, [
    note,
    onConnectionStateChange,
    onNoteChange,
    onPresenceChange,
  ]);

  const setTitle = useCallback((nextTitle: string) => {
    const titleText = titleTextRef.current;
    if (titleText) {
      applyTextDiff(titleText, nextTitle);
    }
  }, []);

  const setContent = useCallback((nextContent: string) => {
    const contentText = contentTextRef.current;
    if (contentText) {
      applyTextDiff(contentText, nextContent);
    }
  }, []);

  const setFormat = useCallback((nextFormat: NoteFormat) => {
    const meta = metaRef.current;
    if (meta && meta.get("format") !== nextFormat) {
      meta.doc?.transact(() => meta.set("format", nextFormat));
    }
  }, []);

  useEffect(() => {
    const activeNote = noteRef.current;
    const noteId = note.id;
    let disposed = false;
    let notifyChanges = false;
    let queuedPatch: NoteChangePatch | null = null;
    let flushQueued = false;
    let provider: HocuspocusProvider | null = null;
    let persistence: IndexeddbPersistence | null = null;
    let settleTransport: () => void = () => undefined;
    let lastConnectionState: CollabConnectionState = "connecting";
    let lastPresenceSignature = "";

    setReady(false);
    setLocalPersistenceReady(false);
    setTitleValue(activeNote.title);
    setContentValue(activeNote.content);
    setFormatValue(activeNote.format);
    setConnectionState("connecting");
    setPresence([]);

    callbacksRef.current.onConnectionStateChange?.("connecting");

    const nextDoc = new Y.Doc();
    const titleText = nextDoc.getText("title");
    const nextContentText = nextDoc.getText("content");
    const meta = nextDoc.getMap<unknown>("meta");

    titleTextRef.current = titleText;
    contentTextRef.current = nextContentText;
    metaRef.current = meta;

    setDoc(nextDoc);
    setContentText(nextContentText);

    const transportSettled = new Promise<void>((resolve) => {
      settleTransport = resolve;
    });

    const updateConnectionState = (nextState: CollabConnectionState) => {
      if (disposed) return;

      if (lastConnectionState !== nextState) {
        lastConnectionState = nextState;
        setConnectionState(nextState);
        callbacksRef.current.onConnectionStateChange?.(nextState);
      }

      if (nextState === "disconnected") {
        settleTransport();
      }
    };

    const publishPresence = (states: StatesArray) => {
      if (disposed) return;

      const nextPresence = buildPresence(states);
      const signature = presenceSignature(nextPresence);
      if (signature === lastPresenceSignature) {
        return;
      }

      lastPresenceSignature = signature;
      setPresence(nextPresence);
      callbacksRef.current.onPresenceChange?.(nextPresence);
    };

    const queuePatch = (patch: NoteChangePatch) => {
      queuedPatch = { ...queuedPatch, ...patch };
      if (flushQueued) {
        return;
      }

      flushQueued = true;
      queueMicrotask(() => {
        flushQueued = false;
        const nextPatch = queuedPatch;
        queuedPatch = null;

        if (!disposed && notifyChanges && nextPatch) {
          callbacksRef.current.onNoteChange?.({
            ...nextPatch,
            updatedAt: Date.now(),
          });
        }
      });
    };

    const handleTitleChange = () => {
      const nextTitle = titleText.toString();
      setTitleValue(nextTitle);
      queuePatch({ title: nextTitle });
    };

    const handleContentChange = () => {
      const nextContent = nextContentText.toString();
      setContentValue(nextContent);
      queuePatch({ content: nextContent });
    };

    const handleFormatChange = () => {
      const nextFormat = readFormat(meta, activeNote.format);
      setFormatValue(nextFormat);
      queuePatch({ format: nextFormat });
    };

    titleText.observe(handleTitleChange);
    nextContentText.observe(handleContentChange);
    meta.observe(handleFormatChange);

    const initialize = async () => {
      try {
        const runtimeCollabUrl = await getRuntimeCollaborationUrl();
        if (disposed) {
          return;
        }

        persistence = new IndexeddbPersistence(noteId, nextDoc);
        const handlePersistenceSynced = () => {
          if (!disposed) {
            setLocalPersistenceReady(true);
          }
        };
        persistence.on("synced", handlePersistenceSynced);

        try {
          provider = new HocuspocusProvider({
            url: runtimeCollabUrl ?? fallbackCollaborationUrl(),
            name: noteId,
            document: nextDoc,
            onStatus: ({ status }) => {
              updateConnectionState(status);
            },
            onSynced: ({ state }) => {
              if (state) {
                settleTransport();
              }
            },
            onAwarenessChange: ({ states }) => {
              publishPresence(states);
            },
            onClose: () => {
              updateConnectionState("disconnected");
            },
            onDisconnect: () => {
              updateConnectionState("disconnected");
            },
          });

          const nextAwareness = provider.awareness;
          if (nextAwareness) {
            const deviceId = getOrCreateDeviceId();
            const deviceName = getDeviceName();
            const color =
              DEVICE_COLORS[
                Math.abs(
                  Array.from(deviceId).reduce(
                    (hash, character) =>
                      (hash * 31 + character.charCodeAt(0)) | 0,
                    0,
                  ),
                ) % DEVICE_COLORS.length
              ];

            provider.setAwarenessField("user", {
              name: deviceName,
              color,
              colorLight: `${color}33`,
            });
            provider.setAwarenessField("device", {
              id: deviceId,
              name: deviceName,
            });

            setAwareness(nextAwareness);
            publishPresence(
              Array.from(nextAwareness.getStates(), ([clientId, state]) => ({
                clientId,
                ...state,
              })),
            );
          }

        } catch {
          updateConnectionState("disconnected");
          settleTransport();
        }

        const localLoadResult = await withTimeout(
          persistence.whenSynced.then(() => true),
          LOCAL_LOAD_TIMEOUT_MS,
        );
        if (disposed) return;

        setLocalPersistenceReady(localLoadResult === true);

        if (!hasDocumentState(nextDoc)) {
          await Promise.race([
            transportSettled,
            new Promise<void>((resolve) => {
              window.setTimeout(resolve, INITIAL_TRANSPORT_WAIT_MS);
            }),
          ]);
        }
        if (disposed) return;

        seedDocument(nextDoc, titleText, nextContentText, meta, activeNote);
        const initializedTitle = titleText.toString();
        const initializedContent = nextContentText.toString();
        const initializedFormat = readFormat(meta, activeNote.format);

        setTitleValue(initializedTitle);
        setContentValue(initializedContent);
        setFormatValue(initializedFormat);
        queuedPatch = null;
        notifyChanges = true;
        setReady(true);

        if (
          initializedTitle !== activeNote.title ||
          initializedContent !== activeNote.content ||
          initializedFormat !== activeNote.format
        ) {
          callbacksRef.current.onNoteChange?.({
            title: initializedTitle,
            content: initializedContent,
            format: initializedFormat,
            updatedAt: Date.now(),
          });
        }
      } catch {
        if (disposed) return;

        seedDocument(nextDoc, titleText, nextContentText, meta, activeNote);
        const initializedTitle = titleText.toString();
        const initializedContent = nextContentText.toString();
        const initializedFormat = readFormat(meta, activeNote.format);

        setTitleValue(initializedTitle);
        setContentValue(initializedContent);
        setFormatValue(initializedFormat);
        queuedPatch = null;
        setLocalPersistenceReady(false);
        updateConnectionState("disconnected");
        notifyChanges = true;
        setReady(true);

        if (
          initializedTitle !== activeNote.title ||
          initializedContent !== activeNote.content ||
          initializedFormat !== activeNote.format
        ) {
          callbacksRef.current.onNoteChange?.({
            title: initializedTitle,
            content: initializedContent,
            format: initializedFormat,
            updatedAt: Date.now(),
          });
        }
      }
    };

    void initialize();

    return () => {
      disposed = true;
      notifyChanges = false;
      queuedPatch = null;
      flushQueued = false;

      titleText.unobserve(handleTitleChange);
      nextContentText.unobserve(handleContentChange);
      meta.unobserve(handleFormatChange);

      provider?.destroy();
      if (persistence) {
        void persistence.destroy();
      }
      nextDoc.destroy();

      if (titleTextRef.current === titleText) {
        titleTextRef.current = null;
      }
      if (contentTextRef.current === nextContentText) {
        contentTextRef.current = null;
      }
      if (metaRef.current === meta) {
        metaRef.current = null;
      }
    };
  }, [note.id]);

  return {
    doc,
    contentText,
    awareness,
    title,
    content,
    format,
    ready,
    localPersistenceReady,
    connectionState,
    presence,
    setTitle,
    setContent,
    setFormat,
  };
}
