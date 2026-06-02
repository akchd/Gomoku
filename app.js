/* ==========================================================================
   OMOK: NEON to CLASSIC (18x18 BOARD) - INTEGRATED GAME CONTROLLER (app.js)
   ========================================================================== */

// 🔊 1. Web Audio API 기반 효과음 합성 시스템
class SoundManager {
    constructor() {
        this.ctx = null;
        this.isMuted = false;
    }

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

    // 바둑돌 착수음 (전통 원목 보드 위에 진짜 바둑돌이 탁! 떨어지는 맑은 고주파 타격감)
    playStoneSound() {
        if (this.isMuted) return;
        this.init();

        const now = this.ctx.currentTime;
        
        // 메인 타격톤
        const osc = this.ctx.createOscillator();
        const gainOsc = this.ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(750, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.09);
        
        gainOsc.gain.setValueAtTime(0.35, now);
        gainOsc.gain.exponentialRampToValueAtTime(0.01, now + 0.09);
        
        osc.connect(gainOsc);
        gainOsc.connect(this.ctx.destination);
        
        // 딱딱한 바둑돌 고주파 부딪히는 소리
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
        
        osc.start(now);
        osc.stop(now + 0.12);
        noise.start(now);
        noise.stop(now + 0.04);
    }

    // 승리 효과음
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

    // 패배 효과음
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

const soundManager = new SoundManager();


// 🧠 2. 18x18 오목 규칙 판정 엔진
class GameEngine {
    constructor() {
        this.boardSize = 18; // 10x10에서 18x18로 보드판 확장
        this.board = [];
        this.currentPlayer = 1;
        this.gameOver = false;
        this.winner = null;
        this.winningLine = [];
        this.turnCount = 0;
        this.startTime = null;
        this.elapsedTime = 0;
        this.reset();
    }

    reset() {
        this.board = Array(this.boardSize).fill(null).map(() => Array(this.boardSize).fill(0));
        this.currentPlayer = 1;
        this.gameOver = false;
        this.winner = null;
        this.winningLine = [];
        this.turnCount = 0;
        this.startTime = Date.now();
        this.elapsedTime = 0;
    }

    updateElapsedTime() {
        if (this.gameOver || !this.startTime) return this.elapsedTime;
        this.elapsedTime = Math.floor((Date.now() - this.startTime) / 1000);
        return this.elapsedTime;
    }

    placeStone(row, col) {
        if (this.gameOver) return false;
        if (row < 0 || row >= this.boardSize || col < 0 || col >= this.boardSize) return false;
        if (this.board[row][col] !== 0) return false;

        this.board[row][col] = this.currentPlayer;
        this.turnCount++;

        const winCoords = this.checkWin(row, col);
        if (winCoords) {
            this.gameOver = true;
            this.winner = this.currentPlayer;
            this.winningLine = winCoords;
            this.updateElapsedTime();
            return { success: true, win: true, winningLine: winCoords };
        }

        if (this.isBoardFull()) {
            this.gameOver = true;
            this.winner = 0;
            this.updateElapsedTime();
            return { success: true, win: false, draw: true };
        }

        this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
        return { success: true, win: false };
    }

    isBoardFull() {
        for (let r = 0; r < this.boardSize; r++) {
            for (let c = 0; c < this.boardSize; c++) {
                if (this.board[r][c] === 0) return false;
            }
        }
        return true;
    }

    checkWin(row, col) {
        const player = this.board[row][col];
        if (player === 0) return null;

        const directions = [
            [[0, 1], [0, -1]],
            [[1, 0], [-1, 0]],
            [[1, 1], [-1, -1]],
            [[-1, 1], [1, -1]]
        ];

        for (const axes of directions) {
            const connectedStones = [{ r: row, c: col }];

            for (const [dr, dc] of axes) {
                let r = row + dr;
                let c = col + dc;

                while (
                    r >= 0 && r < this.boardSize &&
                    c >= 0 && c < this.boardSize &&
                    this.board[r][c] === player
                ) {
                    connectedStones.push({ r, c });
                    r += dr;
                    c += dc;
                }
            }

            if (connectedStones.length >= 5) {
                connectedStones.sort((a, b) => {
                    if (a.r !== b.r) return a.r - b.r;
                    return a.c - b.c;
                });
                return connectedStones.slice(0, 5);
            }
        }

        return null;
    }
}


// 🤖 3. 휴리스틱 기반 인공지능 (AI) 의사결정 모듈
class OmokAI {
    constructor(boardSize = 18) {
        this.boardSize = boardSize;
        this.center = (this.boardSize - 1) / 2;
    }

    getNextMove(board, difficulty) {
        const emptyCells = this.getEmptyCells(board);
        if (emptyCells.length === 0) return null;

        if (emptyCells.length === this.boardSize * this.boardSize) {
            const mid = Math.floor(this.boardSize / 2);
            return { row: mid, col: mid };
        }

        // 1. 쉬움(Easy) 난이도: 40% 확률로 무작위 실수 유발, 소극적 수비(0.4)
        if (difficulty === 'easy') {
            if (Math.random() < 0.4) {
                const randomIndex = Math.floor(Math.random() * emptyCells.length);
                return emptyCells[randomIndex];
            }
            return this.calculateBestMove(board, 0.4);
        }
        
        // 2. 보통(Normal) 난이도: 15% 확률로 가벼운 실수 유발, 적당한 수비(0.75)
        if (difficulty === 'normal') {
            if (Math.random() < 0.15) {
                const randomIndex = Math.floor(Math.random() * emptyCells.length);
                return emptyCells[randomIndex];
            }
            return this.calculateBestMove(board, 0.75);
        }

        // 3. 어려움(Hard) 난이도: 실수 절대 없음, 철저한 공격/방어(1.15)
        return this.calculateBestMove(board, 1.15);
    }

    getEmptyCells(board) {
        const cells = [];
        for (let r = 0; r < this.boardSize; r++) {
            for (let c = 0; c < this.boardSize; c++) {
                if (board[r][c] === 0) {
                    cells.push({ row: r, col: c });
                }
            }
        }
        return cells;
    }

    calculateBestMove(board, defenseWeight) {
        const emptyCells = this.getEmptyCells(board);
        let bestScore = -Infinity;
        let bestMoves = [];

        for (const cell of emptyCells) {
            const { row, col } = cell;

            const attackScore = this.evaluatePosition(board, row, col, 2);
            const defenseScore = this.evaluatePosition(board, row, col, 1);

            const distFromCenter = Math.abs(row - this.center) + Math.abs(col - this.center);
            // 18x18 맞춤형 중심부 보너스
            const centerBonus = (this.boardSize * 2 - distFromCenter) * 0.9;

            const totalScore = attackScore + (defenseScore * defenseWeight) + centerBonus;

            if (totalScore > bestScore) {
                bestScore = totalScore;
                bestMoves = [{ row, col }];
            } else if (totalScore === bestScore) {
                bestMoves.push({ row, col });
            }
        }

        const selectIndex = Math.floor(Math.random() * bestMoves.length);
        return bestMoves[selectIndex];
    }

    evaluatePosition(board, r, c, player) {
        let totalVal = 0;
        const opponent = player === 1 ? 2 : 1;

        const directions = [
            [0, 1], [1, 0], [1, 1], [-1, 1]
        ];

        for (const [dr, dc] of directions) {
            for (let i = 0; i < 5; i++) {
                const startR = r - i * dr;
                const startC = c - i * dc;

                let isValid = true;
                let countMy = 0;
                let countOpp = 0;

                for (let k = 0; k < 5; k++) {
                    const currR = startR + k * dr;
                    const currC = startC + k * dc;

                    if (currR < 0 || currR >= this.boardSize || currC < 0 || currC >= this.boardSize) {
                        isValid = false;
                        break;
                    }

                    const stone = board[currR][currC];
                    if (currR === r && currC === c) {
                        countMy++;
                    } else if (stone === player) {
                        countMy++;
                    } else if (stone === opponent) {
                        countOpp++;
                    }
                }

                if (!isValid) continue;
                if (countOpp > 0) continue;

                switch (countMy) {
                    case 5:
                        totalVal += 100000;
                        break;
                    case 4:
                        totalVal += 15000;
                        break;
                    case 3:
                        totalVal += 2000;
                        break;
                    case 2:
                        totalVal += 200;
                        break;
                    case 1:
                        totalVal += 10;
                        break;
                }
            }
        }

        return totalVal;
    }
}


// 🕹️ 4. 메인 어플리케이션 인터랙션 컨트롤러
class GameController {
    constructor() {
        this.engine = new GameEngine();
        this.ai = new OmokAI(18); // 18x18 AI 초기화
        
        this.difficulty = 'easy';
        this.timerInterval = null;
        
        this.dom = {
            introScene: document.getElementById('intro-scene'),
            gameScene: document.getElementById('game-scene'),
            resultScene: document.getElementById('result-scene'),
            
            btnStart: document.getElementById('btn-start'),
            btnSurrender: document.getElementById('btn-surrender'),
            btnReplay: document.getElementById('btn-replay'),
            btnMenu: document.getElementById('btn-menu'),
            btnMute: document.getElementById('btn-mute'),
            muteIcon: document.getElementById('mute-icon'),
            difficultySelector: document.getElementById('difficulty-selector'),
            
            board: document.getElementById('omok-board'),
            timer: document.getElementById('game-timer'),
            statTurn: document.getElementById('stat-turn'),
            currentDiffBadge: document.getElementById('current-diff-badge'),
            playerTurnSlot: document.getElementById('player-turn-slot'),
            cpuTurnSlot: document.getElementById('cpu-turn-slot'),
            cpuThinkingOverlay: document.getElementById('cpu-thinking-overlay'),
            
            winLineLayer: document.getElementById('win-line-layer'),
            winLine: document.getElementById('win-line'),
            
            resultCard: document.querySelector('.result-card'),
            resultTrophy: document.getElementById('result-trophy-icon'),
            resultVerdict: document.getElementById('result-verdict'),
            resultSubtitle: document.getElementById('result-subtitle-text'),
            resTime: document.getElementById('res-time'),
            resTurns: document.getElementById('res-turns'),
            resDifficulty: document.getElementById('res-difficulty'),
            
            bgCanvas: document.getElementById('bg-particles'),
            confettiCanvas: document.getElementById('confetti-canvas')
        };

        this.bgParticles = [];
        this.confettiParticles = [];
        this.confettiActive = false;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.initBackgroundEffects();
        this.renderBoardSkeleton();
    }

    setupEventListeners() {
        this.dom.difficultySelector.addEventListener('click', (e) => {
            const btn = e.target.closest('.diff-btn');
            if (!btn) return;
            
            this.dom.difficultySelector.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            this.difficulty = btn.dataset.difficulty;
            soundManager.init();
        });

        this.dom.btnStart.addEventListener('click', () => {
            soundManager.init();
            soundManager.playStoneSound();
            this.switchScene('game');
            this.startNewGame();
        });

        this.dom.btnSurrender.addEventListener('click', () => {
            if (this.engine.gameOver) return;
            this.endGame(2);
        });

        this.dom.btnReplay.addEventListener('click', () => {
            soundManager.playStoneSound();
            this.switchScene('game');
            this.startNewGame();
        });

        this.dom.btnMenu.addEventListener('click', () => {
            soundManager.playStoneSound();
            this.switchScene('intro');
        });

        this.dom.btnMute.addEventListener('click', () => {
            const isMuted = soundManager.toggleMute();
            this.updateMuteIcon(isMuted);
        });
    }

    switchScene(sceneName) {
        this.dom.introScene.classList.remove('active');
        this.dom.gameScene.classList.remove('active');
        this.dom.resultScene.classList.remove('active');

        this.clearConfetti();
        
        if (sceneName === 'intro') {
            this.dom.introScene.classList.add('active');
        } else if (sceneName === 'game') {
            this.dom.gameScene.classList.add('active');
        } else if (sceneName === 'result') {
            this.dom.resultScene.classList.add('active');
        }
    }

    clearConfetti() {
        this.confettiActive = false;
        this.confettiParticles = [];
        
        const canvas = this.dom.confettiCanvas;
        if (canvas) {
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    }

    renderBoardSkeleton() {
        this.dom.board.innerHTML = '';
        const size = 18; // 18x18 보드판 렌더링
        
        // 18x18 보드 크기에 기하학적 대칭을 맞춘 전통 화점(Star Point) 좌표 배열 정의
        const starPoints = [
            [3, 3], [3, 8], [3, 14],
            [8, 3], [8, 8], [8, 14],
            [14, 3], [14, 8], [14, 14]
        ];

        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                const cell = document.createElement('div');
                cell.className = 'board-cell';
                cell.dataset.row = r;
                cell.dataset.col = c;
                
                // 화점 클래스 추가 여부 검사
                const isStar = starPoints.some(([sr, sc]) => sr === r && sc === c);
                if (isStar) {
                    cell.classList.add('star-point');
                }

                cell.addEventListener('mouseenter', () => {
                    if (this.engine.gameOver || this.engine.currentPlayer !== 1 || this.engine.board[r][c] !== 0) return;
                    const ghost = document.createElement('div');
                    ghost.className = 'ghost-stone';
                    cell.appendChild(ghost);
                });

                cell.addEventListener('mouseleave', () => {
                    const ghost = cell.querySelector('.ghost-stone');
                    if (ghost) ghost.remove();
                });

                cell.addEventListener('click', () => {
                    this.handlePlayerMove(r, c);
                });

                this.dom.board.appendChild(cell);
            }
        }
    }

    startNewGame() {
        this.clearConfetti();
        this.engine.reset();
        
        const cells = this.dom.board.querySelectorAll('.board-cell');
        cells.forEach(cell => {
            const stone = cell.querySelector('.stone');
            if (stone) stone.remove();
            const ghost = cell.querySelector('.ghost-stone');
            if (ghost) ghost.remove();
        });

        this.dom.winLine.setAttribute('x1', '0');
        this.dom.winLine.setAttribute('y1', '0');
        this.dom.winLine.setAttribute('x2', '0');
        this.dom.winLine.setAttribute('y2', '0');

        this.dom.currentDiffBadge.textContent = this.difficulty.toUpperCase();
        this.dom.currentDiffBadge.className = `difficulty-badge ${this.difficulty}`;

        this.dom.statTurn.textContent = '0';
        this.dom.timer.textContent = '00:00';
        
        this.updateTurnIndicator();
        this.dom.cpuThinkingOverlay.classList.remove('active');

        if (this.timerInterval) clearInterval(this.timerInterval);
        this.timerInterval = setInterval(() => {
            const sec = this.engine.updateElapsedTime();
            const minStr = String(Math.floor(sec / 60)).padStart(2, '0');
            const secStr = String(sec % 60).padStart(2, '0');
            this.dom.timer.textContent = `${minStr}:${secStr}`;
        }, 1000);
    }

    handlePlayerMove(row, col) {
        if (this.engine.gameOver) return;
        if (this.engine.currentPlayer !== 1) return;
        if (this.engine.board[row][col] !== 0) return;

        soundManager.playStoneSound();

        const cell = this.dom.board.querySelector(`[data-row="${row}"][data-col="${col}"]`);
        const ghost = cell.querySelector('.ghost-stone');
        if (ghost) ghost.remove();

        this.renderStone(row, col, 1);

        const result = this.engine.placeStone(row, col);
        this.dom.statTurn.textContent = this.engine.turnCount;

        if (result.success) {
            if (result.win) {
                this.drawWinningLine(result.winningLine);
                setTimeout(() => this.endGame(1), 1200);
            } else if (result.draw) {
                setTimeout(() => this.endGame(0), 1200);
            } else {
                this.updateTurnIndicator();
                this.triggerCPUTurn();
            }
        }
    }

    triggerCPUTurn() {
        if (this.engine.gameOver || this.engine.currentPlayer !== 2) return;

        this.dom.cpuThinkingOverlay.classList.add('active');
        const delay = 650 + Math.random() * 250;
        
        setTimeout(() => {
            if (this.engine.gameOver) return;

            const cpuMove = this.ai.getNextMove(this.engine.board, this.difficulty);
            
            if (cpuMove) {
                const { row, col } = cpuMove;

                soundManager.playStoneSound();
                this.renderStone(row, col, 2);

                const result = this.engine.placeStone(row, col);
                this.dom.statTurn.textContent = this.engine.turnCount;

                this.dom.cpuThinkingOverlay.classList.remove('active');

                if (result.success) {
                    if (result.win) {
                        this.drawWinningLine(result.winningLine);
                        setTimeout(() => this.endGame(2), 1200);
                    } else if (result.draw) {
                        setTimeout(() => this.endGame(0), 1200);
                    } else {
                        this.updateTurnIndicator();
                    }
                }
            } else {
                this.dom.cpuThinkingOverlay.classList.remove('active');
                this.endGame(0);
            }
        }, delay);
    }

    renderStone(row, col, player) {
        const lastStones = this.dom.board.querySelectorAll('.stone.last-move');
        lastStones.forEach(s => s.classList.remove('last-move'));

        const cell = this.dom.board.querySelector(`[data-row="${row}"][data-col="${col}"]`);
        if (!cell) return;

        const stone = document.createElement('div');
        stone.className = `stone ${player === 1 ? 'player-stone' : 'cpu-stone'} last-move`;
        cell.appendChild(stone);
    }

    // 💡 18x18 보드 정밀 환산 승리 선 드로잉
    drawWinningLine(coords) {
        if (!coords || coords.length < 5) return;

        const startCell = coords[0];
        const endCell = coords[coords.length - 1];

        // 18분할 비례 환산 스케일 값 연산 (각 셀의 중앙 좌표 비중 계산)
        const scale = 100 / 18;
        const x1 = (startCell.c + 0.5) * scale;
        const y1 = (startCell.r + 0.5) * scale;
        const x2 = (endCell.c + 0.5) * scale;
        const y2 = (endCell.r + 0.5) * scale;

        this.dom.winLine.setAttribute('x1', `${x1}`);
        this.dom.winLine.setAttribute('y1', `${y1}`);
        this.dom.winLine.setAttribute('x2', `${x2}`);
        this.dom.winLine.setAttribute('y2', `${y2}`);

        this.dom.winLine.style.animation = 'none';
        this.dom.winLine.offsetHeight;
        this.dom.winLine.style.animation = null;
    }

    updateTurnIndicator() {
        if (this.engine.currentPlayer === 1) {
            this.dom.playerTurnSlot.classList.add('active');
            this.dom.cpuTurnSlot.classList.remove('active');
        } else {
            this.dom.playerTurnSlot.classList.remove('active');
            this.dom.cpuTurnSlot.classList.add('active');
        }
    }

    endGame(winner) {
        if (this.timerInterval) clearInterval(this.timerInterval);
        this.dom.resultCard.classList.remove('win', 'loss', 'draw');
        
        if (winner === 1) {
            soundManager.playVictorySound();
            this.dom.resultVerdict.textContent = "YOU WIN!";
            this.dom.resultSubtitle.textContent = "축하합니다! 완벽한 승리로 AI를 굴복시켰습니다.";
            this.dom.resultTrophy.textContent = "🏆";
            this.dom.resultCard.classList.add('win');
            this.triggerConfetti();
        } else if (winner === 2) {
            soundManager.playDefeatSound();
            this.dom.resultVerdict.textContent = "CPU WIN";
            this.dom.resultSubtitle.textContent = "아쉽게도 패배했습니다. 다음 판에는 꼭 복수하세요!";
            this.dom.resultTrophy.textContent = "💀";
            this.dom.resultCard.classList.add('loss');
        } else {
            soundManager.playDefeatSound();
            this.dom.resultVerdict.textContent = "DRAW GAME";
            this.dom.resultSubtitle.textContent = "서로 양보 없는 치열한 승부였습니다!";
            this.dom.resultTrophy.textContent = "🤝";
            this.dom.resultCard.classList.add('draw');
        }

        const sec = this.engine.elapsedTime;
        const minStr = String(Math.floor(sec / 60)).padStart(2, '0');
        const secStr = String(sec % 60).padStart(2, '0');
        
        this.dom.resTime.textContent = `${minStr}:${secStr}`;
        this.dom.resTurns.textContent = `${this.engine.turnCount}회`;
        this.dom.resDifficulty.textContent = this.difficulty.toUpperCase();

        this.switchScene('result');
    }

    updateMuteIcon(isMuted) {
        if (isMuted) {
            this.dom.muteIcon.innerHTML = `
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                <line x1="23" y1="9" x2="17" y2="15"></line>
                <line x1="17" y1="9" x2="23" y2="15"></line>
            `;
            this.dom.btnMute.classList.add('muted');
        } else {
            this.dom.muteIcon.innerHTML = `
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
            `;
            this.dom.btnMute.classList.remove('muted');
        }
    }

    initBackgroundEffects() {
        const canvas = this.dom.bgCanvas;
        const ctx = canvas.getContext('2d');
        
        const resizeCanvas = () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        };
        window.addEventListener('resize', resizeCanvas);
        resizeCanvas();

        const particleCount = 35;
        this.bgParticles = [];
        for (let i = 0; i < particleCount; i++) {
            this.bgParticles.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                radius: Math.random() * 1.5 + 0.8,
                vx: (Math.random() - 0.5) * 0.15,
                vy: (Math.random() - 0.5) * 0.15,
                alpha: Math.random() * 0.3 + 0.1
            });
        }

        const animateBg = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = 'rgba(234, 197, 150, 0.025)';
            ctx.lineWidth = 1;
            
            for (let i = 0; i < this.bgParticles.length; i++) {
                const p1 = this.bgParticles[i];
                
                p1.x += p1.vx;
                p1.y += p1.vy;
                
                if (p1.x < 0 || p1.x > canvas.width) p1.vx *= -1;
                if (p1.y < 0 || p1.y > canvas.height) p1.vy *= -1;
                
                ctx.fillStyle = `rgba(234, 197, 150, ${p1.alpha})`;
                ctx.beginPath();
                ctx.arc(p1.x, p1.y, p1.radius, 0, Math.PI * 2);
                ctx.fill();

                for (let j = i + 1; j < this.bgParticles.length; j++) {
                    const p2 = this.bgParticles[j];
                    const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
                    if (dist < 180) {
                        ctx.beginPath();
                        ctx.moveTo(p1.x, p1.y);
                        ctx.lineTo(p2.x, p2.y);
                        ctx.stroke();
                    }
                }
            }
            requestAnimationFrame(animateBg);
        };
        animateBg();
    }

    triggerConfetti() {
        const canvas = this.dom.confettiCanvas;
        const ctx = canvas.getContext('2d');
        
        const resizeConfetti = () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        };
        window.addEventListener('resize', resizeConfetti);
        resizeConfetti();

        this.clearConfetti();
        this.confettiActive = true;
        this.confettiParticles = [];

        const colors = [
            '#eac596', '#d97706', '#f5f4f0', '#ffffff', 
            '#fcd34d', '#f59e0b', '#fbbf24', '#78350f'
        ];

        for (let i = 0; i < 130; i++) {
            this.confettiParticles.push({
                x: canvas.width / 2 + (Math.random() - 0.5) * 40,
                y: canvas.height * 0.62 + (Math.random() - 0.5) * 40,
                radius: Math.random() * 5 + 4,
                color: colors[Math.floor(Math.random() * colors.length)],
                vx: (Math.random() - 0.5) * 16,
                vy: (Math.random() * -13) - 7,
                rotation: Math.random() * Math.PI * 2,
                rotationSpeed: (Math.random() - 0.5) * 0.22,
                opacity: 1
            });
        }

        const renderConfetti = () => {
            if (!this.confettiActive) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                return;
            }
            
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            
            for (let i = this.confettiParticles.length - 1; i >= 0; i--) {
                const p = this.confettiParticles[i];
                
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.35;
                p.vx *= 0.98;
                p.rotation += p.rotationSpeed;
                p.opacity -= 0.008;
                
                if (p.opacity <= 0 || p.y > canvas.height + 25) {
                    this.confettiParticles.splice(i, 1);
                    continue;
                }

                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rotation);
                ctx.fillStyle = p.color;
                ctx.globalAlpha = p.opacity;
                
                ctx.beginPath();
                ctx.rect(-p.radius, -p.radius, p.radius * 2, p.radius * 1.3);
                ctx.fill();
                
                ctx.restore();
            }

            if (this.confettiActive && this.confettiParticles.length > 0) {
                requestAnimationFrame(renderConfetti);
            } else {
                this.clearConfetti();
            }
        };
        renderConfetti();
    }
}

// 초기 구동 트리거
document.addEventListener('DOMContentLoaded', () => {
    new GameController();
});
