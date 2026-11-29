import {
  BEAST_MODE_SELECTION,
  clampBeastStageRange,
  defaultBeastStageRange,
  parseStagePracticeKey,
} from "./config";
import { CSV_LEVEL_RENAMES } from "./csvRenames";
import { stageCount } from "./levels";
import { mcqKey, isMcqLevel } from "./levelKeys";
import { bestMedal, migrateMedal, type Medal, type QuizState } from "./rounds";

const STORAGE_KEY = "learn-punjabi-progress";
const SAVE_VERSION = 5;

export interface SavedProgress {
  version: 5;
  levelMedals: Record<string, Medal>;
  audioMuted: boolean;
  questionStyle: string;
  beastStageMin?: number;
  beastStageMax?: number;
  streakCount: number;
  lastStreakDate: string | null;
}

interface SavedProgressV1 {
  version: 1;
  levelMedals: Record<string, Medal>;
  audioMuted: boolean;
  questionStyle: string;
}

interface SavedProgressV2 {
  version: 2;
  levelMedals: Record<string, Medal>;
  audioMuted: boolean;
  questionStyle: string;
  beastStageMin?: number;
  beastStageMax?: number;
}

interface SavedProgressV3 {
  version: 3;
  levelMedals: Record<string, Medal>;
  audioMuted: boolean;
  questionStyle: string;
  beastStageMin?: number;
  beastStageMax?: number;
}

interface SavedProgressV4 {
  version: 4;
  levelMedals: Record<string, Medal>;
  audioMuted: boolean;
  questionStyle: string;
  beastStageMin?: number;
  beastStageMax?: number;
}

const DEFAULT_STREAK: Pick<SavedProgress, "streakCount" | "lastStreakDate"> = {
  streakCount: 0,
  lastStreakDate: null,
};

export function pickPersistable(state: QuizState): SavedProgress {
  return {
    version: SAVE_VERSION,
    levelMedals: state.levelMedals,
    audioMuted: state.audioMuted,
    questionStyle: state.questionStyle,
    beastStageMin: state.beastStageMin,
    beastStageMax: state.beastStageMax,
    streakCount: state.streakCount,
    lastStreakDate: state.lastStreakDate,
  };
}

function migrateMedals(medals: Record<string, Medal>): Record<string, Medal> {
  const out: Record<string, Medal> = {};
  for (const [name, medal] of Object.entries(medals)) {
    out[name] = migrateMedal(medal);
  }
  return out;
}

function renameLevelMedals(medals: Record<string, Medal>): Record<string, Medal> {
  const out: Record<string, Medal> = {};
  for (const [name, medal] of Object.entries(medals)) {
    const renamed = CSV_LEVEL_RENAMES[name] ?? name;
    const migrated = migrateMedal(medal);
    out[renamed] = bestMedal(out[renamed], migrated);
  }
  return out;
}

export function pruneMedals(
  medals: Record<string, Medal>,
  csvNames: string[],
): Record<string, Medal> {
  const allowed = new Set([...csvNames, BEAST_MODE_SELECTION]);
  const pruned: Record<string, Medal> = {};
  for (const [name, medal] of Object.entries(medals)) {
    if (allowed.has(name) || parseStagePracticeKey(name) !== null) pruned[name] = medal;
  }
  return pruned;
}

/** Updaters who already cleared typed levels get the same medal on the MCQ warm-up. */
export function syncMcqMedalsFromTyped(medals: Record<string, Medal>): Record<string, Medal> {
  const out = { ...medals };
  for (const [name, medal] of Object.entries(medals)) {
    if (isMcqLevel(name)) continue;
    if (name === BEAST_MODE_SELECTION || parseStagePracticeKey(name) !== null) continue;
    const warm = mcqKey(name);
    out[warm] = bestMedal(out[warm], medal);
  }
  return out;
}

export function applySaved(
  state: QuizState,
  saved: SavedProgress,
  csvNames: string[],
): QuizState {
  const stages = stageCount(csvNames.length);
  const range = clampBeastStageRange(
    saved.beastStageMin ?? defaultBeastStageRange(stages).min,
    saved.beastStageMax ?? defaultBeastStageRange(stages).max,
    stages,
  );
  return {
    ...state,
    levelMedals: syncMcqMedalsFromTyped(pruneMedals(saved.levelMedals, csvNames)),
    audioMuted: saved.audioMuted,
    questionStyle: saved.questionStyle,
    direction: "en_to_lang",
    beastStageMin: range.min,
    beastStageMax: range.max,
    streakCount: saved.streakCount,
    lastStreakDate: saved.lastStreakDate,
  };
}

function migrateV1(raw: SavedProgressV1): SavedProgress {
  return {
    version: SAVE_VERSION,
    levelMedals: renameLevelMedals(migrateMedals(raw.levelMedals)),
    audioMuted: raw.audioMuted,
    questionStyle: raw.questionStyle,
    ...DEFAULT_STREAK,
  };
}

function migrateV2(raw: SavedProgressV2): SavedProgress {
  return {
    version: SAVE_VERSION,
    levelMedals: renameLevelMedals(migrateMedals(raw.levelMedals)),
    audioMuted: raw.audioMuted,
    questionStyle: raw.questionStyle,
    beastStageMin: raw.beastStageMin,
    beastStageMax: raw.beastStageMax,
    ...DEFAULT_STREAK,
  };
}

function migrateV3(raw: SavedProgressV3): SavedProgress {
  return {
    version: SAVE_VERSION,
    levelMedals: renameLevelMedals(raw.levelMedals),
    audioMuted: raw.audioMuted,
    questionStyle: raw.questionStyle,
    beastStageMin: raw.beastStageMin,
    beastStageMax: raw.beastStageMax,
    ...DEFAULT_STREAK,
  };
}

function migrateV4(raw: SavedProgressV4): SavedProgress {
  return {
    version: SAVE_VERSION,
    levelMedals: renameLevelMedals(raw.levelMedals),
    audioMuted: raw.audioMuted,
    questionStyle: raw.questionStyle,
    beastStageMin: raw.beastStageMin,
    beastStageMax: raw.beastStageMax,
    ...DEFAULT_STREAK,
  };
}

function parseSaved(raw: unknown): SavedProgress | null {
  if (!raw || typeof raw !== "object") return null;
  const parsed = raw as Record<string, unknown>;
  if (parsed.version === 1) {
    return migrateV1(parsed as unknown as SavedProgressV1);
  }
  if (parsed.version === 2) {
    return migrateV2(parsed as unknown as SavedProgressV2);
  }
  if (parsed.version === 3) {
    return migrateV3(parsed as unknown as SavedProgressV3);
  }
  if (parsed.version === 4) {
    return migrateV4(parsed as unknown as SavedProgressV4);
  }
  if (parsed.version !== SAVE_VERSION) return null;
  if (typeof parsed.audioMuted !== "boolean") return null;
  if (typeof parsed.questionStyle !== "string") return null;
  if (!parsed.levelMedals || typeof parsed.levelMedals !== "object") return null;
  const streakCount = typeof parsed.streakCount === "number" ? parsed.streakCount : 0;
  const lastStreakDate =
    parsed.lastStreakDate === null || typeof parsed.lastStreakDate === "string"
      ? parsed.lastStreakDate
      : null;
  return {
    ...(parsed as unknown as SavedProgress),
    streakCount,
    lastStreakDate,
  };
}

export function loadProgress(): SavedProgress | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return parseSaved(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveProgress(data: SavedProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* quota / private mode — ignore */
  }
}

export function clearProgress(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
