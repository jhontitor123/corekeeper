export const SFX = {
    ctx: null, muted: false,
    unlock() {
        try {
            if (!this.ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) this.ctx = new AudioCtx();
            }
            if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
        } catch (e) {}
    },
    toggleMute() { this.muted = !this.muted; return this.muted; },
    playTone(freqStart, freqEnd, duration, type = 'square', gainPeak = 0.08) {
        if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freqStart, now);
            if (freqEnd && freqEnd !== freqStart) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
            osc.connect(gain); gain.connect(this.ctx.destination);
            osc.start(now); osc.stop(now + duration + 0.02);
        } catch (e) {}
    },
    mineHit() { this.playTone(220 + Math.random() * 60, 110, 0.06, 'triangle', 0.07); },
    mineReject() { this.playTone(980, 620, 0.08, 'triangle', 0.08); },
    mineBreak() { this.playTone(180, 65, 0.14, 'square', 0.09); setTimeout(() => this.playTone(320, 480, 0.09, 'triangle', 0.06), 30); },
    slimeHit() { this.playTone(300, 140, 0.09, 'sawtooth', 0.07); },
    slimeDefeat() { this.playTone(240, 520, 0.12, 'square', 0.08); setTimeout(() => this.playTone(420, 120, 0.14, 'triangle', 0.08), 55); },
    bossSlam() { this.playTone(125, 32, 0.36, 'sawtooth', 0.16); this.playTone(90, 28, 0.42, 'sine', 0.2); },
    torchPlace() { this.playTone(280, 580, 0.12, 'triangle', 0.07); setTimeout(() => this.playTone(520, 680, 0.08, 'sine', 0.04), 45); },
    portal() { this.playTone(330, 660, 0.16, 'sine', 0.08); setTimeout(() => this.playTone(495, 880, 0.2, 'triangle', 0.08), 80); },
    craft() {
        this.playTone(392, 392, 0.08, 'square', 0.06);
        setTimeout(() => this.playTone(494, 494, 0.08, 'square', 0.06), 70);
        setTimeout(() => this.playTone(587, 587, 0.08, 'square', 0.06), 140);
        setTimeout(() => this.playTone(784, 784, 0.16, 'square', 0.07), 210);
    },
    heal() { this.playTone(440, 660, 0.12, 'sine', 0.09); setTimeout(() => this.playTone(554, 880, 0.18, 'sine', 0.08), 80); },
    playerHit() { this.playTone(160, 70, 0.14, 'sawtooth', 0.11); },
    victory() { [523, 659, 784, 1046].forEach((n, i) => setTimeout(() => this.playTone(n, n, i === 3 ? 0.35 : 0.11, 'square', 0.08), i * 110)); }
};
