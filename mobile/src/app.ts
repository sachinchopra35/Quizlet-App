import {
  BEAST_MODE_SELECTION,
  clampBeastStageRange,
  defaultBeastStageRange,
  parseStagePracticeKey,
  ROUND_COMPLETE_HOLD_MS,
  STAGE_PRACTICE_SIZE,
} from "./config";
import { stageCount, stageLevelNames } from "./levels";
import {
  ensureAudioUnlock,
  playButtonClick,
  playChime,
  playConfetti,
  stopSpeech,
  speakText,
  speakWrongThenQuestion,
} from "./audio";
import {
  bindMapEvents,
  mapHtml,
  type CompletionSummary,
  type MapViewModel,
  levelQuizParts,
} from "./mapView";
import { isStoryLevel } from "./storyLevels";
import { csvForLevel, expandLevelKeys, isMcqLevel, uniqueCsvs } from "./levelKeys";
import { bindQuizEvents, finishingPrompt, promptFor, quizHtml, syncQuizProgressBar, type QuizPrompt } from "./quizView";
import { roundProgress } from "./levels";
import {
  applySaved,
  clearProgress,
  loadProgress,
  pickPersistable,
  pruneMedals,
  saveProgress,
} from "./progress";
import { bindCheatSheetEvents, cheatSheetPageHtml } from "./cheatSheet";
import { type FooterTipKind, type FooterTipState } from "./courseFooterTips";
import { dismissLandmarkBubbleIfAny } from "./landmarkBubble";
import { expireStreakIfNeeded, recordStreakPractice } from "./streak";
import {
  completeRoundNaturally,
  consumeIdleMessages,
  createInitialState,
  currentRowIndex,
  processAnswer,
  processMcqAnswer,
  processReveal,
  sampleRows,
  startBeastRound,
  startRound,
  stopRoundEarly,
  type QuizState,
} from "./rounds";
import {
  loadAllCsvs,
  listCsvNames,
  rowsForStageRange,
  type VocabRow,
} from "./vocab";

export class VocabApp {
  private state: QuizState = createInitialState();
  private csvCache = new Map<string, VocabRow[]>();
  private root: HTMLElement;
  private popupCsv: string | null = null;
  private popupOrigin: { x: number; y: number } | null = null;
  private popupAnimate = false;
  private gearOpen = false;
  private infoOpen = false;
  private infoAnimate = false;
  private settingsOpen = false;
  private settingsAnimate = false;
  private resetConfirmOpen = false;
  private resetConfirmAnimate = false;
  private resetTypeOpen = false;
  private resetTypeAnimate = false;
  private quitConfirmOpen = false;
  private quitConfirmAnimate = false;
  private quitConfirmOrigin: { x: number; y: number } | null = null;
  private trophyMessageStage: number | null = null;
  private trophyMessageOrigin: { x: number; y: number } | null = null;
  private trophyMessageAnimate = false;
  private steppingStoneIndex: number | null = null;
  private steppingStoneOrigin: { x: number; y: number } | null = null;
  private steppingStoneAnimate = false;
  private levelHintOpen = false;
  private levelHintAnimate = false;
  private beastCustomizeOpen = false;
  private completion: CompletionSummary | null = null;
  private scrollToLevelCsv: string | null = null;
  private quizProgressPct = 0;
  private roundCompleteTimer: ReturnType<typeof setTimeout> | null = null;
  private quizGuessDraft = "";
  private quizGuessForIdx: number | null = null;
  private quizSoftRender = false;
  private footerTipOpen: FooterTipKind | null = null;
  private footerTipOrigin: { x: number; y: number } | null = null;
  private footerTipAnimate = false;
  private cheatSheetOpen = false;
  private cheatSheetExitConfirmOpen = false;
  private cheatSheetExitConfirmAnimate = false;
  private mapScrollY = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    ensureAudioUnlock();
  }

  async init(): Promise<void> {
    const csvFiles = await listCsvNames();
    this.csvCache = await loadAllCsvs(csvFiles);
    const names = expandLevelKeys(csvFiles);
    const saved = loadProgress();
    const stages = stageCount(names.length);
    const base = saved
      ? applySaved({ ...this.state, csvNames: names }, saved, names)
      : { ...this.state, csvNames: names };
    const range = saved
      ? clampBeastStageRange(base.beastStageMin, base.beastStageMax, stages)
      : defaultBeastStageRange(stages);
    const expired = expireStreakIfNeeded({
      streakCount: base.streakCount,
      lastStreakDate: base.lastStreakDate,
    });
    this.state = {
      ...base,
      beastStageMin: range.min,
      beastStageMax: range.max,
      ...expired.fields,
    };
    if (expired.changed) {
      saveProgress(pickPersistable(this.state));
    } else if (saved) {
      const before = pruneMedals(saved.levelMedals, names);
      if (JSON.stringify(before) !== JSON.stringify(this.state.levelMedals)) {
        saveProgress(pickPersistable(this.state));
      }
    }
    this.render();
  }

  private adjustBeastStageMin(delta: number): void {
    this.beastCustomizeOpen = true;
    const stages = stageCount(this.state.csvNames.length);
    const range = clampBeastStageRange(
      this.state.beastStageMin + delta,
      this.state.beastStageMax,
      stages,
    );
    this.setState({ ...this.state, beastStageMin: range.min, beastStageMax: range.max });
  }

  private adjustBeastStageMax(delta: number): void {
    this.beastCustomizeOpen = true;
    const stages = stageCount(this.state.csvNames.length);
    const range = clampBeastStageRange(
      this.state.beastStageMin,
      this.state.beastStageMax + delta,
      stages,
    );
    this.setState({ ...this.state, beastStageMin: range.min, beastStageMax: range.max });
  }

  private setState(next: QuizState): void {
    this.state = next;
    saveProgress(pickPersistable(this.state));
    this.render();
  }

  private completeRound(): void {
    const next = completeRoundNaturally(this.state);
    const streak = recordStreakPractice({
      streakCount: next.streakCount,
      lastStreakDate: next.lastStreakDate,
    });
    this.setState({ ...next, ...streak });
  }

  private rowsFor(name: string | null): VocabRow[] {
    if (!name || name === BEAST_MODE_SELECTION || parseStagePracticeKey(name) !== null) return [];
    return this.csvCache.get(csvForLevel(name)) ?? [];
  }

  private rowsForStage(stage: number): VocabRow[] {
    const rows: VocabRow[] = [];
    for (const name of uniqueCsvs(stageLevelNames(this.state.csvNames, stage))) {
      if (isStoryLevel(name)) continue;
      rows.push(...(this.csvCache.get(name) ?? []));
    }
    return rows;
  }

  private closeTrophyMessage(): void {
    this.trophyMessageStage = null;
    this.trophyMessageOrigin = null;
  }

  private closeSteppingStoneMessage(): void {
    this.steppingStoneIndex = null;
    this.steppingStoneOrigin = null;
  }

  private closeLevelHint(): void {
    this.levelHintOpen = false;
  }

  private closeResetFlow(): void {
    this.resetConfirmOpen = false;
    this.resetTypeOpen = false;
  }

  private clearRoundCompleteTimer(): void {
    if (this.roundCompleteTimer !== null) {
      clearTimeout(this.roundCompleteTimer);
      this.roundCompleteTimer = null;
    }
  }

  private clearQuizGuessDraft(): void {
    this.quizGuessDraft = "";
    this.quizGuessForIdx = null;
  }

  /** Keep partial input when the quiz re-renders (e.g. Reveal Answer). */
  private captureQuizGuessDraft(): void {
    const idx = currentRowIndex(this.state);
    const input = this.root.querySelector<HTMLInputElement>("#guess");
    if (idx === null || !input) return;
    this.quizGuessDraft = input.value;
    this.quizGuessForIdx = idx;
  }

  private quizGuessDraftValue(): string {
    const idx = currentRowIndex(this.state);
    if (idx === null || idx !== this.quizGuessForIdx) return "";
    return this.quizGuessDraft;
  }

  private roundCompleteHoldMs(): number {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return 150;
    return ROUND_COMPLETE_HOLD_MS;
  }

  private render(): void {
    if (this.state.screen === "quiz") {
      this.renderQuiz();
    } else {
      this.renderMap();
    }
  }

  private footerTipState(): FooterTipState {
    return {
      open: this.footerTipOpen,
      origin: this.footerTipOrigin,
      animate: this.footerTipAnimate,
    };
  }

  private closeFooterTip(): void {
    this.footerTipOpen = null;
    this.footerTipOrigin = null;
    this.render();
  }

  private footerTipHandlers() {
    return {
      onOpenFooterTip: (kind: FooterTipKind, origin: { x: number; y: number }) => {
        playButtonClick();
        if (this.footerTipOpen === kind) {
          this.closeFooterTip();
          return;
        }
        this.footerTipOpen = kind;
        this.footerTipOrigin = origin;
        this.footerTipAnimate = true;
        this.render();
        this.footerTipAnimate = false;
      },
      onCloseFooterTip: () => {
        this.closeFooterTip();
      },
    };
  }

  private celebrateRoundComplete(announce: string | null): void {
    requestAnimationFrame(() => {
      playConfetti();
    });
    if (this.state.audioMuted) return;
    playChime("correct");
    if (announce) {
      speakText(announce, { lang: "en-GB", rate: 0.88, delayMs: 450 });
    }
  }

  private openCheatSheet(): void {
    if (!this.cheatSheetOpen) {
      this.mapScrollY = window.scrollY;
    }
    dismissLandmarkBubbleIfAny();
    this.infoOpen = false;
    this.cheatSheetOpen = true;
    this.cheatSheetExitConfirmOpen = false;
    this.cheatSheetExitConfirmAnimate = false;
    this.renderMap();
    window.scrollTo(0, 0);
  }

  private leaveCheatSheet(): void {
    this.cheatSheetOpen = false;
    this.cheatSheetExitConfirmOpen = false;
    this.cheatSheetExitConfirmAnimate = false;
    this.renderMap();
    const y = this.mapScrollY;
    requestAnimationFrame(() => window.scrollTo(0, y));
  }

  private renderCheatSheet(): void {
    this.root.innerHTML = cheatSheetPageHtml({
      exitConfirmOpen: this.cheatSheetExitConfirmOpen,
      exitConfirmAnimate: this.cheatSheetExitConfirmAnimate,
    });
    bindCheatSheetEvents(this.root, {
      onRequestExit: () => {
        this.cheatSheetExitConfirmOpen = true;
        this.cheatSheetExitConfirmAnimate = true;
        this.renderCheatSheet();
        this.cheatSheetExitConfirmAnimate = false;
      },
      onStayOnSheet: () => {
        this.cheatSheetExitConfirmOpen = false;
        this.renderCheatSheet();
      },
      onLeaveSheet: () => {
        this.leaveCheatSheet();
      },
    });
  }

  private renderMap(): void {
    if (this.cheatSheetOpen) {
      this.renderCheatSheet();
      return;
    }

    dismissLandmarkBubbleIfAny();

    const consumed = consumeIdleMessages(this.state);
    this.state = consumed.state;
    const shouldCelebrate = Boolean(consumed.message && consumed.level === "success");
    if (shouldCelebrate) {
      const medals = this.state.roundMedals;
      const last = medals[medals.length - 1];
      const quiz = levelQuizParts(this.state.selectedCsv ?? "");
      this.completion = {
        emoji: last?.emoji ?? "🥇",
        label: last?.label ?? "",
        quizNumber: quiz.number,
        quizName: quiz.name,
      };
    }

    const vm: MapViewModel = {
      csvNames: this.state.csvNames,
      levelMedals: this.state.levelMedals,
      popupCsv: this.popupCsv,
      popupOrigin: this.popupOrigin,
      popupAnimate: this.popupAnimate,
      gearOpen: this.gearOpen,
      audioMuted: this.state.audioMuted,
      popupRows: this.rowsFor(this.popupCsv),
      completion: this.completion,
      infoOpen: this.infoOpen,
      infoAnimate: this.infoAnimate,
      settingsOpen: this.settingsOpen,
      settingsAnimate: this.settingsAnimate,
      resetConfirmOpen: this.resetConfirmOpen,
      resetConfirmAnimate: this.resetConfirmAnimate,
      resetTypeOpen: this.resetTypeOpen,
      resetTypeAnimate: this.resetTypeAnimate,
      trophyMessageStage: this.trophyMessageStage,
      trophyMessageOrigin: this.trophyMessageOrigin,
      trophyMessageAnimate: this.trophyMessageAnimate,
      steppingStoneIndex: this.steppingStoneIndex,
      steppingStoneOrigin: this.steppingStoneOrigin,
      steppingStoneAnimate: this.steppingStoneAnimate,
      levelHintOpen: this.levelHintOpen,
      levelHintAnimate: this.levelHintAnimate,
      beastStageMin: this.state.beastStageMin,
      beastStageMax: this.state.beastStageMax,
      beastStageCount: stageCount(this.state.csvNames.length),
      beastCustomizeOpen: this.beastCustomizeOpen,
      streakCount: this.state.streakCount,
      lastStreakDate: this.state.lastStreakDate,
      footerTip: this.footerTipState(),
    };

    this.root.innerHTML = mapHtml(vm);
    if (shouldCelebrate) {
      this.celebrateRoundComplete(consumed.announce);
    }
    bindMapEvents(this.root, {
      onOpenLevel: (csv, origin) => {
        this.popupCsv = csv;
        this.gearOpen = false;
        this.infoOpen = false;
        this.settingsOpen = false;
        this.closeLevelHint();
        this.closeResetFlow();
        this.closeTrophyMessage();
        this.closeSteppingStoneMessage();
        this.popupOrigin = origin;
        this.popupAnimate = true;
        this.state = { ...this.state, selectedCsv: csv };
        this.renderMap();
        this.popupAnimate = false;
      },
      onClosePopup: () => {
        this.popupCsv = null;
        this.popupOrigin = null;
        this.closeLevelHint();
        this.render();
      },
      onLockedTrophy: (stage, origin) => {
        this.closeSteppingStoneMessage();
        this.trophyMessageStage = stage;
        this.trophyMessageOrigin = origin;
        this.trophyMessageAnimate = true;
        this.render();
        this.trophyMessageAnimate = false;
      },
      onCloseTrophyMessage: () => {
        this.closeTrophyMessage();
        this.render();
      },
      onSteppingStone: (index, origin) => {
        this.closeTrophyMessage();
        this.steppingStoneIndex = index;
        this.steppingStoneOrigin = origin;
        this.steppingStoneAnimate = true;
        this.render();
        this.steppingStoneAnimate = false;
      },
      onCloseSteppingStoneMessage: () => {
        this.closeSteppingStoneMessage();
        this.render();
      },
      onOpenInfo: () => {
        this.popupCsv = null;
        this.popupOrigin = null;
        this.gearOpen = false;
        this.settingsOpen = false;
        this.closeResetFlow();
        this.closeTrophyMessage();
        this.closeSteppingStoneMessage();
        this.infoOpen = true;
        this.infoAnimate = true;
        this.render();
        this.infoAnimate = false;
      },
      onCloseInfo: () => {
        this.infoOpen = false;
        this.render();
      },
      onOpenSettings: () => {
        this.popupCsv = null;
        this.popupOrigin = null;
        this.gearOpen = false;
        this.infoOpen = false;
        this.settingsOpen = true;
        this.settingsAnimate = true;
        this.closeResetFlow();
        this.closeTrophyMessage();
        this.closeSteppingStoneMessage();
        this.render();
        this.settingsAnimate = false;
      },
      onCloseSettings: () => {
        this.settingsOpen = false;
        this.render();
      },
      onRequestResetProgress: () => {
        this.settingsOpen = false;
        this.resetConfirmOpen = true;
        this.resetConfirmAnimate = true;
        this.render();
        this.resetConfirmAnimate = false;
      },
      onCancelResetConfirm: () => {
        this.resetConfirmOpen = false;
        this.settingsOpen = true;
        this.settingsAnimate = true;
        this.render();
        this.settingsAnimate = false;
      },
      onConfirmResetSure: () => {
        this.resetConfirmOpen = false;
        this.resetTypeOpen = true;
        this.resetTypeAnimate = true;
        this.render();
        this.resetTypeAnimate = false;
      },
      onCancelResetType: () => {
        this.resetTypeOpen = false;
        this.settingsOpen = true;
        this.settingsAnimate = true;
        this.render();
        this.settingsAnimate = false;
      },
      onSubmitResetType: (value) => {
        if (value.trim().toLowerCase() !== "reset") return;
        clearProgress();
        this.closeResetFlow();
        this.settingsOpen = false;
        const range = defaultBeastStageRange(stageCount(this.state.csvNames.length));
        this.setState({
          ...this.state,
          levelMedals: {},
          beastStageMin: range.min,
          beastStageMax: range.max,
          streakCount: 0,
          lastStreakDate: null,
        });
      },
      onToggleGear: () => {
        this.closeLevelHint();
        this.gearOpen = !this.gearOpen;
        const wrap = this.root.querySelector<HTMLElement>(".popup-settings-wrap");
        if (wrap) {
          wrap.classList.toggle("is-open", this.gearOpen);
          return;
        }
        this.render();
      },
      onOpenLevelHint: () => {
        this.levelHintOpen = true;
        this.levelHintAnimate = true;
        this.render();
        this.levelHintAnimate = false;
      },
      onCloseLevelHint: () => {
        this.closeLevelHint();
        this.render();
      },
      onToggleMute: (muted) => {
        this.setState({ ...this.state, audioMuted: muted });
      },
      onAdjustBeastStageMin: (delta) => this.adjustBeastStageMin(delta),
      onAdjustBeastStageMax: (delta) => this.adjustBeastStageMax(delta),
      onBeastCustomizeToggle: (open) => {
        this.beastCustomizeOpen = open;
      },
      onStart: () => this.startSelectedRound(),
      onDismissCompletion: () => {
        this.completion = null;
        this.render();
      },
      onButtonPress: () => {
        if (!this.state.audioMuted) playButtonClick();
      },
      ...this.footerTipHandlers(),
      onOpenCheatSheet: () => {
        if (!this.state.audioMuted) playButtonClick();
        this.openCheatSheet();
      },
    });

    if (this.scrollToLevelCsv) {
      const csv = this.scrollToLevelCsv;
      this.scrollToLevelCsv = null;
      requestAnimationFrame(() => this.scrollToLevel(csv));
    }
  }

  private scrollToLevel(csv: string): void {
    const node = this.root.querySelector<HTMLElement>(
      `.level-node[data-csv="${CSS.escape(csv)}"]`,
    );
    node?.scrollIntoView({ block: "center", behavior: "auto" });
  }

  private startSelectedRound(): void {
    const name = this.popupCsv;
    if (!name) return;
    this.popupCsv = null;
    this.completion = null;
    this.closeLevelHint();
    this.scrollToLevelCsv = name;
    this.quizProgressPct = 0;
    this.clearRoundCompleteTimer();
    this.clearQuizGuessDraft();
    const direction = "en_to_lang";
    const practiceStage = parseStagePracticeKey(name);
    if (name === BEAST_MODE_SELECTION) {
      const combined = rowsForStageRange(
        this.csvCache,
        this.state.csvNames,
        this.state.beastStageMin,
        this.state.beastStageMax,
      );
      this.setState(startBeastRound(this.state, combined, direction));
    } else if (practiceStage !== null) {
      const pool = this.rowsForStage(practiceStage);
      const sample = sampleRows(pool, STAGE_PRACTICE_SIZE);
      this.setState(startRound(this.state, sample, direction));
    } else if (isMcqLevel(name)) {
      this.setState(
        startRound(this.state, this.rowsFor(name), "lang_to_en", {
          fallbackAnswers: this.neighbourAnswers(name),
        }),
      );
    } else {
      this.setState(startRound(this.state, this.rowsFor(name), direction));
    }
  }

  /** English answers from the CSVs either side of this level, for MCQ wrong options. */
  private neighbourAnswers(levelKey: string): string[] {
    const csvs = uniqueCsvs(this.state.csvNames);
    const at = csvs.indexOf(csvForLevel(levelKey));
    return [csvs[at - 1], csvs[at + 1]]
      .filter((c): c is string => Boolean(c))
      .flatMap((c) => (this.csvCache.get(c) ?? []).map((r) => r.en));
  }

  private renderQuiz(): void {
    const prompt = promptFor(this.state);
    if (!prompt) {
      if (this.state.roundActive) {
        this.holdRoundComplete();
        return;
      }
      this.completeRound();
      return;
    }

    this.clearRoundCompleteTimer();

    this.root.innerHTML = quizHtml(
      this.state,
      prompt,
      {
        quitConfirmOpen: this.quitConfirmOpen,
        quitConfirmAnimate: this.quitConfirmAnimate,
        quitConfirmOrigin: this.quitConfirmOrigin,
      },
      false,
      this.quizGuessDraftValue(),
      this.footerTipState(),
    );
    bindQuizEvents(this.root, {
      ...this.footerTipHandlers(),
      onRequestQuit: (origin) => {
        this.quitConfirmOrigin = origin;
        this.quitConfirmOpen = true;
        this.quitConfirmAnimate = true;
        this.renderQuiz();
        this.quitConfirmAnimate = false;
      },
      onCancelQuit: () => {
        this.quitConfirmOpen = false;
        this.quitConfirmOrigin = null;
        this.renderQuiz();
      },
      onConfirmQuit: () => {
        this.quitConfirmOpen = false;
        this.quitConfirmOrigin = null;
        stopSpeech();
        this.setState(stopRoundEarly(this.state));
      },
      onSubmit: (guess) => {
        this.clearQuizGuessDraft();
        const prev = this.state;
        this.setState(processAnswer(prev, guess));
      },
      onChoose: (index) => {
        this.setState(processMcqAnswer(this.state, index));
      },
      onReveal: () => {
        this.captureQuizGuessDraft();
        this.quizSoftRender = true;
        this.setState(processReveal(this.state));
      },
      onToggleMute: (muted) => {
        if (muted) stopSpeech();
        this.captureQuizGuessDraft();
        this.setState({ ...this.state, audioMuted: muted });
      },
    });

    const targetPct = Math.round(roundProgress(this.state) * 100);
    syncQuizProgressBar(this.root, this.quizProgressPct, targetPct);
    this.quizProgressPct = targetPct;

    requestAnimationFrame(() => {
      const input = this.root.querySelector<HTMLInputElement>("#guess");
      if (this.quizSoftRender) {
        input?.focus({ preventScroll: true });
        this.quizSoftRender = false;
        return;
      }
      window.scrollTo(0, 0);
      if (!this.quitConfirmOpen) {
        input?.focus({ preventScroll: true });
      }
      this.playPromptAudio(prompt);
    });
  }

  private holdRoundComplete(): void {
    if (this.roundCompleteTimer !== null) return;

    const displayPrompt = finishingPrompt(this.state);
    if (!displayPrompt) {
      this.completeRound();
      return;
    }

    this.root.innerHTML = quizHtml(
      this.state,
      displayPrompt,
      {
        quitConfirmOpen: this.quitConfirmOpen,
        quitConfirmAnimate: this.quitConfirmAnimate,
        quitConfirmOrigin: this.quitConfirmOrigin,
      },
      true,
      "",
      this.footerTipState(),
    );
    bindQuizEvents(this.root, {
      ...this.footerTipHandlers(),
      onRequestQuit: (origin) => {
        this.clearRoundCompleteTimer();
        this.quitConfirmOrigin = origin;
        this.quitConfirmOpen = true;
        this.quitConfirmAnimate = true;
        this.renderQuiz();
        this.quitConfirmAnimate = false;
      },
      onCancelQuit: () => {
        this.quitConfirmOpen = false;
        this.quitConfirmOrigin = null;
        this.clearRoundCompleteTimer();
        this.holdRoundComplete();
      },
      onConfirmQuit: () => {
        this.clearRoundCompleteTimer();
        this.quitConfirmOpen = false;
        this.quitConfirmOrigin = null;
        stopSpeech();
        this.setState(stopRoundEarly(this.state));
      },
      onSubmit: () => {},
      onChoose: () => {},
      onReveal: () => {},
      onToggleMute: (muted) => {
        if (muted) stopSpeech();
        this.setState({ ...this.state, audioMuted: muted });
      },
    });

    const targetPct = 100;
    syncQuizProgressBar(this.root, this.quizProgressPct, targetPct);
    this.quizProgressPct = targetPct;

    this.roundCompleteTimer = setTimeout(() => {
      this.roundCompleteTimer = null;
      this.completeRound();
    }, this.roundCompleteHoldMs());
  }

  private playPromptAudio(prompt: QuizPrompt): void {
    if (this.state.audioMuted) return;
    const speakPrompt = this.state.direction !== "lang_to_en";
    const fb = this.state.lastFeedback;
    const gen = this.state.feedbackSoundGen;
    if (fb && gen !== this.state.lastChimedFeedbackGen) {
      playChime(fb[0]);
      this.state = { ...this.state, lastChimedFeedbackGen: gen };
      if (fb[0] === "wrong") {
        if (speakPrompt) {
          speakWrongThenQuestion(fb[2], prompt.text, prompt.ttsLang);
        } else {
          speakText("Incorrect.", { lang: "en-GB", rate: 0.88 });
        }
        return;
      }
    }
    if (!speakPrompt) return;
    if (fb && fb[0] === "correct") {
      speakText(prompt.text, { lang: prompt.ttsLang, rate: 0.92, delayMs: 550 });
    } else if (!fb) {
      speakText(prompt.text, { lang: prompt.ttsLang, rate: 0.92 });
    }
  }
}
