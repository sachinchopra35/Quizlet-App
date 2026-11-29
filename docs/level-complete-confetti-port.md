# Level-complete confetti — port to another app

Use this file as a **copy-paste brief** for an agent in another Cursor project. Level-complete celebration in Simple Punjabi is **canvas confetti** from `playConfetti()` in [`mobile/src/audio.ts`](../mobile/src/audio.ts), **not** the map tap sparkles in [`mobile/src/sparkleBurst.ts`](../mobile/src/sparkleBurst.ts).

---

## Goal

Match Simple Punjabi “level complete” confetti: full-screen canvas burst when the user **successfully** finishes a level/quiz.

## Behaviour to replicate

1. When the user **successfully completes a level/quiz** (not on quit/early stop, not on wrong answers only):
   - Navigate back to the main map/home screen (or equivalent).
   - On the **first paint of that screen after success**, run celebration **once**:
     - `requestAnimationFrame(() => playConfetti())` so confetti runs after DOM is laid out.
     - Optionally (same as reference): if audio not muted, play a short “correct” chime and TTS announce the score message ~450 ms later.

2. Confetti details (must match):
   - Host element `#confetti-layer` — `position: fixed; inset: 0; pointer-events: none; z-index: 100000`.
   - Creates temporary `#vq-confetti-canvas` inside that layer (remove any previous canvas first).
   - **96** rectangular particles, burst origin **center X**, **35% from top** of viewport.
   - Colors: `#ff6b9d`, `#ffd166`, `#06d6a0`, `#4cc9f0`, `#c77dff`, `#ffe66d`.
   - Physics: gravity `vy += 0.045`, slight drag `vx *= 0.996`, initial outward speed ~0.8–3.6, slight upward bias `vy - 1.2`.
   - ~**260** animation frames, fade alpha with life, then remove canvas + resize listener.
   - DPR capped at 2; canvas sized to `window.innerWidth` / `window.innerHeight`.
   - **Respect `prefers-reduced-motion: reduce`** — no confetti if user wants reduced motion.

3. Wire-up pattern (reference app):
   - On round end: set state fields like `roundMessage`, `roundAnnounce`, `roundMessageLevel: "success"`, switch screen to map.
   - On map render: `consumeIdleMessages()` — if `message && level === "success"`, set completion UI then call `celebrateRoundComplete(announce)`.
   - Quiz holds final question UI for **400 ms** (`ROUND_COMPLETE_HOLD_MS` in [`mobile/src/config.ts`](../mobile/src/config.ts)) at 100% progress before calling `completeRound()` — confetti fires when map renders, **not** during that hold.

4. **Do not** copy `sparkleBurst.ts` for level wins — that’s a **small 26-particle DOM burst at tap coordinates** on the map (landmarks), different effect.

## Reference trigger chain (Simple Punjabi)

```text
quiz ends
  → 400 ms hold on last card (holdRoundComplete)
  → completeRoundNaturally sets roundMessageLevel: "success", screen: "map"
  → renderMap → consumeIdleMessages
  → if success: celebrateRoundComplete(announce)
  → playConfetti()
```

Key files:

| Effect | File | When |
|--------|------|------|
| Level win confetti | `mobile/src/audio.ts` → `playConfetti()` | Map render after `roundMessageLevel === "success"` |
| Map tap sparkles | `mobile/src/sparkleBurst.ts` → `burstSparkles(x, y)` | Decorative landmarks only |

Celebration bundle in [`mobile/src/app.ts`](../mobile/src/app.ts) (`celebrateRoundComplete`, ~lines 280–288):

```ts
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
```

Idle message consumption in [`mobile/src/rounds.ts`](../mobile/src/rounds.ts) (`consumeIdleMessages`):

```ts
const shouldCelebrate = Boolean(consumed.message && consumed.level === "success");
if (shouldCelebrate) {
  this.celebrateRoundComplete(consumed.announce);
}
```

---

## HTML (root layout / index.html, sibling of main app root)

```html
<div id="confetti-layer" aria-hidden="true"></div>
```

Reference: [`mobile/index.html`](../mobile/index.html).

## CSS

```css
#confetti-layer {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 100000;
  overflow: hidden;
}
```

Reference: [`mobile/src/styles.css`](../mobile/src/styles.css) (`#confetti-layer`).

---

## TypeScript — `playConfetti.ts`

Add a module (or paste into an existing audio module). Canonical source: `playConfetti` in [`mobile/src/audio.ts`](../mobile/src/audio.ts) (lines 179–279).

```ts
export function playConfetti(): void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const host = document.getElementById("confetti-layer") ?? document.body;
  host.querySelector("#vq-confetti-canvas")?.remove();

  const canvas = document.createElement("canvas");
  canvas.id = "vq-confetti-canvas";
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let cx = viewW * 0.5;
  let cy = viewH * 0.35;

  const sizeCanvas = () => {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
  };
  canvas.style.cssText =
    "position:absolute;top:0;left:0;display:block;pointer-events:none;";
  sizeCanvas();
  host.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const colors = ["#ff6b9d", "#ffd166", "#06d6a0", "#4cc9f0", "#c77dff", "#ffe66d"];
  const particles: {
    x: number;
    y: number;
    w: number;
    h: number;
    vx: number;
    vy: number;
    rot: number;
    vr: number;
    color: string;
    life: number;
  }[] = [];
  for (let i = 0; i < 96; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.8 + Math.random() * 2.8;
    particles.push({
      x: cx,
      y: cy,
      w: 4 + Math.random() * 6,
      h: 6 + Math.random() * 10,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.2,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.08,
      color: colors[(Math.random() * colors.length) | 0]!,
      life: 1,
    });
  }
  let frame = 0;
  const maxFrames = 260;
  const onResize = () => {
    const ox = cx / Math.max(viewW, 1);
    const oy = cy / Math.max(viewH, 1);
    sizeCanvas();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = viewW * ox;
    cy = viewH * oy;
  };
  window.addEventListener("resize", onResize);
  const tick = () => {
    ctx.clearRect(0, 0, viewW, viewH);
    let alive = false;
    for (const p of particles) {
      if (p.life <= 0) continue;
      alive = true;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.045;
      p.vx *= 0.996;
      p.rot += p.vr;
      p.life = 1 - frame / maxFrames;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    frame++;
    if (alive && frame < maxFrames) {
      requestAnimationFrame(tick);
    } else {
      window.removeEventListener("resize", onResize);
      canvas.remove();
    }
  };
  requestAnimationFrame(tick);
}
```

---

## Celebration hook (adapt to your app’s state/router)

```ts
import { playConfetti } from "./playConfetti";
// import { playChime, speakText } from "./audio"; // optional, if you copy those too

function celebrateLevelComplete(announce: string | null, audioMuted: boolean): void {
  requestAnimationFrame(() => {
    playConfetti();
  });
  if (audioMuted) return;
  // playChime("correct");
  // if (announce) speakText(announce, { lang: "en-GB", rate: 0.88, delayMs: 450 });
}

// After level success, when rendering home/map:
const shouldCelebrate = Boolean(pendingSuccessMessage && pendingSuccessLevel === "success");
if (shouldCelebrate) {
  celebrateLevelComplete(pendingAnnounce, audioMuted);
  clearPendingSuccessMessages(); // one-shot, like consumeIdleMessages()
}
```

### React / Vue note

Keep **`#confetti-layer` in `index.html`**. Call `playConfetti()` from an effect when `levelJustCompleted` flips true, then clear the flag (same one-shot pattern as `consumeIdleMessages`).

---

## Optional: full sensory match

To match sound + speech as well, port from [`mobile/src/audio.ts`](../mobile/src/audio.ts):

- `playChime("correct")` — three ascending sine tones.
- `ensureAudioUnlock()` for iOS/WebAudio gesture unlock.

---

## Acceptance checklist

- [ ] Confetti only on **successful** level completion (not failed/quit).
- [ ] Fires **once** when returning to map/home after quiz ends.
- [ ] Full-screen, non-interactive, above all UI (`z-index: 100000`).
- [ ] No confetti when `prefers-reduced-motion: reduce`.
- [ ] Same particle count, colors, origin (50% x, 35% y), duration (~260 frames).

---

## Agent prompt (short)

Paste into the other project:

> Implement level-complete celebration to match the spec in `level-complete-confetti-port.md` from Simple Punjabi: fixed `#confetti-layer`, copy `playConfetti()` verbatim, fire once on successful level completion when the home/map screen renders (use `requestAnimationFrame`). Do not use CSS sparkle bursts for level wins. Respect `prefers-reduced-motion`. Optional: correct chime + delayed TTS announce like `celebrateRoundComplete`.