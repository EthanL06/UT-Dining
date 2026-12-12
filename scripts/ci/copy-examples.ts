import { readFileSync } from 'node:fs';

export const EXAMPLES_FILE = 'scripts/ci/copy-examples.json';
export const MAX_REWRITES = 50;
export const MAX_ACCEPTED = 30;
const MARKER = /<!-- copy-review (\{.*?\}) -->/;

export interface Rewrite {
  before: string;
  after: string;
  why: string;
}

export interface Accepted {
  text: string;
  why: string;
}

export interface Examples {
  rewrites: Rewrite[];
  accepted: Accepted[];
}

export const clean = (text: unknown, max = 300): string =>
  String(text)
    .replace(/[\p{Cc}`|<>]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

export const loadExamples = (file = EXAMPLES_FILE): Examples =>
  JSON.parse(readFileSync(file, 'utf8')) as Examples;

export const formatExamples = (examples: Examples) => `${JSON.stringify(examples, null, 2)}\n`;

export const examplesPrompt = ({ rewrites, accepted }: Examples) =>
  [
    "## Ethan's past edits",
    '',
    'Copy Ethan rewrote or cut. Match this taste. "(cut)" means he deleted the string.',
    '',
    ...rewrites.map(
      (entry) =>
        `- ${JSON.stringify(entry.before)} -> ${entry.after ? JSON.stringify(entry.after) : '(cut)'}: ${entry.why}`,
    ),
    '',
    'Copy Ethan approved as is. Never flag strings like these.',
    '',
    ...accepted.map((entry) => `- ${JSON.stringify(entry.text)}: ${entry.why}`),
  ].join('\n');

const key = (text: string) => text.trim().toLowerCase();

export const addRewrite = (examples: Examples, entry: Rewrite): Examples => {
  const rewrite = {
    before: clean(entry.before),
    after: clean(entry.after),
    why: clean(entry.why, 160),
  };
  if (!rewrite.before || key(rewrite.before) === key(rewrite.after)) return examples;
  const rewrites = [
    ...examples.rewrites.filter((old) => key(old.before) !== key(rewrite.before)),
    rewrite,
  ].slice(-MAX_REWRITES);
  const accepted = examples.accepted.filter((old) => key(old.text) !== key(rewrite.before));
  return { rewrites, accepted };
};

export const addAccepted = (examples: Examples, entry: Accepted): Examples => {
  const item = { text: clean(entry.text), why: clean(entry.why, 160) };
  if (!item.text) return examples;
  const accepted = [
    ...examples.accepted.filter((old) => key(old.text) !== key(item.text)),
    item,
  ].slice(-MAX_ACCEPTED);
  const rewrites = examples.rewrites.filter((old) => key(old.before) !== key(item.text));
  return { rewrites, accepted };
};

export interface Flag {
  text: string;
  rule: string;
}

export const marker = (flag: Flag) =>
  `<!-- copy-review ${JSON.stringify({ text: clean(flag.text), rule: clean(flag.rule, 120) })} -->`;

export const readMarker = (body: string): Flag | null => {
  const match = MARKER.exec(body);
  if (!match) return null;
  try {
    const value = JSON.parse(match[1]) as Partial<Flag>;
    if (typeof value.text !== 'string' || typeof value.rule !== 'string') return null;
    return { text: clean(value.text), rule: clean(value.rule, 120) };
  } catch {
    return null;
  }
};

export const isOk = (body: string) => /^\s*(ok|okay|fine|good|lgtm)[\s.!]*$/i.test(body);

export const suggestion = (body: string): string | null => {
  const match = /```suggestion[^\n]*\n([\s\S]*?)```/.exec(body);
  return match ? match[1].replace(/\n$/, '') : null;
};

export const reason = (body: string) => clean(body.replace(/```suggestion[\s\S]*?```/g, ' '), 160);

const isCopyLike = (text: string) =>
  /[A-Z]/.test(text) || (/\s/.test(text) && !text.split(' ').some((word) => /[-:/[]/.test(word)));

export const lineStrings = (code: string): string[] => {
  const found: string[] = [];
  const patterns = [
    />([^<>{}]*[A-Za-z]{2}[^<>{}]*)</g,
    /'((?:[^'\\\n]|\\.)*[A-Za-z]{2}(?:[^'\\\n]|\\.)*)'/g,
    /"((?:[^"\\\n]|\\.)*[A-Za-z]{2}(?:[^"\\\n]|\\.)*)"/g,
    /^\s*([A-Z][^<>{}=;]*[a-z][^<>{}=;]*)$/gm,
  ];
  for (const pattern of patterns) {
    for (const match of code.matchAll(pattern)) {
      const text = match[1].replace(/\s+/g, ' ').trim();
      if (isCopyLike(text)) found.push(text);
    }
  }
  return [...new Set(found)];
};

export const changedString = (
  before: string,
  after: string,
): { before: string; after: string } | null => {
  const old = lineStrings(before);
  const next = lineStrings(after);
  const removed = old.filter((text) => !next.includes(text));
  const added = next.filter((text) => !old.includes(text));
  if (removed.length !== 1 || added.length > 1) return null;
  return { before: removed[0], after: added[0] ?? '' };
};
