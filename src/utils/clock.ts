export class SystemClock {
  private static mockTime: number | null = null;

  static setTime(time: number | string | Date) {
    this.mockTime = new Date(time).getTime();
  }

  static reset() {
    this.mockTime = null;
  }

  static now(): number {
    if (this.mockTime !== null) {
      return this.mockTime;
    }
    return Date.now();
  }

  static toISOString(): string {
    return new Date(this.now()).toISOString();
  }
}
