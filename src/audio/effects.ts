import * as Tone from 'tone';
import type { DelaySetting } from '../types';

export class EffectsChain {
  readonly input: Tone.Gain;
  private reverb: Tone.Reverb;
  private delay: Tone.FeedbackDelay;
  private output: Tone.Gain;

  constructor() {
    this.input = new Tone.Gain(1);
    this.reverb = new Tone.Reverb({ decay: 2.8, wet: 0 });
    this.delay = new Tone.FeedbackDelay('8n', 0.35);
    this.delay.wet.value = 0;
    this.output = new Tone.Gain(0.85).toDestination();

    this.input.connect(this.output);
    this.input.connect(this.reverb);
    this.reverb.connect(this.output);
    this.input.connect(this.delay);
    this.delay.connect(this.output);
  }

  async init(): Promise<void> {
    await this.reverb.generate();
  }

  setReverb(on: boolean): void {
    this.reverb.wet.rampTo(on ? 0.35 : 0, 0.1);
  }

  setDelay(setting: DelaySetting): void {
    switch (setting) {
      case 'off':
        this.delay.wet.rampTo(0, 0.1);
        break;
      case '1/4':
        this.delay.delayTime.value = '4n';
        this.delay.wet.rampTo(0.28, 0.1);
        break;
      case '1/8':
        this.delay.delayTime.value = '8n';
        this.delay.wet.rampTo(0.28, 0.1);
        break;
      case '1/16':
        this.delay.delayTime.value = '16n';
        this.delay.wet.rampTo(0.25, 0.1);
        break;
    }
  }

  dispose(): void {
    this.input.dispose();
    this.reverb.dispose();
    this.delay.dispose();
    this.output.dispose();
  }
}
