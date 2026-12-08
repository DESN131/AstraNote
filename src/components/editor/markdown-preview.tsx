"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Markdown, {
  type Components,
  type UrlTransform,
} from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";

import {
  setTaskCheckedOnLine,
  splitMarkdownSections,
} from "./markdown-interactions";
import styles from "./note-editor.module.css";

type MarkdownPreviewProps = {
  content: string;
  readOnly?: boolean;
  onContentChange?: (content: string) => void;
};

type TaskTarget = {
  line: number | null;
  readOnly: boolean;
  onToggle: (line: number, checked: boolean) => void;
};

const TaskTargetContext = createContext<TaskTarget | null>(null);

const SAFE_LINK_PROTOCOLS = new Set([
  "http:",
  "https:",
  "mailto:",
  "irc:",
  "ircs:",
  "xmpp:",
]);

const safeUrlTransform: UrlTransform = (url, key) => {
  const trimmedUrl = url.trim();
  if (!trimmedUrl) {
    return "";
  }

  const compactUrl = trimmedUrl.replace(
    /[\u0000-\u001f\u007f\s]/g,
    "",
  );
  const protocolMatch = /^([a-z][a-z\d+.-]*):/i.exec(compactUrl);

  if (!protocolMatch) {
    return trimmedUrl.startsWith("//")
      ? `https:${trimmedUrl}`
      : trimmedUrl;
  }

  const protocol = `${protocolMatch[1].toLowerCase()}:`;
  if (key === "src") {
    return protocol === "https:" ? trimmedUrl : "";
  }

  return SAFE_LINK_PROTOCOLS.has(protocol) ? trimmedUrl : "";
};

const TaskInput: NonNullable<Components["input"]> = ({
  node: _node,
  type,
  checked,
  disabled,
  ...props
}) => {
  const target = useContext(TaskTargetContext);

  if (type !== "checkbox" || !target) {
    return (
      <input
        {...props}
        type={type}
        checked={checked}
        disabled={disabled}
      />
    );
  }

  const canToggle =
    target.line !== null && target.readOnly === false;

  return (
    <input
      {...props}
      type="checkbox"
      checked={Boolean(checked)}
      disabled={!canToggle}
      aria-label={checked ? "标记为未完成" : "标记为已完成"}
      onChange={(event) => {
        if (target.line !== null) {
          target.onToggle(target.line, event.currentTarget.checked);
        }
      }}
    />
  );
};

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

function headingComponent(
  level: number,
  sectionIndex: number,
  collapsed: boolean,
  onToggle: (sectionIndex: number) => void,
): NonNullable<Components["h1"]> {
  const Tag = `h${level}` as HeadingTag;

  return function CollapsibleHeading({
    node: _node,
    children,
    onClick,
    ...props
  }) {
    return (
      <Tag
        {...props}
        onClick={(event) => {
          onClick?.(event);
          if (
            !event.defaultPrevented &&
            !(event.target as Element).closest("a, button")
          ) {
            onToggle(sectionIndex);
          }
        }}
      >
        <button
          type="button"
          className={styles.headingToggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "展开此标题内容" : "折叠此标题内容"}
          title={collapsed ? "展开此标题内容" : "折叠此标题内容"}
          onClick={() => onToggle(sectionIndex)}
        >
          {collapsed ? (
            <ChevronRight aria-hidden="true" size={15} />
          ) : (
            <ChevronDown aria-hidden="true" size={15} />
          )}
        </button>
        {children}
      </Tag>
    );
  };
}

function createComponents({
  collapsedSections,
  lineOffset,
  onToggleHeading,
  onToggleTask,
  readOnly,
  sectionIndex,
}: {
  collapsedSections: Set<number>;
  lineOffset: number;
  onToggleHeading: (sectionIndex: number) => void;
  onToggleTask: (line: number, checked: boolean) => void;
  readOnly: boolean;
  sectionIndex?: number;
}): Components {
  const components: Components = {
    a({ node: _node, ...props }) {
      return (
        <a {...props} target="_blank" rel="noreferrer noopener" />
      );
    },
    img({ node: _node, alt, ...props }) {
      return (
        <img
          {...props}
          alt={alt ?? ""}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
        />
      );
    },
    input: TaskInput,
    li({ node, children, className, ...props }) {
      const isTask = className
        ?.split(/\s+/)
        .includes("task-list-item");
      const line = node?.position?.start.line;
      const content = (
        <li {...props} className={className}>
          {children}
        </li>
      );

      if (!isTask) {
        return content;
      }

      return (
        <TaskTargetContext.Provider
          value={{
            line:
              typeof line === "number" ? line + lineOffset : null,
            onToggle: onToggleTask,
            readOnly,
          }}
        >
          {content}
        </TaskTargetContext.Provider>
      );
    },
  };

  if (sectionIndex !== undefined) {
    const collapsed = collapsedSections.has(sectionIndex);
    components.h1 = headingComponent(
      1,
      sectionIndex,
      collapsed,
      onToggleHeading,
    );
    components.h2 = headingComponent(
      2,
      sectionIndex,
      collapsed,
      onToggleHeading,
    );
    components.h3 = headingComponent(
      3,
      sectionIndex,
      collapsed,
      onToggleHeading,
    );
    components.h4 = headingComponent(
      4,
      sectionIndex,
      collapsed,
      onToggleHeading,
    );
    components.h5 = headingComponent(
      5,
      sectionIndex,
      collapsed,
      onToggleHeading,
    );
    components.h6 = headingComponent(
      6,
      sectionIndex,
      collapsed,
      onToggleHeading,
    );
  }

  return components;
}

function renderMarkdown(
  source: string,
  components: Components,
): ReactNode {
  return (
    <Markdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeSanitize]}
      skipHtml
      urlTransform={safeUrlTransform}
      components={components}
    >
      {source}
    </Markdown>
  );
}

export function MarkdownPreview({
  content,
  readOnly = false,
  onContentChange,
}: MarkdownPreviewProps) {
  const [collapsedSections, setCollapsedSections] = useState<
    Set<number>
  >(() => new Set());
  const sections = useMemo(
    () => splitMarkdownSections(content),
    [content],
  );

  const toggleHeading = useCallback((sectionIndex: number) => {
    setCollapsedSections((current) => {
      const next = new Set(current);
      if (next.has(sectionIndex)) {
        next.delete(sectionIndex);
      } else {
        next.add(sectionIndex);
      }
      return next;
    });
  }, []);

  const toggleTask = useCallback(
    (line: number, checked: boolean) => {
      if (readOnly || !onContentChange) {
        return;
      }

      const nextContent = setTaskCheckedOnLine(
        content,
        line,
        checked,
      );
      if (nextContent !== content) {
        onContentChange(nextContent);
      }
    },
    [content, onContentChange, readOnly],
  );

  if (!content.trim()) {
    return <p className={styles.emptyPreview}>暂无内容</p>;
  }

  const renderedSections: ReactNode[] = [];
  const collapsedAncestors: number[] = [];

  sections.forEach((section, sectionIndex) => {
    if (section.headingLevel !== null) {
      while (
        collapsedAncestors.length > 0 &&
        section.headingLevel <=
          collapsedAncestors[collapsedAncestors.length - 1]
      ) {
        collapsedAncestors.pop();
      }

      if (collapsedAncestors.length > 0) {
        return;
      }

      const collapsed = collapsedSections.has(sectionIndex);
      if (collapsed) {
        collapsedAncestors.push(section.headingLevel);
      }

      renderedSections.push(
        <section
          className={styles.markdownSection}
          data-collapsed={collapsed || undefined}
          key={`${String(section.startLine)}-${String(section.headingLevel)}`}
        >
          {renderMarkdown(
            section.heading,
            createComponents({
              collapsedSections,
              lineOffset: 0,
              onToggleHeading: toggleHeading,
              onToggleTask: toggleTask,
              readOnly,
              sectionIndex,
            }),
          )}
          {!collapsed && section.body.trim() ? (
            <div className={styles.markdownSectionBody}>
              {renderMarkdown(
                section.body,
                createComponents({
                  collapsedSections,
                  lineOffset: section.startLine,
                  onToggleHeading: toggleHeading,
                  onToggleTask: toggleTask,
                  readOnly,
                }),
              )}
            </div>
          ) : null}
        </section>,
      );
      return;
    }

    if (section.body.trim()) {
      renderedSections.push(
        <section
          className={styles.markdownSection}
          key={`intro-${String(section.startLine)}`}
        >
          {renderMarkdown(
            section.body,
            createComponents({
              collapsedSections,
              lineOffset: 0,
              onToggleHeading: toggleHeading,
              onToggleTask: toggleTask,
              readOnly,
            }),
          )}
        </section>,
      );
    }
  });

  return (
    <div className={styles.markdownBody}>
      {renderedSections}
    </div>
  );
}
