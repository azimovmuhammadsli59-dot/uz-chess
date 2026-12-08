/**
 * UZ CHESS GAMES — Foydalanuvchi Profili, Statistika, Yutuqlar, Do'kon, Turnirlar va Sozlamalar
 */
import {
  ACHIEVEMENTS_CATALOG,
  AGE_GROUPS,
  SHOP_THEMES,
  checkAndUnlockAchievements,
  getAgeGroupInfo,
  getDefaultProfile,
  saveProfile,
} from './storage.js';
import { GAMES_CATALOG } from './games.js';
import { openProfileEditModal } from './auth.js';
import { soundManager } from './audio.js';

function formatPlayTime(totalSec) {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (hrs > 0) return `${hrs} soat ${mins} daq`;
  return `${mins} daqiqa`;
}

export function renderProfileView(container, profile, { onProfileChanged, onOpenGame, showToast }) {
  const ageInfo = getAgeGroupInfo(profile.ageGroup);
  const s = profile.stats;
  const favGames = GAMES_CATALOG.filter((g) => profile.favorites.includes(g.id));

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:28px;">
      <div class="panel-card" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:20px;">
        <div>
          <div style="font-size:0.86rem;color:var(--gold-bright);margin-bottom:4px;">Shaxsiy profil · ${ageInfo.label}</div>
          <h1 class="section-title" style="font-size:1.9rem;">${profile.name}</h1>
          <p style="margin:6px 0 0;color:var(--text-secondary);font-size:0.92rem;">
            ${ageInfo.title} · Virtual tangalar: <strong class="tabular-nums" style="color:var(--gold-bright);">${profile.coins}</strong>
          </p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          <button type="button" class="btn-secondary" id="btn-edit-profile">Profilni tahrirlash</button>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-cell">
          <div class="kpi-label">Jami o‘yinlar</div>
          <div class="kpi-value tabular-nums">${s.played}</div>
        </div>
        <div class="kpi-cell">
          <div class="kpi-label">G‘alabalar / Mag‘lubiyatlar / Durrang</div>
          <div class="kpi-value tabular-nums">${s.wins} / ${s.losses} / ${s.draws}</div>
        </div>
        <div class="kpi-cell">
          <div class="kpi-label">Reyting (Eng yuqori)</div>
          <div class="kpi-value tabular-nums">${profile.rating} <span style="font-size:0.9rem;color:var(--text-muted);">(${profile.bestRating})</span></div>
        </div>
        <div class="kpi-cell">
          <div class="kpi-label">Yechilgan jumboqlar · O‘yin vaqti</div>
          <div class="kpi-value tabular-nums">${s.puzzlesSolved} · <span style="font-size:1rem;">${formatPlayTime(s.totalTimeSec)}</span></div>
        </div>
      </div>

      <!-- Virtual Chess Shop -->
      <section>
        <div class="section-header-row">
          <div>
            <h2 class="section-title">Shaxmat Do‘koni (3D Taxta va Donalar)</h2>
            <p style="margin:4px 0 0;color:var(--text-secondary);font-size:0.9rem;">
              O‘yinlarda yutgan virtual tangalaringizga yangi 3D taxta va donalar dizaynini oching.
            </p>
          </div>
          <div class="game-reward-text tabular-nums">Balans: ${profile.coins} tanga</div>
        </div>

        <div style="margin-bottom:18px;border-radius:var(--radius-md);overflow:hidden;border:1px solid var(--border-hairline);max-height:220px;">
          <img src="/src/assets/images/shop_luxury_pieces_1796711404987.jpg" alt="Hashamatli shaxmat donalari" style="width:100%;height:220px;object-fit:cover;" referrerPolicy="no-referrer" />
        </div>

        <div class="shop-grid">
          ${SHOP_THEMES.map((theme) => {
            const owned = profile.ownedThemes.includes(theme.id);
            const equipped = profile.activeTheme === theme.id;
            return `
              <div class="shop-item-card ${equipped ? 'equipped' : ''}">
                <div class="swatch-preview">
                  <div style="background:${theme.lightSq};"></div>
                  <div style="background:${theme.darkSq};"></div>
                  <div style="background:${theme.whitePiece};"></div>
                  <div style="background:${theme.blackPiece};"></div>
                </div>
                <div>
                  <h3 style="margin:0 0 4px;font-size:1rem;">${theme.name}</h3>
                  <p style="margin:0;font-size:0.84rem;color:var(--text-secondary);">${theme.desc}</p>
                </div>
                <div style="margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:10px;border-top:1px solid var(--border-hairline);">
                  <span class="tabular-nums" style="font-size:0.86rem;color:var(--gold-bright);">
                    ${owned ? 'Ochilgan' : `${theme.price} tanga`}
                  </span>
                  <button
                    type="button"
                    class="${equipped ? 'btn-secondary' : 'btn-primary'} shop-action-btn"
                    data-theme-id="${theme.id}"
                  >
                    ${equipped ? 'Tanlangan' : owned ? 'Tanlash' : 'Sotib olish'}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <!-- Achievements -->
      <section>
        <div class="section-header-row">
          <h2 class="section-title">Yutuqlar (${profile.achievements.length} / ${ACHIEVEMENTS_CATALOG.length})</h2>
        </div>
        <div class="achievement-grid">
          ${ACHIEVEMENTS_CATALOG.map((ach) => {
            const unlocked = profile.achievements.includes(ach.id);
            return `
              <div class="achievement-card ${unlocked ? 'unlocked' : ''}">
                <div style="font-size:0.78rem;color:${unlocked ? 'var(--gold-bright)' : 'var(--text-muted)'};margin-bottom:4px;">
                  ${unlocked ? 'Ochilgan' : `Mukofot: +${ach.reward} tanga`}
                </div>
                <div style="font-weight:700;margin-bottom:4px;">${ach.title}</div>
                <div style="font-size:0.84rem;color:var(--text-secondary);">${ach.desc}</div>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <!-- Favorite Games -->
      <section>
        <div class="section-header-row">
          <h2 class="section-title">Sevimli o‘yinlar (${favGames.length})</h2>
        </div>
        ${
          favGames.length === 0
            ? `<div class="panel-card" style="color:var(--text-secondary);">Hozircha sevimli o‘yinlar qo‘shilmagan. O‘yin kartasidagi yulduzcha tugmasini bosing.</div>`
            : `<div class="games-grid">
                ${favGames
                  .map(
                    (g) => `
                  <div class="game-card">
                    <div class="game-card-body">
                      <h3 class="game-card-title">${g.title}</h3>
                      <div class="game-card-meta">${g.category} · ${g.difficulty}</div>
                      <p class="game-card-desc">${g.desc}</p>
                      <div class="game-card-footer">
                        <span class="game-reward-text">+${g.rewardCoins} tanga</span>
                        <button type="button" class="btn-primary open-fav-game" data-game-id="${g.id}">O‘ynash</button>
                      </div>
                    </div>
                  </div>`
                  )
                  .join('')}
              </div>`
        }
      </section>
    </div>
  `;

  container.querySelector('#btn-edit-profile').addEventListener('click', () => {
    soundManager.playClick();
    openProfileEditModal(profile, onProfileChanged);
  });

  container.querySelectorAll('.shop-action-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const themeId = btn.getAttribute('data-theme-id');
      const theme = SHOP_THEMES.find((t) => t.id === themeId);
      if (!theme) return;

      if (profile.ownedThemes.includes(themeId)) {
        profile.activeTheme = themeId;
        saveProfile(profile);
        soundManager.playSuccess();
        showToast(`"${theme.name}" taxtasi faollashtirildi!`);
        onProfileChanged();
      } else if (profile.coins >= theme.price) {
        profile.coins -= theme.price;
        profile.ownedThemes.push(themeId);
        profile.activeTheme = themeId;
        checkAndUnlockAchievements(profile);
        saveProfile(profile);
        soundManager.playSuccess();
        showToast(`Tabriklaymiz! "${theme.name}" sotib olindi!`);
        onProfileChanged();
      } else {
        soundManager.playError();
        showToast(`Tangalar yetarli emas. Yana ${theme.price - profile.coins} tanga kerak.`);
      }
    });
  });

  container.querySelectorAll('.open-fav-game').forEach((btn) => {
    btn.addEventListener('click', () => {
      onOpenGame(btn.getAttribute('data-game-id'));
    });
  });
}

export function renderTournamentsView(container, profile, { onOpenGame }) {
  const tournaments = GAMES_CATALOG.filter((g) => g.mechanics === 'tournament');

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:24px;">
      <div class="tournament-banner">
        <img src="/src/assets/images/tournament_arena_banner_1796711404213.jpg" alt="Shaxmat turniri zali" referrerPolicy="no-referrer" />
        <div class="tournament-banner-scrim">
          <div style="color:var(--gold-bright);font-size:0.86rem;font-weight:600;margin-bottom:6px;">Rasmiy Musobaqalar Arenasi</div>
          <h1 class="section-title" style="font-size:2rem;margin-bottom:6px;">Shaxmat Turnirlari</h1>
          <p style="margin:0;color:var(--text-secondary);max-width:65ch;">
            Ketma-ket raundlarda sun’iy intellekt raqiblarini yengib, chempionlik kubogi va katta tanga mukofotlarini qo‘lga kiriting.
            Yutilgan turnirlar: <strong class="tabular-nums" style="color:var(--gold-bright);">${profile.stats.tournamentsWon}</strong>
          </p>
        </div>
      </div>

      <div class="games-grid">
        ${tournaments
          .map((t) => {
            const age = AGE_GROUPS.find((a) => a.id === t.ageGroup);
            return `
              <div class="game-card">
                <div class="game-card-body">
                  <div class="game-card-meta">${age ? age.label : ''} · ${t.rounds.length} raund · ${t.difficulty}</div>
                  <h3 class="game-card-title">${t.title}</h3>
                  <p class="game-card-desc">${t.desc}</p>
                  <ul style="margin:6px 0;padding-left:18px;font-size:0.82rem;color:var(--text-muted);">
                    ${t.rounds.map((r) => `<li>${r.name}</li>`).join('')}
                  </ul>
                  <div class="game-card-footer">
                    <span class="game-reward-text">+${t.rewardCoins} tanga</span>
                    <button type="button" class="btn-primary start-tournament-btn" data-id="${t.id}">Turnirni boshlash</button>
                  </div>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    </div>
  `;

  container.querySelectorAll('.start-tournament-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundManager.playClick();
      onOpenGame(btn.getAttribute('data-id'));
    });
  });
}

export function renderSettingsView(container, profile, { onProfileChanged, onResetProfile, showToast }) {
  const st = profile.settings;

  container.innerHTML = `
    <div style="max-width:780px;margin:0 auto;display:flex;flex-direction:column;gap:20px;">
      <div class="panel-card">
        <h1 class="section-title" style="margin-bottom:6px;">Sozlamalar</h1>
        <p style="margin:0 0 18px;color:var(--text-secondary);font-size:0.92rem;">
          Ovoz, musiqa, 3D/2D grafika rejimi va foydalanuvchi profilini boshqaring.
        </p>

        <div class="settings-row">
          <div>
            <div style="font-weight:600;">O‘yin tovushlari</div>
            <div style="font-size:0.84rem;color:var(--text-muted);">Dona yurishi, urish, Shoh va Mot ovoz effektlari</div>
          </div>
          <button type="button" class="toggle-btn ${st.soundEnabled ? 'on' : ''}" id="set-sound">
            ${st.soundEnabled ? 'Yoqilgan' : 'O‘chirilgan'}
          </button>
        </div>

        <div class="settings-row">
          <div>
            <div style="font-weight:600;">Fon musiqasi</div>
            <div style="font-size:0.84rem;color:var(--text-muted);">Tinch klassik shaxmat ohangi</div>
          </div>
          <button type="button" class="toggle-btn ${st.musicEnabled ? 'on' : ''}" id="set-music">
            ${st.musicEnabled ? 'Yoqilgan' : 'O‘chirilgan'}
          </button>
        </div>

        <div class="settings-row">
          <div>
            <div style="font-weight:600;">Standart taxta ko‘rinishi</div>
            <div style="font-size:0.84rem;color:var(--text-muted);">3D WebGL yoki tezkor 2D klassik taxta</div>
          </div>
          <div class="segmented-bar">
            <button type="button" class="seg-btn ${st.boardMode === '3d' ? 'active' : ''}" data-bmode="3d">3D Taxta</button>
            <button type="button" class="seg-btn ${st.boardMode === '2d' ? 'active' : ''}" data-bmode="2d">2D Taxta</button>
          </div>
        </div>

        <div class="settings-row">
          <div>
            <div style="font-weight:600;">Yurish yordamchilari</div>
            <div style="font-size:0.84rem;color:var(--text-muted);">Mumkin bo‘lgan yurishlarni taxtada yashil rangda ko‘rsatish</div>
          </div>
          <button type="button" class="toggle-btn ${st.showHints ? 'on' : ''}" id="set-hints">
            ${st.showHints ? 'Yoqilgan' : 'O‘chirilgan'}
          </button>
        </div>
      </div>

      <div class="panel-card" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;">
        <div>
          <div style="font-weight:600;">Profil va ma’lumotlar</div>
          <div style="font-size:0.84rem;color:var(--text-muted);">Ism yoki yosh toifasini o‘zgartirish yoxud profilni yangilash</div>
        </div>
        <div style="display:flex;gap:10px;">
          <button type="button" class="btn-secondary" id="set-edit-prof">Ism va yoshni tahrirlash</button>
          <button type="button" class="btn-secondary" id="set-reset-prof" style="border-color:rgba(239,68,68,0.45);color:#fca5a5;">Profilni tozalash</button>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#set-sound').addEventListener('click', () => {
    st.soundEnabled = !st.soundEnabled;
    soundManager.setPreferences({ soundEnabled: st.soundEnabled });
    if (st.soundEnabled) soundManager.playClick();
    saveProfile(profile);
    onProfileChanged();
  });

  container.querySelector('#set-music').addEventListener('click', () => {
    st.musicEnabled = !st.musicEnabled;
    soundManager.setPreferences({ musicEnabled: st.musicEnabled });
    soundManager.playClick();
    saveProfile(profile);
    onProfileChanged();
  });

  container.querySelector('#set-hints').addEventListener('click', () => {
    st.showHints = !st.showHints;
    soundManager.playClick();
    saveProfile(profile);
    onProfileChanged();
  });

  container.querySelectorAll('[data-bmode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      st.boardMode = btn.getAttribute('data-bmode');
      soundManager.playClick();
      saveProfile(profile);
      showToast(`Standart taxta: ${st.boardMode.toUpperCase()}`);
      onProfileChanged();
    });
  });

  container.querySelector('#set-edit-prof').addEventListener('click', () => {
    soundManager.playClick();
    openProfileEditModal(profile, onProfileChanged);
  });

  container.querySelector('#set-reset-prof').addEventListener('click', () => {
    const fresh = getDefaultProfile();
    saveProfile(fresh);
    soundManager.stopMusic();
    onResetProfile(fresh);
  });
}
