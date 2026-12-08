export type MarkdownPreviewSection = {
  headingLevel: number | null;
  heading: string;
  body: string;
  startLine: number;
};

type MutableSection = {
  headingLevel: number;
  heading: string;
  bodyLines: string[];
  startLine: number;
};

export function splitMarkdownSections(
  content: string,
): MarkdownPreviewSection[] {
  const newline = content.includes("\r\n") ? "\r\n" : "\n";
  const lines = content.split(/\r?\n/);
  const sections: MarkdownPreviewSection[] = [];
  const introLines: string[] = [];
  let current: MutableSection | null = null;
  let fence:
    | {
        character: "`" | "~";
        length: number;
      }
    | null = null;

  const appendLine = (line: string) => {
    if (current) {
      current.bodyLines.push(line);
    } else {
      introLines.push(line);
    }
  };

  const flushCurrent = () => {
    if (!current) {
      return;
    }

    sections.push({
      headingLevel: current.headingLevel,
      heading: current.heading,
      body: current.bodyLines.join(newline),
      startLine: current.startLine,
    });
    current = null;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const fenceMatch = /^\s{0,3}(`{3,}|~{3,})(.*)$/.exec(line);

    if (fence) {
      appendLine(line);
      if (
        fenceMatch &&
        fenceMatch[1][0] === fence.character &&
        fenceMatch[1].length >= fence.length &&
        fenceMatch[2].trim() === ""
      ) {
        fence = null;
      }
      continue;
    }

    if (fenceMatch) {
      fence = {
        character: fenceMatch[1][0] as "`" | "~",
        length: fenceMatch[1].length,
      };
      appendLine(line);
      continue;
    }

    const headingMatch = /^\s{0,3}(#{1,6})(?:[ \t]+|$)/.exec(line);
    if (headingMatch) {
      flushCurrent();
      current = {
        headingLevel: headingMatch[1].length,
        heading: line,
        bodyLines: [],
        startLine: index + 1,
      };
      continue;
    }

    appendLine(line);
  }

  flushCurrent();

  if (introLines.length > 0) {
    sections.unshift({
      headingLevel: null,
      heading: "",
      body: introLines.join(newline),
      startLine: 1,
    });
  }

  return sections;
}

export function setTaskCheckedOnLine(
  content: string,
  lineNumber: number,
  checked: boolean,
): string {
  const newline = content.includes("\r\n") ? "\r\n" : "\n";
  const lines = content.split(/\r?\n/);
  const index = lineNumber - 1;
  if (index < 0 || index >= lines.length) {
    return content;
  }

  const taskMatch =
    /^(\s*(?:>\s*)*(?:[-+*]|\d+[.)])\s+\[)([ xX])(\])/.exec(
      lines[index],
    );
  if (!taskMatch) {
    return content;
  }

  const stateIndex = taskMatch[1].length;
  const line = lines[index];
  lines[index] = `${line.slice(0, stateIndex)}${
    checked ? "x" : " "
  }${line.slice(stateIndex + 1)}`;

  return lines.join(newline);
}
