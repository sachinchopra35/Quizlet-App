import { describe, expect, it } from "vitest";
import { expandLevelKeys } from "../src/levelKeys";
import { rowsForStageRange } from "../src/vocab";

describe("rowsForStageRange", () => {
  const csvFiles = Array.from({ length: 15 }, (_, i) => `${i + 1}.csv`);
  const levelKeys = expandLevelKeys(csvFiles);
  const files = new Map(
    csvFiles.map((name, i) => [name, [{ en: `en-${i + 1}`, lang: `lang-${i + 1}` }]]),
  );

  it("returns rows only from selected stages, once per CSV", () => {
    const rows = rowsForStageRange(files, levelKeys, 2, 2);
    expect(rows.map((r) => r.en)).toEqual([
      "en-11",
      "en-12",
      "en-13",
      "en-14",
      "en-15",
    ]);
  });
});
