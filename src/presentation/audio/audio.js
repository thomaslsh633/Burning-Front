// Sound (playtest 2026-12-11): short cues synthesised with Web Audio (no sound files yet) for played events and taps.
// cuesFor is pure (tested in Node); createAudio plays them. Volume 0 is mute. The audio context starts on the first cue
// (browsers allow sound only after a tap).
const EVENT_CUES = { Fired: 'shot', UnitDestroyed: 'boom', MoveInterrupted: 'alert', UnitProduced: 'ready', RankGained: 'rank', PointCaptured: 'capture', TurnStarted: 'turn', Repaired: 'repair' };
const MAX_PER_BATCH = 3;

/** Events → cue names to play now: one per kind, at most MAX_PER_BATCH (a volley or a long turn must not roar). */
export const cuesFor = events => [...new Set(events.map(e => EVENT_CUES[e.type]).filter(Boolean))].slice(0, MAX_PER_BATCH);

// cue → layers: noise bursts (len s, low-pass Hz) or tones (Hz, len s, wave), each with a peak gain and a start offset (s)
const SOUNDS = {
  shot: [{ noise: 0.14, lp: 2400, gain: 0.7 }],
  boom: [{ noise: 0.7, lp: 380, gain: 1 }],
  alert: [{ hz: 880, len: 0.08, wave: 'square', gain: 0.15 }, { hz: 880, len: 0.08, wave: 'square', gain: 0.15, at: 0.12 }],
  ready: [{ hz: 523, len: 0.1, gain: 0.25 }, { hz: 784, len: 0.14, gain: 0.25, at: 0.1 }],
  rank: [{ hz: 659, len: 0.1, gain: 0.25 }, { hz: 988, len: 0.18, gain: 0.25, at: 0.1 }],
  capture: [{ hz: 392, len: 0.12, gain: 0.25 }, { hz: 523, len: 0.12, gain: 0.25, at: 0.12 }, { hz: 659, len: 0.2, gain: 0.25, at: 0.24 }],
  turn: [{ hz: 440, len: 0.12, wave: 'triangle', gain: 0.3 }],
  tap: [{ hz: 700, len: 0.035, wave: 'triangle', gain: 0.12 }],
  repair: [{ hz: 1250, len: 0.05, wave: 'square', gain: 0.1 }, { hz: 1250, len: 0.05, wave: 'square', gain: 0.1, at: 0.16 }, { noise: 0.08, lp: 3000, gain: 0.3, at: 0.3 }],
};

/** win: the window (its AudioContext); volume 0–1. → { onEvents(events), ui(cue), volume(v) } */
export function createAudio(win, volume = 0.6) {
  let ctx = null, vol = volume;
  function play(name) {
    const Ctx = win.AudioContext ?? win.webkitAudioContext;
    if (!vol || !Ctx || !SOUNDS[name]) return;
    ctx ??= new Ctx();
    if (ctx.state === 'suspended') ctx.resume();
    for (const l of SOUNDS[name]) {
      const t0 = ctx.currentTime + (l.at ?? 0), len = l.noise ?? l.len, g = ctx.createGain();
      g.gain.setValueAtTime(l.gain * vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + len);
      let src;
      if (l.noise) {
        const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate), ch = buf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;   // presentation: noise needs no seeded dice
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = l.lp;
        src = ctx.createBufferSource(); src.buffer = buf; src.connect(lp); lp.connect(g);
      } else {
        src = ctx.createOscillator(); src.type = l.wave ?? 'sine'; src.frequency.value = l.hz; src.connect(g);
      }
      g.connect(ctx.destination); src.start(t0); src.stop(t0 + len);
    }
  }
  return {
    onEvents: events => { for (const c of cuesFor(events)) play(c); },
    ui: play,
    volume(v) { if (v != null) vol = v; return vol; },
  };
}
