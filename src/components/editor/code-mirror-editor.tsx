"use client";

import {
  defaultKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  defaultHighlightStyle,
  syntaxHighlighting,
} from "@codemirror/language";
import { markdown } from "@codemirror/lang-markdown";
import {
  Compartment,
  EditorState,
} from "@codemirror/state";
import {
  crosshairCursor,
  drawSelection,
  dropCursor,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  placeholder,
  rectangularSelection,
} from "@codemirror/view";
import { useEffect, useRef } from "react";
import {
  yCollab,
  yUndoManagerKeymap,
} from "y-codemirror.next";
import * as Y from "yjs";

import type { NoteFormat } from "@/lib/types";

import type { CollaborativeAwareness } from "@/hooks/use-collaborative-note";

import styles from "./note-editor.module.css";

type CodeMirrorEditorProps = {
  contentText: Y.Text;
  awareness: CollaborativeAwareness | null;
  format: NoteFormat;
  readOnly: boolean;
};

const languageCompartment = new Compartment();
const readOnlyCompartment = new Compartment();
const themeCompartment = new Compartment();

function currentThemeIsDark() {
  return document.documentElement.dataset.theme !== "light";
}

function editorTheme(isDark: boolean) {
  return EditorView.theme(
    {
      "&": {
        height: "100%",
        color: "var(--text)",
        backgroundColor: "transparent",
        fontSize: "15px",
      },
      "&.cm-focused": {
        outline: "none",
      },
      ".cm-scroller": {
        overflow: "auto",
        fontFamily:
          'ui-monospace, "Cascadia Code", "SFMono-Regular", Consolas, monospace',
        lineHeight: "1.72",
      },
      ".cm-content": {
        minHeight: "100%",
        padding: "20px 24px 88px",
        caretColor: "var(--accent-strong)",
      },
      ".cm-line": {
        padding: "0",
      },
      ".cm-cursor, .cm-dropCursor": {
        borderLeftColor: "var(--accent-strong)",
      },
      ".cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection":
        {
          backgroundColor:
            "color-mix(in srgb, var(--accent) 34%, transparent)",
        },
      ".cm-gutters": {
        border: "none",
        backgroundColor: "transparent",
        color: "var(--text-faint)",
      },
      ".cm-lineNumbers .cm-gutterElement": {
        minWidth: "34px",
        padding: "0 8px 0 4px",
      },
      ".cm-activeLine": {
        backgroundColor: isDark
          ? "rgb(255 255 255 / 3.5%)"
          : "rgb(20 30 45 / 3.5%)",
      },
      ".cm-activeLineGutter": {
        backgroundColor: "transparent",
        color: "var(--text-muted)",
      },
      ".cm-placeholder": {
        color: "var(--text-faint)",
      },
      ".cm-panels": {
        color: "var(--text)",
        backgroundColor: "var(--surface-raised)",
      },
      ".cm-tooltip": {
        border: "1px solid var(--border-strong)",
        borderRadius: "6px",
        color: "var(--text)",
        backgroundColor: "var(--surface-raised)",
      },
    },
    { dark: isDark },
  );
}

function languageExtension(format: NoteFormat) {
  return format === "markdown" ? markdown() : [];
}

function editableExtension(readOnly: boolean) {
  return [
    EditorState.readOnly.of(readOnly),
    EditorView.editable.of(!readOnly),
  ];
}

export function CodeMirrorEditor({
  contentText,
  awareness,
  format,
  readOnly,
}: CodeMirrorEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const initialFormatRef = useRef(format);
  const initialReadOnlyRef = useRef(readOnly);

  useEffect(() => {
    initialFormatRef.current = format;
    initialReadOnlyRef.current = readOnly;
  }, [format, readOnly]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }

    const undoManager = new Y.UndoManager(contentText);
    const state = EditorState.create({
      doc: contentText.toString(),
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightSpecialChars(),
        drawSelection(),
        dropCursor(),
        rectangularSelection(),
        crosshairCursor(),
        highlightActiveLine(),
        EditorView.lineWrapping,
        EditorState.tabSize.of(2),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        keymap.of([
          ...yUndoManagerKeymap,
          ...defaultKeymap,
          indentWithTab,
        ]),
        yCollab(contentText, awareness ?? false, { undoManager }),
        readOnlyCompartment.of(
          editableExtension(initialReadOnlyRef.current),
        ),
        languageCompartment.of(
          languageExtension(initialFormatRef.current),
        ),
        themeCompartment.of(editorTheme(currentThemeIsDark())),
        placeholder(
          initialReadOnlyRef.current
            ? "此笔记为只读状态"
            : "开始输入纯文本或 Markdown…",
        ),
        EditorView.contentAttributes.of({
          "aria-label": "笔记正文",
          "aria-multiline": "true",
          spellcheck: "true",
          autocapitalize: "sentences",
        }),
      ],
    });

    const view = new EditorView({ state, parent: host });
    viewRef.current = view;

    const themeObserver = new MutationObserver(() => {
      view.dispatch({
        effects: themeCompartment.reconfigure(
          editorTheme(currentThemeIsDark()),
        ),
      });
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    return () => {
      themeObserver.disconnect();
      view.destroy();
      undoManager.destroy();
      viewRef.current = null;
    };
  }, [awareness, contentText]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) {
      return;
    }

    view.dispatch({
      effects: [
        readOnlyCompartment.reconfigure(editableExtension(readOnly)),
        languageCompartment.reconfigure(languageExtension(format)),
      ],
    });
  }, [format, readOnly]);

  return <div ref={hostRef} className={styles.editorHost} />;
}
