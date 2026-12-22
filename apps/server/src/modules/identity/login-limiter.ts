// Per API process. The reverse proxy must also enforce a shared edge limit.
export class LoginLimiter {
  private until = 0;
  private total = 0;
  private reported = false;
  private readonly peers = new Map<string, number>();

  take(peer: string, now = performance.now()): { retryAfter: number; report: boolean } | null {
    if (now >= this.until) {
      this.until = now + 60_000;
      this.total = 0;
      this.reported = false;
      this.peers.clear();
    }
    const count = this.peers.get(peer) ?? 0;
    if (count >= 30 || this.total >= 120) {
      const report = !this.reported;
      this.reported = true;
      return { retryAfter: Math.max(1, Math.ceil((this.until - now) / 1000)), report };
    }
    this.total++;
    this.peers.set(peer, count + 1);
    return null;
  }
}
