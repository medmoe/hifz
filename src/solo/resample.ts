// Brings microphone sound to the 16 kHz the recognizer needs. Each new sample
// is the average of the stretch of input it replaces, which also damps sounds
// too high to be represented.
export class Resampler {
  private readonly ratio: number;
  private sum = 0;
  private filled = 0; // how much of the current output sample is covered

  constructor(from: number, to: number) {
    this.ratio = from / to;
  }

  push(input: Float32Array): Float32Array {
    const out: number[] = [];
    for (const sample of input) {
      let left = 1;
      while (this.filled + left >= this.ratio - 1e-9) {
        const part = this.ratio - this.filled;
        out.push((this.sum + sample * part) / this.ratio);
        left -= part;
        this.sum = 0;
        this.filled = 0;
        if (left < 1e-9) left = 0;
        if (!left) break;
      }
      this.sum += sample * left;
      this.filled += left;
    }
    return Float32Array.from(out);
  }
}
