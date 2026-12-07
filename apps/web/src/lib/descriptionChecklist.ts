/** One line in a task description: a checkable bullet or free-form notes. */
export type DescriptionLine =
  | { kind: "item"; checked: boolean; text: string }
  | { kind: "text"; text: string };

const ITEM_RE = /^\s*[-*•]\s*\[([ xX])\]\s*(.*)$/;
/** Plain bullets (`- Task` or `-Task`) become unchecked checklist items. */
const BULLET_RE = /^\s*[-*•]\s*(.*)$/;

/** Split a description into checklist items and plain text lines (order kept). */
export function parseDescription(raw: string | null | undefined): DescriptionLine[] {
  const source = raw ?? "";
  if (!source.trim()) return [];
  return source.split(/\r?\n/).map((line) => {
    const item = ITEM_RE.exec(line);
    if (item) {
      return { kind: "item" as const, checked: item[1].toLowerCase() === "x", text: item[2] ?? "" };
    }
    const bullet = BULLET_RE.exec(line);
    if (bullet) {
      return { kind: "item" as const, checked: false, text: bullet[1] ?? "" };
    }
    return { kind: "text" as const, text: line };
  });
}

/** Turn lines back into a description string for storage. */
export function serializeDescription(lines: DescriptionLine[]): string {
  return lines
    .map((line) => {
      if (line.kind === "item") return `- [${line.checked ? "x" : " "}] ${line.text}`;
      return line.text;
    })
    .join("\n")
    .replace(/\n+$/, "");
}

export function descriptionItems(raw: string | null | undefined): Extract<DescriptionLine, { kind: "item" }>[] {
  return parseDescription(raw).filter((line): line is Extract<DescriptionLine, { kind: "item" }> => line.kind === "item");
}

export function descriptionNotes(raw: string | null | undefined): string {
  return parseDescription(raw)
    .filter((line): line is Extract<DescriptionLine, { kind: "text" }> => line.kind === "text")
    .map((line) => line.text)
    .join("\n")
    .replace(/^\n+|\n+$/g, "");
}

/** Toggle the Nth checklist item (ignores text lines when counting). */
export function toggleDescriptionItem(raw: string | null | undefined, itemIndex: number): string {
  const lines = parseDescription(raw);
  let seen = -1;
  const next = lines.map((line) => {
    if (line.kind !== "item") return line;
    seen += 1;
    if (seen !== itemIndex) return line;
    return { ...line, checked: !line.checked };
  });
  return serializeDescription(next);
}

export function setDescriptionItems(
  raw: string | null | undefined,
  items: { checked: boolean; text: string }[],
  notes?: string,
): string {
  const noteLines = (notes ?? descriptionNotes(raw)).split(/\r?\n/);
  const lines: DescriptionLine[] = [
    ...items.map((item) => ({ kind: "item" as const, checked: item.checked, text: item.text })),
    ...(noteLines.length === 1 && noteLines[0] === "" ? [] : noteLines.map((text) => ({ kind: "text" as const, text }))),
  ];
  return serializeDescription(lines);
}
