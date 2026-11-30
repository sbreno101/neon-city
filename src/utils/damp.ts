/** Frame-rate independent exponential approach (same feel at 30, 60 or 144 Hz). */
export const damp = (current: number, target: number, rate: number, delta: number) =>
  current + (target - current) * (1 - Math.exp(-rate * Math.min(delta, 0.1)));
