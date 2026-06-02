/* ==========================================================================
   OMOK: NEON to CLASSIC - SOUND MODULE (sound.js)
   ========================================================================== */

class SoundManager {
    constructor() {
        this.ctx = null;
        this.isMuted = false;
    }

    // 오디오 컨텍스트 초기화
    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        return this.isMuted;
    }

    // 바둑돌 착수음 (원목 바둑판 전용 탁- 소리 합성)
    playStoneSound() {
        if (this.isMuted) return;
        this.init();

        const now = this.ctx.currentTime;
        
        // 메인 타격톤 (주파수 750Hz -> 160Hz 급속 하강 사인파)
        const osc = this.ctx.createOscillator();
        const gainOsc = this.ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(750, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.09);
        
        gainOsc.gain.setValueAtTime(0.35, now);
        gainOsc.gain.exponentialRampToValueAtTime(0.01, now + 0.09);
        
        osc.connect(gainOsc);
        gainOsc.connect(this.ctx.destination);
        
        // 맑은 돌 타격 노이즈 추가
        const bufferSize = this.ctx.sampleRate * 0.025;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1800, now);
        filter.Q.setValueAtTime(4.0, now);
        
        const gainNoise = this.ctx.createGain();
        gainNoise.gain.setValueAtTime(0.18, now);
        gainNoise.gain.exponentialRampToValueAtTime(0.01, now + 0.025);
        
        noise.connect(filter);
        filter.connect(gainNoise);
        gainNoise.connect(this.ctx.destination);
        
        // 재생 시작
        osc.start(now);
        osc.stop(now + 0.12);
        noise.start(now);
        noise.stop(now + 0.04);
    }

    // 승리 효과음 (메이저 5음 신스 아르페지오)
    playVictorySound() {
        if (this.isMuted) return;
        this.init();

        const now = this.ctx.currentTime;
        const notes = [523.25, 587.33, 659.25, 783.99, 1046.50]; // C5 - D5 - E5 - G5 - C6
        
        notes.forEach((freq, index) => {
            const timeOffset = index * 0.12;
            const osc = this.ctx.createOscillator();
            const gainNode = this.ctx.createGain();
            
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now + timeOffset);
            
            gainNode.gain.setValueAtTime(0, now + timeOffset);
            gainNode.gain.linearRampToValueAtTime(0.12, now + timeOffset + 0.03);
            gainNode.gain.exponentialRampToValueAtTime(0.001, now + timeOffset + 0.6);
            
            osc.connect(gainNode);
            gainNode.connect(this.ctx.destination);
            
            osc.start(now + timeOffset);
            osc.stop(now + timeOffset + 0.7);
        });
    }

    // 패배 효과음 (하강하는 피치 벤드 마이너 톤)
    playDefeatSound() {
        if (this.isMuted) return;
        this.init();

        const now = this.ctx.currentTime;
        const notes = [440.00, 349.23, 293.66, 220.00]; // A4 - F4 - D4 - A3
        
        notes.forEach((freq, index) => {
            const timeOffset = index * 0.18;
            const osc = this.ctx.createOscillator();
            const gainNode = this.ctx.createGain();
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + timeOffset);
            osc.frequency.linearRampToValueAtTime(freq - 15, now + timeOffset + 0.4);
            
            gainNode.gain.setValueAtTime(0, now + timeOffset);
            gainNode.gain.linearRampToValueAtTime(0.15, now + timeOffset + 0.05);
            gainNode.gain.exponentialRampToValueAtTime(0.001, now + timeOffset + 0.8);
            
            osc.connect(gainNode);
            gainNode.connect(this.ctx.destination);
            
            osc.start(now + timeOffset);
            osc.stop(now + timeOffset + 0.9);
        });
    }
}

// 브라우저 전역 공간에 노출 (더블클릭 실행 시 호환)
window.soundManager = new SoundManager();
