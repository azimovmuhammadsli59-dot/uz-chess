/**
 * UZ CHESS GAMES — Asosiy Ilova Orkestratori va O'yin Arenasi
 * Barcha 8 ta menyu bo'limi, qidiruv, filtrlash, 40 ta o'yin va 3D/2D Shaxmat Arenasi.
 */
import {
  AGE_GROUPS,
  checkAndUnlockAchievements,
  getAgeGroupInfo,
  getThemeById,
  loadProfile,
  saveProfile,
} from './storage.js';
import { soundManager } from './audio.js';
import { renderWelcomeScreen } from './auth.js';
import { renderProfileView, renderSettingsView, renderTournamentsView } from './profile.js';
import { GAME_CATEGORIES, GAMES_CATALOG, MODE_LABELS, getGameById, getGamesByAge } from './games.js';
import { ChessGameEngine, PIECE_NAMES_UZ, PIECE_UNICODE } from './chess-engine.js';
import { AI_LEVELS, chooseBestMove, evaluatePosition, getBestHintMove } from './chess-ai.js';
import { ChessBoard3D } from './3d-board.js';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

const NAV_ITEMS = [
  { id: 'home', label: 'Bosh sahifa' },
  { id: 'all', label: 'Barcha o‘yinlar' },
  { id: 'new', label: 'Yangi o‘yinlar' },
  { id: 'popular', label: 'Mashhur o‘yinlar' },
  { id: 'favorites', label: 'Sevimli o‘yinlar' },
  { id: 'tournaments', label: 'Turnirlar' },
  { id: 'profile', label: 'Mening profilim' },
  { id: 'settings', label: 'Sozlamalar' },
];

const appRoot = document.getElementById('app');

let profile = loadProfile();
soundManager.setPreferences({
  soundEnabled: profile.settings.soundEnabled,
  musicEnabled: profile.settings.musicEnabled,
});

let state = {
  route: 'home', // home, all, new, popular, favorites, tournaments, profile, settings, play
  selectedAgeFilter: profile.ageGroup || '10-15',
  selectedCategory: 'Barcha o‘yinlar',
  searchQuery: '',
  activeGameId: null,
  mobileMenuOpen: false,
};

let activeCleanup = null;

function showToast(msg) {
  document.querySelectorAll('.toast-banner').forEach((el) => el.remove());
  const toast = document.createElement('div');
  toast.className = 'toast-banner';
  toast.textContent = msg;
  document.body.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3200);
}

function getPieceCardSVG(pieceType, accent) {
  const glyphs = { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' };
  const sym = glyphs[pieceType] || '♔';
  return `
    <svg class="game-card-art-svg" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="42" fill="${accent}22" stroke="${accent}" stroke-width="2"/>
      <text x="50" y="65" text-anchor="middle" font-size="52" fill="#f6f4ef">${sym}</text>
    </svg>
  `;
}

function renderGameCard(game) {
  const isFav = profile.favorites.includes(game.id);
  const completed = !!profile.completedGames[game.id];
  const ageInfo = getAgeGroupInfo(game.ageGroup);

  return `
    <article class="game-card">
      <div class="game-card-art" style="background:linear-gradient(135deg, ${game.accentColor}26, rgba(18,20,26,0.95));">
        ${getPieceCardSVG(game.iconPiece, game.accentColor)}
        <div class="game-card-mini-board" aria-hidden="true">
          ${Array.from({ length: 16 })
            .map((_, idx) => {
              const r = Math.floor(idx / 4);
              const c = idx % 4;
              return `<div class="${(r + c) % 2 === 0 ? 'mini-sq-light' : 'mini-sq-dark'}"></div>`;
            })
            .join('')}
        </div>
        <button
          type="button"
          class="fav-icon-btn ${isFav ? 'active' : ''}"
          data-fav-id="${game.id}"
          aria-label="${isFav ? 'Sevimlilardan olib tashlash' : 'Sevimlilarga qo‘shish'}"
          title="${isFav ? 'Sevimlilardan olib tashlash' : 'Sevimlilarga qo‘shish'}"
        >
          ${isFav ? '★' : '☆'}
        </button>
      </div>
      <div class="game-card-body">
        <h3 class="game-card-title">${game.title}</h3>
        <div class="game-card-meta">
          ${ageInfo.label} · ${game.category} · ${game.difficulty}${completed ? ' · Bajarildi' : ''}
        </div>
        <p class="game-card-desc">${game.desc}</p>
        <div class="game-card-footer">
          <span class="game-reward-text tabular-nums">+${game.rewardCoins} tanga</span>
          <button type="button" class="btn-primary play-game-btn" data-game-id="${game.id}">O‘ynash</button>
        </div>
      </div>
    </article>
  `;
}

function bindGameCardEvents(container) {
  container.querySelectorAll('.play-game-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundManager.playClick();
      openGame(btn.getAttribute('data-game-id'));
    });
  });

  container.querySelectorAll('.fav-icon-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-fav-id');
      const idx = profile.favorites.indexOf(id);
      if (idx >= 0) {
        profile.favorites.splice(idx, 1);
        showToast('Sevimlilardan olib tashlandi');
      } else {
        profile.favorites.push(id);
        showToast('Sevimli o‘yinlarga qo‘shildi');
      }
      soundManager.playClick();
      saveProfile(profile);
      renderApp();
    });
  });
}

function openGame(gameId) {
  state.activeGameId = gameId;
  state.route = 'play';
  renderApp();
}

function navigateTo(routeId) {
  soundManager.playClick();
  state.route = routeId;
  state.mobileMenuOpen = false;
  if (routeId !== 'play') state.activeGameId = null;
  renderApp();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderCatalogSection(mainEl, gamesList, title, subtitle, showAgeSwitcher = false) {
  const filtered = gamesList.filter((g) => {
    const matchCat = state.selectedCategory === 'Barcha o‘yinlar' || g.category === state.selectedCategory;
    const q = state.searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      g.title.toLowerCase().includes(q) ||
      g.desc.toLowerCase().includes(q) ||
      g.category.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const isKidsAge = profile.ageGroup === '3-5' || profile.ageGroup === '6-9';
  const heroImg = isKidsAge
    ? '/src/assets/images/kids_chess_kingdom_1796711405186.jpg'
    : '/src/assets/images/hero_grandmaster_chess_1796711404686.jpg';
  const ageInfo = getAgeGroupInfo(profile.ageGroup);

  const heroHTML =
    state.route === 'home'
      ? `
      <section class="hero-split">
        <div class="hero-content">
          <div>
            <div class="hero-kicker">${ageInfo.label} · ${ageInfo.title}</div>
            <h1 class="hero-heading">Xush kelibsiz, ${profile.name}!</h1>
          </div>
          <p class="hero-lead">
            Siz uchun maxsus tayyorlangan 3D shaxmat o‘yinlari, taktik jumboqlar, AI raqiblar va
            turnirlar bilan mahoratingizni oshiring.
          </p>
          <div class="hero-actions">
            <button type="button" class="btn-primary" id="hero-quick-play">Tezkor o‘yin boshlash</button>
            <button type="button" class="btn-secondary" id="hero-open-shop">Do‘kon va Profil</button>
          </div>
        </div>
        <div class="hero-media">
          <img src="${heroImg}" alt="UZ CHESS GAMES 3D shaxmat taxtasi" referrerPolicy="no-referrer" />
          <div class="hero-media-scrim"></div>
        </div>
      </section>

      <section class="kpi-strip">
        <div class="kpi-cell">
          <div class="kpi-label">Tanlangan yosh toifasi</div>
          <div class="kpi-value">${ageInfo.label}</div>
        </div>
        <div class="kpi-cell">
          <div class="kpi-label">G‘alabalar / O‘yinlar</div>
          <div class="kpi-value tabular-nums">${profile.stats.wins} / ${profile.stats.played}</div>
        </div>
        <div class="kpi-cell">
          <div class="kpi-label">Reyting</div>
          <div class="kpi-value tabular-nums">${profile.rating}</div>
        </div>
        <div class="kpi-cell">
          <div class="kpi-label">Virtual tangalar</div>
          <div class="kpi-value tabular-nums" style="color:var(--gold-bright);">${profile.coins}</div>
        </div>
      </section>
    `
      : '';

  mainEl.innerHTML = `
    ${heroHTML}

    <section class="catalog-toolbar">
      <div class="toolbar-top-row">
        <div class="search-box">
          <span class="search-icon" aria-hidden="true">⌕</span>
          <input
            type="search"
            id="game-search-input"
            class="uz-input"
            placeholder="O‘yin nomini qidiring..."
            value="${state.searchQuery.replace(/"/g, '&quot;')}"
          />
        </div>

        ${
          showAgeSwitcher
            ? `
          <div class="segmented-bar" role="tablist" aria-label="Yosh toifasi to‘plamlari">
            ${AGE_GROUPS.map(
              (a) => `
              <button
                type="button"
                class="seg-btn ${state.selectedAgeFilter === a.id ? 'active' : ''}"
                data-age-tab="${a.id}"
              >
                ${a.label}
              </button>
            `
            ).join('')}
          </div>
        `
            : ''
        }
      </div>

      <div class="segmented-bar" style="overflow-x:auto;" role="tablist" aria-label="O‘yin toifalari">
        ${GAME_CATEGORIES.map(
          (cat) => `
          <button
            type="button"
            class="seg-btn ${state.selectedCategory === cat ? 'active' : ''}"
            data-cat-tab="${cat}"
          >
            ${cat}
          </button>
        `
        ).join('')}
      </div>
    </section>

    <section>
      <div class="section-header-row">
        <div>
          <h2 class="section-title">${title}</h2>
          <p style="margin:4px 0 0;color:var(--text-secondary);font-size:0.9rem;">${subtitle}</p>
        </div>
        <span class="section-meta tabular-nums">${filtered.length} ta o‘yin</span>
      </div>

      ${
        filtered.length === 0
          ? `<div class="panel-card" style="text-align:center;color:var(--text-secondary);">
              So‘rovingiz bo‘yicha o‘yin topilmadi. Qidiruv yoki filtrni o‘zgartirib ko‘ring.
            </div>`
          : `<div class="games-grid">
              ${filtered.map((g) => renderGameCard(g)).join('')}
            </div>`
      }
    </section>
  `;

  if (state.route === 'home') {
    mainEl.querySelector('#hero-quick-play')?.addEventListener('click', () => {
      const ageGames = getGamesByAge(profile.ageGroup);
      const first = ageGames[0] || GAMES_CATALOG[0];
      soundManager.playClick();
      openGame(first.id);
    });
    mainEl.querySelector('#hero-open-shop')?.addEventListener('click', () => navigateTo('profile'));
  }

  const searchInput = mainEl.querySelector('#game-search-input');
  searchInput?.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderApp();
    const freshInput = document.getElementById('game-search-input');
    if (freshInput) {
      freshInput.focus();
      freshInput.setSelectionRange(freshInput.value.length, freshInput.value.length);
    }
  });

  mainEl.querySelectorAll('[data-age-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundManager.playClick();
      state.selectedAgeFilter = btn.getAttribute('data-age-tab');
      renderApp();
    });
  });

  mainEl.querySelectorAll('[data-cat-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundManager.playClick();
      state.selectedCategory = btn.getAttribute('data-cat-tab');
      renderApp();
    });
  });

  bindGameCardEvents(mainEl);
}

/* =========================================================================
   ACTIVE CHESS GAME ARENA (3D + 2D, AI, CLOCKS, PUZZLES, ACADEMY, TOURNAMENT)
   ========================================================================= */
function renderGameArena(mainEl, game) {
  const engine = new ChessGameEngine();
  let boardMode = profile.settings.boardMode || '3d';
  let board3D = null;
  let aiLevel = game.aiLevel || 'ortacha';
  let flipped = false;
  let paused = false;
  let gameOver = false;
  let aiThinking = false;
  let selectedSquare = null;
  let legalMoves = [];
  let hintMove = null;
  let startTimeMs = Date.now();

  // Mode-specific progress
  let stageIdx = 0;
  let puzzleStepIdx = 0;
  let roundIdx = 0;
  let quizIdx = 0;

  // Clocks
  const hasClock = !!game.timeControl || game.mechanics === 'tournament';
  let whiteSec = game.timeControl ? game.timeControl.initial : game.rounds?.[0]?.timeSec || 600;
  let blackSec = whiteSec;
  let incrementSec = game.timeControl ? game.timeControl.increment : 2;
  let clockInterval = null;

  const userTheme = getThemeById(profile.activeTheme);
  const effectiveTheme =
    profile.activeTheme !== 'classic_wood' ? userTheme : getThemeById(game.boardTheme || 'classic_wood');

  function formatClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function setupCurrentScenario() {
    selectedSquare = null;
    legalMoves = [];
    hintMove = null;
    gameOver = false;
    aiThinking = false;
    paused = false;

    if (game.mechanics === 'sandbox_collect') {
      const st = game.stages[stageIdx];
      engine.loadSandbox(st.pieces);
    } else if (game.mechanics === 'identify_piece') {
      engine.loadSandbox([
        { square: 'e1', type: 'k', color: 'w' },
        { square: 'd1', type: 'q', color: 'w' },
        { square: 'a1', type: 'r', color: 'w' },
        { square: 'c1', type: 'b', color: 'w' },
        { square: 'b1', type: 'n', color: 'w' },
        { square: 'e2', type: 'p', color: 'w' },
        { square: 'd7', type: 'p', color: 'b' },
        { square: 'h8', type: 'k', color: 'b' },
      ]);
    } else if (game.mechanics === 'escape_check_puzzles') {
      const puz = game.puzzles[stageIdx];
      engine.loadStandard(puz.fen);
    } else if (game.mechanics === 'puzzle_sequence') {
      puzzleStepIdx = 0;
      const puz = game.puzzles[stageIdx];
      engine.loadStandard(puz.fen);
    } else if (game.mechanics === 'tournament') {
      const rnd = game.rounds[roundIdx];
      aiLevel = rnd.aiLevel;
      whiteSec = rnd.timeSec;
      blackSec = rnd.timeSec;
      engine.loadStandard(null);
    } else {
      engine.loadStandard(game.startFen || null);
      if (game.timeControl) {
        whiteSec = game.timeControl.initial;
        blackSec = game.timeControl.initial;
        incrementSec = game.timeControl.increment;
      }
    }
  }

  setupCurrentScenario();

  mainEl.innerHTML = `
    <div class="arena-shell">
      <div class="arena-topbar">
        <div class="arena-title-group">
          <h1 class="arena-title">${game.title}</h1>
          <div class="arena-subtitle">${MODE_LABELS[game.mode] || game.category} · ${game.difficulty} · Mukofot: +${game.rewardCoins} tanga</div>
        </div>
        <div class="arena-controls-row">
          <button type="button" class="btn-secondary" id="arena-back-btn">← Menyuga qaytish</button>
          <button type="button" class="btn-secondary" id="arena-mode-toggle">
            ${boardMode === '3d' ? '2D Taxtaga o‘tish' : '3D Taxtaga o‘tish'}
          </button>
          <button type="button" class="btn-secondary" id="arena-pause-btn">Pauza</button>
          <button type="button" class="btn-primary" id="arena-restart-btn">Qayta boshlash</button>
        </div>
      </div>

      <div class="arena-grid">
        <div class="board-stage">
          <div id="board-viewport" class="${boardMode === '3d' ? 'board-3d-mount' : 'board-2d-wrap'}"></div>
          <div class="board-bottom-dock">
            <div class="camera-presets" id="camera-presets-bar" style="display:${boardMode === '3d' ? 'flex' : 'none'};">
              <button type="button" class="seg-btn" data-cam="white">Oqlar tomoni</button>
              <button type="button" class="seg-btn" data-cam="black">Qoralar tomoni</button>
              <button type="button" class="seg-btn" data-cam="top">Yuqoridan</button>
              <button type="button" class="seg-btn" data-cam="cinematic">3D Burchak</button>
            </div>
            <div style="display:flex;gap:8px;align-items:center;margin-left:auto;">
              <button type="button" class="btn-secondary" id="arena-flip-btn">Taxtani aylantirish</button>
              <button type="button" class="btn-secondary" id="arena-hint-btn">Maslahat</button>
              <button type="button" class="btn-secondary" id="arena-undo-btn">Ortga</button>
            </div>
          </div>
        </div>

        <aside class="arena-sidebar">
          <div class="objective-banner" id="arena-objective"></div>

          ${
            hasClock
              ? `
            <div class="sidebar-card">
              <div class="clocks-pair">
                <div class="clock-box" id="clock-white-box">
                  <div class="clock-owner">Oqlar (${profile.name})</div>
                  <div class="clock-digits tabular-nums" id="clock-white-val">${formatClock(whiteSec)}</div>
                </div>
                <div class="clock-box" id="clock-black-box">
                  <div class="clock-owner">Qoralar (${game.mechanics === 'local_pvp' ? '2-o‘yinchi' : AI_LEVELS[aiLevel]?.label || 'AI'})</div>
                  <div class="clock-digits tabular-nums" id="clock-black-val">${formatClock(blackSec)}</div>
                </div>
              </div>
              ${
                game.showEval
                  ? `
                <div class="eval-bar-wrap">
                  <div style="display:flex;justify-content:space-between;font-size:0.78rem;color:var(--text-muted);margin-bottom:4px;">
                    <span>Pozitsiya bahosi</span>
                    <span class="tabular-nums" id="eval-score-label">0.0</span>
                  </div>
                  <div class="eval-bar-track">
                    <div class="eval-bar-fill" id="eval-bar-fill" style="width:50%;"></div>
                  </div>
                </div>`
                  : ''
              }
            </div>`
              : game.showEval
              ? `
            <div class="sidebar-card">
              <div style="display:flex;justify-content:space-between;font-size:0.82rem;color:var(--text-muted);margin-bottom:6px;">
                <span>Pozitsiya bahosi</span>
                <span class="tabular-nums" id="eval-score-label">0.0</span>
              </div>
              <div class="eval-bar-track">
                <div class="eval-bar-fill" id="eval-bar-fill" style="width:50%;"></div>
              </div>
            </div>`
              : ''
          }

          ${
            game.mechanics === 'standard_ai' || game.mechanics === 'pawn_race'
              ? `
            <div class="sidebar-card">
              <label style="display:flex;flex-direction:column;gap:6px;font-size:0.84rem;color:var(--text-secondary);">
                Sun’iy intellekt (AI) darajasi
                <select id="arena-ai-select" class="uz-input" style="min-height:38px;padding:6px 10px;">
                  ${Object.entries(AI_LEVELS)
                    .map(([k, v]) => `<option value="${k}" ${k === aiLevel ? 'selected' : ''}>${v.label}</option>`)
                    .join('')}
                </select>
              </label>
            </div>`
              : ''
          }

          <div class="sidebar-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <strong style="font-size:0.9rem;">Olingan donalar</strong>
              <span id="turn-indicator" style="font-size:0.82rem;color:var(--gold-bright);">Oqlar navbati</span>
            </div>
            <div class="captured-row" id="captured-black"></div>
            <div class="captured-row" id="captured-white" style="margin-top:4px;"></div>
          </div>

          <div class="sidebar-card">
            <strong style="font-size:0.9rem;display:block;margin-bottom:8px;">Yurishlar tarixi</strong>
            <div class="moves-list tabular-nums" id="moves-history-list"></div>
          </div>
        </aside>
      </div>
    </div>
  `;

  const viewportEl = mainEl.querySelector('#board-viewport');
  const objectiveEl = mainEl.querySelector('#arena-objective');
  const turnEl = mainEl.querySelector('#turn-indicator');
  const movesListEl = mainEl.querySelector('#moves-history-list');
  const capWhiteEl = mainEl.querySelector('#captured-white');
  const capBlackEl = mainEl.querySelector('#captured-black');

  function updateObjectiveText(customMsg = null) {
    if (customMsg) {
      objectiveEl.innerHTML = customMsg;
      return;
    }
    if (game.mechanics === 'sandbox_collect') {
      const st = game.stages[stageIdx];
      objectiveEl.innerHTML = `<strong>${st.title}</strong><br>${st.hint}`;
    } else if (game.mechanics === 'identify_piece') {
      const q = game.quizTargets[quizIdx];
      objectiveEl.innerHTML = `<strong>Topshiriq (${quizIdx + 1}/${game.quizTargets.length}):</strong><br>${q.prompt}`;
    } else if (game.mechanics === 'escape_check_puzzles' || game.mechanics === 'puzzle_sequence') {
      const puz = game.puzzles[stageIdx];
      objectiveEl.innerHTML = `<strong>${stageIdx + 1}/${game.puzzles.length}-bosqich:</strong><br>${puz.prompt}`;
    } else if (game.mechanics === 'tournament') {
      const rnd = game.rounds[roundIdx];
      objectiveEl.innerHTML = `<strong>${rnd.name}</strong><br>Turnir bosqichi: ${roundIdx + 1} / ${game.rounds.length}`;
    } else {
      objectiveEl.innerHTML = `<strong>Maqsad:</strong> ${game.objectiveText}`;
    }
  }

  function updateSidebar() {
    const turn = engine.turn();
    if (game.mechanics === 'identify_piece') {
      turnEl.textContent = 'Kerakli donani bosing';
    } else if (aiThinking) {
      turnEl.textContent = 'Kompyuter o‘ylamoqda...';
    } else {
      turnEl.textContent = turn === 'w' ? 'Oqlar navbati' : 'Qoralar navbati';
    }

    const pairs = engine.getHistoryPairs();
    if (pairs.length === 0) {
      movesListEl.innerHTML = '<span style="grid-column:1/-1;color:var(--text-muted);">Hali yurish qilinmadi</span>';
    } else {
      movesListEl.innerHTML = pairs
        .map((p) => `<span style="color:var(--text-muted);">${p.num}.</span><span>${p.white}</span><span>${p.black}</span>`)
        .join('');
      movesListEl.scrollTop = movesListEl.scrollHeight;
    }

    const caps = engine.getCapturedPieces();
    capBlackEl.textContent = caps.lostBlack.join(' ') || '—';
    capWhiteEl.textContent = caps.lostWhite.join(' ') || '—';

    if (game.showEval && !engine.sandboxMode) {
      const cp = evaluatePosition(engine.chess);
      const pawns = (cp / 100).toFixed(1);
      const labelEl = mainEl.querySelector('#eval-score-label');
      const fillEl = mainEl.querySelector('#eval-bar-fill');
      if (labelEl) labelEl.textContent = cp > 0 ? `+${pawns}` : `${pawns}`;
      if (fillEl) {
        const pct = Math.max(5, Math.min(95, 50 + (cp / 800) * 45));
        fillEl.style.width = `${pct}%`;
      }
    }

    if (hasClock) {
      const wBox = mainEl.querySelector('#clock-white-box');
      const bBox = mainEl.querySelector('#clock-black-box');
      const wVal = mainEl.querySelector('#clock-white-val');
      const bVal = mainEl.querySelector('#clock-black-val');
      if (wVal) wVal.textContent = formatClock(whiteSec);
      if (bVal) bVal.textContent = formatClock(blackSec);
      wBox?.classList.toggle('active', turn === 'w' && !gameOver);
      bBox?.classList.toggle('active', turn === 'b' && !gameOver);
      wBox?.classList.toggle('low-time', whiteSec <= 20);
      bBox?.classList.toggle('low-time', blackSec <= 20);
    }
  }

  function render2DBoard() {
    const matrix = engine.getBoardMatrix();
    const checkSq = engine.getKingInCheckSquare();
    const legalMap = new Map(legalMoves.map((m) => [m.to, !!m.captured]));

    const rows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
    const cols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

    viewportEl.innerHTML = `
      <div class="chessboard-2d" role="grid" aria-label="2D Shaxmat Taxtasi">
        ${rows
          .map((r) =>
            cols
              .map((c) => {
                const sq = `${FILES[c]}${8 - r}`;
                const cell = matrix[r][c];
                const isLight = (r + c) % 2 === 0;
                const isSelected = selectedSquare === sq;
                const isLast = engine.lastMove && (engine.lastMove.from === sq || engine.lastMove.to === sq);
                const isCheck = checkSq === sq;
                const isLegal = legalMap.has(sq);
                const isCap = legalMap.get(sq);

                let content = '';
                if (cell) {
                  if (cell.tag === 'star' || cell.tag === 'target') {
                    content = '<span style="color:#facc15;font-size:1.7rem;">★</span>';
                  } else {
                    const glyph = PIECE_UNICODE[`${cell.color}${cell.type}`];
                    content = `<span class="${cell.color === 'w' ? 'piece-glyph-white' : 'piece-glyph-black'}">${glyph}</span>`;
                  }
                }

                return `
                  <button
                    type="button"
                    class="sq-2d ${isLight ? 'light' : 'dark'} ${isSelected ? 'selected' : ''} ${isLast ? 'last-move' : ''} ${isCheck ? 'in-check' : ''} ${isLegal ? (isCap ? 'legal-capture' : 'legal-dot') : ''}"
                    data-sq="${sq}"
                    aria-label="${sq}"
                  >
                    ${content}
                    ${c === (flipped ? 7 : 0) ? `<span class="sq-2d-coord rank">${8 - r}</span>` : ''}
                    ${r === (flipped ? 0 : 7) ? `<span class="sq-2d-coord file">${FILES[c]}</span>` : ''}
                  </button>
                `;
              })
              .join('')
          )
          .join('')}
      </div>
    `;

    viewportEl.querySelectorAll('.sq-2d').forEach((btn) => {
      btn.addEventListener('click', () => handleSquareClick(btn.getAttribute('data-sq')));
    });
  }

  function syncVisualBoard() {
    if (boardMode === '3d' && board3D) {
      board3D.syncBoard(engine.getBoardMatrix());
      board3D.setHighlights({
        selectedSquare,
        legalMoves: profile.settings.showHints ? legalMoves : [],
        lastMove: engine.lastMove,
        checkSquare: engine.getKingInCheckSquare(),
        hintMove,
      });
    } else if (boardMode === '2d') {
      render2DBoard();
    }
    updateSidebar();
  }

  function mountBoard() {
    if (board3D) {
      board3D.dispose();
      board3D = null;
    }
    viewportEl.className = boardMode === '3d' ? 'board-3d-mount' : 'board-2d-wrap';
    const camBar = mainEl.querySelector('#camera-presets-bar');
    if (camBar) camBar.style.display = boardMode === '3d' ? 'flex' : 'none';

    if (boardMode === '3d') {
      try {
        board3D = new ChessBoard3D(viewportEl, {
          theme: effectiveTheme,
          kidsStyle: !!game.kidsStyle,
          flipped,
          onSquareClick: handleSquareClick,
        });
      } catch {
        boardMode = '2d';
        viewportEl.className = 'board-2d-wrap';
        if (camBar) camBar.style.display = 'none';
      }
    }
    syncVisualBoard();
  }

  function showPromotionModal(from, to) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    const color = engine.turn();
    const choices = [
      { type: 'q', name: 'Farzin' },
      { type: 'r', name: 'Rux' },
      { type: 'b', name: 'Fil' },
      { type: 'n', name: 'Ot' },
    ];
    backdrop.innerHTML = `
      <div class="modal-card">
        <h2 class="modal-title" style="font-size:1.35rem;">Piyoda almashinuvi</h2>
        <p class="modal-desc">Piyodangiz 8-qatorga yetdi! Qaysi donaga aylantirishni tanlang:</p>
        <div class="promo-grid">
          ${choices
            .map(
              (c) => `
            <button type="button" class="promo-btn" data-promo="${c.type}">
              ${PIECE_UNICODE[`${color}${c.type}`]}
              <span>${c.name}</span>
            </button>`
            )
            .join('')}
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    backdrop.querySelectorAll('.promo-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const promo = btn.getAttribute('data-promo');
        backdrop.remove();
        executeMove(from, to, promo);
      });
    });
  }

  function finishGameWithResult(outcome, reasonText) {
    if (gameOver) return;
    gameOver = true;
    window.clearInterval(clockInterval);

    const elapsedSec = Math.max(5, Math.round((Date.now() - startTimeMs) / 1000));
    profile.stats.played += 1;
    profile.stats.totalTimeSec += elapsedSec;

    let heading = 'Durrang!';
    let reward = 0;

    if (outcome === 'win') {
      heading = 'G‘alaba!';
      soundManager.playCheckmate();
      board3D?.triggerCheckmateCelebration();
      profile.stats.wins += 1;
      profile.rating += 18;
      if (profile.rating > profile.bestRating) profile.bestRating = profile.rating;
      reward = game.rewardCoins;
      profile.coins += reward;
      profile.completedGames[game.id] = true;
      if (game.mechanics === 'puzzle_sequence' || game.mechanics === 'escape_check_puzzles') {
        profile.stats.puzzlesSolved += game.puzzles?.length || 1;
      }
      if (game.mode === 'akademiya') {
        profile.stats.lessonsCompleted += 1;
      }
      if (game.mechanics === 'tournament') {
        profile.stats.tournamentsWon += 1;
      }
    } else if (outcome === 'loss') {
      heading = 'Mag‘lubiyat!';
      soundManager.playError();
      profile.stats.losses += 1;
      profile.rating = Math.max(400, profile.rating - 10);
    } else {
      heading = 'Durrang!';
      soundManager.playSuccess();
      profile.stats.draws += 1;
      reward = Math.round(game.rewardCoins * 0.3);
      profile.coins += reward;
    }

    const newAchs = checkAndUnlockAchievements(profile);
    saveProfile(profile);

    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card">
        <h2 class="modal-title">${heading}</h2>
        <p class="modal-desc">${reasonText}</p>
        ${
          reward > 0
            ? `<div style="margin-bottom:14px;color:var(--gold-bright);font-weight:700;" class="tabular-nums">+${reward} virtual tanga qo‘shildi!</div>`
            : ''
        }
        ${
          newAchs.length > 0
            ? `<div style="margin-bottom:16px;font-size:0.86rem;color:#86efac;">Yangi yutuq: ${newAchs.map((a) => a.title).join(', ')}</div>`
            : ''
        }
        <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;">
          <button type="button" class="btn-secondary" id="res-menu-btn">Menyuga qaytish</button>
          <button type="button" class="btn-primary" id="res-again-btn">Yangi o‘yin boshlash</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#res-menu-btn').addEventListener('click', () => {
      modal.remove();
      navigateTo('home');
    });

    modal.querySelector('#res-again-btn').addEventListener('click', () => {
      modal.remove();
      stageIdx = 0;
      roundIdx = 0;
      quizIdx = 0;
      setupCurrentScenario();
      startClockTimer();
      updateObjectiveText();
      syncVisualBoard();
    });
  }

  function triggerAIMove() {
    if (gameOver || paused || engine.sandboxMode) return;
    aiThinking = true;
    updateSidebar();

    const delay = aiLevel === 'juda_oson' || aiLevel === 'oson' ? 420 : 560;
    window.setTimeout(() => {
      if (gameOver || paused) return;
      const move = chooseBestMove(engine.fen(), aiLevel);
      aiThinking = false;
      if (!move) {
        const status = engine.getGameStatus();
        if (status.over) {
          finishGameWithResult(status.result === 'w' ? 'win' : status.result === 'b' ? 'loss' : 'draw', status.reason);
        }
        return;
      }

      const applied = engine.makeMove(move.from, move.to, move.promotion || 'q');
      if (applied) {
        if (applied.captured) soundManager.playCapture();
        else soundManager.playMove();

        const finalize = () => {
          if (hasClock) blackSec += incrementSec;
          syncVisualBoard();
          const status = engine.getGameStatus();
          if (status.inCheck && !status.over) soundManager.playCheck();
          if (status.over) {
            finishGameWithResult(status.result === 'w' ? 'win' : status.result === 'b' ? 'loss' : 'draw', status.reason);
          }
        };

        if (boardMode === '3d' && board3D) {
          board3D.animateMove(move.from, move.to, move.piece === 'n', finalize);
        } else {
          finalize();
        }
      }
    }, delay);
  }

  function executeMove(from, to, promotion = 'q') {
    const movingPiece = engine.getPieceAt(from);
    const move = engine.makeMove(from, to, promotion);
    if (!move) return;

    selectedSquare = null;
    legalMoves = [];
    hintMove = null;

    if (move.captured) soundManager.playCapture();
    else soundManager.playMove();

    const afterAnim = () => {
      if (hasClock) {
        if (movingPiece?.color === 'w') whiteSec += incrementSec;
        else blackSec += incrementSec;
      }
      syncVisualBoard();

      // Special Mechanics Checks
      if (game.mechanics === 'sandbox_collect') {
        const board = engine.getBoardMatrix();
        const remainingStars = board.flat().filter((c) => c && (c.tag === 'star' || c.tag === 'target')).length;
        if (remainingStars === 0) {
          soundManager.playSuccess();
          if (stageIdx < game.stages.length - 1) {
            stageIdx += 1;
            showToast('Ajoyib! Keyingi bosqich boshlandi!');
            window.setTimeout(() => {
              setupCurrentScenario();
              updateObjectiveText();
              syncVisualBoard();
            }, 650);
          } else {
            finishGameWithResult('win', 'Barcha yulduzchalar muvaffaqiyatli yig‘ildi!');
          }
        }
        return;
      }

      if (game.mechanics === 'escape_check_puzzles') {
        if (!engine.chess.inCheck()) {
          soundManager.playSuccess();
          if (stageIdx < game.puzzles.length - 1) {
            stageIdx += 1;
            showToast('To‘g‘ri himoya! Keyingi topshiriq.');
            window.setTimeout(() => {
              setupCurrentScenario();
              updateObjectiveText();
              syncVisualBoard();
            }, 700);
          } else {
            finishGameWithResult('win', 'Siz Shohni barcha xavflardan saqlab qoldingiz!');
          }
        }
        return;
      }

      if (game.mechanics === 'puzzle_sequence') {
        const puz = game.puzzles[stageIdx];
        const expected = puz.solution[puzzleStepIdx];
        const playedUci = `${from}${to}`;

        if (playedUci === expected || engine.chess.isCheckmate()) {
          puzzleStepIdx += 1;
          soundManager.playSuccess();
          if (puzzleStepIdx >= puz.solution.length || engine.chess.isCheckmate()) {
            if (stageIdx < game.puzzles.length - 1) {
              stageIdx += 1;
              showToast('Jumboq yechildi! Keyingi bosqichga o‘tildi.');
              window.setTimeout(() => {
                setupCurrentScenario();
                updateObjectiveText();
                syncVisualBoard();
              }, 700);
            } else {
              finishGameWithResult('win', 'Barcha shaxmat jumboqlari muvaffaqiyatli yechildi!');
            }
          } else {
            // Opponent forced defense response
            window.setTimeout(() => {
              const reply = chooseBestMove(engine.fen(), 'qiyin');
              if (reply) {
                engine.makeMove(reply.from, reply.to, reply.promotion || 'q');
                syncVisualBoard();
              }
            }, 420);
          }
        } else {
          soundManager.playError();
          engine.undo();
          syncVisualBoard();
          updateObjectiveText(`<strong>Qayta urinib ko‘ring!</strong><br>Maslahat: ${puz.hint}`);
        }
        return;
      }

      // Pawn Race special win condition: White pawn reaches rank 8
      if (game.mechanics === 'pawn_race' && movingPiece?.type === 'p' && to[1] === '8') {
        finishGameWithResult('win', 'Tabriklaymiz! Piyodangiz 8-qatorga yetib Farzinga aylandi!');
        return;
      }

      const status = engine.getGameStatus();
      if (status.inCheck && !status.over) {
        soundManager.playCheck();
      }
      if (status.over) {
        if (game.mechanics === 'tournament' && status.result === 'w' && roundIdx < game.rounds.length - 1) {
          roundIdx += 1;
          soundManager.playSuccess();
          showToast(`Raund yutildi! Keyingi raqib: ${game.rounds[roundIdx].name}`);
          window.setTimeout(() => {
            setupCurrentScenario();
            updateObjectiveText();
            syncVisualBoard();
          }, 900);
          return;
        }
        const outcome =
          game.mechanics === 'local_pvp'
            ? status.result === 'draw'
              ? 'draw'
              : 'win'
            : status.result === 'w'
            ? 'win'
            : status.result === 'b'
            ? 'loss'
            : 'draw';
        const msg =
          game.mechanics === 'local_pvp' && status.result !== 'draw'
            ? `${status.result === 'w' ? 'Oqlar' : 'Qoralar'} g‘alaba qozondi! (${status.reason})`
            : status.reason;
        finishGameWithResult(outcome, msg);
        return;
      }

      if (game.mechanics === 'local_pvp') {
        flipped = engine.turn() === 'b';
        if (boardMode === '3d' && board3D) {
          board3D.setCameraPreset(flipped ? 'black' : 'white');
        } else {
          render2DBoard();
        }
        return;
      }

      if (engine.turn() === 'b') {
        triggerAIMove();
      }
    };

    if (boardMode === '3d' && board3D) {
      board3D.animateMove(from, to, movingPiece?.type === 'n', afterAnim);
    } else {
      afterAnim();
    }
  }

  function handleSquareClick(square) {
    if (gameOver || paused || aiThinking) return;

    // Identify Piece Quiz Mode (Ages 3-5)
    if (game.mechanics === 'identify_piece') {
      const piece = engine.getPieceAt(square);
      const target = game.quizTargets[quizIdx];
      if (!piece || piece.color !== 'w') {
        soundManager.playError();
        return;
      }
      if (piece.type === target.type) {
        soundManager.playSuccess();
        selectedSquare = square;
        legalMoves = engine.getLegalMovesFrom(square);
        syncVisualBoard();
        if (quizIdx < game.quizTargets.length - 1) {
          quizIdx += 1;
          showToast(`Barakalla! Bu ${PIECE_NAMES_UZ[piece.type]}!`);
          window.setTimeout(() => {
            selectedSquare = null;
            legalMoves = [];
            updateObjectiveText();
            syncVisualBoard();
          }, 700);
        } else {
          finishGameWithResult('win', 'Siz barcha 6 ta shaxmat donasini to‘g‘ri topdingiz!');
        }
      } else {
        soundManager.playError();
        showToast(`Bu ${PIECE_NAMES_UZ[piece.type]}. ${target.prompt}`);
      }
      return;
    }

    // Standard / Sandbox / Puzzle piece selection and movement
    const activeTurn = engine.turn();
    if (game.mechanics !== 'local_pvp' && activeTurn !== 'w') return;

    if (selectedSquare) {
      const legal = legalMoves.find((m) => m.to === square);
      if (legal) {
        if (engine.needsPromotion(selectedSquare, square)) {
          showPromotionModal(selectedSquare, square);
        } else {
          executeMove(selectedSquare, square, 'q');
        }
        return;
      }
    }

    const clickedPiece = engine.getPieceAt(square);
    if (clickedPiece && clickedPiece.color === activeTurn && !clickedPiece.tag) {
      selectedSquare = square;
      legalMoves = engine.getLegalMovesFrom(square);
      soundManager.playClick();
      syncVisualBoard();
    } else {
      selectedSquare = null;
      legalMoves = [];
      syncVisualBoard();
    }
  }

  function startClockTimer() {
    window.clearInterval(clockInterval);
    if (!hasClock) return;
    clockInterval = window.setInterval(() => {
      if (paused || gameOver) return;
      if (engine.turn() === 'w') {
        whiteSec -= 1;
        if (whiteSec <= 0) {
          whiteSec = 0;
          finishGameWithResult('loss', 'Oqlarning vaqti tugadi!');
        }
      } else {
        blackSec -= 1;
        if (blackSec <= 0) {
          blackSec = 0;
          finishGameWithResult('win', 'Raqibning vaqti tugadi!');
        }
      }
      updateSidebar();
    }, 1000);
  }

  // Bind Arena Controls
  mainEl.querySelector('#arena-back-btn').addEventListener('click', () => navigateTo('home'));

  mainEl.querySelector('#arena-mode-toggle').addEventListener('click', (e) => {
    soundManager.playClick();
    boardMode = boardMode === '3d' ? '2d' : '3d';
    e.currentTarget.textContent = boardMode === '3d' ? '2D Taxtaga o‘tish' : '3D Taxtaga o‘tish';
    mountBoard();
  });

  mainEl.querySelector('#arena-flip-btn').addEventListener('click', () => {
    soundManager.playClick();
    flipped = !flipped;
    if (boardMode === '3d' && board3D) {
      board3D.setCameraPreset(flipped ? 'black' : 'white');
    } else {
      render2DBoard();
    }
  });

  mainEl.querySelectorAll('[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundManager.playClick();
      board3D?.setCameraPreset(btn.getAttribute('data-cam'));
    });
  });

  mainEl.querySelector('#arena-hint-btn').addEventListener('click', () => {
    soundManager.playClick();
    if (game.mechanics === 'puzzle_sequence') {
      const puz = game.puzzles[stageIdx];
      const uci = puz.solution[puzzleStepIdx];
      hintMove = { from: uci.slice(0, 2), to: uci.slice(2, 4) };
      updateObjectiveText(`<strong>Maslahat:</strong> ${puz.hint}`);
      syncVisualBoard();
      return;
    }
    if (game.mechanics === 'sandbox_collect') {
      updateObjectiveText(`<strong>Maslahat:</strong> ${game.stages[stageIdx].hint}`);
      return;
    }
    if (!engine.sandboxMode) {
      const best = getBestHintMove(engine.fen());
      if (best) {
        hintMove = { from: best.from, to: best.to };
        showToast(`Tavsiya: ${best.from.toUpperCase()} → ${best.to.toUpperCase()} (${best.san})`);
        syncVisualBoard();
      }
    }
  });

  mainEl.querySelector('#arena-undo-btn').addEventListener('click', () => {
    if (aiThinking || gameOver) return;
    soundManager.playClick();
    if (game.mechanics === 'local_pvp' || engine.sandboxMode) {
      engine.undo();
    } else {
      engine.undo();
      engine.undo();
    }
    selectedSquare = null;
    legalMoves = [];
    hintMove = null;
    syncVisualBoard();
  });

  mainEl.querySelector('#arena-pause-btn').addEventListener('click', (e) => {
    paused = !paused;
    soundManager.playClick();
    e.currentTarget.textContent = paused ? 'Davom ettirish' : 'Pauza';
    if (paused) showToast('O‘yin pauzaga qo‘yildi');
  });

  mainEl.querySelector('#arena-restart-btn').addEventListener('click', () => {
    soundManager.playClick();
    stageIdx = 0;
    roundIdx = 0;
    quizIdx = 0;
    setupCurrentScenario();
    startClockTimer();
    updateObjectiveText();
    syncVisualBoard();
  });

  mainEl.querySelector('#arena-ai-select')?.addEventListener('change', (e) => {
    aiLevel = e.target.value;
    soundManager.playClick();
    showToast(`AI darajasi: ${AI_LEVELS[aiLevel]?.label}`);
    updateSidebar();
  });

  mountBoard();
  updateObjectiveText();
  startClockTimer();

  return () => {
    window.clearInterval(clockInterval);
    if (board3D) board3D.dispose();
  };
}

/* =========================================================================
   MAIN SHELL RENDERER
   ========================================================================= */
function renderApp() {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }

  if (!profile.name || !profile.ageGroup) {
    activeCleanup = renderWelcomeScreen(appRoot, profile, (updated) => {
      profile = updated;
      state.selectedAgeFilter = profile.ageGroup;
      state.route = 'home';
      renderApp();
    });
    return;
  }

  const ageInfo = getAgeGroupInfo(profile.ageGroup);

  appRoot.innerHTML = `
    <div class="platform-shell">
      <header class="top-header">
        <div class="top-header-inner">
          <button type="button" class="brand-wordmark" id="brand-home-btn" style="background:none;border:none;padding:0;">
            UZ CHESS GAMES
          </button>

          <nav class="header-nav ${state.mobileMenuOpen ? 'mobile-open' : ''}" aria-label="Asosiy menyu">
            ${NAV_ITEMS.map(
              (item) => `
              <button
                type="button"
                class="nav-link ${state.route === item.id ? 'active' : ''}"
                data-nav-id="${item.id}"
              >
                ${item.label}
              </button>
            `
            ).join('')}
          </nav>

          <div class="header-actions">
            <span class="tabular-nums" style="font-size:0.86rem;color:var(--gold-bright);font-weight:700;white-space:nowrap;">
              ${profile.coins} tanga
            </span>
            <button type="button" class="btn-secondary mobile-menu-btn" id="mobile-nav-toggle">Menyu</button>
          </div>
        </div>
      </header>

      <main class="main-container" id="main-content"></main>
    </div>
  `;

  appRoot.querySelector('#brand-home-btn').addEventListener('click', () => navigateTo('home'));
  appRoot.querySelector('#mobile-nav-toggle').addEventListener('click', () => {
    state.mobileMenuOpen = !state.mobileMenuOpen;
    renderApp();
  });

  appRoot.querySelectorAll('[data-nav-id]').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo(btn.getAttribute('data-nav-id')));
  });

  const mainEl = appRoot.querySelector('#main-content');

  if (state.route === 'home') {
    const gamesForSelectedAge = getGamesByAge(state.selectedAgeFilter);
    const tabAgeInfo = getAgeGroupInfo(state.selectedAgeFilter);
    renderCatalogSection(
      mainEl,
      gamesForSelectedAge,
      `${tabAgeInfo.label} uchun shaxmat o‘yinlari`,
      `${tabAgeInfo.title} · Har bir o‘yin noyob mexanika va maqsadga ega (10 ta o‘yin)`,
      true
    );
  } else if (state.route === 'all') {
    renderCatalogSection(
      mainEl,
      GAMES_CATALOG,
      'Barcha 40 ta shaxmat o‘yini',
      'Barcha 4 yosh toifasi bo‘yicha to‘liq katalog',
      false
    );
  } else if (state.route === 'new') {
    renderCatalogSection(
      mainEl,
      GAMES_CATALOG.filter((g) => g.isNew),
      'Yangi o‘yinlar',
      'Platformaga qo‘shilgan eng so‘nggi 3D shaxmat o‘yinlari',
      false
    );
  } else if (state.route === 'popular') {
    renderCatalogSection(
      mainEl,
      GAMES_CATALOG.filter((g) => g.isPopular),
      'Mashhur o‘yinlar',
      'O‘yinchilar orasida eng ko‘p tanlangan shaxmat o‘yinlari',
      false
    );
  } else if (state.route === 'favorites') {
    renderCatalogSection(
      mainEl,
      GAMES_CATALOG.filter((g) => profile.favorites.includes(g.id)),
      'Sevimli o‘yinlar',
      `${ageInfo.label} · Siz saqlab qo‘ygan shaxmat o‘yinlari`,
      false
    );
  } else if (state.route === 'tournaments') {
    renderTournamentsView(mainEl, profile, { onOpenGame: openGame });
  } else if (state.route === 'profile') {
    renderProfileView(mainEl, profile, {
      onProfileChanged: () => renderApp(),
      onOpenGame: openGame,
      showToast,
    });
  } else if (state.route === 'settings') {
    renderSettingsView(mainEl, profile, {
      onProfileChanged: () => renderApp(),
      onResetProfile: (fresh) => {
        profile = fresh;
        state.route = 'home';
        renderApp();
      },
      showToast,
    });
  } else if (state.route === 'play' && state.activeGameId) {
    const game = getGameById(state.activeGameId);
    activeCleanup = renderGameArena(mainEl, game);
  }
}

renderApp();
