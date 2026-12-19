const OFFSET = 0x81_1c_9d_c5;
const PRIME = 0x01_00_01_93;
const SEED_MIX = 0x9e_37_79_b1;

const startOf = (seed: number): number =>
  (OFFSET ^ Math.imul(seed, SEED_MIX)) >>> 0;

const step = (state: number, text: string): number => {
  let value = state;
  for (let index = 0; index < text.length; index += 1) {
    value = Math.imul(value ^ (text.codePointAt(index) ?? 0), PRIME);
  }
  return value >>> 0;
};

export const hashText = (text: string, seed = 0): number =>
  step(startOf(seed), text);

export class LineHash {
  #first = startOf(1);
  #second = startOf(2);
  #lines = 0;

  update(line: string): void {
    this.#first = step(step(this.#first, line), "\n");
    this.#second = step(step(this.#second, line), "\n");
    this.#lines += 1;
  }

  digest(): string {
    return `${this.#first}:${this.#second}:${this.#lines}`;
  }
}
