/** All sound is synthesised: a purr is low noise chopped ~24 times a second, swelling as he breathes in and out. */
export type Sound = ReturnType<typeof createSound>;

export function createSound() {
  let ctx: AudioContext | undefined;
  let master: GainNode;
  let purr: GainNode;
  let noise: AudioBuffer;
  let muted = false;

  /** Browsers only allow audio after a gesture. On a phone that means after the first lift, not the first touch. */
  function wake() {
    if (navigator.userActivation?.hasBeenActive === false) return;
    if (ctx) {
      if (ctx.state === "suspended") void ctx.resume();
      return ctx;
    }
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);

    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const low = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 420, Q: 0.6 });
    const chest = new BiquadFilterNode(ctx, { type: "peaking", frequency: 170, Q: 1.1, gain: 13 });
    const throat = ctx.createGain();
    throat.gain.value = 0.5;
    const chop = new OscillatorNode(ctx, { type: "sawtooth", frequency: 24 });
    const chopDepth = new GainNode(ctx, { gain: 0.5 });
    chop.connect(chopDepth).connect(throat.gain);
    const breath = new GainNode(ctx, { gain: 0.72 });
    const lungs = new OscillatorNode(ctx, { frequency: 0.42 });
    const lungsDepth = new GainNode(ctx, { gain: 0.28 });
    lungs.connect(lungsDepth).connect(breath.gain);
    lungs.connect(new GainNode(ctx, { gain: 2.2 })).connect(chop.frequency);
    purr = new GainNode(ctx, { gain: 0 });
    source.connect(low).connect(chest).connect(throat).connect(breath).connect(purr).connect(master);
    source.start();
    chop.start();
    lungs.start();
    return ctx;
  }

  function note(freq: number, to: number, at: number, length: number, level: number) {
    const c = wake();
    if (!c) return;
    const t = c.currentTime + at;
    const osc = new OscillatorNode(c, { frequency: freq });
    const gain = new GainNode(c, { gain: 0 });
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + length);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + length);
  }

  return {
    wake,
    /** A short rasp of nails through fur, never quite the same twice. */
    scratch() {
      const c = wake();
      if (!c) return;
      const t = c.currentTime;
      const source = new AudioBufferSourceNode(c, { buffer: noise, playbackRate: 0.8 + Math.random() * 0.5 });
      const band = new BiquadFilterNode(c, { type: "bandpass", frequency: 1500 + Math.random() * 1400, Q: 0.9 });
      const gain = new GainNode(c, { gain: 0 });
      gain.gain.linearRampToValueAtTime(0.13, t + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      source.connect(band).connect(gain).connect(master);
      source.start(t, Math.random() * 1.5, 0.12);
    },
    /** Something wooden lands on the bench. */
    knock() {
      note(210, 92, 0.16, 0.2, 0.42);
      note(520, 300, 0.16, 0.06, 0.12);
    },
    /** Warm two-note rise for a new technique or full contentment. */
    rise() {
      [392, 494, 587].forEach((f, i) => note(f, f, i * 0.09, 0.7, 0.13));
    },
    setPurr(level: number) {
      if (ctx) purr.gain.setTargetAtTime(level < 0.12 ? 0 : level * 0.95, ctx.currentTime, 0.25);
    },
    setMuted(on: boolean) {
      muted = on;
      if (ctx) master.gain.setTargetAtTime(on ? 0 : 0.8, ctx.currentTime, 0.03);
    },
    /** The game loop stops in a hidden tab, so nothing would ever fade the purr out. */
    setHidden(hidden: boolean) {
      if (ctx) void (hidden ? ctx.suspend() : ctx.resume());
    },
    close() {
      void ctx?.close();
      ctx = undefined;
    },
  };
}
