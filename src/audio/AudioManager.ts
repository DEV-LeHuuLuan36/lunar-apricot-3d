export type MusicStart = 'playing' | 'blocked';

export class AudioManager {
  isMuted = false;
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private music: HTMLAudioElement | null = null;
  private melodyTimer: number | undefined;

  async startMusic(): Promise<MusicStart> {
    if (!__TET_SONG_AVAILABLE__) return 'blocked';
    if (!this.music) {
      const audio = new Audio(`${import.meta.env.BASE_URL}audio/tet-song.mp3`);
      audio.loop = true;
      audio.volume = 0.34;
      audio.muted = this.isMuted;
      this.music = audio;
    }
    this.music.muted = this.isMuted;
    if (this.isMuted) return 'blocked';
    try {
      await this.music.play();
      return 'playing';
    } catch {
      return 'blocked';
    }
  }

  async unlock(): Promise<void> {
    const context = this.ensureContext();
    if (context.state === 'suspended') await context.resume();
    if (__TET_SONG_AVAILABLE__) {
      const status = await this.startMusic();
      if (status === 'playing') return;
    }
    this.startMelody();
  }

  toggle(): boolean {
    this.isMuted = !this.isMuted;
    if (this.music) {
      this.music.muted = this.isMuted;
      if (!this.isMuted && this.music.paused) {
        void this.music.play().catch(() => undefined);
      }
    }
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(this.isMuted ? 0 : 0.12, this.context.currentTime, 0.04);
    }
    return this.isMuted;
  }

  playOpen(): void {
    this.tone(392, 0.13, 0.035);
    this.tone(587.33, 0.26, 0.025, 0.1);
  }

  playReveal(): void {
    [523.25, 659.25, 783.99].forEach((frequency, index) => this.tone(frequency, 0.5, 0.028, index * 0.095));
  }

  playClose(): void {
    this.tone(329.63, 0.3, 0.018);
  }

  dispose(): void {
    if (this.melodyTimer !== undefined) window.clearInterval(this.melodyTimer);
    this.music?.pause();
    void this.context?.close();
    this.context = null;
    this.master = null;
  }

  private ensureContext(): AudioContext {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.isMuted ? 0 : 0.12;
      this.master.connect(this.context.destination);
    }
    return this.context;
  }

  private tone(frequency: number, duration: number, volume: number, delay = 0): void {
    if (this.isMuted || !this.context || !this.master) return;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.frequency.setValueAtTime(frequency, start);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + 0.025);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope);
    envelope.connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  }

  private startMelody(): void {
    if (this.melodyTimer !== undefined) return;
    const scale = [392, 440, 523.25, 587.33, 659.25, 783.99, 880];
    const phrase = [0, 2, 4, 2, 1, 3, 5, 4, 2, 0, 3, 4, 6, 4, 2, 1];
    let step = 0;
    const play = (): void => {
      const index = phrase[step % phrase.length] ?? 0;
      this.tone(scale[index] ?? 392, 0.42, 0.012);
      step++;
    };
    this.ensureContext();
    play();
    this.melodyTimer = window.setInterval(play, 430);
  }
}
