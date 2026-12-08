/**
 * UZ CHESS GAMES — Rasmiy Shaxmat Qoidalari Dvigateli (chess.js v1.4 asosida)
 * Qo'llab-quvvatlaydi: Qonuniy yurishlar, Shoh, Mot, Pat, Rokirovka, O'tib ketishda urish (En passant),
 * Piyoda almashinuvi (Promotion), Uch karra takrorlanish, 50 yurish qoidasi, Yetarli dona yo'qligi.
 */
import { Chess } from 'chess.js';

export const PIECE_NAMES_UZ = {
  p: 'Piyoda',
  n: 'Ot',
  b: 'Fil',
  r: 'Rux',
  q: 'Farzin',
  k: 'Shoh',
};

export const PIECE_UNICODE = {
  wp: '♙',
  wn: '♘',
  wb: '♗',
  wr: '♖',
  wq: '♕',
  wk: '♔',
  bp: '♟',
  bn: '♞',
  bb: '♝',
  br: '♜',
  bq: '♛',
  bk: '♚',
};

export const PIECE_VALUES = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export class ChessGameEngine {
  constructor(fen = null) {
    this.chess = fen ? new Chess(fen) : new Chess();
    this.lastMove = null;
    this.sandboxMode = false;
    this.sandboxBoard = null; // Used for star-collection & kids single-piece training
    this.sandboxTurn = 'w';
    this.sandboxHistory = [];
  }

  loadStandard(fen = null) {
    this.sandboxMode = false;
    this.sandboxBoard = null;
    this.lastMove = null;
    if (fen) {
      this.chess.load(fen);
    } else {
      this.chess.reset();
    }
  }

  /**
   * Bolalar va mashq rejimlari uchun maxsus soddalashtirilgan taxta (masalan, Yulduzcha yig'ish, Ot sarguzashti)
   * Bunda har bir dona o'zining haqiqiy shaxmat qoidalari bo'yicha yuradi.
   */
  loadSandbox(piecesList) {
    this.sandboxMode = true;
    this.sandboxTurn = 'w';
    this.lastMove = null;
    this.sandboxHistory = [];
    this.sandboxBoard = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (const item of piecesList) {
      const { row, col } = this.squareToCoords(item.square);
      this.sandboxBoard[row][col] = {
        type: item.type,
        color: item.color,
        tag: item.tag || null,
      };
    }
  }

  squareToCoords(sq) {
    const fileIdx = FILES.indexOf(sq[0]);
    const rankNum = parseInt(sq[1], 10);
    return { row: 8 - rankNum, col: fileIdx };
  }

  coordsToSquare(row, col) {
    return `${FILES[col]}${8 - row}`;
  }

  getBoardMatrix() {
    if (this.sandboxMode) {
      return this.sandboxBoard.map((r, rIdx) =>
        r.map((cell, cIdx) =>
          cell
            ? {
                square: this.coordsToSquare(rIdx, cIdx),
                type: cell.type,
                color: cell.color,
                tag: cell.tag || null,
              }
            : null
        )
      );
    }
    return this.chess.board();
  }

  getPieceAt(square) {
    if (this.sandboxMode) {
      const { row, col } = this.squareToCoords(square);
      return this.sandboxBoard[row]?.[col] || null;
    }
    return this.chess.get(square) || null;
  }

  turn() {
    return this.sandboxMode ? this.sandboxTurn : this.chess.turn();
  }

  getLegalMovesFrom(square) {
    if (!this.sandboxMode) {
      return this.chess.moves({ square, verbose: true });
    }
    return this._getSandboxMovesFrom(square);
  }

  _getSandboxMovesFrom(square) {
    const piece = this.getPieceAt(square);
    if (!piece) return [];
    const { row, col } = this.squareToCoords(square);
    const moves = [];
    const inBounds = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

    const addIfValid = (r, c) => {
      if (!inBounds(r, c)) return false;
      const target = this.sandboxBoard[r][c];
      const to = this.coordsToSquare(r, c);
      if (!target) {
        moves.push({ from: square, to, piece: piece.type, color: piece.color, san: `${piece.type.toUpperCase()}${to}` });
        return true;
      }
      if (target.color !== piece.color) {
        moves.push({
          from: square,
          to,
          piece: piece.type,
          color: piece.color,
          captured: target.type,
          san: `${piece.type.toUpperCase()}x${to}`,
        });
      }
      return false;
    };

    const slide = (dirs) => {
      for (const [dr, dc] of dirs) {
        let r = row + dr;
        let c = col + dc;
        while (inBounds(r, c)) {
          const cont = addIfValid(r, c);
          if (!cont) break;
          r += dr;
          c += dc;
        }
      }
    };

    if (piece.type === 'k') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr !== 0 || dc !== 0) addIfValid(row + dr, col + dc);
        }
      }
    } else if (piece.type === 'n') {
      const jumps = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1],
      ];
      for (const [dr, dc] of jumps) addIfValid(row + dr, col + dc);
    } else if (piece.type === 'r') {
      slide([[-1, 0], [1, 0], [0, -1], [0, 1]]);
    } else if (piece.type === 'b') {
      slide([[-1, -1], [-1, 1], [1, -1], [1, 1]]);
    } else if (piece.type === 'q') {
      slide([[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]]);
    } else if (piece.type === 'p') {
      const dir = piece.color === 'w' ? -1 : 1;
      const startRow = piece.color === 'w' ? 6 : 1;
      if (inBounds(row + dir, col) && !this.sandboxBoard[row + dir][col]) {
        addIfValid(row + dir, col);
        if (row === startRow && inBounds(row + 2 * dir, col) && !this.sandboxBoard[row + 2 * dir][col]) {
          addIfValid(row + 2 * dir, col);
        }
      }
      for (const dc of [-1, 1]) {
        if (inBounds(row + dir, col + dc)) {
          const diag = this.sandboxBoard[row + dir][col + dc];
          if (diag && diag.color !== piece.color) addIfValid(row + dir, col + dc);
        }
      }
    }

    return moves;
  }

  needsPromotion(from, to) {
    if (this.sandboxMode) return false;
    const moves = this.chess.moves({ square: from, verbose: true });
    return moves.some((m) => m.to === to && m.promotion);
  }

  makeMove(from, to, promotion = 'q') {
    if (this.sandboxMode) {
      const legal = this._getSandboxMovesFrom(from).find((m) => m.to === to);
      if (!legal) return null;
      const f = this.squareToCoords(from);
      const t = this.squareToCoords(to);
      const moving = this.sandboxBoard[f.row][f.col];
      const captured = this.sandboxBoard[t.row][t.col];
      this.sandboxHistory.push({
        from,
        to,
        moving: { ...moving },
        captured: captured ? { ...captured } : null,
      });
      this.sandboxBoard[t.row][t.col] = moving;
      this.sandboxBoard[f.row][f.col] = null;
      if (moving.type === 'p' && (t.row === 0 || t.row === 7)) {
        moving.type = 'q';
      }
      this.lastMove = { from, to, san: legal.san, captured: captured?.type || null };
      return { ...legal, capturedObj: captured };
    }

    try {
      const move = this.chess.move({ from, to, promotion });
      if (!move) return null;
      this.lastMove = move;
      return move;
    } catch {
      return null;
    }
  }

  undo() {
    if (this.sandboxMode) {
      const last = this.sandboxHistory.pop();
      if (!last) return false;
      const f = this.squareToCoords(last.from);
      const t = this.squareToCoords(last.to);
      this.sandboxBoard[f.row][f.col] = last.moving;
      this.sandboxBoard[t.row][t.col] = last.captured;
      this.lastMove = null;
      return true;
    }
    const res = this.chess.undo();
    this.lastMove = null;
    return !!res;
  }

  getKingInCheckSquare() {
    if (this.sandboxMode || !this.chess.inCheck()) return null;
    const turn = this.chess.turn();
    const board = this.chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = board[r][c];
        if (cell && cell.type === 'k' && cell.color === turn) {
          return cell.square;
        }
      }
    }
    return null;
  }

  getGameStatus() {
    if (this.sandboxMode) {
      return { over: false, result: null, reason: null, inCheck: false };
    }

    if (this.chess.isCheckmate()) {
      const winner = this.chess.turn() === 'w' ? 'b' : 'w';
      return {
        over: true,
        result: winner,
        reason: 'Mot! (Checkmate)',
        inCheck: true,
      };
    }

    if (this.chess.isStalemate()) {
      return { over: true, result: 'draw', reason: 'Pat! Yurish qolmadi.', inCheck: false };
    }

    if (this.chess.isThreefoldRepetition()) {
      return { over: true, result: 'draw', reason: 'Uch karra takrorlanish (Durrang).', inCheck: false };
    }

    if (this.chess.isInsufficientMaterial()) {
      return { over: true, result: 'draw', reason: 'Mot qilish uchun donalar yetarli emas.', inCheck: false };
    }

    if (this.chess.isDraw()) {
      return { over: true, result: 'draw', reason: '50 yurish qoidasi bo‘yicha durrang.', inCheck: false };
    }

    return {
      over: false,
      result: null,
      reason: this.chess.inCheck() ? 'Shoh!' : null,
      inCheck: this.chess.inCheck(),
    };
  }

  getHistoryPairs() {
    if (this.sandboxMode) {
      return this.sandboxHistory.map((h, i) => ({
        num: i + 1,
        white: `${h.from}→${h.to}`,
        black: '',
      }));
    }
    const moves = this.chess.history();
    const pairs = [];
    for (let i = 0; i < moves.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        white: moves[i] || '',
        black: moves[i + 1] || '',
      });
    }
    return pairs;
  }

  getCapturedPieces() {
    const start = { p: 8, n: 2, b: 2, r: 2, q: 1 };
    const currentW = { p: 0, n: 0, b: 0, r: 0, q: 0 };
    const currentB = { p: 0, n: 0, b: 0, r: 0, q: 0 };
    const board = this.getBoardMatrix();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = board[r][c];
        if (!cell || cell.type === 'k') continue;
        if (cell.color === 'w') currentW[cell.type] += 1;
        else currentB[cell.type] += 1;
      }
    }
    const lostWhite = [];
    const lostBlack = [];
    for (const t of ['q', 'r', 'b', 'n', 'p']) {
      for (let i = 0; i < Math.max(0, start[t] - currentW[t]); i++) lostWhite.push(PIECE_UNICODE[`w${t}`]);
      for (let i = 0; i < Math.max(0, start[t] - currentB[t]); i++) lostBlack.push(PIECE_UNICODE[`b${t}`]);
    }
    return { lostWhite, lostBlack };
  }

  fen() {
    return this.sandboxMode ? '' : this.chess.fen();
  }
}
