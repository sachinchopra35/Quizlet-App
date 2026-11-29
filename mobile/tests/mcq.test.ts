import { describe, expect, it } from "vitest";
import {
  csvForLevel,
  expandLevelKeys,
  isMcqLevel,
  mcqKey,
  uniqueCsvs,
} from "../src/levelKeys";
import { levelLabel } from "../src/levelLabels";
import { levelEmoji } from "../src/levels";
import {
  buildMcqChoices,
  completeRoundNaturally,
  createInitialState,
  currentRowIndex,
  processMcqAnswer,
  startRound,
  type QuizState,
} from "../src/rounds";

describe("level keys", () => {
  it("puts an MCQ node before each typed node", () => {
    expect(expandLevelKeys(["01 Numbers.csv", "02 Numbers.csv"])).toEqual([
      "mcq::01 Numbers.csv",
      "01 Numbers.csv",
      "mcq::02 Numbers.csv",
      "02 Numbers.csv",
    ]);
  });

  it("maps both node types back to the same CSV", () => {
    expect(csvForLevel(mcqKey("05 To Be.csv"))).toBe("05 To Be.csv");
    expect(csvForLevel("05 To Be.csv")).toBe("05 To Be.csv");
    expect(isMcqLevel(mcqKey("05 To Be.csv"))).toBe(true);
    expect(isMcqLevel("05 To Be.csv")).toBe(false);
    expect(uniqueCsvs(expandLevelKeys(["a.csv", "b.csv"]))).toEqual(["a.csv", "b.csv"]);
  });

  it("shares label and emoji with the typed level", () => {
    expect(levelLabel(mcqKey("01 Numbers.csv"))).toBe(levelLabel("01 Numbers.csv"));
    expect(levelEmoji(mcqKey("01 Numbers.csv"))).toBe(levelEmoji("01 Numbers.csv"));
  });
});

describe("buildMcqChoices", () => {
  it("returns the answer plus two distinct wrong options", () => {
    for (let i = 0; i < 50; i++) {
      const choices = buildMcqChoices("I am", ["You are", "He is", "We are"]);
      expect(choices).toHaveLength(3);
      expect(choices).toContain("I am");
      expect(new Set(choices).size).toBe(3);
    }
  });

  it("skips options that read the same as the answer", () => {
    const choices = buildMcqChoices("I am.", ["i am", "I AM!", "You are"], ["He is"]);
    expect(choices.sort()).toEqual(["He is", "I am.", "You are"]);
  });

  it("tops up from the fallback pool when the level is too small", () => {
    const choices = buildMcqChoices("one", ["two"], ["three"]);
    expect(choices.sort()).toEqual(["one", "three", "two"]);
  });
});

function mcqRound(): QuizState {
  const rows = [
    { en: "one", lang: "ik" },
    { en: "two", lang: "do" },
    { en: "three", lang: "tin" },
    { en: "four", lang: "char" },
  ];
  const base = { ...createInitialState(), selectedCsv: mcqKey("01 Numbers.csv") };
  return startRound(base, rows, "lang_to_en", { fallbackAnswers: [] });
}

function pick(state: QuizState, correct: boolean): QuizState {
  const idx = currentRowIndex(state)!;
  const answer = state.vocabRows[idx]!.en;
  const choices = state.mcqChoices[idx]!;
  const i = choices.findIndex((c) => (c === answer) === correct);
  return processMcqAnswer(state, i);
}

describe("MCQ rounds", () => {
  it("builds stable choices for every card at round start", () => {
    const state = mcqRound();
    expect(state.mcqMode).toBe(true);
    state.vocabRows.forEach((row, i) => {
      expect(state.mcqChoices[i]).toContain(row.en);
      expect(state.mcqChoices[i]).toHaveLength(3);
    });
    const after = pick(state, false);
    expect(after.mcqChoices).toBe(state.mcqChoices);
  });

  it("requeues a wrong pick and counts it against the first try", () => {
    let state = mcqRound();
    const first = currentRowIndex(state)!;
    state = pick(state, false);
    expect(state.queue[state.queue.length - 1]).toBe(first);
    expect(state.firstAttemptOk[first]).toBe(false);
    expect(state.lastFeedback?.[0]).toBe("wrong");
  });

  it("awards a medal on the MCQ level key", () => {
    let state = pick(mcqRound(), false);
    while (state.queue.length) state = pick(state, true);
    const done = completeRoundNaturally(state);
    expect(done.levelMedals[mcqKey("01 Numbers.csv")]).toEqual({ emoji: "🥈", label: "3/4" });
    expect(done.levelMedals["01 Numbers.csv"]).toBeUndefined();
  });

  it("typed rounds have no MCQ choices", () => {
    const state = startRound(createInitialState(), [{ en: "one", lang: "ik" }], "en_to_lang");
    expect(state.mcqMode).toBe(false);
    expect(state.mcqChoices).toEqual({});
  });
});
