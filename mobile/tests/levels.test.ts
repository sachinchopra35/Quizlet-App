import { describe, expect, it } from "vitest";
import {
  parseStagePracticeKey,
  stagePracticeKey,
} from "../src/config";
import {
  clampBeastStageRange,
  defaultBeastStageRange,
} from "../src/config";
import {
  courseGoldProgress,
  courseProgressTier,
  DEFAULT_LEVEL_EMOJI,
  levelEmoji,
  levelLandmark,
  levelOffset,
  levelTrophySlot,
  medalTier,
  PERFECT_MEDAL,
  roundProgress,
  roundProgressTier,
  stageClass,
  stageCount,
  stageDividerLabel,
  STAGE_SIZE,
  stageLevelNames,
  stageMastered,
  stageNumber,
  stagePaletteIndex,
} from "../src/levels";
import { expandLevelKeys, isMcqLevel } from "../src/levelKeys";
import {
  createInitialState,
  processAnswer,
  startRound,
  type QuizState,
} from "../src/rounds";
import type { VocabRow } from "../src/vocab";

describe("levelEmoji", () => {
  it("matches topic keywords", () => {
    expect(levelEmoji("01 Numbers.csv")).toBe("🔢");
    expect(levelEmoji("72 Gym and Exercise.csv")).toBe("💪");
    expect(levelEmoji("64 Nature - Landscape.csv")).toBe("🌳");
    expect(levelEmoji("86 Learning.csv")).toBe("📚");
  });

  it("prefers the more specific living room over room", () => {
    expect(levelEmoji("30 In My Living Room - Present.csv")).toBe("🛋️");
    expect(levelEmoji("28 In My Room - Present.csv")).toBe("🛏️");
  });

  it("falls back to a star", () => {
    expect(levelEmoji("60 Mere Kol.csv")).toBe(DEFAULT_LEVEL_EMOJI);
  });

  it("matches early beginner list topics", () => {
    expect(levelEmoji("04 Possessives - My.csv")).toBe("🤲");
    expect(levelEmoji("07 Fruits and Vegetables.csv")).toBe("🥕");
    expect(levelEmoji("11 Continuous Present 01.csv")).toBe("⏳");
    expect(levelEmoji("13 Animals.csv")).toBe("🐾");
    expect(levelEmoji("15 Family.csv")).toBe("👪");
  });

  it("uses hand-picked emojis for selected levels", () => {
    expect(levelEmoji("05 To Be.csv")).toBe("🐝");
    expect(levelEmoji("18 Quick Replies.csv")).toBe("💥");
    expect(levelEmoji("24 With and To.csv")).toBe("🧑‍🤝‍🧑");
    expect(levelEmoji("27 Wants and Needs.csv")).toBe("🙏");
    expect(levelEmoji("48 Ke - And Then.csv")).toBe("👉");
    expect(levelEmoji("49 People at Home - Mixed.csv")).toBe("🏡");
    expect(levelEmoji("50 Out and About - Mixed.csv")).toBe("🚶");
    expect(levelEmoji("51 Checking On People - Mixed.csv")).toBe("👍");
    expect(levelEmoji("52 Plans and Next - Mixed 01.csv")).toBe("👨🏽‍🏫");
    expect(levelEmoji("53 Plans and Next - Mixed 02.csv")).toBe("🧑‍🏫");
    expect(levelEmoji("54 Plans and Next - Mixed 03.csv")).toBe("👩‍🏫");
    expect(levelEmoji("56 Can and Can't.csv")).toBe("🥺");
    expect(levelEmoji("57 Already and Not Yet.csv")).toBe("😏");
    expect(levelEmoji("58 At the Door.csv")).toBe("👨‍🔧");
    expect(levelEmoji("61 How and Which.csv")).toBe("🤷‍♂️");
    expect(levelEmoji("62 Agar - If.csv")).toBe("🤷‍♂️");
    expect(levelEmoji("63 Wants - Chahna.csv")).toBe("🙏");
    expect(levelEmoji("91 Vocab - Describing People.csv")).toBe("👨🏽‍🦲");
    expect(levelEmoji("92 Vocab - Around Town.csv")).toBe("🚕");
    expect(levelEmoji("93 Vocab - How You Do It.csv")).toBe("🏷️");
    expect(levelEmoji("94 Vocab - Things That Happen.csv")).toBe("🥛");
    expect(levelEmoji("96 Vocab - Describing People 2.csv")).toBe("👨🏽‍🦲");
    expect(levelEmoji("97 Vocab - Around Town 2.csv")).toBe("🚕");
    expect(levelEmoji("98 Vocab - How You Do It 2.csv")).toBe("🏷️");
    expect(levelEmoji("99 Vocab - Things That Happen 2.csv")).toBe("🥛");
    expect(levelEmoji("100 Story - Morning 01.csv")).toBe("📖");
    expect(levelEmoji("101 Story - Morning 02.csv")).toBe("📖");
    expect(levelEmoji("102 Story - Lunch 01.csv")).toBe("🐒");
    expect(levelEmoji("103 Story - Lunch 02.csv")).toBe("🐒");
    expect(levelEmoji("104 Story - Evening 01.csv")).toBe("🌅");
    expect(levelEmoji("105 Story - Evening 02.csv")).toBe("🌅");
    expect(levelEmoji("106 Lots of Verbs 1.csv")).toBe("✅");
    expect(levelEmoji("109 Lots of Verbs 4.csv")).toBe("✅");
    expect(levelEmoji("113 Lots of Verbs 8.csv")).toBe("✅");
    expect(levelEmoji("114 Lots of Nouns 1.csv")).toBe("📦");
    expect(levelEmoji("121 Lots of Nouns 8.csv")).toBe("📦");
    expect(levelEmoji("122 Lots of Adjectives 1.csv")).toBe("✨");
    expect(levelEmoji("129 Lots of Adjectives 8.csv")).toBe("✨");
  });
});

describe("medalTier", () => {
  it("maps each medal to a colour tier", () => {
    expect(medalTier("🏅")).toBe("gold");
    expect(medalTier("🥇")).toBe("gold");
    expect(medalTier("🥈")).toBe("silver");
    expect(medalTier("🥉")).toBe("bronze");
  });

  it("defaults to blue when the level has no medal", () => {
    expect(medalTier(undefined)).toBe("blue");
    expect(medalTier(null)).toBe("blue");
  });
});

describe("levelOffset", () => {
  it("follows a sine wave with 12-level wavelength and 118px amplitude", () => {
    expect(levelOffset(0)).toBe(0);
    expect(levelOffset(3)).toBe(118);
    expect(levelOffset(9)).toBe(-118);
    expect(levelOffset(12)).toBe(levelOffset(0));
    expect(levelOffset(1)).toBe(59);
    expect(levelOffset(2)).toBe(102);
  });
});

describe("levelLandmark", () => {
  it("places a landmark on the left at the rightmost curve peak", () => {
    expect(levelLandmark(3)).toEqual({ emoji: "🌳", side: "left" });
    expect(levelLandmark(15)).toEqual({ emoji: "🌲", side: "left" });
  });

  it("places a landmark on the right at the leftmost curve peak", () => {
    expect(levelLandmark(9)).toEqual({ emoji: "🏔️", side: "right" });
    expect(levelLandmark(21)).toEqual({ emoji: "🦚", side: "right" });
  });

  it("returns null between curve peaks", () => {
    expect(levelLandmark(5)).toBeNull();
    expect(levelLandmark(0)).toBeNull();
  });

  it("skips stage divider rows", () => {
    expect(levelLandmark(30)).toBeNull();
    expect(levelLandmark(60)).toBeNull();
  });

  it("is deterministic for the same index", () => {
    expect(levelLandmark(3)).toEqual(levelLandmark(3));
    expect(levelLandmark(9)).toEqual(levelLandmark(9));
  });
});

describe("levelTrophySlot", () => {
  const levelCount = 87;

  it("places one trophy per stage at the lowest landmark in that stage", () => {
    expect(levelTrophySlot(3, levelCount)).toBeNull();
    expect(levelTrophySlot(9, levelCount)).toBeNull();
    expect(levelTrophySlot(15, levelCount)).toEqual({ side: "left" });
    expect(levelTrophySlot(21, levelCount)).toBeNull();
    expect(levelTrophySlot(33, levelCount)).toBeNull();
    expect(levelTrophySlot(39, levelCount)).toEqual({ side: "left" });
  });

  it("returns exactly one trophy slot per stage", () => {
    const stageCount = Math.ceil(levelCount / STAGE_SIZE);
    for (let stage = 1; stage <= stageCount; stage++) {
      const start = (stage - 1) * STAGE_SIZE;
      const end = Math.min(start + STAGE_SIZE, levelCount);
      let trophies = 0;
      for (let i = start; i < end; i++) {
        if (levelTrophySlot(i, levelCount)) trophies++;
      }
      expect(trophies).toBe(1);
    }
  });
});

describe("courseGoldProgress", () => {
  const levels = ["01 Numbers.csv", "03 Colours.csv", "05 To Be.csv"];

  it("is zero when no levels have a perfect medal", () => {
    expect(courseGoldProgress(levels, {})).toBe(0);
    expect(
      courseGoldProgress(levels, {
        "01 Numbers.csv": { emoji: "🥇", label: "9/10" },
      }),
    ).toBe(0);
  });

  it("counts only perfect medals", () => {
    expect(
      courseGoldProgress(levels, {
        "01 Numbers.csv": { emoji: PERFECT_MEDAL, label: "10/10" },
        "03 Colours.csv": { emoji: "🥈", label: "9/10" },
      }),
    ).toBeCloseTo(1 / 3);
    expect(
      courseGoldProgress(levels, {
        "01 Numbers.csv": { emoji: PERFECT_MEDAL, label: "10/10" },
        "03 Colours.csv": { emoji: PERFECT_MEDAL, label: "8/8" },
        "05 To Be.csv": { emoji: PERFECT_MEDAL, label: "10/10" },
      }),
    ).toBe(1);
  });
});

describe("courseProgressTier", () => {
  it("steps through medal colours at 70/80/90 percent", () => {
    expect(courseProgressTier(0)).toBe("green");
    expect(courseProgressTier(0.69)).toBe("green");
    expect(courseProgressTier(0.7)).toBe("bronze");
    expect(courseProgressTier(0.79)).toBe("bronze");
    expect(courseProgressTier(0.8)).toBe("silver");
    expect(courseProgressTier(0.89)).toBe("silver");
    expect(courseProgressTier(0.9)).toBe("gold");
    expect(courseProgressTier(0.94)).toBe("gold");
    expect(courseProgressTier(0.95)).toBe("gold");
    expect(courseProgressTier(1)).toBe("gold");
  });
});

describe("stage helpers", () => {
  it("groups levels into stages of twenty (10 MCQ + 10 typed)", () => {
    expect(stageNumber(0)).toBe(1);
    expect(stageNumber(19)).toBe(1);
    expect(stageNumber(20)).toBe(2);
    expect(stageNumber(119)).toBe(6);
  });

  it("uses classic palette for early stages then muted colours", () => {
    expect(stagePaletteIndex(0)).toBe(0);
    expect(stagePaletteIndex(119)).toBe(5);
    expect(stagePaletteIndex(120)).toBe(6);
    expect(stageClass(120)).toBe("stage-6");
    expect(stagePaletteIndex(140)).toBe(7);
    expect(stageClass(160)).toBe("stage-8");
    expect(stagePaletteIndex(200)).toBe(6);
  });

  it("labels stage dividers", () => {
    expect(stageDividerLabel(1)).toBe("Stage 1: Getting Started");
    expect(stageDividerLabel(2)).toBe("Stage 2: Household Punjabi");
    expect(stageDividerLabel(3)).toBe("Stage 3: Describing things");
    expect(stageDividerLabel(8)).toBe("Stage 8: Complex Phrases");
    expect(stageDividerLabel(9)).toBe("Stage 9: Advanced Grammar");
    expect(stageDividerLabel(10)).toBe("Stage 10: More Vocab");
    expect(stageDividerLabel(13)).toBe("Stage 13: Even More Words");
    expect(stageDividerLabel(14)).toBe("Stage 14");
  });

  it("counts stages for a course length", () => {
    expect(stageCount(0)).toBe(1);
    expect(stageCount(20)).toBe(1);
    expect(stageCount(21)).toBe(2);
    expect(stageCount(258)).toBe(13);
  });

  it("clamps beast stage ranges", () => {
    expect(clampBeastStageRange(3, 6, 9)).toEqual({ min: 3, max: 6 });
    expect(clampBeastStageRange(8, 3, 9)).toEqual({ min: 8, max: 8 });
    expect(defaultBeastStageRange(9)).toEqual({ min: 1, max: 9 });
  });
});

describe("stageLevelNames", () => {
  const names = Array.from({ length: 47 }, (_, i) => `${String(i + 1).padStart(2, "0")}.csv`);

  it("returns twenty levels for a full stage", () => {
    expect(stageLevelNames(names, 1)).toEqual(names.slice(0, 20));
    expect(stageLevelNames(names, 2)).toEqual(names.slice(20, 40));
  });

  it("handles a short final stage", () => {
    expect(stageLevelNames(names, 3)).toEqual(names.slice(40));
    expect(stageLevelNames(names, 3)).toHaveLength(7);
  });
});

describe("stageMastered", () => {
  const names = expandLevelKeys(Array.from({ length: 12 }, (_, i) => `level-${i + 1}.csv`));

  it("is false when any level lacks a perfect medal", () => {
    const medals = Object.fromEntries(
      names.slice(0, 20).map((name, i) => [
        name,
        { emoji: i < 19 ? PERFECT_MEDAL : "🥈", label: i < 19 ? "10/10" : "9/10" },
      ]),
    );
    expect(stageMastered(names, medals, 1)).toBe(false);
  });

  it("needs the MCQ levels too, not just typed ones", () => {
    const medals = Object.fromEntries(
      names
        .slice(0, 20)
        .filter((name) => !isMcqLevel(name))
        .map((name) => [name, { emoji: PERFECT_MEDAL, label: "10/10" }]),
    );
    expect(stageMastered(names, medals, 1)).toBe(false);
  });

  it("is true when every level in the stage is perfect", () => {
    const medals = Object.fromEntries(
      names.slice(0, 20).map((name) => [name, { emoji: PERFECT_MEDAL, label: "10/10" }]),
    );
    expect(stageMastered(names, medals, 1)).toBe(true);
  });
});

describe("stagePracticeKey", () => {
  it("round-trips through parseStagePracticeKey", () => {
    expect(stagePracticeKey(3)).toBe("__stage_practice_3__");
    expect(parseStagePracticeKey("__stage_practice_3__")).toBe(3);
    expect(parseStagePracticeKey("01 Numbers.csv")).toBeNull();
  });
});

describe("roundProgress", () => {
  const rows: VocabRow[] = [
    { en: "one", lang: "ik" },
    { en: "two", lang: "do" },
  ];

  function newRound(): QuizState {
    return startRound(createInitialState(), rows, "en_to_lang");
  }

  it("is zero before any card is cleared", () => {
    expect(roundProgress(newRound())).toBe(0);
    expect(roundProgress(createInitialState())).toBe(0);
  });

  it("advances only when a card leaves the queue", () => {
    const state = newRound();
    const wrong = processAnswer(state, "definitely wrong");
    expect(wrong.queue.length).toBe(2);
    expect(roundProgress(wrong)).toBe(0);

    const idx = state.queue[0]!;
    const right = processAnswer(state, rows[idx]!.lang);
    expect(roundProgress(right)).toBe(0.5);
  });

  it("reaches one when the queue is empty", () => {
    let state = newRound();
    while (state.queue.length) {
      const idx = state.queue[0]!;
      state = processAnswer(state, rows[idx]!.lang);
    }
    expect(roundProgress(state)).toBe(1);
  });
});

describe("roundProgressTier", () => {
  it("maps first-try wrong count to medal colours", () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ en: `e${i}`, lang: `p${i}` }));
    const base = startRound(createInitialState(), rows, "en_to_lang");

    const withWrong = (wrong: number, complete: boolean) => {
      const firstAttemptOk = Object.fromEntries(
        rows.map((_, i) => [i, i < rows.length - wrong]),
      );
      return { ...base, firstAttemptOk, queue: complete ? [] : base.queue };
    };

    expect(roundProgressTier(withWrong(0, false))).toBe("green");
    expect(roundProgressTier(withWrong(1, false))).toBe("silver");
    expect(roundProgressTier(withWrong(2, false))).toBe("bronze");
    expect(roundProgressTier(withWrong(0, true))).toBe("gold");
    expect(roundProgressTier(withWrong(1, true))).toBe("silver");
    expect(roundProgressTier(withWrong(3, true))).toBe("bronze");
  });
});
