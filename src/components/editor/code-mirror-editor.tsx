"use client";

import {
  defaultKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  HighlightStyle,
  syntaxHighlighting,
} from "@codemirror/language";
import {
  autocompletion,
  pickedCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import {
  markdown,
  markdownLanguage,
} from "@codemirror/lang-markdown";
import {
  Compartment,
  EditorSelection,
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
import { tags } from "@lezer/highlight";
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

const markdownHighlightStyle = HighlightStyle.define([
  {
    tag: [
      tags.heading1,
      tags.heading2,
      tags.heading3,
      tags.heading4,
      tags.heading5,
      tags.heading6,
    ],
    color: "var(--syntax-heading)",
    fontWeight: "700",
  },
  {
    tag: tags.strong,
    color: "var(--syntax-strong)",
    fontWeight: "700",
  },
  {
    tag: tags.emphasis,
    color: "var(--syntax-emphasis)",
    fontStyle: "italic",
  },
  {
    tag: tags.strikethrough,
    color: "var(--text-muted)",
    textDecoration: "line-through",
  },
  {
    tag: [tags.link, tags.url],
    color: "var(--syntax-link)",
    textDecoration: "underline",
  },
  {
    tag: tags.monospace,
    color: "var(--syntax-code)",
  },
  {
    tag: tags.quote,
    color: "var(--syntax-quote)",
  },
  {
    tag: [tags.list, tags.contentSeparator],
    color: "var(--syntax-list)",
  },
  {
    tag: tags.processingInstruction,
    color: "var(--syntax-marker)",
  },
]);

type MarkdownCommand = {
  label: string;
  displayLabel: string;
  detail: string;
  insert: string;
  cursorOffset?: number;
};

const MARKDOWN_COMMANDS: MarkdownCommand[] = [
  {
    label: "/h1",
    displayLabel: "标题 1",
    detail: "# ",
    insert: "# ",
  },
  {
    label: "/h2",
    displayLabel: "标题 2",
    detail: "## ",
    insert: "## ",
  },
  {
    label: "/h3",
    displayLabel: "标题 3",
    detail: "### ",
    insert: "### ",
  },
  {
    label: "/todo",
    displayLabel: "任务列表",
    detail: "- [ ] ",
    insert: "- [ ] ",
  },
  {
    label: "/bullet",
    displayLabel: "无序列表",
    detail: "- ",
    insert: "- ",
  },
  {
    label: "/ordered",
    displayLabel: "有序列表",
    detail: "1. ",
    insert: "1. ",
  },
  {
    label: "/quote",
    displayLabel: "引用",
    detail: "> ",
    insert: "> ",
  },
  {
    label: "/code",
    displayLabel: "代码块",
    detail: "```",
    insert: "```\n\n```",
    cursorOffset: 4,
  },
  {
    label: "/table",
    displayLabel: "表格",
    detail: "| 列 1 | 列 2 |",
    insert: "| 列 1 | 列 2 |\n| --- | --- |\n|  |  |",
    cursorOffset: 2,
  },
  {
    label: "/divider",
    displayLabel: "分隔线",
    detail: "---",
    insert: "---\n",
  },
];

function markdownCommandCompletion(
  command: MarkdownCommand,
): Completion {
  return {
    label: command.label,
    displayLabel: command.displayLabel,
    detail: command.detail,
    type: "keyword",
    apply(view, completion, from, to) {
      const cursorOffset =
        command.cursorOffset ?? command.insert.length;
      view.dispatch({
        annotations: pickedCompletion.of(completion),
        changes: {
          from,
          to,
          insert: command.insert,
        },
        selection: EditorSelection.cursor(from + cursorOffset),
        userEvent: "input.complete",
      });
    },
  };
}

const MARKDOWN_COMPLETIONS = MARKDOWN_COMMANDS.map(
  markdownCommandCompletion,
);

function markdownCompletionSource(
  context: CompletionContext,
): CompletionResult | null {
  const line = context.state.doc.lineAt(context.pos);
  const beforeCursor = context.state.sliceDoc(line.from, context.pos);
  const match = /\/[a-z0-9-]*$/i.exec(beforeCursor);

  if (!match || beforeCursor.slice(0, match.index).trim() !== "") {
    return null;
  }

  return {
    from: line.from + match.index,
    options: MARKDOWN_COMPLETIONS,
    validFor: /^\/[a-z0-9-]*$/i,
  };
}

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
      ".cm-tooltip-autocomplete": {
        overflow: "hidden",
        boxShadow: "var(--shadow)",
      },
      ".cm-tooltip-autocomplete > ul": {
        maxHeight: "280px",
        fontFamily: "inherit",
      },
      ".cm-tooltip-autocomplete > ul > li": {
        padding: "6px 9px",
      },
      ".cm-tooltip-autocomplete > ul > li[aria-selected]": {
        color: "var(--text)",
        backgroundColor:
          "color-mix(in srgb, var(--accent) 24%, var(--surface-raised))",
      },
      ".cm-completionLabel": {
        fontSize: "12px",
      },
      ".cm-completionDetail": {
        marginLeft: "8px",
        color: "var(--text-muted)",
        fontFamily: "inherit",
        fontStyle: "normal",
        fontSize: "11px",
      },
    },
    { dark: isDark },
  );
}

function languageExtension(format: NoteFormat) {
  if (format !== "markdown") {
    return [];
  }

  return [
    markdown({
      base: markdownLanguage,
    }),
    syntaxHighlighting(markdownHighlightStyle),
    autocompletion({
      activateOnTyping: true,
      closeOnBlur: true,
      maxRenderedOptions: 12,
      override: [markdownCompletionSource],
      selectOnOpen: true,
    }),
  ];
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
