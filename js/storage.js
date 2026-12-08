/**
 * UZ CHESS GAMES — LocalStorage Profil, Statistika, Mukofotlar va Do'kon Ma'lumotlari
 */

const STORAGE_KEY = 'uz_chess_games_profile_v1';

export const AGE_GROUPS = [
  {
    id: '3-5',
    label: '3–5 yosh',
    title: 'Kichkintoylar',
    desc: 'Rangli donalar, sodda qoidalar va quvnoq o‘yinlar',
    levelHint: 'Juda oson · O‘rgatuvchi',
  },
  {
    id: '6-9',
    label: '6–9 yosh',
    title: 'Yosh shaxmatchilar',
    desc: 'Qiziqarli sarguzashtlar, mini-turnirlar va boshlang‘ich jumboqlar',
    levelHint: 'Oson va o‘rtacha',
  },
  {
    id: '10-15',
    label: '10–15 yosh',
    title: 'O‘smirlar ligasi',
    desc: 'To‘liq shaxmat qoidalari, blits, tezkor o‘yinlar va taktika',
    levelHint: 'O‘rtacha va qiyin',
  },
  {
    id: '16-20',
    label: '16–20 yosh',
    title: 'Grossmeyster klubi',
    desc: 'Yuqori aniqlikdagi 3D grafika, professional AI va chempionatlar',
    levelHint: 'Qiyin va professional',
  },
];

export const SHOP_THEMES = [
  {
    id: 'classic_wood',
    name: 'Klassik Yong‘oq Taxtasi',
    desc: 'Tabiiy yong‘oq va chinor yog‘ochi, mumtoz Staunton donalari',
    price: 0,
    lightSq: '#e8d5b5',
    darkSq: '#7c4e2d',
    frame: '#3d2516',
    whitePiece: '#f4ead5',
    blackPiece: '#261c16',
    accent: '#d4af37',
    roughness: 0.48,
    metalness: 0.08,
  },
  {
    id: 'marble_royal',
    name: 'Oq va Qora Marmar',
    desc: 'Karara va Nero Markina marmaridan ishlangan hashamatli taxta',
    price: 120,
    lightSq: '#f0f1f4',
    darkSq: '#23262e',
    frame: '#14161c',
    whitePiece: '#f8fafc',
    blackPiece: '#181b22',
    accent: '#c8cfd8',
    roughness: 0.22,
    metalness: 0.12,
  },
  {
    id: 'gold_imperial',
    name: 'Oltin Qirollik To‘plami',
    desc: '24 karatli oltin va qora obsidian bilan bezatilgan grossmeyster taxtasi',
    price: 250,
    lightSq: '#f3e5be',
    darkSq: '#1c1d24',
    frame: '#2d2412',
    whitePiece: '#e5bf52',
    blackPiece: '#2b2d36',
    accent: '#f2d06b',
    roughness: 0.2,
    metalness: 0.85,
  },
  {
    id: 'silver_obsidian',
    name: 'Kumush va Obsidian',
    desc: 'Yaltiroq kumush donalar va chuqur qora bazalt maydonlar',
    price: 180,
    lightSq: '#d8dde6',
    darkSq: '#1e2430',
    frame: '#10141c',
    whitePiece: '#dce3ec',
    blackPiece: '#2c3444',
    accent: '#94a3b8',
    roughness: 0.26,
    metalness: 0.72,
  },
  {
    id: 'kids_rainbow',
    name: 'Bolalar Rangli Dunyosi',
    desc: 'Quvnoq moviy va iliq qaymoqrang maydonlar, yorqin donalar',
    price: 80,
    lightSq: '#fef3c7',
    darkSq: '#3b82f6',
    frame: '#1e3a8a',
    whitePiece: '#fffbeb',
    blackPiece: '#f97316',
    accent: '#fbbf24',
    roughness: 0.42,
    metalness: 0.05,
  },
  {
    id: 'emerald_palace',
    name: 'Zumrad Saroy',
    desc: 'Turnir zallari uslubidagi zumrad yashil va fil suyagi bezagi',
    price: 200,
    lightSq: '#ecfdf5',
    darkSq: '#166534',
    frame: '#0f291e',
    whitePiece: '#f7f4e9',
    blackPiece: '#143325',
    accent: '#d4af37',
    roughness: 0.32,
    metalness: 0.18,
  },
];

export const ACHIEVEMENTS_CATALOG = [
  { id: 'first_win', title: 'Birinchi g‘alaba', desc: 'Istalgan shaxmat o‘yinida birinchi marta g‘alaba qozoning', reward: 30 },
  { id: 'puzzle_5', title: 'Jumboq ustasi', desc: '5 ta shaxmat jumboqini muvaffaqiyatli yeching', reward: 50 },
  { id: 'wins_10', title: 'G‘oliblar safida', desc: 'Jami 10 ta o‘yinda g‘alaba qozoning', reward: 100 },
  { id: 'lesson_3', title: 'Akademiya talabasi', desc: '3 ta shaxmat darsini yakunlang', reward: 40 },
  { id: 'tournament_champ', title: 'Turnir chempioni', desc: 'Turnir musobaqasida 1-o‘rinni egallang', reward: 150 },
  { id: 'collector', title: 'Kolleksioner', desc: 'Do‘kondan kamida 1 ta maxsus taxta dizaynini oching', reward: 40 },
];

export function getDefaultProfile() {
  return {
    name: '',
    ageGroup: '',
    createdAt: Date.now(),
    coins: 100,
    rating: 800,
    bestRating: 800,
    stats: {
      played: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      puzzlesSolved: 0,
      lessonsCompleted: 0,
      tournamentsWon: 0,
      totalTimeSec: 0,
    },
    favorites: [],
    achievements: [],
    ownedThemes: ['classic_wood'],
    activeTheme: 'classic_wood',
    completedGames: {},
    settings: {
      soundEnabled: true,
      musicEnabled: false,
      boardMode: '3d',
      quality: 'auto',
      showHints: true,
    },
  };
}

export function loadProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultProfile();
    const parsed = JSON.parse(raw);
    const def = getDefaultProfile();
    return {
      ...def,
      ...parsed,
      stats: { ...def.stats, ...(parsed.stats || {}) },
      settings: { ...def.settings, ...(parsed.settings || {}) },
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
      ownedThemes: Array.isArray(parsed.ownedThemes) && parsed.ownedThemes.length ? parsed.ownedThemes : ['classic_wood'],
      completedGames: parsed.completedGames || {},
    };
  } catch {
    return getDefaultProfile();
  }
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // LocalStorage quota exceeded or unavailable
  }
}

export function checkAndUnlockAchievements(profile) {
  const newlyUnlocked = [];
  const has = (id) => profile.achievements.includes(id);

  const unlock = (id) => {
    if (!has(id)) {
      profile.achievements.push(id);
      const item = ACHIEVEMENTS_CATALOG.find((a) => a.id === id);
      if (item) {
        profile.coins += item.reward;
        newlyUnlocked.push(item);
      }
    }
  };

  if (profile.stats.wins >= 1) unlock('first_win');
  if (profile.stats.puzzlesSolved >= 5) unlock('puzzle_5');
  if (profile.stats.wins >= 10) unlock('wins_10');
  if (profile.stats.lessonsCompleted >= 3) unlock('lesson_3');
  if (profile.stats.tournamentsWon >= 1) unlock('tournament_champ');
  if (profile.ownedThemes.length >= 2) unlock('collector');

  return newlyUnlocked;
}

export function getThemeById(id) {
  return SHOP_THEMES.find((t) => t.id === id) || SHOP_THEMES[0];
}

export function getAgeGroupInfo(ageId) {
  return AGE_GROUPS.find((a) => a.id === ageId) || AGE_GROUPS[2];
}
