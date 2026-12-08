import { describe, expect, it } from "vitest";

import {
  setTaskCheckedOnLine,
  splitMarkdownSections,
} from "@/components/editor/markdown-interactions";

describe("Markdown preview interactions", () => {
  it("splits heading sections and keeps intro content", () => {
    const sections = splitMarkdownSections(
      "Intro\n\n# One\nBody one\n\n## Two\nBody two\n\n# Three\nBody three",
    );

    expect(sections).toEqual([
      {
        headingLevel: null,
        heading: "",
        body: "Intro\n",
        startLine: 1,
      },
      {
        headingLevel: 1,
        heading: "# One",
        body: "Body one\n",
        startLine: 3,
      },
      {
        headingLevel: 2,
        heading: "## Two",
        body: "Body two\n",
        startLine: 6,
      },
      {
        headingLevel: 1,
        heading: "# Three",
        body: "Body three",
        startLine: 9,
      },
    ]);
  });

  it("does not split headings inside fenced code blocks", () => {
    const sections = splitMarkdownSections(
      "# Real\n```md\n# Not a heading\n```\n## Child\nText",
    );

    expect(sections).toHaveLength(2);
    expect(sections[0].body).toContain("# Not a heading");
    expect(sections[1].heading).toBe("## Child");
  });

  it("updates task markers on the matching source line", () => {
    const content = "# Tasks\n\n- [ ] First\n  - [x] Nested";

    expect(setTaskCheckedOnLine(content, 3, true)).toBe(
      "# Tasks\n\n- [x] First\n  - [x] Nested",
    );
    expect(setTaskCheckedOnLine(content, 4, false)).toBe(
      "# Tasks\n\n- [ ] First\n  - [ ] Nested",
    );
  });

  it("supports ordered and quoted task items", () => {
    expect(
      setTaskCheckedOnLine("1. [ ] Ordered\n> - [ ] Quoted", 1, true),
    ).toContain("1. [x] Ordered");
    expect(
      setTaskCheckedOnLine("1. [ ] Ordered\n> - [ ] Quoted", 2, true),
    ).toContain("> - [x] Quoted");
  });

  it("leaves non-task lines unchanged", () => {
    const content = "Plain line\n- [ ] Task";
    expect(setTaskCheckedOnLine(content, 1, true)).toBe(content);
    expect(setTaskCheckedOnLine(content, 99, true)).toBe(content);
  });
});
