/** Map node keys: typed levels use the CSV filename; MCQ warm-ups prefix it. */
export const MCQ_PREFIX = "mcq::";

export function mcqKey(csv: string): string {
  return `${MCQ_PREFIX}${csv}`;
}

export function isMcqLevel(key: string | null | undefined): boolean {
  return Boolean(key && key.startsWith(MCQ_PREFIX));
}

export function csvForLevel(key: string): string {
  return isMcqLevel(key) ? key.slice(MCQ_PREFIX.length) : key;
}

/** Each CSV becomes an MCQ node followed by its typed node. */
export function expandLevelKeys(csvNames: string[]): string[] {
  return csvNames.flatMap((csv) => [mcqKey(csv), csv]);
}

/** Unique CSV names in order, from a list of level keys. */
export function uniqueCsvs(keys: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const key of keys) {
    const csv = csvForLevel(key);
    if (!seen.has(csv)) {
      seen.add(csv);
      out.push(csv);
    }
  }
  return out;
}
