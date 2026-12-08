/**
 * UZ CHESS GAMES — Ko'p Darajali Sun'iy Intellekt (Alpha-Beta Minimax + Pozitsion Baholash)
 * Darajalar: juda_oson, oson, ortacha, qiyin, professional
 */
import { Chess } from 'chess.js';

const PIECE_BASE = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables (from White's perspective, rank 8 -> rank 1)
const PST = {
  p: [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5,  5, 10, 27, 27, 10,  5,  5],
    [0,  0,  0, 24, 24,  0,  0,  0],
    [5, -5,-10,  0,  0,-10, -5,  5],
    [5, 10, 10,-22,-22, 10, 10,  5],
    [0,  0,  0,  0,  0,  0,  0,  0],
  ],
  n: [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,  0,  0,  0,  0,-20,-40],
    [-30,  0, 10, 15, 15, 10,  0,-30],
    [-30,  5, 15, 20, 20, 15,  5,-30],
    [-30,  0, 15, 20, 20, 15,  0,-30],
    [-30,  5, 10, 15, 15, 10,  5,-30],
    [-40,-20,  0,  5,  5,  0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50],
  ],
  b: [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5, 10, 10,  5,  0,-10],
    [-10,  5,  5, 10, 10,  5,  5,-10],
    [-10,  0, 10, 10, 10, 10,  0,-10],
    [-10, 10, 10, 10, 10, 10, 10,-10],
    [-10,  5,  0,  0,  0,  0,  5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20],
  ],
  r: [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [5, 10, 10, 10, 10, 10, 10,  5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [0,  0,  0,  5,  5,  0,  0,  0],
  ],
  q: [
    [-20,-10,-10, -5, -5,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5,  5,  5,  5,  0,-10],
    [-5,   0,  5,  5,  5,  5,  0, -5],
    [0,    0,  5,  5,  5,  5,  0, -5],
    [-10,  5,  5,  5,  5,  5,  0,-10],
    [-10,  0,  5,  0,  0,  0,  0,-10],
    [-20,-10,-10, -5, -5,-10,-10,-20],
  ],
  k: [
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-20,-30,-30,-40,-40,-30,-30,-20],
    [-10,-20,-20,-20,-20,-20,-20,-10],
    [20,  20,  0,  0,  0,  0, 20, 20],
    [20,  30, 10,  0,  0, 10, 30, 20],
  ],
};

export const AI_LEVELS = {
  juda_oson: { label: 'Juda oson', depth: 1, noise: 180 },
  oson: { label: 'Oson', depth: 1, noise: 65 },
  ortacha: { label: 'O‘rtacha', depth: 2, noise: 18 },
  qiyin: { label: 'Qiyin', depth: 3, noise: 4 },
  professional: { label: 'Professional', depth: 3, noise: 0, quiescence: true },
};

/**
 * Taxtani White nuqtai nazaridan baholaydi (+ oqlar ustun, - qoralar ustun)
 */
export function evaluatePosition(chess) {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -99999 : 99999;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) {
    return 0;
  }

  const board = chess.board();
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const base = PIECE_BASE[piece.type] || 0;
      const pstRow = piece.color === 'w' ? r : 7 - r;
      const pos = PST[piece.type]?.[pstRow]?.[c] || 0;
      const val = base + pos;
      score += piece.color === 'w' ? val : -val;
    }
  }

  if (chess.inCheck()) {
    score += chess.turn() === 'w' ? -35 : 35;
  }

  return score;
}

function orderMoves(moves) {
  return moves.sort((a, b) => {
    const scoreA =
      (a.captured ? PIECE_BASE[a.captured] * 10 - PIECE_BASE[a.piece] : 0) +
      (a.promotion ? 800 : 0) +
      (a.san.includes('+') ? 90 : 0);
    const scoreB =
      (b.captured ? PIECE_BASE[b.captured] * 10 - PIECE_BASE[b.piece] : 0) +
      (b.promotion ? 800 : 0) +
      (b.san.includes('+') ? 90 : 0);
    return scoreB - scoreA;
  });
}

function quiescence(chess, alpha, beta, maximizing, depthLeft = 2) {
  const standPat = evaluatePosition(chess);
  if (depthLeft <= 0 || chess.isGameOver()) return standPat;

  if (maximizing) {
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;
    const captures = orderMoves(chess.moves({ verbose: true }).filter((m) => m.captured || m.promotion));
    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, alpha, beta, false, depthLeft - 1);
      chess.undo();
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  } else {
    if (standPat <= alpha) return alpha;
    if (beta > standPat) beta = standPat;
    const captures = orderMoves(chess.moves({ verbose: true }).filter((m) => m.captured || m.promotion));
    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, alpha, beta, true, depthLeft - 1);
      chess.undo();
      if (score <= alpha) return alpha;
      if (score < beta) beta = score;
    }
    return beta;
  }
}

function alphabeta(chess, depth, alpha, beta, maximizing, useQuiescence) {
  if (chess.isGameOver()) {
    const evalScore = evaluatePosition(chess);
    // Prefer faster checkmates
    return evalScore > 50000 ? evalScore + depth * 100 : evalScore < -50000 ? evalScore - depth * 100 : evalScore;
  }
  if (depth === 0) {
    return useQuiescence ? quiescence(chess, alpha, beta, maximizing, 2) : evaluatePosition(chess);
  }

  const moves = orderMoves(chess.moves({ verbose: true }));
  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = alphabeta(chess, depth - 1, alpha, beta, false, useQuiescence);
      chess.undo();
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = alphabeta(chess, depth - 1, alpha, beta, true, useQuiescence);
      chess.undo();
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function chooseBestMove(fen, levelKey = 'ortacha') {
  const chess = new Chess(fen);
  const moves = orderMoves(chess.moves({ verbose: true }));
  if (moves.length === 0) return null;

  const cfg = AI_LEVELS[levelKey] || AI_LEVELS.ortacha;
  const maximizing = chess.turn() === 'w';

  // For juda_oson, pick among top/mid moves gently so kids can win & learn
  const scored = [];
  for (const move of moves) {
    chess.move(move);
    const val = alphabeta(chess, cfg.depth - 1, -Infinity, Infinity, !maximizing, !!cfg.quiescence);
    chess.undo();
    const jitter = cfg.noise ? (Math.random() - 0.5) * cfg.noise : 0;
    scored.push({ move, score: val + jitter, rawScore: val });
  }

  scored.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));

  if (levelKey === 'juda_oson' && scored.length > 3) {
    const idx = Math.floor(Math.random() * Math.min(4, scored.length));
    return scored[idx].move;
  }
  return scored[0].move;
}

export function getBestHintMove(fen) {
  return chooseBestMove(fen, 'qiyin');
}
