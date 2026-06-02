/* ==========================================================================
   OMOK: NEON to CLASSIC - MAIN CONTROLLER (main.js)
   [의존성] sound.js → gameEngine.js → ai.js 순서로 먼저 로드 필요
   ========================================================================== */

class GameController {
    constructor() {
        // 전역에 노출된 클래스 인스턴스 생성 (sound.js, gameEngine.js, ai.js 의존)
        this.engine     = new GameEngine();
        this.ai         = new OmokAI(18);
        this.sound      = window.soundManager;

        this.difficulty  = 'easy';
        this.timerInterval = null;

        this.dom = {
            // 씬
            introScene  : document.getElementById('intro-scene'),
            gameScene   : document.getElementById('game-scene'),
            resultScene : document.getElementById('result-scene'),

            // 인트로 버튼 & 난이도 선택
            btnStart           : document.getElementById('btn-start'),
            difficultySelector : document.getElementById('difficulty-selector'),

            // 게임 컨트롤
            btnSurrender       : document.getElementById('btn-surrender'),
            btnMute            : document.getElementById('btn-mute'),
            muteIcon           : document.getElementById('mute-icon'),

            // 게임 상태 표시
            board              : document.getElementById('omok-board'),
            timer              : document.getElementById('game-timer'),
            statTurn           : document.getElementById('stat-turn'),
            currentDiffBadge   : document.getElementById('current-diff-badge'),
            playerTurnSlot     : document.getElementById('player-turn-slot'),
            cpuTurnSlot        : document.getElementById('cpu-turn-slot'),
            cpuThinkingOverlay : document.getElementById('cpu-thinking-overlay'),

            // 승리 선
            winLine            : document.getElementById('win-line'),

            // 결과 화면
            btnReplay          : document.getElementById('btn-replay'),
            btnMenu            : document.getElementById('btn-menu'),
            resultCard         : document.querySelector('.result-card'),
            resultTrophy       : document.getElementById('result-trophy-icon'),
            resultVerdict      : document.getElementById('result-verdict'),
            resultSubtitle     : document.getElementById('result-subtitle-text'),
            resTime            : document.getElementById('res-time'),
            resTurns           : document.getElementById('res-turns'),
            resDifficulty      : document.getElementById('res-difficulty'),

            // 캔버스
            bgCanvas           : document.getElementById('bg-particles'),
            confettiCanvas     : document.getElementById('confetti-canvas'),
        };

        this.bgParticles       = [];
        this.confettiParticles = [];
        this.confettiActive    = false;

        this._init();
    }

    /* ──────────────────────────────────────────
       초기화
    ────────────────────────────────────────── */
    _init() {
        this._setupEventListeners();
        this._initBackgroundEffects();
        this._renderBoardSkeleton();
    }

    /* ──────────────────────────────────────────
       이벤트 리스너
    ────────────────────────────────────────── */
    _setupEventListeners() {
        // 난이도 선택 토글
        this.dom.difficultySelector.addEventListener('click', (e) => {
            const btn = e.target.closest('.diff-btn');
            if (!btn) return;
            this.dom.difficultySelector.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            this.difficulty = btn.dataset.difficulty;
            this.sound.init();
        });

        // 게임 시작
        this.dom.btnStart.addEventListener('click', () => {
            this.sound.init();
            this.sound.playStoneSound();
            this._switchScene('game');
            this._startNewGame();
        });

        // 기권
        this.dom.btnSurrender.addEventListener('click', () => {
            if (this.engine.gameOver) return;
            this._endGame(2);
        });

        // 다시 하기
        this.dom.btnReplay.addEventListener('click', () => {
            this.sound.playStoneSound();
            this._switchScene('game');
            this._startNewGame();
        });

        // 메인 메뉴
        this.dom.btnMenu.addEventListener('click', () => {
            this.sound.playStoneSound();
            this._switchScene('intro');
        });

        // 음소거
        this.dom.btnMute.addEventListener('click', () => {
            const isMuted = this.sound.toggleMute();
            this._updateMuteIcon(isMuted);
        });
    }

    /* ──────────────────────────────────────────
       씬 전환
    ────────────────────────────────────────── */
    _switchScene(name) {
        ['intro-scene', 'game-scene', 'result-scene'].forEach(id => {
            document.getElementById(id).classList.remove('active');
        });
        this._clearConfetti();
        document.getElementById(name + '-scene').classList.add('active');
    }

    /* ──────────────────────────────────────────
       보드 스켈레톤 생성 (18×18)
    ────────────────────────────────────────── */
    _renderBoardSkeleton() {
        const SIZE = 18;
        this.dom.board.innerHTML = '';

        // 18×18 전통 화점 9곳
        const STAR_POINTS = [
            [3,3],[3,8],[3,14],
            [8,3],[8,8],[8,14],
            [14,3],[14,8],[14,14],
        ];

        for (let r = 0; r < SIZE; r++) {
            for (let c = 0; c < SIZE; c++) {
                const cell = document.createElement('div');
                cell.className = 'board-cell';
                cell.dataset.row = r;
                cell.dataset.col = c;

                if (STAR_POINTS.some(([sr, sc]) => sr === r && sc === c)) {
                    cell.classList.add('star-point');
                }

                // 유령 돌 가이드 (hover)
                cell.addEventListener('mouseenter', () => {
                    if (this.engine.gameOver || this.engine.currentPlayer !== 1 || this.engine.board[r][c] !== 0) return;
                    const ghost = document.createElement('div');
                    ghost.className = 'ghost-stone';
                    cell.appendChild(ghost);
                });
                cell.addEventListener('mouseleave', () => {
                    cell.querySelector('.ghost-stone')?.remove();
                });

                // 클릭 → 착수
                cell.addEventListener('click', () => this._handlePlayerMove(r, c));

                this.dom.board.appendChild(cell);
            }
        }
    }

    /* ──────────────────────────────────────────
       새 게임 시작
    ────────────────────────────────────────── */
    _startNewGame() {
        this._clearConfetti();
        this.engine.reset();

        // 보드 초기화
        this.dom.board.querySelectorAll('.stone, .ghost-stone').forEach(el => el.remove());

        // 승리 선 리셋
        const wl = this.dom.winLine;
        wl.setAttribute('x1', 0); wl.setAttribute('y1', 0);
        wl.setAttribute('x2', 0); wl.setAttribute('y2', 0);

        // 헤더 난이도 배지
        this.dom.currentDiffBadge.textContent = this.difficulty.toUpperCase();
        this.dom.currentDiffBadge.className   = `difficulty-badge ${this.difficulty}`;

        // 통계 리셋
        this.dom.statTurn.textContent = '0';
        this.dom.timer.textContent    = '00:00';

        this._updateTurnIndicator();
        this.dom.cpuThinkingOverlay.classList.remove('active');

        // 타이머 시작
        if (this.timerInterval) clearInterval(this.timerInterval);
        this.timerInterval = setInterval(() => {
            const sec    = this.engine.updateElapsedTime();
            const mm     = String(Math.floor(sec / 60)).padStart(2, '0');
            const ss     = String(sec % 60).padStart(2, '0');
            this.dom.timer.textContent = `${mm}:${ss}`;
        }, 1000);
    }

    /* ──────────────────────────────────────────
       플레이어 착수 처리
    ────────────────────────────────────────── */
    _handlePlayerMove(row, col) {
        if (this.engine.gameOver)           return;
        if (this.engine.currentPlayer !== 1) return;
        if (this.engine.board[row][col] !== 0) return;

        this.sound.playStoneSound();

        // 유령 돌 제거
        const cell = this.dom.board.querySelector(`[data-row="${row}"][data-col="${col}"]`);
        cell.querySelector('.ghost-stone')?.remove();

        this._renderStone(row, col, 1);

        const result = this.engine.placeStone(row, col);
        this.dom.statTurn.textContent = this.engine.turnCount;

        if (!result.success) return;

        if (result.win) {
            this._drawWinningLine(result.winningLine);
            setTimeout(() => this._endGame(1), 1200);
        } else if (result.draw) {
            setTimeout(() => this._endGame(0), 1200);
        } else {
            this._updateTurnIndicator();
            this._triggerCPUTurn();
        }
    }

    /* ──────────────────────────────────────────
       CPU 턴 처리
    ────────────────────────────────────────── */
    _triggerCPUTurn() {
        if (this.engine.gameOver || this.engine.currentPlayer !== 2) return;

        this.dom.cpuThinkingOverlay.classList.add('active');

        const delay = 650 + Math.random() * 250;
        setTimeout(() => {
            if (this.engine.gameOver) {
                this.dom.cpuThinkingOverlay.classList.remove('active');
                return;
            }

            const move = this.ai.getNextMove(this.engine.board, this.difficulty);
            if (!move) {
                this.dom.cpuThinkingOverlay.classList.remove('active');
                this._endGame(0);
                return;
            }

            const { row, col } = move;
            this.sound.playStoneSound();
            this._renderStone(row, col, 2);

            const result = this.engine.placeStone(row, col);
            this.dom.statTurn.textContent = this.engine.turnCount;
            this.dom.cpuThinkingOverlay.classList.remove('active');

            if (!result.success) return;

            if (result.win) {
                this._drawWinningLine(result.winningLine);
                setTimeout(() => this._endGame(2), 1200);
            } else if (result.draw) {
                setTimeout(() => this._endGame(0), 1200);
            } else {
                this._updateTurnIndicator();
            }
        }, delay);
    }

    /* ──────────────────────────────────────────
       돌 DOM 렌더링
    ────────────────────────────────────────── */
    _renderStone(row, col, player) {
        // 이전 last-move 제거
        this.dom.board.querySelectorAll('.stone.last-move').forEach(s => s.classList.remove('last-move'));

        const cell = this.dom.board.querySelector(`[data-row="${row}"][data-col="${col}"]`);
        if (!cell) return;

        const stone = document.createElement('div');
        stone.className = `stone ${player === 1 ? 'player-stone' : 'cpu-stone'} last-move`;
        cell.appendChild(stone);
    }

    /* ──────────────────────────────────────────
       18분할 비례 승리 연결선 드로잉
    ────────────────────────────────────────── */
    _drawWinningLine(coords) {
        if (!coords || coords.length < 5) return;

        const scale = 100 / 18;
        const s = coords[0];
        const e = coords[coords.length - 1];

        const wl = this.dom.winLine;
        wl.setAttribute('x1', (s.c + 0.5) * scale);
        wl.setAttribute('y1', (s.r + 0.5) * scale);
        wl.setAttribute('x2', (e.c + 0.5) * scale);
        wl.setAttribute('y2', (e.r + 0.5) * scale);

        // CSS 애니메이션 재시작
        wl.style.animation = 'none';
        wl.offsetHeight;   // reflow
        wl.style.animation = null;
    }

    /* ──────────────────────────────────────────
       턴 인디케이터 갱신
    ────────────────────────────────────────── */
    _updateTurnIndicator() {
        const isPlayerTurn = this.engine.currentPlayer === 1;
        this.dom.playerTurnSlot.classList.toggle('active', isPlayerTurn);
        this.dom.cpuTurnSlot.classList.toggle('active', !isPlayerTurn);
    }

    /* ──────────────────────────────────────────
       게임 종료 처리 & 결과 화면 전환
    ────────────────────────────────────────── */
    _endGame(winner) {
        if (this.timerInterval) clearInterval(this.timerInterval);

        this.dom.resultCard.classList.remove('win', 'loss', 'draw');

        if (winner === 1) {
            this.sound.playVictorySound();
            this.dom.resultVerdict.textContent  = "YOU WIN!";
            this.dom.resultSubtitle.textContent = "축하합니다! 완벽한 승리로 AI를 굴복시켰습니다.";
            this.dom.resultTrophy.textContent   = "🏆";
            this.dom.resultCard.classList.add('win');
            this._triggerConfetti();
        } else if (winner === 2) {
            this.sound.playDefeatSound();
            this.dom.resultVerdict.textContent  = "CPU WIN";
            this.dom.resultSubtitle.textContent = "아쉽게도 패배했습니다. 다음 판에는 꼭 복수하세요!";
            this.dom.resultTrophy.textContent   = "💀";
            this.dom.resultCard.classList.add('loss');
        } else {
            this.sound.playDefeatSound();
            this.dom.resultVerdict.textContent  = "DRAW GAME";
            this.dom.resultSubtitle.textContent = "서로 양보 없는 치열한 승부였습니다!";
            this.dom.resultTrophy.textContent   = "🤝";
            this.dom.resultCard.classList.add('draw');
        }

        const sec = this.engine.elapsedTime;
        this.dom.resTime.textContent      = `${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`;
        this.dom.resTurns.textContent     = `${this.engine.turnCount}회`;
        this.dom.resDifficulty.textContent = this.difficulty.toUpperCase();

        this._switchScene('result');
    }

    /* ──────────────────────────────────────────
       음소거 아이콘 갱신
    ────────────────────────────────────────── */
    _updateMuteIcon(isMuted) {
        this.dom.muteIcon.innerHTML = isMuted
            ? `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
               <line x1="23" y1="9" x2="17" y2="15"></line>
               <line x1="17" y1="9" x2="23" y2="15"></line>`
            : `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
               <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>`;
        this.dom.btnMute.classList.toggle('muted', isMuted);
    }

    /* ──────────────────────────────────────────
       배경 성좌 파티클 (Canvas)
    ────────────────────────────────────────── */
    _initBackgroundEffects() {
        const canvas = this.dom.bgCanvas;
        const ctx    = canvas.getContext('2d');

        const resize = () => {
            canvas.width  = window.innerWidth;
            canvas.height = window.innerHeight;
        };
        window.addEventListener('resize', resize);
        resize();

        for (let i = 0; i < 35; i++) {
            this.bgParticles.push({
                x     : Math.random() * canvas.width,
                y     : Math.random() * canvas.height,
                radius: Math.random() * 1.5 + 0.8,
                vx    : (Math.random() - 0.5) * 0.15,
                vy    : (Math.random() - 0.5) * 0.15,
                alpha : Math.random() * 0.3 + 0.1,
            });
        }

        const animate = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = 'rgba(234, 197, 150, 0.025)';
            ctx.lineWidth   = 1;

            for (let i = 0; i < this.bgParticles.length; i++) {
                const p = this.bgParticles[i];
                p.x += p.vx;
                p.y += p.vy;
                if (p.x < 0 || p.x > canvas.width)  p.vx *= -1;
                if (p.y < 0 || p.y > canvas.height)  p.vy *= -1;

                ctx.fillStyle = `rgba(234, 197, 150, ${p.alpha})`;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                ctx.fill();

                for (let j = i + 1; j < this.bgParticles.length; j++) {
                    const q = this.bgParticles[j];
                    if (Math.hypot(p.x - q.x, p.y - q.y) < 180) {
                        ctx.beginPath();
                        ctx.moveTo(p.x, p.y);
                        ctx.lineTo(q.x, q.y);
                        ctx.stroke();
                    }
                }
            }
            requestAnimationFrame(animate);
        };
        animate();
    }

    /* ──────────────────────────────────────────
       컨페티 클리어
    ────────────────────────────────────────── */
    _clearConfetti() {
        this.confettiActive    = false;
        this.confettiParticles = [];
        const ctx = this.dom.confettiCanvas.getContext('2d');
        ctx.clearRect(0, 0, this.dom.confettiCanvas.width, this.dom.confettiCanvas.height);
    }

    /* ──────────────────────────────────────────
       컨페티 폭죽 연출 (Canvas)
    ────────────────────────────────────────── */
    _triggerConfetti() {
        const canvas = this.dom.confettiCanvas;
        const ctx    = canvas.getContext('2d');

        const resize = () => {
            canvas.width  = window.innerWidth;
            canvas.height = window.innerHeight;
        };
        window.addEventListener('resize', resize);
        resize();

        this._clearConfetti();
        this.confettiActive = true;

        const COLORS = ['#eac596','#d97706','#f5f4f0','#ffffff','#fcd34d','#f59e0b','#fbbf24','#78350f'];

        for (let i = 0; i < 130; i++) {
            this.confettiParticles.push({
                x            : canvas.width  / 2 + (Math.random() - 0.5) * 40,
                y            : canvas.height * 0.62 + (Math.random() - 0.5) * 40,
                radius       : Math.random() * 5 + 4,
                color        : COLORS[Math.floor(Math.random() * COLORS.length)],
                vx           : (Math.random() - 0.5) * 16,
                vy           : (Math.random() * -13) - 7,
                rotation     : Math.random() * Math.PI * 2,
                rotationSpeed: (Math.random() - 0.5) * 0.22,
                opacity      : 1,
            });
        }

        const render = () => {
            if (!this.confettiActive) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                return;
            }

            ctx.clearRect(0, 0, canvas.width, canvas.height);

            for (let i = this.confettiParticles.length - 1; i >= 0; i--) {
                const p = this.confettiParticles[i];
                p.x  += p.vx;
                p.y  += p.vy;
                p.vy += 0.35;
                p.vx *= 0.98;
                p.rotation += p.rotationSpeed;
                p.opacity  -= 0.008;

                if (p.opacity <= 0 || p.y > canvas.height + 25) {
                    this.confettiParticles.splice(i, 1);
                    continue;
                }

                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rotation);
                ctx.fillStyle   = p.color;
                ctx.globalAlpha = p.opacity;
                ctx.beginPath();
                ctx.rect(-p.radius, -p.radius, p.radius * 2, p.radius * 1.3);
                ctx.fill();
                ctx.restore();
            }

            if (this.confettiActive && this.confettiParticles.length > 0) {
                requestAnimationFrame(render);
            } else {
                this._clearConfetti();
            }
        };
        render();
    }
}

// 페이지 로드 완료 후 컨트롤러 실행
document.addEventListener('DOMContentLoaded', () => {
    new GameController();
});
