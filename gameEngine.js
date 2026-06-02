/* ==========================================================================
   OMOK: NEON to CLASSIC - GAME ENGINE (gameEngine.js)
   ========================================================================== */

class GameEngine {
    constructor() {
        this.boardSize = 18; // 18x18 규격 유지
        this.board = [];
        this.currentPlayer = 1; // 1: 플레이어(흑돌), 2: 컴퓨터(백돌)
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
            [[0, 1], [0, -1]],  // 가로
            [[1, 0], [-1, 0]],  // 세로
            [[1, 1], [-1, -1]], // 우하향 대각선 (\)
            [[-1, 1], [1, -1]]  // 우상향 대각선 (/)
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

// 브라우저 전역 공간에 노출
window.GameEngine = GameEngine;
