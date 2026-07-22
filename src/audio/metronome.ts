import * as Tone from 'tone';

export class Metronome {
  private clickHigh: Tone.MembraneSynth;
  private clickLow: Tone.MembraneSynth;
  private scheduledId: number | null = null;

  constructor(destination: Tone.ToneAudioNode) {
    this.clickHigh = new Tone.MembraneSynth({
      pitchDecay: 0.008,
      octaves: 2,
      envelope: { attack: 0.001, decay: 0.1, sustain: 0, release: 0.05 },
      volume: -12,
    }).connect(destination);

    this.clickLow = new Tone.MembraneSynth({
      pitchDecay: 0.008,
      octaves: 1,
      envelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.04 },
      volume: -18,
    }).connect(destination);
  }

  scheduleCountIn(beats: number, startTime: number, onComplete: () => void): void {
    const transport = Tone.getTransport();
    for (let i = 0; i < beats; i++) {
      const time = startTime + (i * 60) / transport.bpm.value;
      transport.scheduleOnce((t) => {
        if (i === 0) {
          this.clickHigh.triggerAttackRelease('C5', '16n', t);
        } else {
          this.clickLow.triggerAttackRelease('G4', '16n', t);
        }
        if (i === beats - 1) {
          transport.scheduleOnce(() => onComplete(), time + 0.05);
        }
      }, time);
    }
  }

  startRecordingClicks(startTime: number, duration: number): void {
    this.stop();
    const transport = Tone.getTransport();
    const beatDuration = 60 / transport.bpm.value;
    let beat = 0;
    this.scheduledId = transport.scheduleRepeat(
      (time) => {
        if (beat % 4 === 0) {
          this.clickHigh.triggerAttackRelease('C5', '32n', time);
        } else {
          this.clickLow.triggerAttackRelease('G4', '32n', time);
        }
        beat += 1;
      },
      beatDuration,
      startTime,
      duration,
    );
  }

  stop(): void {
    if (this.scheduledId !== null) {
      Tone.getTransport().clear(this.scheduledId);
      this.scheduledId = null;
    }
  }

  dispose(): void {
    this.stop();
    this.clickHigh.dispose();
    this.clickLow.dispose();
  }
}
