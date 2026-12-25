// Music made in the browser, no sound files: five soft instruments, a hall, the sea, and a player that follows a score (scores.js).
// Works on a live AudioContext and on an OfflineAudioContext (that is how a score is checked without ears).
(() => {
  const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  /** "F#4" -> 66 */
  const midiOf = (name) => {
    const [, letter, sign, octave] = name.match(/^([A-G])([#b]?)([0-9])$/);
    return 12 * (Number(octave) + 1) + NAMES[letter] + (sign === '#' ? 1 : sign === 'b' ? -1 : 0);
  };
  const hertz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
  /** "G4:1.5 -:1" -> [{ midi, beats, at }] ; "-" = silence. */
  const parse = (line) => {
    let at = 0;
    return line
      .trim()
      .split(/[\s|]+/)
      .map((part) => {
        const [name, beats] = part.split(':');
        const note = { midi: name === '-' ? null : midiOf(name), beats: Number(beats), at };
        at += note.beats;
        return note;
      });
  };

  function noise(ctx, seconds, channels = 1) {
    const buffer = ctx.createBuffer(channels, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    for (let c = 0; c < channels; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /** A hall: noise that dies away, its high tones first. */
  function hall(ctx, seconds = 3.6) {
    const buffer = noise(ctx, seconds, 2);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      let low = 0;
      for (let i = 0; i < data.length; i++) {
        const t = i / data.length;
        low += (data[i] - low) * (0.55 * Math.pow(1 - t, 2) + 0.04);
        data[i] = low * Math.pow(1 - t, 3.2) * Math.min(1, i / (ctx.sampleRate * 0.012));
      }
    }
    return buffer;
  }

  /** Plucked string (Karplus-Strong): a burst of noise goes round a loop as long as one wave and loses its edge. */
  function string(ctx, midi, soft) {
    const wanted = hertz(midi);
    const period = Math.round(ctx.sampleRate / wanted);
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 3.4), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let low = 0;
    for (let i = 0; i < period; i++) {
      low += (Math.random() * 2 - 1 - low) * soft;
      data[i] = low;
    }
    let mean = 0;
    for (let i = 0; i < period; i++) mean += data[i] / period;
    for (let i = 0; i < period; i++) data[i] -= mean;
    const keep = Math.pow(0.001, 1 / (wanted * (midi > 76 ? 2.2 : 3.2)));
    for (let i = period; i < data.length; i++) data[i] = keep * 0.5 * (data[i - period] + (data[i - period - 1] ?? 0));
    // The loop is a whole number of samples plus half a sample of the averaging: played a little faster or slower it is in tune
    return { buffer, rate: wanted / (ctx.sampleRate / (period + 0.5)) };
  }

  class Band {
    constructor(ctx, out) {
      this.ctx = ctx;
      this.strings = new Map();
      this.main = ctx.createGain();
      const press = Object.assign(ctx.createDynamicsCompressor(), {});
      press.threshold.value = -16;
      press.ratio.value = 3;
      press.attack.value = 0.02;
      press.release.value = 0.4;
      const room = ctx.createConvolver();
      room.buffer = hall(ctx);
      const wet = ctx.createGain();
      wet.gain.value = 0.55;
      this.dry = ctx.createGain();
      this.dry.connect(press);
      this.dry.connect(room).connect(wet).connect(press);
      press.connect(this.main).connect(out);
      const partials = [0, 1, 0.42, 0.2, 0.1, 0.055, 0.03, 0.016];
      this.felt = ctx.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials));
    }

    #voice(pan = 0) {
      const gain = this.ctx.createGain();
      const place = this.ctx.createStereoPanner();
      place.pan.value = pan;
      gain.connect(place).connect(this.dry);
      return gain;
    }

    #oscillator(type, frequency, detune, to, from, until) {
      const o = this.ctx.createOscillator();
      if (typeof type === 'string') o.type = type;
      else o.setPeriodicWave(type);
      o.frequency.value = frequency;
      o.detune.value = detune;
      o.connect(to);
      o.start(from);
      o.stop(until);
      return o;
    }

    /** A soft piano with felt on its hammers. */
    piano(t, midi, beats, loud, pan = (midi - 64) / 60) {
      const f = hertz(midi);
      const long = Math.max(1.6, 4.4 - (midi - 48) * 0.05);
      const gain = this.#voice(pan);
      const tone = this.ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.setValueAtTime(Math.min(9000, f * 7 + 500), t);
      tone.frequency.exponentialRampToValueAtTime(f * 1.8 + 150, t + 1.1);
      tone.connect(gain);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(loud * 0.2, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(loud * 0.07, t + 0.55);
      gain.gain.exponentialRampToValueAtTime(0.0002, t + long);
      for (const cents of [-2.5, 2.5]) this.#oscillator(this.felt, f, cents, tone, t, t + long);
    }

    /** A music box: a clear tone, two that ring out at once. */
    box(t, midi, beats, loud, pan = 0.15) {
      const f = hertz(midi);
      for (const [times, share, long] of [
        [1, 0.16, 2.6],
        [2, 0.035, 1.3],
        [5.4, 0.014, 0.16],
      ]) {
        const gain = this.#voice(pan);
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(loud * share, t + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0002, t + long);
        this.#oscillator('sine', f * times, 0, gain, t, t + long);
      }
    }

    /** A zither (dan tranh): plucked, the string pressed a little after some notes. */
    zither(t, midi, beats, loud, pan = -0.15, bend = false) {
      if (!this.strings.has(midi)) this.strings.set(midi, string(this.ctx, midi, 0.34));
      const { buffer, rate } = this.strings.get(midi);
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.setValueAtTime(rate, t);
      if (bend) {
        for (let i = 1; i <= 10; i++) source.playbackRate.linearRampToValueAtTime(rate * (1 + 0.007 * Math.sin(i * 1.57)), t + 0.28 + i * 0.085);
      }
      const gain = this.#voice(pan);
      gain.gain.value = loud * 0.62;
      source.connect(gain);
      source.start(t);
    }

    /** A bamboo flute: breath, and a vibrato that comes in late. */
    flute(t, midi, beats, loud, pan = 0.2, seconds = 1) {
      const f = hertz(midi);
      const end = t + seconds;
      const gain = this.#voice(pan);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(loud * 0.1, t + 0.09);
      gain.gain.setValueAtTime(loud * 0.1, Math.max(t + 0.1, end - 0.12));
      gain.gain.linearRampToValueAtTime(0, end + 0.16);
      const sway = this.ctx.createOscillator();
      const depth = this.ctx.createGain();
      sway.frequency.value = 4.8;
      depth.gain.setValueAtTime(0, t + 0.2);
      depth.gain.linearRampToValueAtTime(f * 0.006, t + 0.7);
      sway.connect(depth);
      for (const [times, share] of [
        [1, 1],
        [2, 0.16],
        [3, 0.05],
      ]) {
        const part = this.ctx.createGain();
        part.gain.value = share;
        part.connect(gain);
        const o = this.#oscillator('sine', f * times, 0, part, t, end + 0.2);
        o.frequency.setValueAtTime(f * times * 0.985, t);
        o.frequency.linearRampToValueAtTime(f * times, t + 0.07);
        depth.connect(o.frequency);
      }
      sway.start(t);
      sway.stop(end + 0.2);
      const air = this.ctx.createBufferSource();
      air.buffer = this.breath ??= noise(this.ctx, 2);
      air.loop = true;
      const mouth = this.ctx.createBiquadFilter();
      mouth.type = 'bandpass';
      mouth.frequency.value = f * 2;
      mouth.Q.value = 1.2;
      const little = this.ctx.createGain();
      little.gain.value = 0.05;
      air.connect(mouth).connect(little).connect(gain);
      air.start(t);
      air.stop(end + 0.2);
    }

    /** Strings far away under a chord. */
    pad(t, midis, seconds, loud) {
      const gain = this.#voice(0);
      const tone = this.ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 760;
      tone.connect(gain);
      const each = (loud * 0.05) / Math.sqrt(midis.length);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(each, t + Math.min(1.4, seconds * 0.5));
      gain.gain.setValueAtTime(each, t + seconds * 0.8);
      gain.gain.linearRampToValueAtTime(0, t + seconds + 1.3);
      for (const midi of midis) for (const cents of [-7, 6]) this.#oscillator('sawtooth', hertz(midi), cents, tone, t, t + seconds + 1.4);
    }

    /** Waves on the island's shore, hardly heard. */
    sea(t, seconds) {
      const water = this.ctx.createBufferSource();
      water.buffer = noise(this.ctx, 7, 2);
      water.loop = true;
      const tone = this.ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 520;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.011;
      const swell = this.ctx.createOscillator();
      const depth = this.ctx.createGain();
      swell.frequency.value = 0.09;
      depth.gain.value = 0.007;
      swell.connect(depth).connect(gain.gain);
      water.connect(tone).connect(gain).connect(this.main);
      water.start(t);
      swell.start(t);
      if (seconds) (water.stop(t + seconds), swell.stop(t + seconds));
    }
  }

  /** Plays a score bar by bar, a little ahead of time; `pass` counts how often it went round, so it need not sound the same twice. */
  class Player {
    constructor(ctx, out, score) {
      Object.assign(this, { ctx, score, band: new Band(ctx, out), bar: 0, next: 0 });
      this.beat = 60 / score.bpm;
      this.melodies = Object.fromEntries(Object.entries(score.melodies).map(([k, line]) => [k, parse(line)]));
    }
    get barSeconds() {
      return this.score.beats * this.beat;
    }
    get seconds() {
      return this.score.chords.length * this.barSeconds;
    }
    start(at = this.ctx.currentTime + 0.15, seconds = 0) {
      this.next = at;
      this.band.sea(at, seconds);
    }
    /** Everything that begins before `until`. */
    fill(until) {
      while (this.next < until) {
        const { chords, beats, play } = this.score;
        const [bar, pass] = [this.bar % chords.length, Math.floor(this.bar / chords.length)];
        const from = bar * beats;
        const notes = (name) => this.melodies[name].filter((n) => n.midi !== null && n.at >= from && n.at < from + beats).map((n) => ({ ...n, at: n.at - from }));
        const t = (beat) => this.next + beat * this.beat + Math.random() * 0.012; // nobody plays like a clock
        play({ band: this.band, bar, pass, chord: chords[bar].map(midiOf), notes, t, beat: this.beat, seconds: this.barSeconds, human: () => 0.88 + Math.random() * 0.2 });
        this.next += this.barSeconds;
        this.bar++;
      }
    }
  }

  window.ThemeMusic = { Player, midiOf, hertz, parse };
})();
