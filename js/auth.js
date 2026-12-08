/**
 * UZ CHESS GAMES — Xush Kelibsiz Ekrani, Yosh Tanlash va Ismni Ro'yxatdan O'tkazish
 */
import { AGE_GROUPS, saveProfile } from './storage.js';
import { mountWelcomeBackground3D } from './3d-board.js';
import { soundManager } from './audio.js';

function getAgeIllustrationSVG(ageId) {
  if (ageId === '3-5') {
    return `
      <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="g35" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fbbf24"/>
            <stop offset="100%" stop-color="#f97316"/>
          </linearGradient>
        </defs>
        <circle cx="50" cy="30" r="14" fill="url(#g35)"/>
        <path d="M36 52C36 44 64 44 64 52L68 78H32L36 52Z" fill="#fde68a" stroke="#f59e0b" stroke-width="2.5"/>
        <rect x="26" y="78" width="48" height="10" rx="5" fill="url(#g35)"/>
        <circle cx="45" cy="28" r="2.2" fill="#1e293b"/>
        <circle cx="55" cy="28" r="2.2" fill="#1e293b"/>
        <path d="M45 34C48 37 52 37 55 34" stroke="#1e293b" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
  }
  if (ageId === '6-9') {
    return `
      <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="g69" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#4ade80"/>
            <stop offset="100%" stop-color="#d4af37"/>
          </linearGradient>
        </defs>
        <path d="M38 78L42 48L32 42C30 34 38 20 50 16L54 24L66 30L62 42L54 42L62 78H38Z" fill="url(#g69)" stroke="#f8fafc" stroke-width="2"/>
        <rect x="28" y="78" width="44" height="10" rx="4" fill="#d4af37"/>
        <circle cx="48" cy="29" r="2.2" fill="#0f172a"/>
      </svg>`;
  }
  if (ageId === '10-15') {
    return `
      <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="g1015" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#e2e8f0"/>
            <stop offset="100%" stop-color="#38bdf8"/>
          </linearGradient>
        </defs>
        <path d="M32 22H40V28H46V22H54V28H60V22H68V38L62 44V76H38V44L32 38V22Z" fill="url(#g1015)" stroke="#94a3b8" stroke-width="2"/>
        <rect x="28" y="76" width="44" height="11" rx="4" fill="#38bdf8"/>
      </svg>`;
  }
  return `
    <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="g1620" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f2d06b"/>
          <stop offset="100%" stop-color="#b99023"/>
        </linearGradient>
      </defs>
      <path d="M47 10H53V18H61V24H53V31H47V24H39V18H47V10Z" fill="#f2d06b"/>
      <path d="M35 34L50 28L65 34L60 76H40L35 34Z" fill="url(#g1620)" stroke="#fef3c7" stroke-width="2"/>
      <rect x="28" y="76" width="44" height="12" rx="4" fill="#d4af37"/>
    </svg>`;
}

export function renderWelcomeScreen(container, profile, onComplete) {
  let selectedAge = profile.ageGroup || '';
  let enteredName = profile.name || '';

  container.innerHTML = `
    <section class="welcome-screen">
      <canvas class="welcome-bg-canvas" id="welcome-3d-bg"></canvas>
      <div class="welcome-container">
        <div class="welcome-brand-row">
          <span class="brand-wordmark">UZ CHESS GAMES</span>
          <span class="section-meta">3D Shaxmat O‘yin Platformasi</span>
        </div>

        <div class="welcome-header">
          <h1 class="welcome-title">Yoshingiz nechida?</h1>
          <p class="welcome-subtitle">
            O‘zingizga mos yosh toifasini tanlang. Har bir toifa uchun 10 ta noyob shaxmat o‘yini,
            jumboqlar va maxsus 3D taxtalar tayyorlangan.
          </p>
        </div>

        <div class="age-grid" role="radiogroup" aria-label="Yosh toifalari">
          ${AGE_GROUPS.map(
            (age) => `
            <button
              type="button"
              class="age-card ${selectedAge === age.id ? 'selected' : ''}"
              data-age="${age.id}"
              aria-checked="${selectedAge === age.id ? 'true' : 'false'}"
            >
              <div class="age-card-visual">
                ${getAgeIllustrationSVG(age.id)}
              </div>
              <div class="age-label">${age.label}</div>
              <p class="age-desc">${age.desc}</p>
              <div class="age-meta">${age.levelHint}</div>
            </button>
          `
          ).join('')}
        </div>

        <form class="name-step-panel" id="welcome-name-form">
          <h2 class="name-step-title">Ismingizni kiriting</h2>
          <div class="name-form-row">
            <input
              type="text"
              id="welcome-name-input"
              class="uz-input"
              placeholder="Masalan: Amirbek"
              maxlength="24"
              value="${enteredName.replace(/"/g, '&quot;')}"
              required
            />
            <button type="submit" class="btn-primary">Davom etish</button>
          </div>
          <p id="welcome-error" style="color:#ef4444;font-size:0.85rem;margin:10px 0 0;min-height:20px;"></p>
        </form>
      </div>
    </section>
  `;

  const bgCanvas = container.querySelector('#welcome-3d-bg');
  const cleanup3D = bgCanvas ? mountWelcomeBackground3D(bgCanvas) : () => {};

  const cards = container.querySelectorAll('.age-card');
  const errorEl = container.querySelector('#welcome-error');
  const nameInput = container.querySelector('#welcome-name-input');

  cards.forEach((card) => {
    card.addEventListener('click', () => {
      soundManager.playClick();
      selectedAge = card.getAttribute('data-age');
      cards.forEach((c) => {
        const active = c === card;
        c.classList.toggle('selected', active);
        c.setAttribute('aria-checked', active ? 'true' : 'false');
      });
      errorEl.textContent = '';
      nameInput.focus();
    });
  });

  const form = container.querySelector('#welcome-name-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const cleanName = nameInput.value.trim();
    if (!selectedAge) {
      soundManager.playError();
      errorEl.textContent = 'Iltimos, avval yosh toifangizni tanlang.';
      return;
    }
    if (cleanName.length < 2) {
      soundManager.playError();
      errorEl.textContent = 'Iltimos, ismingizni kamida 2 ta harf bilan kiriting.';
      return;
    }

    soundManager.playSuccess();
    profile.name = cleanName;
    profile.ageGroup = selectedAge;
    saveProfile(profile);
    cleanup3D();
    onComplete(profile);
  });

  return cleanup3D;
}

export function openProfileEditModal(profile, onSaved) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-card" style="text-align:left;">
      <h2 class="modal-title" style="font-size:1.35rem;">Profilni tahrirlash</h2>
      <p class="modal-desc">Ismingiz va yosh toifangizni istalgan vaqtda o‘zgartirishingiz mumkin.</p>
      <form id="edit-profile-form" style="display:flex;flex-direction:column;gap:14px;">
        <label style="display:flex;flex-direction:column;gap:6px;font-size:0.88rem;color:var(--text-secondary);">
          Ismingiz
          <input type="text" id="edit-name-input" class="uz-input" maxlength="24" value="${profile.name.replace(/"/g, '&quot;')}" required />
        </label>
        <label style="display:flex;flex-direction:column;gap:6px;font-size:0.88rem;color:var(--text-secondary);">
          Yosh toifasi
          <select id="edit-age-select" class="uz-input">
            ${AGE_GROUPS.map(
              (a) => `<option value="${a.id}" ${profile.ageGroup === a.id ? 'selected' : ''}>${a.label} — ${a.title}</option>`
            ).join('')}
          </select>
        </label>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">
          <button type="button" class="btn-secondary" id="edit-cancel-btn">Bekor qilish</button>
          <button type="submit" class="btn-primary">Saqlash</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(backdrop);

  backdrop.querySelector('#edit-cancel-btn').addEventListener('click', () => {
    soundManager.playClick();
    backdrop.remove();
  });

  backdrop.querySelector('#edit-profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const newName = backdrop.querySelector('#edit-name-input').value.trim();
    const newAge = backdrop.querySelector('#edit-age-select').value;
    if (newName.length < 2) return;
    profile.name = newName;
    profile.ageGroup = newAge;
    saveProfile(profile);
    soundManager.playSuccess();
    backdrop.remove();
    onSaved();
  });
}
