/** Allows short bursts but not a constant flood. */
export class RateLimiter {
  /**
   * @param {number} perSecond  messages allowed per second in the long run
   * @param {number} burst      messages allowed at once
   */
  constructor(perSecond, burst) {
    this.perSecond = perSecond;
    this.burst = burst;
    this.tokens = burst;
    this.updatedAt = Date.now();
  }

  allow() {
    const now = Date.now();
    this.tokens = Math.min(this.burst, this.tokens + ((now - this.updatedAt) / 1000) * this.perSecond);
    this.updatedAt = now;
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}
