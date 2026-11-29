// Measure the rendered source text without altering its DOM or inline emphasis.
// Superscript editorial note markers are not spoken and must not consume offsets.
export function measureReadingLines(target) {
  const doc = target.ownerDocument;
  const walker = doc.createTreeWalker(target, 4);
  const range = doc.createRange();
  const lines = [];
  const base = target.getBoundingClientRect();
  let offset = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement?.closest('.peridot-ai-note-marker,[data-narration-ignore]')) continue;
    for (let i = 0; i < node.length; i++, offset++) {
      range.setStart(node, i); range.setEnd(node, i + 1);
      const rect = range.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const top = rect.top - base.top, bottom = rect.bottom - base.top;
      const left = rect.left - base.left, right = rect.right - base.left;
      let line = lines.at(-1);
      // Inline emphasis may slightly vary glyph bounds on the same baseline.
      if (!line || Math.min(bottom, line.bottom) - Math.max(top, line.top) < Math.min(bottom-top, line.bottom-line.top) * .5) {
        line = { start: offset, end: offset + 1, top, bottom, left, right };
        lines.push(line);
      } else {
        line.end = offset + 1; line.top = Math.min(line.top, top); line.bottom = Math.max(line.bottom, bottom);
        line.left = Math.min(line.left, left); line.right = Math.max(line.right, right);
      }
    }
  }
  return lines;
}
export function readingLineAt(lines, offset) {
  if (!lines.length) return null;
  // Unrendered whitespace and the spoken speaker-label punctuation resolve
  // to the closest preceding visible line rather than an invented line.
  return lines.find(line => offset < line.end) ?? lines.at(-1);
}

// Map the measured line offsets back to source DOM ranges without rewriting text.
export function readingLineRanges(target, line) {
  const doc = target.ownerDocument, walker = doc.createTreeWalker(target, 4);
  const ranges = [];
  let offset = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement?.closest('.peridot-ai-note-marker,[data-narration-ignore]')) continue;
    const start = Math.max(0, line.start - offset);
    const end = Math.min(node.length, line.end - offset);
    if (end > start) {
      const range = doc.createRange();
      range.setStart(node, start); range.setEnd(node, end); ranges.push(range);
    }
    offset += node.length;
    if (offset >= line.end) break;
  }
  return ranges;
}
