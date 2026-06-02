/* ==========================================================================
   OMOK: NEON to CLASSIC - AI DECISION MODULE (ai.js)
   ========================================================================== */

class OmokAI {
    constructor(boardSize = 18) {
        this.boardSize = boardSize;
        this.center = (this.boardSize - 1) / 2;
    }

    // 다음 최선 수 계산
    getNextMove(board, difficulty) {
        const emptyCells = this.getEmptyCells(board);
        if (emptyCells.length === 0) return null;

        // 첫 턴이고 판이 비어있으면 중앙 선점
        if (emptyCells.length === this.boardSize * this.boardSize) {
            const mid = Math.floor(this.boardSize / 2);
            return { row: mid, col: mid };
        }

        // 1. 쉬움(Easy) 난이도: 40% 확률 실수, 0.4 소극 수비
        if (difficulty === 'easy') {
            if (Math.random() < 0.4) {
                const randomIndex = Math.floor(Math.random() * emptyCells.length);
                return emptyCells[randomIndex];
            }
            return this.calculateBestMove(board, 0.4);
        }
        
        // 2. 보통(Normal) 난이도: 15% 확률 실수, 0.75 균형 수비
        if (difficulty === 'normal') {
            if (Math.random() < 0.15) {
                const randomIndex = Math.floor(Math.random() * emptyCells.length);
                return emptyCells[randomIndex];
            }
            return this.calculateBestMove(board, 0.75);
        }

        // 3. 어려움(Hard) 난이도: 실수 없음, 1.15 완전 철벽 수비 및 적극 공격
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

// 브라우저 전역 공간에 노출
window.OmokAI = OmokAI;
