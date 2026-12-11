import type { PackItem, PartyTrack } from '../db/database';

export type SfxType = 'correct' | 'gentleError' | 'pop' | 'star' | 'fanfare';

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

class AudioManager {
  private audioCtx: AudioContext | null = null;
  private unlocked = false;
  private sfxEnabled = true;

  private activePromptCleanup: (() => void) | null = null;
  private activePartyCleanup: (() => void) | null = null;

  private cachedPtBrVoice: SpeechSynthesisVoice | null = null;
  private voicesListenerAttached = false;

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') {
      return null;
    }

    if (!this.audioCtx) {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as WindowWithWebkitAudio).webkitAudioContext;

      if (!AudioCtxCtor) {
        return null;
      }

      this.audioCtx = new AudioCtxCtor();
    }

    return this.audioCtx;
  }

  private warmUpSpeechSynthesis(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }

    try {
      const synth = window.speechSynthesis;
      this.pickPtBrVoice();

      if (!this.voicesListenerAttached && 'onvoiceschanged' in synth) {
        this.voicesListenerAttached = true;
        synth.onvoiceschanged = () => {
          this.cachedPtBrVoice = null;
          this.pickPtBrVoice();
        };
      }

      // Warm up iOS Safari speech engine on user gesture without making noise
      if (!synth.speaking && !synth.pending) {
        const warmUtterance = new SpeechSynthesisUtterance('');
        warmUtterance.lang = 'pt-BR';
        warmUtterance.volume = 0;
        synth.speak(warmUtterance);
      }
    } catch {
      // SpeechSynthesis may be restricted in some webviews; fail gracefully
    }
  }

  private pickPtBrVoice(): SpeechSynthesisVoice | null {
    if (this.cachedPtBrVoice) {
      return this.cachedPtBrVoice;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return null;
    }

    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) {
      return null;
    }

    const exactPtBr = voices.find(
      (v) => v.lang.toLowerCase() === 'pt-br' || v.lang.toLowerCase() === 'pt_br',
    );
    const anyPt = voices.find((v) => v.lang.toLowerCase().startsWith('pt'));

    this.cachedPtBrVoice = exactPtBr ?? anyPt ?? null;
    return this.cachedPtBrVoice;
  }

  /**
   * Must be called inside a user gesture (pointerdown / click / touchstart)
   * to unlock Web Audio and SpeechSynthesis on iOS Safari, Android, and Desktop.
   */
  public async unlock(): Promise<boolean> {
    const ctx = this.ensureAudioContext();

    if (ctx) {
      try {
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }

        // Play a 1-sample silent buffer to satisfy iOS Safari Web Audio unlock
        const silentBuffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = silentBuffer;
        source.connect(ctx.destination);
        source.start(0);

        this.unlocked = ctx.state === 'running';
      } catch {
        this.unlocked = false;
      }
    }

    this.warmUpSpeechSynthesis();
    return this.unlocked;
  }

  public isUnlocked(): boolean {
    if (!this.unlocked) {
      return false;
    }
    return !this.audioCtx || this.audioCtx.state === 'running';
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  private stopItemPrompt(): void {
    if (this.activePromptCleanup) {
      this.activePromptCleanup();
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors on unsupported browsers
      }
    }
  }

  private stopPartyTrack(): void {
    if (this.activePartyCleanup) {
      this.activePartyCleanup();
    }
  }

  public playItemPrompt(
    item: Pick<PackItem, 'speechPrompt' | 'audioBlob'>,
  ): Promise<void> {
    this.stopItemPrompt();

    if (item.audioBlob) {
      return new Promise<void>((resolve) => {
        const objectUrl = URL.createObjectURL(item.audioBlob!);
        const audio = new Audio(objectUrl);
        audio.preload = 'auto';

        let cleaned = false;

        const cleanup = () => {
          if (cleaned) return;
          cleaned = true;

          audio.removeEventListener('ended', handleEnded);
          audio.removeEventListener('error', handleError);

          try {
            audio.pause();
            audio.currentTime = 0;
            audio.src = '';
          } catch {
            // Ignore teardown errors
          }

          URL.revokeObjectURL(objectUrl);

          if (this.activePromptCleanup === cleanup) {
            this.activePromptCleanup = null;
          }

          resolve();
        };

        const handleEnded = () => cleanup();
        const handleError = () => cleanup();

        audio.addEventListener('ended', handleEnded);
        audio.addEventListener('error', handleError);

        this.activePromptCleanup = cleanup;

        audio.play().catch(() => {
          cleanup();
        });
      });
    }

    const promptText = item.speechPrompt.trim();
    if (
      !promptText ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      let settled = false;

      const finish = () => {
        if (settled) return;
        settled = true;
        if (this.activePromptCleanup === finish) {
          this.activePromptCleanup = null;
        }
        resolve();
      };

      this.activePromptCleanup = finish;

      try {
        const utterance = new SpeechSynthesisUtterance(promptText);
        utterance.lang = 'pt-BR';
        utterance.rate = 0.92;
        utterance.pitch = 1.08;

        const voice = this.pickPtBrVoice();
        if (voice) {
          utterance.voice = voice;
        }

        utterance.onend = finish;
        utterance.onerror = finish;

        window.speechSynthesis.speak(utterance);
      } catch {
        finish();
      }
    });
  }

  public playPartyTrack(
    track: Pick<PartyTrack, 'audioBlob' | 'startTimeSec' | 'durationSec'>,
    maxDurationSec: number,
    onEnded?: () => void,
  ): Promise<void> {
    this.stopPartyTrack();

    if (!track.audioBlob || maxDurationSec <= 0) {
      return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      const objectUrl = URL.createObjectURL(track.audioBlob);
      const audio = new Audio(objectUrl);
      audio.preload = 'auto';
      audio.volume = 1;

      const startSec = Math.max(0, track.startTimeSec || 0);
      const availableSec =
        track.durationSec > startSec
          ? track.durationSec - startSec
          : maxDurationSec;
      const playDurationSec = Math.max(
        0.5,
        Math.min(maxDurationSec, availableSec),
      );
      const fadeDurationSec = Math.min(1.5, playDurationSec * 0.4);

      let fadeTimeoutId: number | null = null;
      let stopTimeoutId: number | null = null;
      let fadeIntervalId: number | null = null;
      let cleaned = false;

      const clearTimers = () => {
        if (fadeTimeoutId !== null) {
          window.clearTimeout(fadeTimeoutId);
          fadeTimeoutId = null;
        }
        if (stopTimeoutId !== null) {
          window.clearTimeout(stopTimeoutId);
          stopTimeoutId = null;
        }
        if (fadeIntervalId !== null) {
          window.clearInterval(fadeIntervalId);
          fadeIntervalId = null;
        }
      };

      const cleanup = (natural: boolean = false) => {
        if (cleaned) return;
        cleaned = true;

        clearTimers();
        audio.removeEventListener('ended', handleEnded);
        audio.removeEventListener('error', handleError);
        audio.removeEventListener('loadedmetadata', handleMetadata);

        try {
          audio.pause();
          audio.src = '';
        } catch {
          // Ignore teardown errors
        }

        URL.revokeObjectURL(objectUrl);

        if (this.activePartyCleanup === cleanup) {
          this.activePartyCleanup = null;
        }

        resolve();
        if (natural && onEnded) {
          try {
            onEnded();
          } catch {
            // ignore callback errors
          }
        }
      };

      const handleEnded = () => cleanup(true);
      const handleError = () => cleanup();

      const scheduleAutoStopAndFade = () => {
        const fadeStartMs = Math.max(
          0,
          Math.round((playDurationSec - fadeDurationSec) * 1000),
        );
        const stopMs = Math.round(playDurationSec * 1000);

        fadeTimeoutId = window.setTimeout(() => {
          const stepMs = 50;
          const totalSteps = Math.max(
            1,
            Math.round((fadeDurationSec * 1000) / stepMs),
          );
          let currentStep = 0;

          fadeIntervalId = window.setInterval(() => {
            currentStep += 1;
            const nextVolume = Math.max(0, 1 - currentStep / totalSteps);
            audio.volume = nextVolume;

            if (currentStep >= totalSteps && fadeIntervalId !== null) {
              window.clearInterval(fadeIntervalId);
              fadeIntervalId = null;
            }
          }, stepMs);
        }, fadeStartMs);

        stopTimeoutId = window.setTimeout(() => {
          cleanup(true);
        }, stopMs);
      };

      const startPlayback = () => {
        if (cleaned) return;

        if (startSec > 0) {
          try {
            const safeStart =
              Number.isFinite(audio.duration) && audio.duration > 0
                ? Math.min(startSec, Math.max(0, audio.duration - 0.5))
                : startSec;
            audio.currentTime = safeStart;
          } catch {
            // Some browsers may reject seeking before metadata; proceed from 0
          }
        }

        audio
          .play()
          .then(() => {
            if (!cleaned) {
              scheduleAutoStopAndFade();
            }
          })
          .catch(() => {
            cleanup();
          });
      };

      const handleMetadata = () => {
        audio.removeEventListener('loadedmetadata', handleMetadata);
        startPlayback();
      };

      audio.addEventListener('ended', handleEnded);
      audio.addEventListener('error', handleError);

      this.activePartyCleanup = cleanup;

      if (startSec > 0 && audio.readyState < 1) {
        audio.addEventListener('loadedmetadata', handleMetadata);
        audio.load();
      } else {
        startPlayback();
      }
    });
  }

  public playSfx(type: SfxType): void {
    if (!this.sfxEnabled) return;

    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;

    switch (type) {
      case 'correct': {
        // Bright rising major triad (C5 -> E5 -> G5 -> C6)
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, i) => {
          const start = now + i * 0.085;
          const duration = i === notes.length - 1 ? 0.24 : 0.14;
          this.scheduleTone(ctx, {
            type: 'triangle',
            freq,
            start,
            duration,
            peakGain: 0.18,
          });
        });
        break;
      }

      case 'gentleError': {
        // Soft, non-punishing low marimba/sine wobble
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.linearRampToValueAtTime(175, now + 0.16);
        osc.frequency.linearRampToValueAtTime(160, now + 0.3);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.14, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.34);
        break;
      }

      case 'pop': {
        // Crisp bubble pop pitch sweep
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.055);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.1);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
        break;
      }

      case 'star': {
        // Sparkly high chime
        const chimeNotes = [
          { freq: 1318.51, delay: 0, duration: 0.32, gain: 0.14 },
          { freq: 1975.53, delay: 0.05, duration: 0.34, gain: 0.12 },
          { freq: 2637.02, delay: 0.11, duration: 0.36, gain: 0.09 },
        ];
        chimeNotes.forEach((n) => {
          this.scheduleTone(ctx, {
            type: 'sine',
            freq: n.freq,
            start: now + n.delay,
            duration: n.duration,
            peakGain: n.gain,
          });
        });
        break;
      }

      case 'fanfare': {
        // Joyful 5-note victory fanfare (C5 -> E5 -> G5 -> A5 -> C6)
        const fanfareNotes = [
          { freq: 523.25, delay: 0.0, duration: 0.13, gain: 0.18 },
          { freq: 659.25, delay: 0.12, duration: 0.13, gain: 0.18 },
          { freq: 783.99, delay: 0.24, duration: 0.13, gain: 0.19 },
          { freq: 880.0, delay: 0.36, duration: 0.15, gain: 0.19 },
          { freq: 1046.5, delay: 0.5, duration: 0.42, gain: 0.22 },
        ];
        fanfareNotes.forEach((n) => {
          this.scheduleTone(ctx, {
            type: 'triangle',
            freq: n.freq,
            start: now + n.delay,
            duration: n.duration,
            peakGain: n.gain,
          });
          // Soft harmonic layer on the final celebratory note
          if (n.delay === 0.5) {
            this.scheduleTone(ctx, {
              type: 'sine',
              freq: 1567.98, // G6 fifth shimmer
              start: now + n.delay,
              duration: n.duration,
              peakGain: 0.08,
            });
          }
        });
        break;
      }
    }
  }

  private scheduleTone(
    ctx: AudioContext,
    opts: {
      type: OscillatorType;
      freq: number;
      start: number;
      duration: number;
      peakGain: number;
    },
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = opts.type;
    osc.frequency.setValueAtTime(opts.freq, opts.start);

    gain.gain.setValueAtTime(0.001, opts.start);
    gain.gain.linearRampToValueAtTime(opts.peakGain, opts.start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, opts.start + opts.duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(opts.start);
    osc.stop(opts.start + opts.duration + 0.02);
  }

  /**
   * Cheerful synthesized kid melody (looping C-major pentatonic tune with bass + hi-hat)
   * for when no party track exists. Fades out at durationSec; stopAll() cancels it.
   */
  public playFallbackPartyMusic(
    durationSec: number,
    onEnded?: () => void,
  ): Promise<void> {
    this.stopPartyTrack();

    const ctx = this.ensureAudioContext();
    if (!ctx || durationSec <= 0) {
      return Promise.resolve();
    }
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    return new Promise<void>((resolve) => {
      const master = ctx.createGain();
      const startAt = ctx.currentTime + 0.05;
      const endAt = startAt + durationSec;
      const fadeSec = Math.min(1.5, durationSec * 0.4);

      master.gain.setValueAtTime(0.9, startAt);
      master.gain.setValueAtTime(0.9, endAt - fadeSec);
      master.gain.linearRampToValueAtTime(0.0001, endAt);
      master.connect(ctx.destination);

      const nodes: OscillatorNode[] = [];
      const beat = 0.25; // 16th-ish grid at ~120bpm eighths
      const melody = [
        523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 523.25,
        587.33, 698.46, 880.0, 698.46, 783.99, 659.25, 587.33, 523.25,
      ];
      const bass = [130.81, 130.81, 174.61, 196.0];

      const tone = (
        type: OscillatorType,
        freq: number,
        t: number,
        dur: number,
        peak: number,
      ) => {
        if (t >= endAt) return;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + dur + 0.02);
        nodes.push(osc);
      };

      let step = 0;
      for (let t = startAt; t < endAt; t += beat, step += 1) {
        tone('triangle', melody[step % melody.length], t, beat * 0.9, 0.16);
        if (step % 2 === 0) {
          tone('sine', bass[Math.floor(step / 2) % bass.length], t, beat * 1.8, 0.2);
        }
        // Light percussive tick on off-beats
        if (step % 2 === 1) {
          tone('square', 1800, t, 0.03, 0.025);
        }
      }

      let cleaned = false;
      let timeoutId: number | null = null;

      const cleanup = (natural: boolean = false) => {
        if (cleaned) return;
        cleaned = true;
        if (timeoutId !== null) {
          window.clearTimeout(timeoutId);
          timeoutId = null;
        }
        nodes.forEach((n) => {
          try {
            n.stop();
          } catch {
            // already stopped
          }
        });
        try {
          master.gain.cancelScheduledValues(ctx.currentTime);
          master.gain.setValueAtTime(0.0001, ctx.currentTime);
          master.disconnect();
        } catch {
          // ignore
        }
        if (this.activePartyCleanup === cleanup) {
          this.activePartyCleanup = null;
        }
        resolve();
        if (natural && onEnded) {
          try {
            onEnded();
          } catch {
            // ignore callback errors
          }
        }
      };

      this.activePartyCleanup = cleanup;
      timeoutId = window.setTimeout(
        () => cleanup(true),
        Math.round((durationSec + 0.1) * 1000),
      );
    });
  }

  public stopAll(): void {
    this.stopItemPrompt();
    this.stopPartyTrack();
  }
}

export const audioManager = new AudioManager();
