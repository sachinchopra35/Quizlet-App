import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BEAST_MODE_SELECTION, stagePracticeKey, STYLE_TO_EN } from "../src/config";
import {
  applySaved,
  clearProgress,
  loadProgress,
  pickPersistable,
  pruneMedals,
  saveProgress,
  syncMcqMedalsFromTyped,
  type SavedProgress,
} from "../src/progress";
import { createInitialState } from "../src/rounds";
import { expandLevelKeys, mcqKey } from "../src/levelKeys";

function memoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe("progress persistence", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const sample: SavedProgress = {
    version: 5,
    levelMedals: {
      "01 Numbers.csv": { emoji: "🥇", label: "10/10" },
      [BEAST_MODE_SELECTION]: { emoji: "🥈", label: "9/10" },
      "stale.csv": { emoji: "🥉", label: "7/10" },
    },
    audioMuted: true,
    questionStyle: STYLE_TO_EN,
    beastStageMin: 2,
    beastStageMax: 5,
    streakCount: 3,
    lastStreakDate: "2026-03-10",
  };

  it("round-trips save and load", () => {
    saveProgress(sample);
    expect(loadProgress()).toEqual(sample);
  });

  it("returns null for corrupt JSON", () => {
    localStorage.setItem("learn-punjabi-progress", "{not json");
    expect(loadProgress()).toBeNull();
  });

  it("returns null for wrong version", () => {
    localStorage.setItem(
      "learn-punjabi-progress",
      JSON.stringify({ ...sample, version: 99 }),
    );
    expect(loadProgress()).toBeNull();
  });

  it("migrates version 1 saves and remaps medal emojis", () => {
    localStorage.setItem(
      "learn-punjabi-progress",
      JSON.stringify({
        version: 1,
        levelMedals: {
          "01 Numbers.csv": { emoji: "🏅", label: "10/10" },
          [BEAST_MODE_SELECTION]: { emoji: "🥇", label: "9/10" },
        },
        audioMuted: true,
        questionStyle: STYLE_TO_EN,
      }),
    );
    expect(loadProgress()).toEqual({
      version: 5,
      levelMedals: {
        "01 Numbers.csv": { emoji: "🥇", label: "10/10" },
        [BEAST_MODE_SELECTION]: { emoji: "🥈", label: "9/10" },
      },
      audioMuted: true,
      questionStyle: STYLE_TO_EN,
      streakCount: 0,
      lastStreakDate: null,
    });
  });

  it("migrates version 3 saves and renames level keys", () => {
    localStorage.setItem(
      "learn-punjabi-progress",
      JSON.stringify({
        version: 3,
        levelMedals: {
          "03 To Be.csv": { emoji: "🥇", label: "10/10" },
          "78 Know and Don't Know.csv": { emoji: "🥈", label: "9/10" },
        },
        audioMuted: false,
        questionStyle: STYLE_TO_EN,
      }),
    );
    expect(loadProgress()).toEqual({
      version: 5,
      levelMedals: {
        "05 To Be.csv": { emoji: "🥇", label: "10/10" },
        "80 Know and Don't Know.csv": { emoji: "🥈", label: "9/10" },
      },
      audioMuted: false,
      questionStyle: STYLE_TO_EN,
      streakCount: 0,
      lastStreakDate: null,
    });
  });

  it("migrates version 2 saves and remaps medal emojis", () => {
    localStorage.setItem(
      "learn-punjabi-progress",
      JSON.stringify({
        version: 2,
        levelMedals: {
          "01 Numbers.csv": { emoji: "🏅", label: "10/10" },
          [BEAST_MODE_SELECTION]: { emoji: "🥇", label: "9/10" },
        },
        audioMuted: true,
        questionStyle: STYLE_TO_EN,
        beastStageMin: 2,
        beastStageMax: 5,
      }),
    );
    expect(loadProgress()).toEqual({
      version: 5,
      levelMedals: {
        "01 Numbers.csv": { emoji: "🥇", label: "10/10" },
        [BEAST_MODE_SELECTION]: { emoji: "🥈", label: "9/10" },
      },
      audioMuted: true,
      questionStyle: STYLE_TO_EN,
      beastStageMin: 2,
      beastStageMax: 5,
      streakCount: 0,
      lastStreakDate: null,
    });
  });

  it("migrates version 4 saves and adds streak fields", () => {
    localStorage.setItem(
      "learn-punjabi-progress",
      JSON.stringify({
        version: 4,
        levelMedals: { "01 Numbers.csv": { emoji: "🥇", label: "10/10" } },
        audioMuted: false,
        questionStyle: STYLE_TO_EN,
      }),
    );
    expect(loadProgress()).toEqual({
      version: 5,
      levelMedals: { "01 Numbers.csv": { emoji: "🥇", label: "10/10" } },
      audioMuted: false,
      questionStyle: STYLE_TO_EN,
      streakCount: 0,
      lastStreakDate: null,
    });
  });

  it("pruneMedals drops unknown CSV keys but keeps beast mode", () => {
    const pruned = pruneMedals(sample.levelMedals, ["01 Numbers.csv"]);
    expect(pruned).toEqual({
      "01 Numbers.csv": { emoji: "🥇", label: "10/10" },
      [BEAST_MODE_SELECTION]: { emoji: "🥈", label: "9/10" },
    });
  });

  it("syncMcqMedalsFromTyped copies typed medals onto the warm-up level", () => {
    const medals = { "01 Numbers.csv": { emoji: "🥇", label: "9/10" } };
    const synced = syncMcqMedalsFromTyped(medals);
    expect(synced["01 Numbers.csv"]).toEqual({ emoji: "🥇", label: "9/10" });
    expect(synced[mcqKey("01 Numbers.csv")]).toEqual({ emoji: "🥇", label: "9/10" });
  });

  it("applySaved syncs MCQ medals from typed progress", () => {
    const csvNames = expandLevelKeys(["01 Numbers.csv"]);
    const base = createInitialState();
    const next = applySaved(
      { ...base, csvNames },
      {
        version: 5,
        levelMedals: { "01 Numbers.csv": { emoji: "🥉", label: "7/10" } },
        audioMuted: false,
        questionStyle: STYLE_TO_EN,
        streakCount: 0,
        lastStreakDate: null,
      },
      csvNames,
    );
    expect(next.levelMedals[mcqKey("01 Numbers.csv")]).toEqual({ emoji: "🥉", label: "7/10" });
  });

  it("pruneMedals keeps stage practice keys", () => {
    const medals = {
      ...sample.levelMedals,
      [stagePracticeKey(2)]: { emoji: "🥈", label: "9/10" },
    };
    const pruned = pruneMedals(medals, ["01 Numbers.csv"]);
    expect(pruned[stagePracticeKey(2)]).toEqual({ emoji: "🥈", label: "9/10" });
  });

  it("applySaved ignores the old question style (direction is fixed per level type)", () => {
    const csvNames = expandLevelKeys(Array.from({ length: 87 }, (_, i) => `${i}.csv`));
    const base = createInitialState();
    const next = applySaved({ ...base, csvNames }, sample, csvNames);
    expect(next.audioMuted).toBe(true);
    expect(next.questionStyle).toBe(STYLE_TO_EN);
    expect(next.direction).toBe("en_to_lang");
    expect(next.levelMedals["stale.csv"]).toBeUndefined();
    expect(next.beastStageMin).toBe(2);
    expect(next.beastStageMax).toBe(5);
  });

  it("applySaved defaults beast range for migrated v1 saves", () => {
    const base = createInitialState();
    const keys = expandLevelKeys(Array.from({ length: 87 }, (_, i) => `${i}.csv`));
    const next = applySaved(
      { ...base, csvNames: keys },
      {
        version: 5,
        levelMedals: {},
        audioMuted: false,
        questionStyle: STYLE_TO_EN,
        streakCount: 0,
        lastStreakDate: null,
      },
      keys,
    );
    expect(next.beastStageMin).toBe(1);
    expect(next.beastStageMax).toBe(9);
  });

  it("pickPersistable extracts persisted fields only", () => {
    const state = {
      ...createInitialState(),
      levelMedals: { "01 Numbers.csv": { emoji: "🥈", label: "9/10" } },
      audioMuted: true,
      questionStyle: STYLE_TO_EN,
      screen: "quiz" as const,
    };
    expect(pickPersistable(state)).toEqual({
      version: 5,
      levelMedals: state.levelMedals,
      audioMuted: true,
      questionStyle: STYLE_TO_EN,
      beastStageMin: 1,
      beastStageMax: 1,
      streakCount: 0,
      lastStreakDate: null,
    });
  });

  it("clearProgress removes saved data", () => {
    saveProgress(sample);
    clearProgress();
    expect(loadProgress()).toBeNull();
    saveProgress({ ...sample, levelMedals: {} });
    expect(loadProgress()?.levelMedals).toEqual({});
  });
});
