export const bunMarkdownEnable =
  typeof Bun !== 'undefined' &&
  typeof (Bun as unknown as { markdown?: { ansi?: unknown } }).markdown?.ansi === 'function';
