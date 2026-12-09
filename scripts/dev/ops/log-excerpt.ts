export const CI_LOGS_BRANCH = 'assets/ci-logs';

export const cleanLog = (text: string): string[] =>
  text
    .split('\n')
    .map((line) => line.replace(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z ?/, '').trimEnd())
    .filter((line) => line && !line.startsWith('##[group]') && !line.startsWith('##[endgroup]'));

export const logTail = (text: string, lines = 40): string => {
  const clean = cleanLog(text);
  const errorAt = clean.findIndex((line) => line.startsWith('##[error]'));
  const end = errorAt >= 0 ? Math.min(clean.length, errorAt + 5) : clean.length;
  return clean.slice(Math.max(0, end - lines), end).join('\n');
};

export const logExcerpt = (text: string, before = 150, last = 40): string => {
  const clean = cleanLog(text);
  const errors = clean.flatMap((line, index) => (line.startsWith('##[error]') ? [index] : []));
  const keep = new Set<number>();
  const first = errors[0];
  if (first !== undefined) {
    for (let i = Math.max(0, first - before); i <= Math.min(clean.length - 1, first + 5); i++)
      keep.add(i);
  }
  for (const index of errors) keep.add(index);
  for (let i = Math.max(0, clean.length - last); i < clean.length; i++) keep.add(i);
  const out: string[] = [];
  let previous = -1;
  for (const index of [...keep].sort((a, b) => a - b)) {
    if (previous >= 0 && index > previous + 1) out.push(`… ${index - previous - 1} lines …`);
    out.push(clean[index] ?? '');
    previous = index;
  }
  if (first !== undefined && first > before) out.unshift(`… ${first - before} lines …`);
  return out.join('\n');
};

export interface SavedRun {
  id: number;
  workflow: string;
  branch: string;
  sha: string;
  prs: number[];
  conclusion: string;
  url: string;
  createdAt: string;
  jobs: { id: number; name: string; conclusion: string; failedStep: string | null }[];
}

export const pruneRuns = (runs: SavedRun[], now: Date, days = 14, max = 300): SavedRun[] => {
  const cutoff = now.getTime() - days * 86_400_000;
  return runs
    .filter((run) => Date.parse(run.createdAt) >= cutoff)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, max);
};
