"use client";

import Markdown, {
  type Components,
  type UrlTransform,
} from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";

import styles from "./note-editor.module.css";

type MarkdownPreviewProps = {
  content: string;
};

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

const components: Components = {
  a({ node: _node, ...props }) {
    return (
      // Markdown links are authored content, not Next.js application routes.
      <a {...props} target="_blank" rel="noreferrer noopener" />
    );
  },
  img({ node: _node, alt, ...props }) {
    return (
      // User-provided image URLs cannot be known at build time.
      <img
        {...props}
        alt={alt ?? ""}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
      />
    );
  },
};

export function MarkdownPreview({ content }: MarkdownPreviewProps) {
  if (!content.trim()) {
    return <p className={styles.emptyPreview}>暂无内容</p>;
  }

  return (
    <div className={styles.markdownBody}>
      <Markdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
        skipHtml
        urlTransform={safeUrlTransform}
        components={components}
      >
        {content}
      </Markdown>
    </div>
  );
}
