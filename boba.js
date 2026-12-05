// ============================================================================
// BOBA LEGEND — 3v3 Assetless HTML5 Canvas MOBA (HD Retina + Lobby)
// Expanded 1.8x Land of Dawn Arena + Wide Camera + Calibrated Combat Ranges
// Lane-Role Attack Range System (Top: Archer 162, Mid: Mage 145, Bot: Tank 74) + Widened Tower Range (185/210)
// Symmetric Enemy Lane Mirroring + Level Progression (Start Lv.1) + Gold Economy, 6-Slot Item Build & Shop
// Manual Skill Aiming for SHOT (S1), DASH (S2) & LV.8 ULTIMATE (ULT) + Balanced HP/Damage Pacing
// ============================================================================

(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 0. FULLSCREEN, VIEWPORT & LANDSCAPE ORIENTATION ENFORCEMENT
  // --------------------------------------------------------------------------
  function applyViewportAndStyles() {
    if (typeof document === 'undefined') return;

    let viewportMeta = document.querySelector('meta[name="viewport"]');
    if (!viewportMeta) {
      viewportMeta = document.createElement('meta');
      viewportMeta.name = 'viewport';
      document.head.appendChild(viewportMeta);
    }
    viewportMeta.content =
      'width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover';

    const styleId = 'boba-fullscreen-lock-style';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
        * {
          box-sizing: border-box;
          -webkit-tap-highlight-color: transparent;
          -webkit-touch-callout: none;
          user-select: none;
          -webkit-user-select: none;
        }
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          width: 100% !important;
          height: 100% !important;
          overflow: hidden !important;
          overscroll-behavior: none !important;
          background-color: #3b1908 !important;
          position: fixed !important;
          inset: 0 !important;
        }
        #gameCanvas {
          position: fixed !important;
          inset: 0 !important;
          width: 100% !important;
          height: 100% !important;
          display: block !important;
          touch-action: none !important;
        }
      `;
      document.head.appendChild(style);
    }
  }

  applyViewportAndStyles();

  let canvas = document.getElementById('gameCanvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'gameCanvas';
    document.body.appendChild(canvas);
  }
  const ctx = canvas.getContext('2d', { alpha: false });

  let viewW = window.innerWidth || document.documentElement.clientWidth || 800;
  let viewH = window.innerHeight || document.documentElement.clientHeight || 450;
  let logicalW = viewW;
  let logicalH = viewH;
  let isRotatedPortrait = false;
  let dpr = Math.min(window.devicePixelRatio || 1, 3);
  let manualFullscreenOff = false;

  const UI_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  function isFullscreenActive() {
    return Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    );
  }

  async function lockLandscapeOrientation() {
    try {
      if (screen.orientation && typeof screen.orientation.lock === 'function') {
        await screen.orientation.lock('landscape');
      } else if (typeof screen.lockOrientation === 'function') {
        screen.lockOrientation('landscape');
      } else if (typeof screen.webkitLockOrientation === 'function') {
        screen.webkitLockOrientation('landscape');
      } else if (typeof screen.mozLockOrientation === 'function') {
        screen.mozLockOrientation('landscape');
      }
    } catch (_) {
      // Fallback: automatic 90-degree landscape canvas rotation handles locked portrait WebViews
    }
  }

  async function enterFullscreenAndLandscape() {
    const docEl = document.documentElement;
    try {
      if (!isFullscreenActive()) {
        if (docEl.requestFullscreen) {
          await docEl.requestFullscreen({ navigationUI: 'hide' });
        } else if (docEl.webkitRequestFullscreen) {
          await docEl.webkitRequestFullscreen();
        } else if (docEl.mozRequestFullScreen) {
          await docEl.mozRequestFullScreen();
        } else if (docEl.msRequestFullscreen) {
          await docEl.msRequestFullscreen();
        }
      }
    } catch (_) {
      // Continue silently if browser requires explicit button tap or runs in embedded WebView
    }

    await lockLandscapeOrientation();

    resizeCanvas();
    clearTimeout(enterFullscreenAndLandscape._t1);
    clearTimeout(enterFullscreenAndLandscape._t2);
    enterFullscreenAndLandscape._t1 = setTimeout(resizeCanvas, 90);
    enterFullscreenAndLandscape._t2 = setTimeout(resizeCanvas, 250);
  }

  async function toggleFullscreen() {
    if (isFullscreenActive()) {
      manualFullscreenOff = true;
      try {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
      } catch (_) {}
      resizeCanvas();
    } else {
      manualFullscreenOff = false;
      await enterFullscreenAndLandscape();
    }
  }

  function toLogicalCoords(clientX, clientY) {
    if (!isRotatedPortrait) {
      return { x: clientX, y: clientY };
    }
    return {
      x: clientY,
      y: viewW - clientX
    };
  }

  // --------------------------------------------------------------------------
  // 1. PROCEDURAL WEB AUDIO SYNTH (Zero External Audio Assets)
  // --------------------------------------------------------------------------
  class SoundSynth {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    playTone(freqStart, freqEnd, duration, type = 'sine', gainVal = 0.14, delay = 0) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    uiClick() {
      this.playTone(520, 740, 0.075, 'triangle', 0.12);
    }

    uiStart() {
      this.playTone(440, 659.25, 0.12, 'triangle', 0.15, 0);
      this.playTone(659.25, 880, 0.18, 'triangle', 0.16, 0.08);
    }

    coin() {
      this.playTone(987.77, 987.77, 0.07, 'sine', 0.11, 0);
      this.playTone(1318.51, 1318.51, 0.14, 'sine', 0.12, 0.055);
    }

    buyItem() {
      this.playTone(523.25, 659.25, 0.09, 'triangle', 0.14, 0);
      this.playTone(783.99, 1046.5, 0.16, 'triangle', 0.16, 0.06);
    }

    sellItem() {
      this.playTone(659.25, 440, 0.14, 'triangle', 0.12, 0);
    }

    slash() {
      this.playTone(520, 140, 0.12, 'triangle', 0.15);
      this.playTone(280, 90, 0.1, 'sawtooth', 0.06);
    }

    archerShot() {
      this.playTone(680, 320, 0.085, 'triangle', 0.13);
      this.playTone(920, 520, 0.06, 'sine', 0.08, 0.015);
    }

    mageShot() {
      this.playTone(380, 720, 0.11, 'sine', 0.13);
      this.playTone(560, 420, 0.09, 'triangle', 0.08, 0.02);
    }

    bobaShot() {
      this.playTone(240, 620, 0.13, 'sine', 0.18);
      this.playTone(420, 180, 0.16, 'triangle', 0.1, 0.04);
    }

    bobaPop() {
      this.playTone(340, 110, 0.14, 'sine', 0.18);
    }

    dash() {
      this.playTone(190, 540, 0.18, 'sine', 0.14);
      this.playTone(320, 740, 0.15, 'triangle', 0.08, 0.03);
    }

    ultimate() {
      this.playTone(150, 580, 0.24, 'sawtooth', 0.14, 0);
      this.playTone(440, 880, 0.28, 'triangle', 0.18, 0.06);
      this.playTone(659.25, 1318.5, 0.34, 'sine', 0.14, 0.12);
    }

    turretShot(isEnemy = true) {
      if (isEnemy) {
        this.playTone(760, 260, 0.11, 'sawtooth', 0.08);
      } else {
        this.playTone(640, 320, 0.11, 'triangle', 0.08);
      }
    }

    turretDestroy() {
      this.playTone(170, 42, 0.45, 'sawtooth', 0.22);
      this.playTone(110, 35, 0.5, 'square', 0.14, 0.05);
    }

    killBanner(streak = 1) {
      const base = 440 + Math.min(streak, 5) * 55;
      this.playTone(base, base * 1.25, 0.14, 'triangle', 0.16, 0);
      this.playTone(base * 1.25, base * 1.5, 0.22, 'triangle', 0.18, 0.11);
    }

    death() {
      this.playTone(300, 95, 0.4, 'sawtooth', 0.16);
    }

    victory() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.playTone(f, f, 0.28, 'triangle', 0.16, i * 0.12);
      });
    }

    defeat() {
      [392.0, 349.23, 311.13, 261.63].forEach((f, i) => {
        this.playTone(f, f * 0.96, 0.32, 'sawtooth', 0.13, i * 0.15);
      });
    }

    recallStart() {
      this.playTone(392.0, 587.33, 0.18, 'sine', 0.12, 0);
      this.playTone(587.33, 783.99, 0.22, 'triangle', 0.1, 0.08);
    }

    recallComplete() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.playTone(f, f * 1.04, 0.16, 'sine', 0.14, i * 0.05);
      });
    }

    regenSkill() {
      this.playTone(440, 660, 0.14, 'sine', 0.13, 0);
      this.playTone(660, 880, 0.18, 'triangle', 0.12, 0.06);
    }
  }

  const sfx = new SoundSynth();

  // --------------------------------------------------------------------------
  // 2. ITEM CATALOG, BUILD PRESETS & ECONOMY CONSTANTS
  // --------------------------------------------------------------------------
  const GOLD_CONFIG = {
    startingGold: 260,
    passivePerSec: 3.2,
    minionLastHitMelee: 26,
    minionLastHitRanged: 34,
    minionAssistMelee: 13,
    minionAssistRanged: 17,
    heroKill: 145,
    firstBloodBonus: 55,
    turretTeamBonus: 120,
    sellRefundRatio: 0.7
  };

  const LEVEL_CONFIG = {
    startLevel: 1,
    maxLevel: 15,
    ultUnlockLevel: 8,
    xpPerMinionMelee: 18,
    xpPerMinionRanged: 24,
    xpPerHeroKill: 95,
    passiveXpPerSec: 4.5,
    hpGainPerLevel: 26,
    atkGainPerLevel: 2.4,
    skillGainPerLevel: 4.0,
    xpToNextLevel(level) {
      return 135 + (level - 1) * 65;
    }
  };

  const ULT_CONFIG = {
    unlockLevel: 8,
    baseCooldown: 28.0,
    castTime: 0.26,
    range: 280,
    radius: 118,
    baseDamage: 54,
    skillScale: 0.72,
    atkScale: 0.45,
    stunDuration: 1.15,
    shieldAmount: 55
  };

  const ITEM_CATALOG = [
    // --- TIER 1: BASIC INGREDIENTS ---
    {
      id: 'tapioca_pearl',
      name: 'TAPIOCA PEARL',
      shortName: 'Tapioca',
      tier: 1,
      category: 'attack',
      cost: 250,
      buildsFrom: [],
      statLine: '+6 Basic ATK',
      passiveDesc: 'Mutiara kenyal yang memperkuat serangan dasar.',
      accent: '#ffb74d',
      stats: { atk: 6 }
    },
    {
      id: 'ice_cube',
      name: 'ICE CUBE',
      shortName: 'Ice Cube',
      tier: 1,
      category: 'skill',
      cost: 250,
      buildsFrom: [],
      statLine: '+8 Skill DMG • -8% CDR',
      passiveDesc: 'Es batu segar mempercepat cooldown & memperkuat Boba Shot.',
      accent: '#4fc3f7',
      stats: { skillDmg: 8, cdr: 0.08 }
    },
    {
      id: 'cheese_foam',
      name: 'CHEESE FOAM',
      shortName: 'Cheese Foam',
      tier: 1,
      category: 'defense',
      cost: 300,
      buildsFrom: [],
      statLine: '+35 Max HP • +2 HP/s',
      passiveDesc: 'Lapisan krim keju tebal yang memulihkan HP tiap detik.',
      accent: '#fff176',
      stats: { maxHp: 35, hpRegen: 2 }
    },
    {
      id: 'wide_straw',
      name: 'WIDE STRAW',
      shortName: 'Wide Straw',
      tier: 1,
      category: 'mobility',
      cost: 250,
      buildsFrom: [],
      statLine: '+18 Move SPD • -8% CDR',
      passiveDesc: 'Sedotan lebar aerodinamis untuk rotasi jalur lebih cepat.',
      accent: '#81c784',
      stats: { speed: 18, cdr: 0.08 }
    },

    // --- TIER 2: CORE CRAFTED ITEMS ---
    {
      id: 'brown_sugar_blast',
      name: 'BROWN SUGAR BLAST',
      shortName: 'Sugar Blast',
      tier: 2,
      category: 'attack',
      cost: 700,
      buildsFrom: ['tapioca_pearl'],
      statLine: '+14 ATK • +15% ATK SPD',
      passiveDesc: 'Pasif Caramel Crit: Tiap serangan ke-3 memberi +50% Crit DMG.',
      accent: '#ff9800',
      stats: { atk: 14, atkSpeed: 0.15, caramelCrit: true }
    },
    {
      id: 'dragon_cannon',
      name: 'DRAGON PEARL ORB',
      shortName: 'Dragon Orb',
      tier: 2,
      category: 'attack',
      cost: 760,
      buildsFrom: ['tapioca_pearl', 'ice_cube'],
      statLine: '+10 ATK • +14 Skill • +20% Turret',
      passiveDesc: 'Pasif Siege Pearl: +20% damage tambahan ke Turret musuh.',
      accent: '#ff7043',
      stats: { atk: 10, skillDmg: 14, turretBonus: 0.2 }
    },
    {
      id: 'matcha_frost_orb',
      name: 'MATCHA FROST ORB',
      shortName: 'Matcha Orb',
      tier: 2,
      category: 'skill',
      cost: 720,
      buildsFrom: ['ice_cube'],
      statLine: '+20 Skill DMG • -18% CDR',
      passiveDesc: 'Pasif Chilled Boba: Boba Shot memperlambat musuh 28% (1.6s).',
      accent: '#29b6f6',
      stats: { skillDmg: 20, cdr: 0.18, chilledBoba: true }
    },
    {
      id: 'taro_milk_shield',
      name: 'TARO MILK SHIELD',
      shortName: 'Taro Shield',
      tier: 2,
      category: 'defense',
      cost: 750,
      buildsFrom: ['cheese_foam'],
      statLine: '+85 Max HP • +5 HP/s • -14% DMG',
      passiveDesc: 'Pasif Boba Armor: Mengurangi semua damage masuk sebesar 14%.',
      accent: '#ba68c8',
      stats: { maxHp: 85, hpRegen: 5, dmgReduction: 0.14 }
    },
    {
      id: 'aloe_regenerator',
      name: 'ALOE VERA VAMP',
      shortName: 'Aloe Vamp',
      tier: 2,
      category: 'defense',
      cost: 700,
      buildsFrom: ['cheese_foam', 'tapioca_pearl'],
      statLine: '+55 Max HP • +7 ATK • +18% Vamp',
      passiveDesc: 'Pasif Omnivamp: Memulihkan HP sebesar 18% dari damage serangan.',
      accent: '#66bb6a',
      stats: { maxHp: 55, atk: 7, omnivamp: 0.18 }
    },
    {
      id: 'rocket_straw',
      name: 'BOBA ROCKET STRAW',
      shortName: 'Rocket Straw',
      tier: 2,
      category: 'mobility',
      cost: 680,
      buildsFrom: ['wide_straw'],
      statLine: '+34 Move SPD • -20% CDR',
      passiveDesc: 'Pasif Sugar Rush: Mengenai musuh memberi +26 SPD selama 1.6s.',
      accent: '#aed581',
      stats: { speed: 34, cdr: 0.2, sugarRush: true }
    }
  ];

  const ITEM_MAP = Object.fromEntries(ITEM_CATALOG.map(it => [it.id, it]));

  const BUILD_PRESETS = {
    burst: {
      id: 'burst',
      label: 'BURST / CRIT',
      order: [
        'wide_straw',
        'tapioca_pearl',
        'brown_sugar_blast',
        'rocket_straw',
        'dragon_cannon',
        'aloe_regenerator'
      ]
    },
    skill: {
      id: 'skill',
      label: 'SKILL / SLOW',
      order: [
        'wide_straw',
        'ice_cube',
        'matcha_frost_orb',
        'rocket_straw',
        'dragon_cannon',
        'taro_milk_shield'
      ]
    },
    tank: {
      id: 'tank',
      label: 'TANK / REGEN',
      order: [
        'wide_straw',
        'cheese_foam',
        'taro_milk_shield',
        'aloe_regenerator',
        'rocket_straw',
        'dragon_cannon'
      ]
    }
  };

  const SHOP_CATEGORIES = [
    { id: 'all', label: 'SEMUA' },
    { id: 'attack', label: 'ATK' },
    { id: 'skill', label: 'SKILL' },
    { id: 'defense', label: 'DEF' },
    { id: 'mobility', label: 'SPD' }
  ];

  function getEffectiveItemCost(hero, itemId) {
    const item = ITEM_MAP[itemId];
    if (!item) return 9999;
    let discount = 0;
    const usedIndices = new Set();
    for (const compId of item.buildsFrom) {
      const idx = hero.items.findIndex((ownedId, i) => ownedId === compId && !usedIndices.has(i));
      if (idx !== -1) {
        usedIndices.add(idx);
        discount += ITEM_MAP[compId].cost;
      }
    }
    return Math.max(0, item.cost - discount);
  }

  function canPurchaseItem(hero, itemId) {
    const item = ITEM_MAP[itemId];
    if (!item) return { ok: false, reason: 'INVALID', cost: 0 };

    if (item.tier === 2 && hero.items.includes(itemId)) {
      return { ok: false, reason: 'DIMILIKI', cost: item.cost };
    }

    const effectiveCost = getEffectiveItemCost(hero, itemId);
    const matchingComponents = item.buildsFrom.filter(compId => hero.items.includes(compId));
    const slotsFreed = matchingComponents.length;

    if (hero.items.length - slotsFreed >= 6) {
      return { ok: false, reason: 'SLOT PENUH', cost: effectiveCost };
    }

    if (hero.gold < effectiveCost) {
      return { ok: false, reason: 'GOLD KURANG', cost: effectiveCost };
    }

    return {
      ok: true,
      reason: slotsFreed > 0 ? 'UPGRADE' : 'BELI',
      cost: effectiveCost,
      isUpgrade: slotsFreed > 0
    };
  }

  function purchaseItemForHero(hero, itemId, silent = false) {
    const check = canPurchaseItem(hero, itemId);
    if (!check.ok) return false;

    const item = ITEM_MAP[itemId];
    const prevMaxHp = hero.maxHp;

    let insertIdx = -1;
    for (const compId of item.buildsFrom) {
      const idx = hero.items.indexOf(compId);
      if (idx !== -1) {
        if (insertIdx === -1) insertIdx = idx;
        hero.items.splice(idx, 1);
      }
    }

    hero.gold -= check.cost;
    if (insertIdx !== -1 && insertIdx <= hero.items.length) {
      hero.items.splice(insertIdx, 0, itemId);
    } else {
      hero.items.push(itemId);
    }

    recalcHeroStats(hero);
    const hpGain = Math.max(0, hero.maxHp - prevMaxHp);
    if (hpGain > 0 && hero.alive) {
      hero.hp = Math.min(hero.maxHp, hero.hp + hpGain);
    }

    if (!silent && hero.isPlayer) {
      sfx.buyItem();
      spawnParticles(hero.x, hero.y, item.accent, 14, 95, 4);
      spawnFloatingText(hero.x, hero.y - 26, `${check.isUpgrade ? 'UPGRADE' : 'BELI'}: ${item.shortName}!`, '#ffd54f', 12);
    }
    return true;
  }

  function sellHeroItemSlot(hero, slotIndex) {
    if (slotIndex < 0 || slotIndex >= hero.items.length) return false;
    const itemId = hero.items[slotIndex];
    const item = ITEM_MAP[itemId];
    if (!item) return false;

    const refund = Math.round(item.cost * GOLD_CONFIG.sellRefundRatio);
    hero.items.splice(slotIndex, 1);
    hero.gold += refund;
    recalcHeroStats(hero);
    if (hero.hp > hero.maxHp) hero.hp = hero.maxHp;

    if (hero.isPlayer) {
      sfx.sellItem();
      spawnFloatingText(hero.x, hero.y - 24, `JUAL +${refund}G`, '#fff59d', 12);
    }
    return true;
  }

  function getNextRecommendedItem(hero) {
    const preset = BUILD_PRESETS[hero.buildPreset] || BUILD_PRESETS.burst;
    for (const targetId of preset.order) {
      const item = ITEM_MAP[targetId];
      if (!item) continue;
      if (item.tier === 2 && hero.items.includes(targetId)) continue;
      if (item.tier === 1) {
        const upgradedOwned = ITEM_CATALOG.some(
          t2 => t2.tier === 2 && t2.buildsFrom.includes(targetId) && hero.items.includes(t2.id)
        );
        if (upgradedOwned || hero.items.includes(targetId)) continue;
      }
      const check = canPurchaseItem(hero, targetId);
      if (check.reason === 'SLOT PENUH' || check.reason === 'DIMILIKI') continue;
      return {
        item,
        cost: check.cost,
        affordable: check.ok,
        isUpgrade: check.isUpgrade
      };
    }
    return null;
  }

  function recalcHeroStats(hero) {
    let bonusAtk = 0;
    let bonusSkillDmg = 0;
    let bonusMaxHp = 0;
    let hpRegen = 0;
    let bonusSpeed = 0;
    let cdr = 0;
    let atkSpeed = 0;
    let omnivamp = 0;
    let dmgReduction = 0;
    let turretBonus = 0;
    let caramelCrit = false;
    let chilledBoba = false;
    let sugarRush = false;

    for (const itemId of hero.items) {
      const it = ITEM_MAP[itemId];
      if (!it || !it.stats) continue;
      const st = it.stats;
      if (st.atk) bonusAtk += st.atk;
      if (st.skillDmg) bonusSkillDmg += st.skillDmg;
      if (st.maxHp) bonusMaxHp += st.maxHp;
      if (st.hpRegen) hpRegen += st.hpRegen;
      if (st.speed) bonusSpeed += st.speed;
      if (st.cdr) cdr += st.cdr;
      if (st.atkSpeed) atkSpeed += st.atkSpeed;
      if (st.omnivamp) omnivamp += st.omnivamp;
      if (st.dmgReduction) dmgReduction += st.dmgReduction;
      if (st.turretBonus) turretBonus += st.turretBonus;
      if (st.caramelCrit) caramelCrit = true;
      if (st.chilledBoba) chilledBoba = true;
      if (st.sugarRush) sugarRush = true;
    }

    if ((hero.blueBuffTimer || 0) > 0) {
      cdr += JUNGLE_BUFF_CONFIG.blue.cdrBonus;
      hpRegen += JUNGLE_BUFF_CONFIG.blue.hpRegenBonus;
      bonusSpeed += JUNGLE_BUFF_CONFIG.blue.speedBonus;
    }
    cdr = Math.min(0.45, cdr);
    dmgReduction = Math.min(0.35, dmgReduction);

    const lv = Math.max(1, hero.level || 1);
    const lvSteps = lv - 1;
    const levelHpBonus = lvSteps * LEVEL_CONFIG.hpGainPerLevel;
    const levelAtkBonus = lvSteps * LEVEL_CONFIG.atkGainPerLevel;
    const levelSkillBonus = lvSteps * LEVEL_CONFIG.skillGainPerLevel;

    hero.maxHp = hero.baseMaxHp + levelHpBonus + bonusMaxHp;
    hero.speed = hero.baseSpeed + bonusSpeed;
    hero.bonusAtk = levelAtkBonus + bonusAtk;
    hero.bonusSkillDmg = levelSkillBonus + bonusSkillDmg;
    hero.hpRegen = hpRegen;
    hero.cdr = cdr;
    hero.atkSpeedBonus = atkSpeed;
    hero.omnivamp = omnivamp;
    hero.dmgReduction = dmgReduction;
    hero.turretBonus = turretBonus;
    hero.caramelCrit = caramelCrit;
    hero.chilledBoba = chilledBoba;
    hero.sugarRush = sugarRush;

    hero.atkMaxCd = Math.max(0.24, hero.baseAtkCd / (1 + atkSpeed));
    hero.s1MaxCd = Math.max(2.0, hero.baseS1Cd * (1 - cdr));
    hero.s2MaxCd = Math.max(3.5, hero.baseS2Cd * (1 - cdr));
    hero.ultMaxCd = Math.max(12.0, (hero.baseUltCd || ULT_CONFIG.baseCooldown) * (1 - cdr));
    hero.ultUnlocked = (hero.level || 1) >= ULT_CONFIG.unlockLevel;
  }

  function grantGold(hero, amount, showText = false, labelSuffix = '') {
    if (!hero || amount <= 0) return;
    hero.gold += amount;
    if (showText && hero.isPlayer) {
      sfx.coin();
      spawnFloatingText(
        hero.x,
        hero.y - 28,
        `+${amount}G${labelSuffix ? ' ' + labelSuffix : ''}`,
        '#ffd54f',
        12.5
      );
    }
  }

  function levelUpHero(hero) {
    if (!hero || hero.level >= LEVEL_CONFIG.maxLevel) return;
    hero.level += 1;
    const prevMaxHp = hero.maxHp;
    recalcHeroStats(hero);
    const hpDelta = Math.max(LEVEL_CONFIG.hpGainPerLevel, hero.maxHp - prevMaxHp);
    if (hero.alive) {
      hero.hp = Math.min(hero.maxHp, hero.hp + hpDelta);
    }
    if (hero.alive) {
      spawnParticles(hero.x, hero.y, '#ffd54f', 14, 95, 4);
      spawnFloatingText(hero.x, hero.y - 34, `LEVEL ${hero.level}!`, '#fff59d', 13.5);
    }
    if (hero.isPlayer) {
      sfx.coin();
    }
  }

  function grantXp(hero, amount) {
    if (!hero || amount <= 0 || hero.level >= LEVEL_CONFIG.maxLevel) return;
    hero.xp += amount;
    let req = LEVEL_CONFIG.xpToNextLevel(hero.level);
    while (hero.xp >= req && hero.level < LEVEL_CONFIG.maxLevel) {
      hero.xp -= req;
      levelUpHero(hero);
      req = LEVEL_CONFIG.xpToNextLevel(hero.level);
    }
    if (hero.level >= LEVEL_CONFIG.maxLevel) {
      hero.xp = 0;
    }
  }

  // --------------------------------------------------------------------------
  // 3. LOBBY ROSTER (TOP: ARCHER 162, MID: MAGE 145, BOT: TANK 74) & WIDENED TOWERS (185/210)
  // --------------------------------------------------------------------------
  let appMode = 'lobby'; // 'lobby' | 'playing'
  let settingsOpen = false;
  let shopOpen = false;
  let shopCategory = 'all';
  let shopSelectedItemId = 'tapioca_pearl';
  let shopSelectedSlotIdx = -1;
  let wideZoomPref = false;

  const ROLE_ARCHETYPES = {
    archer: {
      role: 'archer',
      roleLabel: 'ARCHER',
      attackType: 'ranged',
      attackRange: 162,
      baseMaxHp: 168,
      baseSpeed: 174,
      baseAtk: 13,
      atkCd: 0.46
    },
    mage: {
      role: 'mage',
      roleLabel: 'MAGE',
      attackType: 'ranged',
      attackRange: 145,
      baseMaxHp: 180,
      baseSpeed: 169,
      baseAtk: 11.5,
      atkCd: 0.50
    },
    tank_fighter: {
      role: 'tank_fighter',
      roleLabel: 'TANK / FIGHTER',
      attackType: 'melee',
      attackRange: 74,
      baseMaxHp: 235,
      baseSpeed: 164,
      baseAtk: 13,
      atkCd: 0.50
    }
  };

  const HERO_ROSTER = [
    {
      id: 'matcha',
      name: 'MATCHA',
      flavor: 'Matcha Boba',
      role: 'archer',
      roleLabel: 'ARCHER',
      attackType: 'ranged',
      attackRange: 162,
      tag: 'TOP • ARCHER',
      desc: 'Hero tipe Archer jarak jauh (162, di bawah jangkauan tower) untuk jalur atas.',
      fillPrimary: '#7cb342',
      fillSecondary: '#33691e',
      defaultLane: 'top',
      defaultBuild: 'burst'
    },
    {
      id: 'brown_sugar',
      name: 'BROWN SUGAR',
      flavor: 'Brown Sugar',
      role: 'mage',
      roleLabel: 'MAGE',
      attackType: 'ranged',
      attackRange: 145,
      tag: 'MID • MAGE',
      desc: 'Hero tipe Mage jarak jauh (145, di bawah jangkauan tower) penguasa jalur tengah.',
      fillPrimary: '#c68642',
      fillSecondary: '#6f3e18',
      defaultLane: 'mid',
      defaultBuild: 'skill'
    },
    {
      id: 'taro',
      name: 'TARO',
      flavor: 'Taro Boba',
      role: 'tank_fighter',
      roleLabel: 'TANK / FIGHTER',
      attackType: 'melee',
      attackRange: 74,
      tag: 'BOT • TANK / FIGHTER',
      desc: 'Hero tipe Tank/Fighter jarak dekat (74) penjaga jalur bawah.',
      fillPrimary: '#9575cd',
      fillSecondary: '#4527a0',
      defaultLane: 'bot',
      defaultBuild: 'tank'
    }
  ];

  const LANE_OPTIONS = [
    { id: 'top', label: 'TOP', sub: 'Archer 162' },
    { id: 'mid', label: 'MID', sub: 'Mage 145' },
    { id: 'bot', label: 'BOT', sub: 'Tank/Fighter' }
  ];

  const lobbyState = {
    selectedHeroIdx: 0,
    selectedLane: 'top',
    selectedBuild: 'burst',
    time: 0,
    pearls: Array.from({ length: 18 }, (_, i) => ({
      rx: ((i * 73) % 100) / 100,
      ry: ((i * 41) % 100) / 100,
      radius: 10 + (i % 4) * 6,
      speedY: 10 + (i % 5) * 4,
      phase: i * 0.9,
      tone: i % 3
    }))
  };

  // Expanded 1.8x Land of Dawn Dimensions (Total Span: 3060 x 1380)
  const ARENA = {
    straightHalfW: 840,
    capRadius: 690,
    laneHalfWidth: 56,
    baseOffsetX: 1235
  };

  function clampToArena(x, y, margin = 24) {
    const rMax = ARENA.capRadius - margin;
    const sw = ARENA.straightHalfW;
    if (Math.abs(x) <= sw) {
      return {
        x,
        y: Math.max(-rMax, Math.min(rMax, y))
      };
    }
    const cx = x > 0 ? sw : -sw;
    const dx = x - cx;
    const dy = y;
    const dist = Math.hypot(dx, dy);
    if (dist > rMax && dist > 0.001) {
      return {
        x: cx + (dx / dist) * rMax,
        y: (dy / dist) * rMax
      };
    }
    return { x, y };
  }

  const LANE_PATHS = {
    top: [
      { x: -1205, y: 0 },
      { x: -1025, y: -315 },
      { x: -775, y: -575 },
      { x: 0, y: -575 },
      { x: 775, y: -575 },
      { x: 1025, y: -315 },
      { x: 1205, y: 0 }
    ],
    mid: [
      { x: -1205, y: 0 },
      { x: -620, y: 0 },
      { x: 0, y: 0 },
      { x: 620, y: 0 },
      { x: 1205, y: 0 }
    ],
    bot: [
      { x: -1205, y: 0 },
      { x: -1025, y: 315 },
      { x: -775, y: 575 },
      { x: 0, y: 575 },
      { x: 775, y: 575 },
      { x: 1025, y: 315 },
      { x: 1205, y: 0 }
    ]
  };

  const BUSH_COORDS = [
    // Top River & Jungle Entrance Bushes
    { x: -1025, y: -155 },
    { x: -165, y: -155 },
    { x: 165, y: -155 },
    { x: 1025, y: -155 },
    { x: -155, y: -495 },
    { x: 0, y: -485 },
    { x: 155, y: -495 },
    { x: -660, y: -365 },
    { x: 660, y: -365 },

    // Bottom River & Jungle Entrance Bushes
    { x: -1025, y: 155 },
    { x: -165, y: 155 },
    { x: 165, y: 155 },
    { x: 1025, y: 155 },
    { x: -155, y: 495 },
    { x: 0, y: 485 },
    { x: 155, y: 495 },
    { x: -660, y: 365 },
    { x: 660, y: 365 }
  ];

  // Solid Jungle Walls (capsule segments) creating distinct lanes & jungle entry corridors
  const MAP_WALLS = [
    // --- TOP-LEFT QUADRANT WALLS ---
    // Outer Top-Left Wall (runs along Top Lane inner side, leaving gap near Base & River)
    { x1: -965, y1: -230, x2: -745, y2: -465, r: 24 },
    { x1: -745, y1: -465, x2: -210, y2: -465, r: 24 },
    // Inner Top-Left Jungle Island (between Mid Lane & Top Jungle)
    { x1: -855, y1: -108, x2: -235, y2: -108, r: 24 },
    { x1: -755, y1: -275, x2: -325, y2: -275, r: 26 },
    { x1: -555, y1: -115, x2: -555, y2: -270, r: 24 },

    // --- TOP-RIGHT QUADRANT WALLS (Symmetric Mirror) ---
    { x1: 965, y1: -230, x2: 745, y2: -465, r: 24 },
    { x1: 745, y1: -465, x2: 210, y2: -465, r: 24 },
    { x1: 855, y1: -108, x2: 235, y2: -108, r: 24 },
    { x1: 755, y1: -275, x2: 325, y2: -275, r: 26 },
    { x1: 555, y1: -115, x2: 555, y2: -270, r: 24 },

    // --- BOTTOM-LEFT QUADRANT WALLS ---
    { x1: -965, y1: 230, x2: -745, y2: 465, r: 24 },
    { x1: -745, y1: 465, x2: -210, y2: 465, r: 24 },
    { x1: -855, y1: 108, x2: -235, y2: 108, r: 24 },
    { x1: -755, y1: 275, x2: -325, y2: 275, r: 26 },
    { x1: -555, y1: 115, x2: -555, y2: 270, r: 24 },

    // --- BOTTOM-RIGHT QUADRANT WALLS (Symmetric Mirror) ---
    { x1: 965, y1: 230, x2: 745, y2: 465, r: 24 },
    { x1: 745, y1: 465, x2: 210, y2: 465, r: 24 },
    { x1: 855, y1: 108, x2: 235, y2: 108, r: 24 },
    { x1: 755, y1: 275, x2: 325, y2: 275, r: 26 },
    { x1: 555, y1: 115, x2: 555, y2: 270, r: 24 }
  ];

  function closestPointOnSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 0.0001) return { x: x1, y: y1 };
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return { x: x1 + t * dx, y: y1 + t * dy };
  }

  function resolveWallCollisions(x, y, entityRadius) {
    let rx = x;
    let ry = y;
    for (let pass = 0; pass < 2; pass++) {
      for (const w of MAP_WALLS) {
        const cp = closestPointOnSegment(rx, ry, w.x1, w.y1, w.x2, w.y2);
        const dx = rx - cp.x;
        const dy = ry - cp.y;
        const dist = Math.hypot(dx, dy);
        const minDist = w.r + entityRadius;
        if (dist < minDist) {
          if (dist > 0.001) {
            const push = minDist - dist;
            rx += (dx / dist) * push;
            ry += (dy / dist) * push;
          } else {
            rx += minDist;
          }
        }
      }
    }
    return { x: rx, y: ry };
  }

  function segmentIntersectsWall(ax, ay, bx, by, pad = 2) {
    const distAB = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(2, Math.ceil(distAB / 14));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = ax + (bx - ax) * t;
      const sy = ay + (by - ay) * t;
      for (const w of MAP_WALLS) {
        const cp = closestPointOnSegment(sx, sy, w.x1, w.y1, w.x2, w.y2);
        if (Math.hypot(sx - cp.x, sy - cp.y) < w.r + pad) {
          return true;
        }
      }
    }
    return false;
  }

  // --------------------------------------------------------------------------
  // JUNGLE CAMPS, BUFF MONSTERS & BOBA TURTLE / LORD CONFIG
  // --------------------------------------------------------------------------
  const JUNGLE_BUFF_CONFIG = {
    red: {
      id: 'red',
      label: 'BROWN SUGAR BUFF',
      color: '#ff7043',
      duration: 45,
      atkMult: 0.22
    },
    blue: {
      id: 'blue',
      label: 'MATCHA SPIRIT BUFF',
      color: '#4fc3f7',
      duration: 45,
      cdrBonus: 0.25,
      hpRegenBonus: 3.5,
      speedBonus: 18
    }
  };

  const NEUTRAL_CAMPS_TEMPLATE = [
    // --- BUFF MONSTERS (4 Camps: Blue & Red sisi kiri & kanan) ---
    {
      id: 'b_blue_buff',
      kind: 'buff_monster',
      buffType: 'blue',
      name: 'MATCHA SPIRIT',
      x: -415,
      y: -190,
      radius: 20,
      maxHp: 310,
      atk: 14,
      atkCd: 1.25,
      gold: 75,
      xp: 95,
      respawnTime: 55,
      primaryColor: '#66bb6a',
      secondaryColor: '#1b5e20'
    },
    {
      id: 'b_red_buff',
      kind: 'buff_monster',
      buffType: 'red',
      name: 'BROWN SUGAR GOLEM',
      x: -415,
      y: 190,
      radius: 20,
      maxHp: 310,
      atk: 16,
      atkCd: 1.25,
      gold: 75,
      xp: 95,
      respawnTime: 55,
      primaryColor: '#d84315',
      secondaryColor: '#4e342e'
    },
    {
      id: 'r_blue_buff',
      kind: 'buff_monster',
      buffType: 'blue',
      name: 'MATCHA SPIRIT',
      x: 415,
      y: 190,
      radius: 20,
      maxHp: 310,
      atk: 14,
      atkCd: 1.25,
      gold: 75,
      xp: 95,
      respawnTime: 55,
      primaryColor: '#66bb6a',
      secondaryColor: '#1b5e20'
    },
    {
      id: 'r_red_buff',
      kind: 'buff_monster',
      buffType: 'red',
      name: 'BROWN SUGAR GOLEM',
      x: 415,
      y: -190,
      radius: 20,
      maxHp: 310,
      atk: 16,
      atkCd: 1.25,
      gold: 75,
      xp: 95,
      respawnTime: 55,
      primaryColor: '#d84315',
      secondaryColor: '#4e342e'
    },

    // --- JUNGLE CREEPS (4 Camps kecil) ---
    {
      id: 'b_creep_top',
      kind: 'creep',
      buffType: null,
      name: 'LYCHEE JELLY',
      x: -740,
      y: -365,
      radius: 14,
      maxHp: 165,
      atk: 9,
      atkCd: 1.15,
      gold: 42,
      xp: 55,
      respawnTime: 38,
      primaryColor: '#f48fb1',
      secondaryColor: '#ad1457'
    },
    {
      id: 'b_creep_bot',
      kind: 'creep',
      buffType: null,
      name: 'MANGO PUDDING',
      x: -740,
      y: 365,
      radius: 14,
      maxHp: 165,
      atk: 9,
      atkCd: 1.15,
      gold: 42,
      xp: 55,
      respawnTime: 38,
      primaryColor: '#ffca28',
      secondaryColor: '#ef6c00'
    },
    {
      id: 'r_creep_top',
      kind: 'creep',
      buffType: null,
      name: 'LYCHEE JELLY',
      x: 740,
      y: -365,
      radius: 14,
      maxHp: 165,
      atk: 9,
      atkCd: 1.15,
      gold: 42,
      xp: 55,
      respawnTime: 38,
      primaryColor: '#f48fb1',
      secondaryColor: '#ad1457'
    },
    {
      id: 'r_creep_bot',
      kind: 'creep',
      buffType: null,
      name: 'MANGO PUDDING',
      x: 740,
      y: 365,
      radius: 14,
      maxHp: 165,
      atk: 9,
      atkCd: 1.15,
      gold: 42,
      xp: 55,
      respawnTime: 38,
      primaryColor: '#ffca28',
      secondaryColor: '#ef6c00'
    },

    // --- BOBA TURTLE (Pit Sungai Bawah) ---
    {
      id: 'boba_turtle',
      kind: 'turtle',
      buffType: null,
      name: 'GOLDEN TAPIOCA TURTLE',
      x: 0,
      y: 310,
      radius: 26,
      maxHp: 680,
      atk: 20,
      atkCd: 1.4,
      gold: 130,
      xp: 160,
      initialDelay: 25,
      respawnTime: 75,
      primaryColor: '#ffd54f',
      secondaryColor: '#6d4c41'
    },

    // --- BOBA LORD (Pit Sungai Atas) ---
    {
      id: 'boba_lord',
      kind: 'lord',
      buffType: null,
      name: 'KING BOBA OVERLORD',
      x: 0,
      y: -310,
      radius: 32,
      maxHp: 1250,
      atk: 30,
      atkCd: 1.5,
      gold: 210,
      xp: 260,
      initialDelay: 120,
      respawnTime: 110,
      primaryColor: '#ab47bc',
      secondaryColor: '#311b92'
    }
  ];

  function createNeutralMonsters() {
    return NEUTRAL_CAMPS_TEMPLATE.map(tpl => {
      const delayed = (tpl.initialDelay || 0) > 0;
      return {
        ...tpl,
        homeX: tpl.x,
        homeY: tpl.y,
        angle: Math.PI / 2,
        hp: delayed ? 0 : tpl.maxHp,
        alive: !delayed,
        respawnTimer: delayed ? tpl.initialDelay : 0,
        atkCooldown: 0,
        atkAnim: 0,
        hitFlash: 0,
        aggroTarget: null,
        leashTimer: 0
      };
    });
  }

  function createTurrets() {
    return [
      // --- BLUE TEAM (Left: 3 Tower per Lane + Base = 10 Turrets) ---
      { id: 'b_base', team: 'blue', lane: 'base', tier: 3, x: -1300, y: 0, hp: 620, maxHp: 620, radius: 40, dangerRadius: 210, prereq: ['b_top_in', 'b_mid_in', 'b_bot_in'], anyPrereq: true },

      { id: 'b_top_out', team: 'blue', lane: 'top', tier: 1, x: -560, y: -575, hp: 280, maxHp: 280, radius: 25, dangerRadius: 185, prereq: [] },
      { id: 'b_top_mid', team: 'blue', lane: 'top', tier: 2, x: -835, y: -515, hp: 305, maxHp: 305, radius: 25.5, dangerRadius: 185, prereq: ['b_top_out'] },
      { id: 'b_top_in', team: 'blue', lane: 'top', tier: 2, x: -1055, y: -265, hp: 330, maxHp: 330, radius: 26, dangerRadius: 185, prereq: ['b_top_mid'] },

      { id: 'b_mid_out', team: 'blue', lane: 'mid', tier: 1, x: -470, y: 0, hp: 280, maxHp: 280, radius: 25, dangerRadius: 185, prereq: [] },
      { id: 'b_mid_mid', team: 'blue', lane: 'mid', tier: 2, x: -785, y: 0, hp: 305, maxHp: 305, radius: 25.5, dangerRadius: 185, prereq: ['b_mid_out'] },
      { id: 'b_mid_in', team: 'blue', lane: 'mid', tier: 2, x: -1075, y: 0, hp: 330, maxHp: 330, radius: 26, dangerRadius: 185, prereq: ['b_mid_mid'] },

      { id: 'b_bot_out', team: 'blue', lane: 'bot', tier: 1, x: -560, y: 575, hp: 280, maxHp: 280, radius: 25, dangerRadius: 185, prereq: [] },
      { id: 'b_bot_mid', team: 'blue', lane: 'bot', tier: 2, x: -835, y: 515, hp: 305, maxHp: 305, radius: 25.5, dangerRadius: 185, prereq: ['b_bot_out'] },
      { id: 'b_bot_in', team: 'blue', lane: 'bot', tier: 2, x: -1055, y: 265, hp: 330, maxHp: 330, radius: 26, dangerRadius: 185, prereq: ['b_bot_mid'] },

      // --- RED TEAM (Right: 3 Tower per Lane + Base = 10 Turrets) ---
      { id: 'r_base', team: 'red', lane: 'base', tier: 3, x: 1300, y: 0, hp: 620, maxHp: 620, radius: 40, dangerRadius: 210, prereq: ['r_top_in', 'r_mid_in', 'r_bot_in'], anyPrereq: true },

      { id: 'r_top_out', team: 'red', lane: 'top', tier: 1, x: 560, y: -575, hp: 280, maxHp: 280, radius: 25, dangerRadius: 185, prereq: [] },
      { id: 'r_top_mid', team: 'red', lane: 'top', tier: 2, x: 835, y: -515, hp: 305, maxHp: 305, radius: 25.5, dangerRadius: 185, prereq: ['r_top_out'] },
      { id: 'r_top_in', team: 'red', lane: 'top', tier: 2, x: 1055, y: -265, hp: 330, maxHp: 330, radius: 26, dangerRadius: 185, prereq: ['r_top_mid'] },

      { id: 'r_mid_out', team: 'red', lane: 'mid', tier: 1, x: 470, y: 0, hp: 280, maxHp: 280, radius: 25, dangerRadius: 185, prereq: [] },
      { id: 'r_mid_mid', team: 'red', lane: 'mid', tier: 2, x: 785, y: 0, hp: 305, maxHp: 305, radius: 25.5, dangerRadius: 185, prereq: ['r_mid_out'] },
      { id: 'r_mid_in', team: 'red', lane: 'mid', tier: 2, x: 1075, y: 0, hp: 330, maxHp: 330, radius: 26, dangerRadius: 185, prereq: ['r_mid_mid'] },

      { id: 'r_bot_out', team: 'red', lane: 'bot', tier: 1, x: 560, y: 575, hp: 280, maxHp: 280, radius: 25, dangerRadius: 185, prereq: [] },
      { id: 'r_bot_mid', team: 'red', lane: 'bot', tier: 2, x: 835, y: 515, hp: 305, maxHp: 305, radius: 25.5, dangerRadius: 185, prereq: ['r_bot_out'] },
      { id: 'r_bot_in', team: 'red', lane: 'bot', tier: 2, x: 1055, y: 265, hp: 330, maxHp: 330, radius: 26, dangerRadius: 185, prereq: ['r_bot_mid'] }
    ].map(t => ({
      ...t,
      alive: true,
      fireCooldown: 0,
      target: null,
      aggroHero: null,
      aggroTimer: 0,
      hitFlash: 0
    }));
  }

  // --------------------------------------------------------------------------
  // 4. GAME STATE & ENTITIES (3v3 BOBA HEROES + MINION WAVES + GOLD)
  // --------------------------------------------------------------------------
  const WAVE_INTERVAL = 20.0;
  let state = null;
  let nextMinionUid = 1;

  function makeHeroEntity(cfg) {
    const arch = ROLE_ARCHETYPES[cfg.role] || ROLE_ARCHETYPES.tank_fighter;
    const baseSpeed = cfg.speed !== undefined ? cfg.speed : arch.baseSpeed;
    const baseAtkCd = cfg.atkCd !== undefined ? cfg.atkCd : arch.atkCd;
    const baseMaxHp = cfg.baseMaxHp !== undefined ? cfg.baseMaxHp : arch.baseMaxHp;
    const baseAtk = cfg.baseAtk !== undefined ? cfg.baseAtk : arch.baseAtk;
    const rawAttackRange = cfg.attackRange !== undefined ? cfg.attackRange : arch.attackRange;
    const attackType = cfg.attackType || arch.attackType;
    const maxSafeTowerRange = (cfg.team === 'blue' ? 185 : 185) - 18;
    const attackRange = attackType !== 'melee'
      ? Math.min(rawAttackRange, maxSafeTowerRange)
      : rawAttackRange;

    const hero = {
      id: cfg.id,
      name: cfg.name,
      flavor: cfg.flavor,
      role: cfg.role || arch.role,
      roleLabel: cfg.roleLabel || arch.roleLabel,
      attackType,
      attackRange,
      team: cfg.team,
      lane: cfg.lane,
      isPlayer: Boolean(cfg.isPlayer),
      x: cfg.x,
      y: cfg.y,
      spawnX: cfg.x,
      spawnY: cfg.y,
      vx: 0,
      vy: 0,
      angle: cfg.angle,
      radius: cfg.isPlayer ? 17 : 16,
      baseSpeed,
      speed: baseSpeed,
      baseMaxHp,
      hp: baseMaxHp,
      maxHp: baseMaxHp,
      baseAtk,
      level: LEVEL_CONFIG.startLevel,
      xp: 0,
      alive: true,
      respawnTimer: 0,
      kills: 0,
      deaths: 0,
      streak: 0,
      gold: GOLD_CONFIG.startingGold,
      passiveGoldAcc: 0,
      items: [],
      buildPreset: cfg.buildPreset || 'burst',
      botShopTimer: 1.5 + Math.random() * 2.0,
      basicHitCount: 0,
      slowTimer: 0,
      sugarRushTimer: 0,
      redBuffTimer: 0,
      blueBuffTimer: 0,
      inBush: false,
      bushId: -1,
      revealTimer: 0,
      hitFlash: 0,
      atkCooldown: 0,
      baseAtkCd,
      atkMaxCd: baseAtkCd,
      atkAnim: 0,
      s1Cooldown: cfg.s1InitCd || 0,
      baseS1Cd: cfg.s1Cd,
      s1MaxCd: cfg.s1Cd,
      s2Cooldown: cfg.s2InitCd || 0,
      baseS2Cd: cfg.s2Cd,
      s2MaxCd: cfg.s2Cd,
      dashTimer: 0,
      dashDirX: cfg.team === 'blue' ? 1 : -1,
      dashDirY: 0,
      ultUnlocked: false,
      ultCooldown: 0,
      baseUltCd: cfg.ultCd || ULT_CONFIG.baseCooldown,
      ultMaxCd: ULT_CONFIG.baseCooldown,
      ultActiveTimer: 0,
      shield: 0,
      stunTimer: 0,
      fillPrimary: cfg.fillPrimary,
      fillSecondary: cfg.fillSecondary,
      ringColor: cfg.ringColor,
      waypointIdx: 1,
      isRecalling: false,
      recallTimer: 0,
      recallMaxTime: 3.5,
      recallCooldown: 0,
      regenHpTimer: 0,
      regenHpDuration: 5.0,
      regenHpCooldown: 0,
      regenHpMaxCd: 25.0,
      // Dynamic item stats
      bonusAtk: 0,
      bonusSkillDmg: 0,
      hpRegen: 0,
      cdr: 0,
      atkSpeedBonus: 0,
      omnivamp: 0,
      dmgReduction: 0,
      turretBonus: 0,
      caramelCrit: false,
      chilledBoba: false,
      sugarRush: false
    };
    recalcHeroStats(hero);
    hero.hp = hero.maxHp;
    return hero;
  }

  function initGame() {
    nextMinionUid = 1;
    touchState.joyId = null;
    touchState.joyVecX = 0;
    touchState.joyVecY = 0;
    cancelManualSkillAim();
    shopOpen = false;
    shopSelectedSlotIdx = -1;

    const bushes = BUSH_COORDS.map((b, idx) => ({
      id: idx,
      x: b.x,
      y: b.y,
      radius: 44,
      opacity: 1.0
    }));

    const turrets = createTurrets();

    const chosenHero = HERO_ROSTER[lobbyState.selectedHeroIdx] || HERO_ROSTER[0];
    const chosenLane = lobbyState.selectedLane || chosenHero.defaultLane || 'top';
    const chosenBuild = lobbyState.selectedBuild || chosenHero.defaultBuild || 'burst';
    const remainingHeroes = HERO_ROSTER.filter((_, idx) => idx !== lobbyState.selectedHeroIdx);
    const remainingLanes = ['top', 'mid', 'bot'].filter(l => l !== chosenLane);

    // Match remaining ally bots to their matching lane-role heroes first
    const allyAssignments = [];
    const usedHeroIds = new Set();
    for (const laneName of remainingLanes) {
      const matchingHero = remainingHeroes.find(
        h => !usedHeroIds.has(h.id) && h.defaultLane === laneName
      ) || remainingHeroes.find(h => !usedHeroIds.has(h.id));
      usedHeroIds.add(matchingHero.id);
      allyAssignments.push({ lane: laneName, heroCfg: matchingHero });
    }

    const spawnByLane = {
      top: { x: -1205, y: -72, angle: -0.35 },
      mid: { x: -1205, y: 0, angle: 0 },
      bot: { x: -1205, y: 72, angle: 0.35 }
    };

    const playerSpawn = spawnByLane[chosenLane];
    const ally1 = allyAssignments[0];
    const ally2 = allyAssignments[1];
    const ally1Spawn = spawnByLane[ally1.lane];
    const ally2Spawn = spawnByLane[ally2.lane];

    // Mirror each Blue Team lane's hero archetype, attack range, and stats onto Red Team for fair 1v1 lanes
    const blueLaneSetup = {
      [chosenLane]: {
        role: chosenHero.role,
        roleLabel: chosenHero.roleLabel,
        attackType: chosenHero.attackType,
        attackRange: chosenHero.attackRange,
        buildPreset: chosenBuild
      },
      [ally1.lane]: {
        role: ally1.heroCfg.role,
        roleLabel: ally1.heroCfg.roleLabel,
        attackType: ally1.heroCfg.attackType,
        attackRange: ally1.heroCfg.attackRange,
        buildPreset: ally1.heroCfg.defaultBuild
      },
      [ally2.lane]: {
        role: ally2.heroCfg.role,
        roleLabel: ally2.heroCfg.roleLabel,
        attackType: ally2.heroCfg.attackType,
        attackRange: ally2.heroCfg.attackRange,
        buildPreset: ally2.heroCfg.defaultBuild
      }
    };

    const makeEnemyLaneHero = (id, name, flavor, lane, yPos, s1InitCd, fillPrimary, fillSecondary) => {
      const mirror = blueLaneSetup[lane];
      const arch = ROLE_ARCHETYPES[mirror.role] || ROLE_ARCHETYPES.tank_fighter;
      return makeHeroEntity({
        id,
        name,
        flavor,
        role: mirror.role,
        roleLabel: mirror.roleLabel,
        attackType: mirror.attackType,
        attackRange: mirror.attackRange,
        baseMaxHp: arch.baseMaxHp,
        baseAtk: arch.baseAtk,
        team: 'red',
        lane,
        isPlayer: false,
        x: 1205,
        y: yPos,
        angle: Math.PI,
        speed: arch.baseSpeed - 18,
        atkCd: arch.atkCd + 0.08,
        s1InitCd,
        s1Cd: 4.5,
        s2InitCd: 2.0,
        s2Cd: 7.5,
        fillPrimary,
        fillSecondary,
        ringColor: '#ff3d3d',
        buildPreset: mirror.buildPreset
      });
    };

    const heroes = [
      makeHeroEntity({
        id: 'blue_player',
        name: `YOU (${chosenHero.name})`,
        flavor: chosenHero.flavor,
        role: chosenHero.role,
        roleLabel: chosenHero.roleLabel,
        attackType: chosenHero.attackType,
        attackRange: chosenHero.attackRange,
        team: 'blue',
        lane: chosenLane,
        isPlayer: true,
        x: playerSpawn.x,
        y: playerSpawn.y,
        angle: playerSpawn.angle,
        s1Cd: 4.0,
        s2Cd: 7.0,
        fillPrimary: chosenHero.fillPrimary,
        fillSecondary: chosenHero.fillSecondary,
        ringColor: '#00b4ff',
        buildPreset: chosenBuild
      }),
      makeHeroEntity({
        id: 'blue_ally_1',
        name: ally1.heroCfg.name,
        flavor: ally1.heroCfg.flavor,
        role: ally1.heroCfg.role,
        roleLabel: ally1.heroCfg.roleLabel,
        attackType: ally1.heroCfg.attackType,
        attackRange: ally1.heroCfg.attackRange,
        team: 'blue',
        lane: ally1.lane,
        isPlayer: false,
        x: ally1Spawn.x,
        y: ally1Spawn.y,
        angle: ally1Spawn.angle,
        speed: ROLE_ARCHETYPES[ally1.heroCfg.role].baseSpeed - 18,
        atkCd: ROLE_ARCHETYPES[ally1.heroCfg.role].atkCd + 0.08,
        s1InitCd: 1.5,
        s1Cd: 4.5,
        s2InitCd: 2.0,
        s2Cd: 7.5,
        fillPrimary: ally1.heroCfg.fillPrimary,
        fillSecondary: ally1.heroCfg.fillSecondary,
        ringColor: '#29b6f6',
        buildPreset: ally1.heroCfg.defaultBuild
      }),
      makeHeroEntity({
        id: 'blue_ally_2',
        name: ally2.heroCfg.name,
        flavor: ally2.heroCfg.flavor,
        role: ally2.heroCfg.role,
        roleLabel: ally2.heroCfg.roleLabel,
        attackType: ally2.heroCfg.attackType,
        attackRange: ally2.heroCfg.attackRange,
        team: 'blue',
        lane: ally2.lane,
        isPlayer: false,
        x: ally2Spawn.x,
        y: ally2Spawn.y,
        angle: ally2Spawn.angle,
        speed: ROLE_ARCHETYPES[ally2.heroCfg.role].baseSpeed - 18,
        atkCd: ROLE_ARCHETYPES[ally2.heroCfg.role].atkCd + 0.08,
        s1InitCd: 1.5,
        s1Cd: 4.5,
        s2InitCd: 2.0,
        s2Cd: 7.5,
        fillPrimary: ally2.heroCfg.fillPrimary,
        fillSecondary: ally2.heroCfg.fillSecondary,
        ringColor: '#29b6f6',
        buildPreset: ally2.heroCfg.defaultBuild
      }),
      // Red Team mirrors Blue Team's hero role, attack range, and base stats on every lane
      makeEnemyLaneHero('red_top', 'THAI', 'Thai Tea Boba', 'top', -72, 1.5, '#ff7043', '#bf360c'),
      makeEnemyLaneHero('red_mid', 'RUBY', 'Strawberry Boba', 'mid', 0, 1.5, '#ef5350', '#8e0000'),
      makeEnemyLaneHero('red_bot', 'LYCHEE', 'Lychee Rose Boba', 'bot', 72, 1.5, '#ec407a', '#880e4f')
    ];

    state = {
      time: 0,
      blueKills: 0,
      redKills: 0,
      firstBloodDone: false,
      gameOver: false,
      winner: null,
      waveNumber: 0,
      waveTimer: 2.2,
      camera: {
        x: playerSpawn.x,
        y: playerSpawn.y,
        zoom: wideZoomPref ? 0.60 : 0.86,
        wideZoom: wideZoomPref,
        shake: 0
      },
      bushes,
      turrets,
      neutrals: createNeutralMonsters(),
      heroes,
      minions: [],
      projectiles: [],
      particles: [],
      ultZones: [],
      floatingTexts: [],
      announcer: {
        title: 'WELCOME TO BOBA LEGEND',
        subtitle: `${chosenHero.name} (${chosenHero.roleLabel}) • ${chosenLane.toUpperCase()} • RANGE ${chosenHero.attackRange}`,
        color: '#ffd54f',
        timer: 3.0,
        maxTimer: 3.0
      }
    };
  }

  function spawnMinionWave() {
    state.waveNumber += 1;
    const lanes = ['top', 'mid', 'bot'];
    const teams = ['blue', 'red'];

    const waveScale = Math.max(0, state.waveNumber - 1);
    const meleeHp = Math.round(108 + waveScale * 14);
    const meleeDmg = Math.round(6 + waveScale * 1.1);
    const rangedHp = Math.round(80 + waveScale * 11);
    const rangedDmg = Math.round(7.5 + waveScale * 1.3);

    const waveTemplate = [
      { role: 'melee', radius: 10, hp: meleeHp, speed: 120, damage: meleeDmg, range: 26, atkCd: 1.05 },
      { role: 'melee', radius: 10, hp: meleeHp, speed: 120, damage: meleeDmg, range: 26, atkCd: 1.05 },
      { role: 'ranged', radius: 8.5, hp: rangedHp, speed: 120, damage: rangedDmg, range: 124, atkCd: 1.22 }
    ];

    for (const team of teams) {
      const isBlue = team === 'blue';
      for (const lane of lanes) {
        const rawPath = LANE_PATHS[lane];
        const path = isBlue ? rawPath : [...rawPath].reverse();
        const p0 = path[0];
        const p1 = path[1];
        const dirAngle = Math.atan2(p1.y - p0.y, p1.x - p0.x);

        waveTemplate.forEach((tpl, idx) => {
          const backOffset = idx * 26;
          const sideJitter = (idx % 2 === 0 ? -1 : 1) * 5;
          const sx = p0.x - Math.cos(dirAngle) * backOffset - Math.sin(dirAngle) * sideJitter;
          const sy = p0.y - Math.sin(dirAngle) * backOffset + Math.cos(dirAngle) * sideJitter;

          state.minions.push({
            uid: nextMinionUid++,
            team,
            lane,
            role: tpl.role,
            x: sx,
            y: sy,
            vx: 0,
            vy: 0,
            angle: dirAngle,
            radius: tpl.radius,
            speed: tpl.speed,
            hp: tpl.hp,
            maxHp: tpl.hp,
            damage: tpl.damage,
            range: tpl.range,
            atkCooldown: idx * 0.15,
            atkMaxCd: tpl.atkCd,
            atkAnim: 0,
            hitFlash: 0,
            alive: true,
            waypointIdx: 1
          });
        });
      }
    }

    if (state.waveNumber === 1) {
      triggerAnnouncer('MINIONS DEPLOYED!', 'LAST-HIT MINIONS FOR EXTRA GOLD!', '#80cbc4', 2.2);
    }
  }

  function triggerAnnouncer(title, subtitle, color = '#ffd54f', duration = 2.6) {
    state.announcer.title = title;
    state.announcer.subtitle = subtitle;
    state.announcer.color = color;
    state.announcer.timer = duration;
    state.announcer.maxTimer = duration;
  }

  function spawnFloatingText(x, y, text, color = '#ffffff', size = 14) {
    state.floatingTexts.push({
      x,
      y,
      vy: -36,
      text,
      color,
      size,
      life: 0.88,
      maxLife: 0.88
    });
  }

  function spawnParticles(x, y, color, count = 10, speed = 110, radius = 4) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.45 + Math.random() * 0.7);
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: radius * (0.6 + Math.random() * 0.7),
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6
      });
    }
  }

  // --------------------------------------------------------------------------
  // 5. TURRET & VISION HELPERS
  // --------------------------------------------------------------------------
  function isTurretVulnerable(turret) {
    if (!turret.alive) return false;
    if (!turret.prereq || turret.prereq.length === 0) return true;
    const mapById = Object.fromEntries(state.turrets.map(t => [t.id, t]));
    if (turret.anyPrereq) {
      return turret.prereq.some(id => mapById[id] && !mapById[id].alive);
    }
    return turret.prereq.every(id => mapById[id] && !mapById[id].alive);
  }

  function isHeroVisibleToTeam(hero, observerTeam) {
    if (!hero.alive) return false;
    if (hero.team === observerTeam) return true;
    if (!hero.inBush || hero.revealTimer > 0) return true;
    for (const ally of state.heroes) {
      if (!ally.alive || ally.team !== observerTeam) continue;
      if (ally.inBush && ally.bushId === hero.bushId) return true;
      if (Math.hypot(ally.x - hero.x, ally.y - hero.y) < 62) return true;
    }
    for (const m of state.minions) {
      if (!m.alive || m.team !== observerTeam) continue;
      if (Math.hypot(m.x - hero.x, m.y - hero.y) < 56) return true;
    }
    return false;
  }

  function alertTurretsOnHeroAttack(attacker, victim) {
    if (!attacker || !victim || !attacker.isHero || !victim.isHero) return;
    if (attacker.team === victim.team) return;
    for (const t of state.turrets) {
      if (!t.alive || t.team !== victim.team) continue;
      const distAttacker = Math.hypot(attacker.x - t.x, attacker.y - t.y);
      const distVictim = Math.hypot(victim.x - t.x, victim.y - t.y);
      if (distAttacker <= t.dangerRadius + 24 && distVictim <= t.dangerRadius + 55) {
        t.aggroHero = attacker;
        t.aggroTimer = 3.2;
      }
    }
  }

  // --------------------------------------------------------------------------
  // 6. COMBAT ACTIONS (Role-Based Basic Attack Range + Manual Boba Shot + Straw Dash)
  // --------------------------------------------------------------------------
  function triggerHeroOnHitPassives(attacker, damageDealt) {
    if (!attacker || !attacker.alive) return;
    if (attacker.omnivamp > 0 && damageDealt > 0 && attacker.hp < attacker.maxHp) {
      const healAmt = damageDealt * attacker.omnivamp;
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + healAmt);
      if (attacker.isPlayer && healAmt >= 1.5) {
        spawnParticles(attacker.x, attacker.y, '#69f0ae', 3, 45, 2.5);
      }
    }
    if (attacker.sugarRush) {
      attacker.sugarRushTimer = 1.6;
    }
  }

  function findBestBasicTargetInRange(hero) {
    const maxRange = hero.attackRange;
    let bestTarget = null;
    let bestDist = Infinity;

    for (const enemy of state.heroes) {
      if (!enemy.alive || enemy.team === hero.team) continue;
      if (!isHeroVisibleToTeam(enemy, hero.team)) continue;
      const d = Math.hypot(enemy.x - hero.x, enemy.y - hero.y);
      if (d <= maxRange + enemy.radius && d < bestDist) {
        bestDist = d;
        bestTarget = enemy;
      }
    }
    if (bestTarget) return bestTarget;

    for (const m of state.minions) {
      if (!m.alive || m.team === hero.team) continue;
      const d = Math.hypot(m.x - hero.x, m.y - hero.y);
      if (d <= maxRange + m.radius && d < bestDist) {
        bestDist = d;
        bestTarget = m;
      }
    }
    if (bestTarget) return bestTarget;

    for (const t of state.turrets) {
      if (!t.alive || t.team === hero.team) continue;
      const d = Math.hypot(t.x - hero.x, t.y - hero.y);
      if (d <= maxRange + t.radius && d < bestDist) {
        bestDist = d;
        bestTarget = t;
      }
    }
    if (bestTarget) return bestTarget;

    if (Array.isArray(state.neutrals)) {
      for (const nm of state.neutrals) {
        if (!nm.alive) continue;
        const d = Math.hypot(nm.x - hero.x, nm.y - hero.y);
        if (d <= maxRange + nm.radius && d < bestDist) {
          bestDist = d;
          bestTarget = nm;
        }
      }
    }
    return bestTarget;
  }

  function performBasicAttack(hero) {
    if (!hero.alive || hero.atkCooldown > 0) return;
    if (hero.isPlayer && hero.isRecalling) cancelPlayerRecall(hero, true);
    hero.atkCooldown = hero.atkMaxCd;
    hero.atkAnim = 0.2;
    hero.revealTimer = 1.4;
    hero.basicHitCount = (hero.basicHitCount || 0) + 1;

    const isCrit = hero.caramelCrit && (hero.basicHitCount % 3 === 0);
    const redMult = (hero.redBuffTimer || 0) > 0 ? (1 + JUNGLE_BUFF_CONFIG.red.atkMult) : 1;
    const baseDmg = ((hero.baseAtk || 14) + (hero.bonusAtk || 0)) * redMult;
    const damage = isCrit ? Math.round(baseDmg * 1.5) : Math.round(baseDmg);

    if (hero.attackType === 'ranged') {
      if (hero.stunTimer > 0) {
        hero.vx = 0;
        hero.vy = 0;
      } else if (hero.isPlayer) {
        if (hero.role === 'archer') sfx.archerShot();
        else sfx.mageShot();
      }

      let aimAngle = hero.angle;
      const autoTarget = findBestBasicTargetInRange(hero);
      if (autoTarget) {
        aimAngle = Math.atan2(autoTarget.y - hero.y, autoTarget.x - hero.x);
        hero.angle = aimAngle;
      }

      const isArcher = hero.role === 'archer';
      const projSpeed = isArcher ? 620 : 520;
      const travelDist = Math.max(95, hero.attackRange - hero.radius * 0.4);
      const projLife = travelDist / projSpeed;

      state.projectiles.push({
        kind: 'basic_shot',
        subRole: hero.role,
        team: hero.team,
        owner: hero,
        x: hero.x + Math.cos(aimAngle) * (hero.radius + 6),
        y: hero.y + Math.sin(aimAngle) * (hero.radius + 6),
        vx: Math.cos(aimAngle) * projSpeed,
        vy: Math.sin(aimAngle) * projSpeed,
        radius: isArcher ? 5.5 : 6.5,
        damage,
        isCrit,
        turretBonus: hero.turretBonus || 0,
        life: projLife
      });

      spawnParticles(
        hero.x + Math.cos(aimAngle) * (hero.radius + 8),
        hero.y + Math.sin(aimAngle) * (hero.radius + 8),
        isArcher ? '#aed581' : '#ffd54f',
        4,
        60,
        2.5
      );
      return;
    }

    if (hero.isPlayer) sfx.slash();

    const reach = hero.attackRange;
    let hitAny = false;

    for (const target of state.heroes) {
      if (!target.alive || target.team === hero.team) continue;
      const dx = target.x - hero.x;
      const dy = target.y - hero.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= reach + target.radius) {
        const angToTarget = Math.atan2(dy, dx);
        const diff = Math.abs(normalizeAngle(angToTarget - hero.angle));
        if (diff <= 1.35 || dist < 40) {
          applyDamageToHero(target, damage, hero, isCrit);
          hitAny = true;
        }
      }
    }

    for (const m of state.minions) {
      if (!m.alive || m.team === hero.team) continue;
      const dx = m.x - hero.x;
      const dy = m.y - hero.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= reach + m.radius) {
        const angToMinion = Math.atan2(dy, dx);
        const diff = Math.abs(normalizeAngle(angToMinion - hero.angle));
        if (diff <= 1.4 || dist < 40) {
          applyDamageToMinion(m, damage + 4, hero);
          hitAny = true;
        }
      }
    }

    for (const t of state.turrets) {
      if (!t.alive || t.team === hero.team) continue;
      const dist = Math.hypot(t.x - hero.x, t.y - hero.y);
      if (dist <= reach + t.radius) {
        const turretDmg = Math.round(damage * (1 + (hero.turretBonus || 0)));
        applyDamageToTurret(t, turretDmg, hero);
        hitAny = true;
      }
    }

    if (Array.isArray(state.neutrals)) {
      for (const nm of state.neutrals) {
        if (!nm.alive) continue;
        const dx = nm.x - hero.x;
        const dy = nm.y - hero.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= reach + nm.radius) {
          const angToNm = Math.atan2(dy, dx);
          const diff = Math.abs(normalizeAngle(angToNm - hero.angle));
          if (diff <= 1.45 || dist < 44) {
            applyDamageToNeutral(nm, damage + 5, hero);
            hitAny = true;
          }
        }
      }
    }

    if (hitAny && hero.isPlayer) {
      state.camera.shake = Math.max(state.camera.shake, isCrit ? 4.5 : 3);
    }
  }

  function performSkill1BobaShot(hero, manualAngle = null) {
    if (!hero.alive || hero.s1Cooldown > 0) return;
    if (hero.isPlayer && hero.isRecalling) cancelPlayerRecall(hero, true);
    hero.s1Cooldown = hero.s1MaxCd;
    hero.revealTimer = 1.6;

    if (hero.isPlayer) sfx.bobaShot();

    let aimAngle = manualAngle !== null ? manualAngle : hero.angle;
    if (manualAngle === null && hero.isPlayer && Math.hypot(hero.vx, hero.vy) < 10) {
      let bestDist = 360;
      let foundHero = false;
      for (const enemy of state.heroes) {
        if (!enemy.alive || enemy.team === hero.team) continue;
        if (!isHeroVisibleToTeam(enemy, hero.team)) continue;
        const d = Math.hypot(enemy.x - hero.x, enemy.y - hero.y);
        if (d < bestDist) {
          bestDist = d;
          aimAngle = Math.atan2(enemy.y - hero.y, enemy.x - hero.x);
          foundHero = true;
        }
      }
      if (!foundHero) {
        bestDist = 320;
        let foundMinion = false;
        for (const m of state.minions) {
          if (!m.alive || m.team === hero.team) continue;
          const d = Math.hypot(m.x - hero.x, m.y - hero.y);
          if (d < bestDist) {
            bestDist = d;
            aimAngle = Math.atan2(m.y - hero.y, m.x - hero.x);
            foundMinion = true;
          }
        }
        if (!foundMinion && Array.isArray(state.neutrals)) {
          bestDist = 320;
          for (const nm of state.neutrals) {
            if (!nm.alive) continue;
            const d = Math.hypot(nm.x - hero.x, nm.y - hero.y);
            if (d < bestDist) {
              bestDist = d;
              aimAngle = Math.atan2(nm.y - hero.y, nm.x - hero.x);
            }
          }
        }
      }
    }
    hero.angle = aimAngle;

    const speed = 510;
    const redMult = (hero.redBuffTimer || 0) > 0 ? (1 + JUNGLE_BUFF_CONFIG.red.atkMult) : 1;
    const skillDamage = Math.round((28 + (hero.bonusSkillDmg || 0)) * redMult);
    state.projectiles.push({
      kind: 'boba_shot',
      team: hero.team,
      owner: hero,
      x: hero.x + Math.cos(aimAngle) * (hero.radius + 8),
      y: hero.y + Math.sin(aimAngle) * (hero.radius + 8),
      vx: Math.cos(aimAngle) * speed,
      vy: Math.sin(aimAngle) * speed,
      radius: 8,
      damage: skillDamage,
      chilled: Boolean(hero.chilledBoba),
      turretBonus: hero.turretBonus || 0,
      life: 0.88
    });

    spawnParticles(
      hero.x + Math.cos(aimAngle) * 18,
      hero.y + Math.sin(aimAngle) * 18,
      hero.chilledBoba ? '#80deea' : (hero.team === 'blue' ? '#4fc3f7' : '#ff8a80'),
      6,
      70,
      3.5
    );
  }

  function performSkill2StrawDash(hero, manualAngle = null) {
    if (!hero.alive || hero.stunTimer > 0 || hero.s2Cooldown > 0) return;
    if (hero.isPlayer && hero.isRecalling) cancelPlayerRecall(hero, true);
    hero.s2Cooldown = hero.s2MaxCd;
    hero.dashTimer = 0.24;

    if (manualAngle !== null) {
      hero.angle = manualAngle;
    }
    hero.dashDirX = Math.cos(hero.angle);
    hero.dashDirY = Math.sin(hero.angle);

    if (hero.isPlayer) sfx.dash();
    spawnParticles(hero.x, hero.y, '#fff59d', 10, 95, 4);
    spawnFloatingText(hero.x, hero.y - 22, 'STRAW DASH!', '#fff59d', 12);
  }

  function performSkill3Ultimate(hero, manualAngle = null) {
    if (!hero || !hero.alive || hero.stunTimer > 0) return false;
    if ((hero.level || 1) < ULT_CONFIG.unlockLevel) {
      if (hero.isPlayer) {
        spawnFloatingText(hero.x, hero.y - 28, `ULT LV.${ULT_CONFIG.unlockLevel}!`, '#ff8a80', 12.5);
      }
      return false;
    }
    if (hero.ultCooldown > 0) return false;

    if (hero.isPlayer && hero.isRecalling) cancelPlayerRecall(hero, true);
    hero.ultCooldown = hero.ultMaxCd;
    hero.ultActiveTimer = 2.4;
    hero.revealTimer = 1.8;

    let aimAngle = manualAngle !== null ? manualAngle : hero.angle;
    if (manualAngle === null && hero.isPlayer && Math.hypot(hero.vx, hero.vy) < 10) {
      let bestDist = ULT_CONFIG.range + 70;
      for (const enemy of state.heroes) {
        if (!enemy.alive || enemy.team === hero.team) continue;
        if (!isHeroVisibleToTeam(enemy, hero.team)) continue;
        const d = Math.hypot(enemy.x - hero.x, enemy.y - hero.y);
        if (d < bestDist) {
          bestDist = d;
          aimAngle = Math.atan2(enemy.y - hero.y, enemy.x - hero.x);
        }
      }
    }
    hero.angle = aimAngle;

    const rawCastDist = Math.hypot(
      (skillAimState.currX || 0) - (skillAimState.originX || 0),
      (skillAimState.currY || 0) - (skillAimState.originY || 0)
    );
    const castDist = manualAngle !== null
      ? Math.min(ULT_CONFIG.range, Math.max(95, (rawCastDist / (uiLayout.joyRadius * 1.4)) * ULT_CONFIG.range))
      : Math.min(ULT_CONFIG.range, 165);

    const rawImpactX = hero.x + Math.cos(aimAngle) * castDist;
    const rawImpactY = hero.y + Math.sin(aimAngle) * castDist;
    const clampedImpact = clampToArena(rawImpactX, rawImpactY, 24);
    const ix = clampedImpact.x;
    const iy = clampedImpact.y;

    const shieldGain = Math.round(ULT_CONFIG.shieldAmount + (hero.bonusSkillDmg || 0) * 0.65);
    hero.shield = Math.max(hero.shield || 0, shieldGain);

    const ultDmg = Math.round(
      ULT_CONFIG.baseDamage +
      (hero.bonusSkillDmg || 0) * ULT_CONFIG.skillScale +
      ((hero.baseAtk || 13) + (hero.bonusAtk || 0)) * ULT_CONFIG.atkScale
    );

    if (hero.isPlayer) {
      sfx.ultimate();
      state.camera.shake = Math.max(state.camera.shake, 7.5);
    }

    state.ultZones.push({
      x: ix,
      y: iy,
      radius: ULT_CONFIG.radius,
      team: hero.team,
      color: hero.fillPrimary || '#ffd54f',
      life: 0.65,
      maxLife: 0.65
    });

    spawnParticles(hero.x, hero.y, '#ffd54f', 12, 110, 4);
    spawnParticles(ix, iy, hero.fillPrimary || '#ffd54f', 22, 165, 5.5);
    spawnFloatingText(hero.x, hero.y - 32, 'BOBA SUPERNOVA!', '#ffd54f', 14);

    for (const enemy of state.heroes) {
      if (!enemy.alive || enemy.team === hero.team) continue;
      const d = Math.hypot(enemy.x - ix, enemy.y - iy);
      if (d <= ULT_CONFIG.radius + enemy.radius) {
        enemy.stunTimer = Math.max(enemy.stunTimer || 0, ULT_CONFIG.stunDuration);
        enemy.dashTimer = 0;
        enemy.vx = 0;
        enemy.vy = 0;
        applyDamageToHero(enemy, ultDmg, hero, true, Boolean(hero.chilledBoba));
        spawnFloatingText(enemy.x, enemy.y - 40, 'STUNNED!', '#ffe082', 11.5);
      }
    }

    for (const m of state.minions) {
      if (!m.alive || m.team === hero.team) continue;
      const d = Math.hypot(m.x - ix, m.y - iy);
      if (d <= ULT_CONFIG.radius + m.radius) {
        applyDamageToMinion(m, Math.round(ultDmg * 0.85), hero);
      }
    }

    for (const t of state.turrets) {
      if (!t.alive || t.team === hero.team) continue;
      const d = Math.hypot(t.x - ix, t.y - iy);
      if (d <= ULT_CONFIG.radius + t.radius) {
        const structDmg = Math.round(ultDmg * 0.55 * (1 + (hero.turretBonus || 0)));
        applyDamageToTurret(t, structDmg, hero);
      }
    }

    if (Array.isArray(state.neutrals)) {
      for (const nm of state.neutrals) {
        if (!nm.alive) continue;
        const d = Math.hypot(nm.x - ix, nm.y - iy);
        if (d <= ULT_CONFIG.radius + nm.radius) {
          applyDamageToNeutral(nm, Math.round(ultDmg * 0.9), hero);
        }
      }
    }

    return true;
  }

  const RECALL_CAST_TIME = 3.5;

  function startPlayerRecall(hero) {
    if (!hero || !hero.alive || !hero.isPlayer) return false;
    if (hero.stunTimer > 0) return false;
    if (hero.isRecalling) {
      cancelPlayerRecall(hero, false);
      return false;
    }
    const ownBaseX = hero.team === 'blue' ? -ARENA.baseOffsetX : ARENA.baseOffsetX;
    if (Math.hypot(hero.x - ownBaseX, hero.y) < 95) {
      spawnFloatingText(hero.x, hero.y - 26, 'SUDAH DI BASE!', '#80deea', 12);
      return false;
    }

    cancelManualSkillAim();
    hero.isRecalling = true;
    hero.recallTimer = RECALL_CAST_TIME;
    hero.recallMaxTime = RECALL_CAST_TIME;
    hero.vx = 0;
    hero.vy = 0;
    hero.dashTimer = 0;
    sfx.recallStart();
    spawnParticles(hero.x, hero.y, '#4fc3f7', 12, 85, 3.5);
    spawnFloatingText(hero.x, hero.y - 28, 'RECALLING...', '#4fc3f7', 12.5);
    return true;
  }

  function cancelPlayerRecall(hero, interrupted = true) {
    if (!hero || !hero.isRecalling) return;
    hero.isRecalling = false;
    hero.recallTimer = 0;
    if (hero.isPlayer && interrupted) {
      spawnFloatingText(hero.x, hero.y - 26, 'RECALL BATAL!', '#ff8a80', 11.5);
    }
  }

  function completePlayerRecall(hero) {
    if (!hero || !hero.alive) return;
    hero.isRecalling = false;
    hero.recallTimer = 0;
    spawnParticles(hero.x, hero.y, '#4fc3f7', 18, 120, 4.5);

    hero.x = hero.spawnX;
    hero.y = hero.spawnY;
    hero.vx = 0;
    hero.vy = 0;
    hero.dashTimer = 0;
    hero.hp = Math.min(hero.maxHp, hero.hp + Math.round(hero.maxHp * 0.25));

    spawnParticles(hero.x, hero.y, '#69f0ae', 22, 140, 5);
    if (hero.isPlayer) {
      sfx.recallComplete();
      spawnFloatingText(hero.x, hero.y - 30, 'RECALL SUKSES!', '#69f0ae', 13.5);
    }
  }

  const REGEN_HP_DURATION = 5.0;
  const REGEN_HP_COOLDOWN = 25.0;

  function performSkillRegenHp(hero) {
    if (!hero || !hero.alive || !hero.isPlayer) return false;
    if (hero.regenHpCooldown > 0) {
      spawnFloatingText(hero.x, hero.y - 26, `REGEN CD ${hero.regenHpCooldown.toFixed(1)}s`, '#ff8a80', 11.5);
      return false;
    }
    if (hero.hp >= hero.maxHp) {
      spawnFloatingText(hero.x, hero.y - 26, 'HP SUDAH PENUH!', '#a5d6a7', 11.5);
      return false;
    }

    hero.regenHpTimer = REGEN_HP_DURATION;
    hero.regenHpDuration = REGEN_HP_DURATION;
    hero.regenHpCooldown = REGEN_HP_COOLDOWN;
    hero.regenHpMaxCd = REGEN_HP_COOLDOWN;
    sfx.regenSkill();
    spawnParticles(hero.x, hero.y, '#69f0ae', 14, 90, 3.8);
    spawnFloatingText(hero.x, hero.y - 28, 'REGEN HP AKTIF!', '#69f0ae', 12.5);
    return true;
  }

  function applyDamageToHero(target, amount, attacker, isCrit = false, applyChill = false) {
    if (!target.alive) return;
    const isTurretShot = attacker && attacker.isTurretShot;
    const effectiveRed = isTurretShot
      ? (target.dmgReduction || 0) * 0.35
      : (target.dmgReduction || 0);
    let finalDamage = Math.max(1, amount * (1 - effectiveRed));

    if ((target.shield || 0) > 0) {
      const absorbed = Math.min(target.shield, finalDamage);
      target.shield -= absorbed;
      finalDamage -= absorbed;
      if (absorbed >= 2) {
        spawnFloatingText(target.x, target.y - 36, `SHIELD -${Math.round(absorbed)}`, '#80deea', 11);
      }
    }

    target.hp = Math.max(0, target.hp - finalDamage);
    target.hitFlash = 0.14;
    target.revealTimer = 1.4;
    if (target.isPlayer && target.isRecalling) {
      cancelPlayerRecall(target, true);
    }
    if (target.isPlayer && target.regenHpTimer > 0 && attacker && attacker.isPlayer !== undefined) {
      target.regenHpTimer = 0;
      spawnFloatingText(target.x, target.y - 26, 'REGEN TERHENTI!', '#ff8a80', 11);
    }

    if (applyChill) {
      target.slowTimer = 1.6;
    }

    if (attacker && attacker.isPlayer !== undefined) {
      alertTurretsOnHeroAttack({ ...attacker, isHero: true }, { ...target, isHero: true });
      triggerHeroOnHitPassives(attacker, finalDamage);
    }

    spawnParticles(target.x, target.y, applyChill ? '#80deea' : (target.team === 'blue' ? '#29b6f6' : '#ff5252'), 6, 85, 3);
    spawnFloatingText(
      target.x,
      target.y - 24,
      isCrit ? `CRIT -${Math.round(finalDamage)}!` : `-${Math.round(finalDamage)}`,
      isCrit ? '#ff9800' : (applyChill ? '#80deea' : '#ffeb3b'),
      isCrit ? 14 : 13
    );

    if (target.hp <= 0) {
      handleHeroDeath(target, attacker);
    }
  }

  function applyDamageToMinion(minion, amount, attacker) {
    if (!minion.alive) return;
    minion.hp = Math.max(0, minion.hp - amount);
    minion.hitFlash = 0.12;

    if (attacker && attacker.isPlayer !== undefined) {
      triggerHeroOnHitPassives(attacker, amount);
    }

    spawnParticles(minion.x, minion.y, minion.team === 'blue' ? '#81d4fa' : '#ffab91', 4, 65, 2.5);

    if (minion.hp <= 0) {
      minion.alive = false;
      spawnParticles(minion.x, minion.y, minion.team === 'blue' ? '#29b6f6' : '#ff5252', 10, 95, 3.5);

      const isRanged = minion.role === 'ranged';
      const xpReward = isRanged ? LEVEL_CONFIG.xpPerMinionRanged : LEVEL_CONFIG.xpPerMinionMelee;
      if (attacker && attacker.isPlayer !== undefined) {
        const reward = isRanged ? GOLD_CONFIG.minionLastHitRanged : GOLD_CONFIG.minionLastHitMelee;
        grantGold(attacker, reward, true);
        grantXp(attacker, xpReward);
      } else {
        const assistReward = isRanged ? GOLD_CONFIG.minionAssistRanged : GOLD_CONFIG.minionAssistMelee;
        for (const h of state.heroes) {
          if (!h.alive || h.team === minion.team) continue;
          if (Math.hypot(h.x - minion.x, h.y - minion.y) <= 320) {
            grantGold(h, assistReward, true);
            grantXp(h, Math.round(xpReward * 0.65));
          }
        }
      }
    }
  }

  function applyDamageToNeutral(monster, amount, attacker) {
    if (!monster || !monster.alive) return;
    monster.hp = Math.max(0, monster.hp - amount);
    monster.hitFlash = 0.14;
    if (attacker && attacker.alive) {
      monster.aggroTarget = attacker;
      monster.leashTimer = 6.0;
      triggerHeroOnHitPassives(attacker, amount);
    }

    spawnParticles(monster.x, monster.y, monster.primaryColor, 5, 75, 3);
    spawnFloatingText(monster.x, monster.y - monster.radius - 6, `-${Math.round(amount)}`, '#fff59d', 12);

    if (monster.hp <= 0) {
      monster.alive = false;
      monster.aggroTarget = null;
      monster.respawnTimer = monster.respawnTime;
      spawnParticles(monster.x, monster.y, monster.primaryColor, 22, 145, 5);

      if (attacker && attacker.team) {
        const teamName = attacker.team === 'blue' ? 'TIM BIRU' : 'TIM MERAH';
        grantGold(attacker, monster.gold, true, monster.kind === 'creep' ? '' : 'JUNGLE!');
        grantXp(attacker, monster.xp);

        attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.round(attacker.maxHp * 0.12));

        if (monster.kind === 'buff_monster' && monster.buffType) {
          if (monster.buffType === 'red') {
            attacker.redBuffTimer = JUNGLE_BUFF_CONFIG.red.duration;
            spawnFloatingText(attacker.x, attacker.y - 38, 'BROWN SUGAR BUFF!', '#ff7043', 13);
          } else if (monster.buffType === 'blue') {
            attacker.blueBuffTimer = JUNGLE_BUFF_CONFIG.blue.duration;
            recalcHeroStats(attacker);
            spawnFloatingText(attacker.x, attacker.y - 38, 'MATCHA BUFF!', '#4fc3f7', 13);
          }
        }

        if (monster.kind === 'turtle') {
          for (const h of state.heroes) {
            if (h.team !== attacker.team) continue;
            if (h !== attacker) grantGold(h, Math.round(monster.gold * 0.65), false);
            if (h.alive) {
              h.shield = Math.max(h.shield || 0, Math.round(h.maxHp * 0.28));
              h.ultActiveTimer = Math.max(h.ultActiveTimer || 0, 12.0);
              spawnParticles(h.x, h.y, '#ffd54f', 12, 95, 4);
            }
          }
          triggerAnnouncer(
            `${teamName} DAPAT BOBA TURTLE!`,
            'SELURUH TIM MENDAPAT TAPIOCA SHIELD & BONUS GOLD!',
            '#ffd54f',
            3.0
          );
        }

        if (monster.kind === 'lord') {
          spawnSummonedBobaLord(attacker.team);
          triggerAnnouncer(
            `${teamName} MEMANGGIL KING BOBA LORD!`,
            'KING BOBA BERJALAN MENYERANG TURRET MUSUH!',
            '#ce93d8',
            3.4
          );
        }
      }
    }
  }

  function spawnSummonedBobaLord(team) {
    const isBlue = team === 'blue';
    const lane = 'mid';
    const rawPath = LANE_PATHS[lane];
    const path = isBlue ? rawPath : [...rawPath].reverse();
    const p0 = path[0];
    const p1 = path[1];
    const dirAngle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    const lordHp = Math.round(920 + state.waveNumber * 65);

    state.minions.push({
      uid: nextMinionUid++,
      team,
      lane,
      role: 'boba_lord',
      x: p0.x,
      y: p0.y,
      vx: 0,
      vy: 0,
      angle: dirAngle,
      radius: 24,
      speed: 108,
      hp: lordHp,
      maxHp: lordHp,
      damage: 34 + state.waveNumber * 2,
      range: 56,
      atkCooldown: 0,
      atkMaxCd: 1.25,
      atkAnim: 0,
      hitFlash: 0,
      alive: true,
      waypointIdx: 1
    });
  }

  function updateNeutrals(dt) {
    if (!Array.isArray(state.neutrals)) return;

    for (const m of state.neutrals) {
      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);
      if (m.atkCooldown > 0) m.atkCooldown = Math.max(0, m.atkCooldown - dt);
      if (m.atkAnim > 0) m.atkAnim = Math.max(0, m.atkAnim - dt);

      if (!m.alive) {
        m.respawnTimer -= dt;
        if (m.respawnTimer <= 0) {
          m.alive = true;
          m.hp = m.maxHp;
          m.x = m.homeX;
          m.y = m.homeY;
          m.aggroTarget = null;
          spawnParticles(m.x, m.y, m.primaryColor, 14, 90, 4);
          if (m.kind === 'turtle' || m.kind === 'lord') {
            triggerAnnouncer(
              `${m.name} TELAH MUNCUL!`,
              m.kind === 'turtle' ? 'SERANG DI SUNGAI BAWAH!' : 'SERANG DI SUNGAI ATAS!',
              m.primaryColor,
              2.6
            );
          }
        }
        continue;
      }

      const distFromHome = Math.hypot(m.x - m.homeX, m.y - m.homeY);
      if (distFromHome > 210 || (m.aggroTarget && !m.aggroTarget.alive)) {
        m.aggroTarget = null;
      }

      if (m.aggroTarget) {
        m.leashTimer -= dt;
        if (m.leashTimer <= 0) {
          m.aggroTarget = null;
        }
      }

      if (m.aggroTarget) {
        const target = m.aggroTarget;
        const dx = target.x - m.x;
        const dy = target.y - m.y;
        const dist = Math.hypot(dx, dy);
        m.angle = Math.atan2(dy, dx);
        const reach = m.radius + target.radius + 14;
        const blockedByWall = segmentIntersectsWall(m.x, m.y, target.x, target.y, m.radius * 0.45);

        if (dist > reach || blockedByWall) {
          const moveSpd = m.kind === 'creep' ? 115 : 100;
          const prevX = m.x;
          const prevY = m.y;
          m.x += Math.cos(m.angle) * moveSpd * dt;
          m.y += Math.sin(m.angle) * moveSpd * dt;
          const resolved = resolveWallCollisions(m.x, m.y, m.radius);
          const clamped = clampToArena(resolved.x, resolved.y, m.radius + 4);
          m.x = clamped.x;
          m.y = clamped.y;

          // Jika monster tertahan tembok dan tidak bisa maju mendekati target, reset aggro agar balik ke camp
          if (blockedByWall && Math.hypot(m.x - prevX, m.y - prevY) < moveSpd * dt * 0.2) {
            m.aggroTarget = null;
          }
        } else if (m.atkCooldown <= 0) {
          m.atkCooldown = m.atkCd;
          m.atkAnim = 0.22;
          applyDamageToHero(target, m.atk, null, false, false);
        }
      } else {
        if (distFromHome > 6) {
          const backAng = Math.atan2(m.homeY - m.y, m.homeX - m.x);
          m.angle = backAng;
          m.x += Math.cos(backAng) * 120 * dt;
          m.y += Math.sin(backAng) * 120 * dt;
          const resolved = resolveWallCollisions(m.x, m.y, m.radius);
          const clamped = clampToArena(resolved.x, resolved.y, m.radius + 4);
          m.x = clamped.x;
          m.y = clamped.y;
        }
        if (m.hp < m.maxHp) {
          m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.18 * dt);
        }
      }
    }
  }

  function handleHeroDeath(victim, killer) {
    victim.alive = false;
    victim.hp = 0;
    victim.deaths += 1;
    victim.streak = 0;
    victim.respawnTimer = 10.0;
    victim.dashTimer = 0;
    victim.isRecalling = false;
    victim.isRetreating = false;
    victim.slowTimer = 0;
    victim.sugarRushTimer = 0;
    victim.redBuffTimer = 0;
    victim.blueBuffTimer = 0;
    recalcHeroStats(victim);

    if (victim.isPlayer) {
      cancelManualSkillAim();
    }

    spawnParticles(victim.x, victim.y, victim.fillPrimary, 20, 150, 5);

    if (killer && killer.isPlayer !== undefined && killer.team !== victim.team) {
      killer.kills += 1;
      killer.streak += 1;
      if (killer.team === 'blue') state.blueKills += 1;
      else state.redKills += 1;

      const isFirstBlood = !state.firstBloodDone;
      const killGold = GOLD_CONFIG.heroKill + (isFirstBlood ? GOLD_CONFIG.firstBloodBonus : 0);
      grantGold(killer, killGold, true, 'KILL!');
      grantXp(killer, LEVEL_CONFIG.xpPerHeroKill);

      if (isFirstBlood) {
        state.firstBloodDone = true;
        sfx.killBanner(1);
        triggerAnnouncer(
          `FIRST BLOOD! (+${killGold}G)`,
          `${killer.name} (${killer.roleLabel}) SLAIN ${victim.name}`,
          killer.team === 'blue' ? '#4fc3f7' : '#ff5252',
          3.0
        );
      } else if (killer.isPlayer || victim.isPlayer || killer.streak >= 2) {
        const streakLabels = {
          2: 'DOUBLE KILL!',
          3: 'KILLING SPREE!',
          4: 'MEGA KILL!'
        };
        const title = streakLabels[Math.min(killer.streak, 4)] || (killer.team === 'blue' ? 'ENEMY SLAIN!' : 'ALLY SLAIN!');
        sfx.killBanner(killer.streak);
        triggerAnnouncer(
          title,
          `${killer.name} DEFEATED ${victim.name} (+${killGold}G)`,
          killer.team === 'blue' ? '#4fc3f7' : '#ff5252',
          2.4
        );
      }
    } else if (victim.isPlayer) {
      triggerAnnouncer('YOU HAVE BEEN SLAIN!', 'EXECUTED BY TOWER / MINIONS', '#ff5252', 2.4);
    }

    if (victim.isPlayer) {
      sfx.death();
      state.camera.shake = 8;
    }
  }

  function applyDamageToTurret(turret, amount, attacker) {
    if (!turret.alive) return;
    if (!isTurretVulnerable(turret)) {
      if (attacker && attacker.isPlayer && Math.random() < 0.35) {
        spawnFloatingText(turret.x, turret.y - 30, 'SHIELDED!', '#90caf9', 12);
      }
      return;
    }
    turret.hp = Math.max(0, turret.hp - amount);
    turret.hitFlash = 0.14;
    spawnParticles(turret.x, turret.y, '#ffd54f', 5, 75, 3);
    if (attacker && attacker.isPlayer !== undefined) {
      spawnFloatingText(turret.x, turret.y - 28, `-${Math.round(amount)}`, '#ffcc80', 12);
    }

    if (turret.hp <= 0) {
      turret.alive = false;
      sfx.turretDestroy();
      spawnParticles(turret.x, turret.y, turret.team === 'blue' ? '#0066ff' : '#e04819', 26, 175, 6);
      state.camera.shake = Math.max(state.camera.shake, 7);

      const destroyingTeam = turret.team === 'blue' ? 'red' : 'blue';
      for (const h of state.heroes) {
        if (h.team === destroyingTeam) {
          grantGold(h, GOLD_CONFIG.turretTeamBonus, true, 'TURRET');
        }
      }

      if (turret.id === 'r_base') {
        state.gameOver = true;
        state.winner = 'blue';
        cancelManualSkillAim();
        sfx.victory();
        triggerAnnouncer('VICTORY!', 'RED BASE TURRET DESTROYED!', '#4fc3f7', 5.0);
      } else if (turret.id === 'b_base') {
        state.gameOver = true;
        state.winner = 'red';
        cancelManualSkillAim();
        sfx.defeat();
        triggerAnnouncer('DEFEAT!', 'BLUE BASE TURRET DESTROYED!', '#ff5252', 5.0);
      } else {
        const isBlueDestroyed = turret.team === 'blue';
        triggerAnnouncer(
          isBlueDestroyed ? 'OUR TURRET DESTROYED!' : `TURRET DESTROYED! (+${GOLD_CONFIG.turretTeamBonus}G)`,
          `${turret.lane.toUpperCase()} LANE TURRET FELL`,
          isBlueDestroyed ? '#ff7043' : '#69f0ae',
          2.4
        );
      }
    }
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  // --------------------------------------------------------------------------
  // 7. INPUT SYSTEM (Lobby UI + Shop Modal + Settings Modal + Manual Skill Aim)
  // --------------------------------------------------------------------------
  const keys = {};
  const touchState = {
    joyId: null,
    joyOriginX: 0,
    joyOriginY: 0,
    joyCurrX: 0,
    joyCurrY: 0,
    joyVecX: 0,
    joyVecY: 0
  };

  const SKILL_SHOT_RANGE = 510 * 0.88;
  const SKILL_DASH_RANGE = 620 * 0.24;
  const SKILL_ULT_RANGE = ULT_CONFIG.range;

  const skillAimState = {
    active: false,
    slot: null,
    pointerId: null,
    originX: 0,
    originY: 0,
    currX: 0,
    currY: 0,
    angle: 0,
    hasDragged: false,
    cancelActive: false
  };

  let lastMouseLogical = { x: 0, y: 0, hasMoved: false };

  function getAimCancelButton() {
    const r = Math.max(26, Math.min(logicalW, logicalH) * 0.055);
    return {
      x: logicalW * 0.5,
      y: logicalH * 0.28,
      r
    };
  }

  function logicalToWorld(lx, ly) {
    if (!state || !state.camera) return { x: 0, y: 0 };
    return {
      x: (lx - logicalW * 0.5) / state.camera.zoom + state.camera.x,
      y: (ly - logicalH * 0.5) / state.camera.zoom + state.camera.y
    };
  }

  function getFallbackAimAngle(player, slot) {
    if (lastMouseLogical.hasMoved && state && state.camera) {
      const mw = logicalToWorld(lastMouseLogical.x, lastMouseLogical.y);
      const dx = mw.x - player.x;
      const dy = mw.y - player.y;
      if (Math.hypot(dx, dy) > 6) {
        return Math.atan2(dy, dx);
      }
    }

    if (slot === 's1') {
      let bestTarget = null;
      let bestDist = 360;
      for (const enemy of state.heroes) {
        if (!enemy.alive || enemy.team === player.team) continue;
        if (!isHeroVisibleToTeam(enemy, player.team)) continue;
        const d = Math.hypot(enemy.x - player.x, enemy.y - player.y);
        if (d < bestDist) {
          bestDist = d;
          bestTarget = enemy;
        }
      }
      if (bestTarget) {
        return Math.atan2(bestTarget.y - player.y, bestTarget.x - player.x);
      }
      for (const m of state.minions) {
        if (!m.alive || m.team === player.team) continue;
        const d = Math.hypot(m.x - player.x, m.y - player.y);
        if (d < 320) {
          return Math.atan2(m.y - player.y, m.x - player.x);
        }
      }
    }

    return player.angle;
  }

  function startManualSkillAim(slot, pointerId, lx, ly) {
    if (!state || state.gameOver) return false;
    const player = state.heroes[0];
    if (!player || !player.alive) return false;
    if (player.stunTimer > 0) return false;
    if (slot === 's1' && player.s1Cooldown > 0) return false;
    if (slot === 's2' && player.s2Cooldown > 0) return false;
    if (slot === 's3') {
      if ((player.level || 1) < ULT_CONFIG.unlockLevel || player.ultCooldown > 0) return false;
    }

    skillAimState.active = true;
    skillAimState.slot = slot;
    skillAimState.pointerId = pointerId;
    skillAimState.originX = lx;
    skillAimState.originY = ly;
    skillAimState.currX = lx;
    skillAimState.currY = ly;
    skillAimState.hasDragged = false;
    skillAimState.cancelActive = false;
    skillAimState.angle = getFallbackAimAngle(player, slot);
    player.angle = skillAimState.angle;
    return true;
  }

  function updateManualSkillAim(pointerId, lx, ly) {
    if (!skillAimState.active || skillAimState.pointerId !== pointerId) return;
    if (!state || !state.heroes[0] || !state.heroes[0].alive) {
      cancelManualSkillAim();
      return;
    }

    const player = state.heroes[0];
    skillAimState.currX = lx;
    skillAimState.currY = ly;

    const cancelBtn = getAimCancelButton();
    skillAimState.cancelActive =
      Math.hypot(lx - cancelBtn.x, ly - cancelBtn.y) <= cancelBtn.r * 1.25;

    const dragDx = lx - skillAimState.originX;
    const dragDy = ly - skillAimState.originY;
    if (Math.hypot(dragDx, dragDy) > 10) {
      skillAimState.hasDragged = true;
      skillAimState.angle = Math.atan2(dragDy, dragDx);
      player.angle = skillAimState.angle;
    } else if (!skillAimState.hasDragged && pointerId === 'mouse') {
      const mw = logicalToWorld(lx, ly);
      const wdx = mw.x - player.x;
      const wdy = mw.y - player.y;
      if (Math.hypot(wdx, wdy) > 6) {
        skillAimState.angle = Math.atan2(wdy, wdx);
        player.angle = skillAimState.angle;
      }
    }
  }

  function commitManualSkillAim(pointerId, forceCancel = false) {
    if (!skillAimState.active || skillAimState.pointerId !== pointerId) return false;

    const slot = skillAimState.slot;
    const finalAngle = skillAimState.angle;
    const shouldCancel = forceCancel || skillAimState.cancelActive;

    skillAimState.active = false;
    skillAimState.slot = null;
    skillAimState.pointerId = null;
    skillAimState.hasDragged = false;
    skillAimState.cancelActive = false;

    if (shouldCancel || !state || state.gameOver) return true;
    const player = state.heroes[0];
    if (!player || !player.alive) return true;

    player.angle = finalAngle;
    if (slot === 's1') {
      performSkill1BobaShot(player, finalAngle);
    } else if (slot === 's2') {
      performSkill2StrawDash(player, finalAngle);
    } else if (slot === 's3') {
      performSkill3Ultimate(player, finalAngle);
    }
    return true;
  }

  function cancelManualSkillAim() {
    skillAimState.active = false;
    skillAimState.slot = null;
    skillAimState.pointerId = null;
    skillAimState.hasDragged = false;
    skillAimState.cancelActive = false;
  }

  let uiLayout = {
    joyBaseX: 120,
    joyBaseY: 0,
    joyRadius: 56,
    atkBtn: { x: 0, y: 0, r: 44, label: 'ATK' },
    s1Btn: { x: 0, y: 0, r: 31, label: 'S1' },
    s2Btn: { x: 0, y: 0, r: 31, label: 'S2' },
    s3Btn: { x: 0, y: 0, r: 34, label: 'ULT' },
    recallBtn: { x: 0, y: 0, r: 19, label: 'RECALL' },
    regenBtn: { x: 0, y: 0, r: 19, label: 'REGEN' },
    settingsBtn: { x: 0, y: 14, w: 34, h: 34 },
    goldShopBar: { x: 14, y: 97, w: 156, h: 28 },
    quickBuyBtn: { x: 14, y: 130, w: 156, h: 34 },
    miniBuildBar: { x: 14, y: 169, w: 156, h: 22 },
    shopModal: {
      card: { x: 0, y: 0, w: 660, h: 340 },
      closeBtn: { x: 0, y: 0, w: 28, h: 28 },
      presetBtns: [],
      equippedSlots: [],
      sellBtn: { x: 0, y: 0, w: 120, h: 28 },
      catTabs: [],
      itemCards: [],
      buyBtn: { x: 0, y: 0, w: 160, h: 34 }
    },
    settingsModal: {
      card: { x: 0, y: 0, w: 340, h: 280 },
      closeBtn: { x: 0, y: 0, w: 30, h: 30 },
      items: [],
      doneBtn: { x: 0, y: 0, w: 140, h: 38 }
    },
    playAgainBtn: { x: 0, y: 0, w: 156, h: 46 },
    modalLobbyBtn: { x: 0, y: 0, w: 132, h: 46 },
    lobbyShowcaseCard: { x: 0, y: 0, w: 260, h: 260 },
    lobbyBuildBtns: [],
    lobbyHeroCards: [],
    lobbyLaneBtns: [],
    lobbyPlayBtn: { x: 0, y: 0, w: 280, h: 52 }
  };

  function getSettingsItemsConfig() {
    const items = [
      {
        id: 'sound',
        label: 'SUARA (SFX)',
        value: sfx.muted ? 'MATI' : 'AKTIF',
        active: !sfx.muted,
        type: 'toggle'
      },
      {
        id: 'fullscreen',
        label: 'LAYAR PENUH',
        value: isFullscreenActive() ? 'AKTIF' : 'NONAKTIF',
        active: isFullscreenActive(),
        type: 'toggle'
      },
      {
        id: 'zoom',
        label: 'JARAK KAMERA',
        value: wideZoomPref ? 'LUAS (WIDE)' : 'NORMAL',
        active: wideZoomPref,
        type: 'toggle'
      }
    ];

    if (appMode === 'playing') {
      items.push(
        {
          id: 'restart',
          label: 'ULANGI PERTANDINGAN',
          value: 'RESTART',
          active: false,
          type: 'action'
        },
        {
          id: 'lobby',
          label: 'KEMBALI KE LOBI',
          value: 'KELUAR',
          active: false,
          type: 'danger'
        }
      );
    }

    return items;
  }

  function updateSettingsModalLayout() {
    const w = logicalW;
    const h = logicalH;
    const items = getSettingsItemsConfig();
    const cardW = Math.min(350, w - 36);
    const headerH = 48;
    const rowH = 38;
    const rowGap = 8;
    const footerH = 52;
    const cardH = headerH + items.length * (rowH + rowGap) + footerH;
    const cx = w / 2 - cardW / 2;
    const cy = Math.max(16, h / 2 - cardH / 2);

    uiLayout.settingsModal.card = { x: cx, y: cy, w: cardW, h: cardH };
    uiLayout.settingsModal.closeBtn = { x: cx + cardW - 40, y: cy + 10, w: 28, h: 28 };

    uiLayout.settingsModal.items = items.map((item, idx) => ({
      ...item,
      x: cx + 16,
      y: cy + headerH + idx * (rowH + rowGap),
      w: cardW - 32,
      h: rowH
    }));

    const doneW = Math.min(160, cardW - 48);
    uiLayout.settingsModal.doneBtn = {
      x: cx + cardW / 2 - doneW / 2,
      y: cy + cardH - 44,
      w: doneW,
      h: 34
    };
  }

  function getFilteredShopItems() {
    if (shopCategory === 'all') return ITEM_CATALOG;
    return ITEM_CATALOG.filter(it => it.category === shopCategory);
  }

  function updateShopModalLayout() {
    const w = logicalW;
    const h = logicalH;
    const cardW = Math.min(720, w - 28);
    const cardH = Math.min(352, h - 24);
    const cx = (w - cardW) / 2;
    const cy = (h - cardH) / 2;

    const sm = uiLayout.shopModal;
    sm.card = { x: cx, y: cy, w: cardW, h: cardH };
    sm.closeBtn = { x: cx + cardW - 38, y: cy + 10, w: 28, h: 28 };

    const presetIds = ['burst', 'skill', 'tank'];
    const pGap = 6;
    const pW = 68;
    const pStartX = cx + cardW - 48 - presetIds.length * (pW + pGap);
    sm.presetBtns = presetIds.map((pid, i) => ({
      id: pid,
      label: pid.toUpperCase(),
      x: pStartX + i * (pW + pGap),
      y: cy + 12,
      w: pW,
      h: 24
    }));

    const bodyTop = cy + 46;
    const bodyH = cardH - 56;
    const leftW = Math.round(cardW * 0.36);
    const leftX = cx + 12;
    const rightX = leftX + leftW + 10;
    const rightW = cardW - leftW - 34;

    const slotAreaY = bodyTop + Math.round(bodyH * 0.51);
    const slotGap = 6;
    const slotW = (leftW - slotGap * 2) / 3;
    const slotH = Math.max(34, Math.min(42, Math.round(bodyH * 0.15)));
    sm.equippedSlots = Array.from({ length: 6 }, (_, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      return {
        idx: i,
        x: leftX + col * (slotW + slotGap),
        y: slotAreaY + row * (slotH + slotGap),
        w: slotW,
        h: slotH
      };
    });

    const sellY = slotAreaY + 2 * (slotH + slotGap) + 4;
    sm.sellBtn = {
      x: leftX,
      y: sellY,
      w: leftW,
      h: Math.max(25, Math.min(31, bodyTop + bodyH - sellY))
    };

    const tabGap = 5;
    const tabW = (rightW - tabGap * (SHOP_CATEGORIES.length - 1)) / SHOP_CATEGORIES.length;
    const tabH = 24;
    sm.catTabs = SHOP_CATEGORIES.map((cat, i) => ({
      id: cat.id,
      label: cat.label,
      x: rightX + i * (tabW + tabGap),
      y: bodyTop,
      w: tabW,
      h: tabH
    }));

    const filtered = getFilteredShopItems();
    const gridTop = bodyTop + tabH + 8;
    const detailBarH = 44;
    const gridAvailH = bodyH - tabH - detailBarH - 14;
    const cols = 2;
    const rows = Math.max(1, Math.ceil(filtered.length / cols));
    const itemGapX = 8;
    const itemGapY = 6;
    const itemW = (rightW - itemGapX) / cols;
    const itemH = Math.max(34, Math.min(48, (gridAvailH - (rows - 1) * itemGapY) / rows));

    sm.itemCards = filtered.map((item, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      return {
        itemId: item.id,
        x: rightX + col * (itemW + itemGapX),
        y: gridTop + row * (itemH + itemGapY),
        w: itemW,
        h: itemH
      };
    });

    const buyW = Math.min(148, Math.round(rightW * 0.36));
    sm.buyBtn = {
      x: rightX + rightW - buyW,
      y: bodyTop + bodyH - detailBarH + 4,
      w: buyW,
      h: detailBarH - 6
    };
  }

  function updateUILayout() {
    const w = logicalW;
    const h = logicalH;
    uiLayout.joyBaseX = Math.max(92, Math.min(135, w * 0.14));
    uiLayout.joyBaseY = h - Math.max(90, Math.min(125, h * 0.22));
    uiLayout.joyRadius = Math.max(44, Math.min(60, Math.min(w, h) * 0.11));

    const rightMargin = Math.max(70, Math.min(102, w * 0.105));
    const bottomMargin = Math.max(70, Math.min(98, h * 0.18));
    const atkR = Math.max(36, Math.min(48, Math.min(w, h) * 0.095));
    const skillR = Math.round(atkR * 0.64);
    const ultR = Math.round(atkR * 0.70);

    uiLayout.atkBtn = {
      x: w - rightMargin,
      y: h - bottomMargin,
      r: atkR,
      label: 'ATK'
    };

    // Hitung jarak busur dari celah antar-tombol skill agar tidak saling dempet/tumpang tindih
    const desiredSkillGap = Math.max(18, Math.round(atkR * 0.44));
    const angleS1 = 0.08;                 // Kiri sejajar dasar tombol ATK (SHOT)
    const angleS2 = Math.PI * 0.265;      // Diagonal tengah busur (DASH)
    const angleS3 = Math.PI * 0.5 - 0.06; // Atas sejajar vertikal tombol ATK (ULT)

    const halfStep12 = (angleS2 - angleS1) * 0.5;
    const minArcFromGap12 = (skillR * 2 + desiredSkillGap) / (2 * Math.sin(halfStep12));
    const minEdgeFromAtk = atkR + skillR + Math.max(22, Math.round(atkR * 0.54));
    const arcDist = Math.max(minArcFromGap12, minEdgeFromAtk);

    const halfStep23 = (angleS3 - angleS2) * 0.5;
    const minUltFromGap23 = (skillR + ultR + desiredSkillGap) / (2 * Math.sin(halfStep23));
    const ultDist = Math.max(minUltFromGap23, atkR + ultR + Math.max(22, Math.round(atkR * 0.54)));

    uiLayout.s1Btn = {
      x: uiLayout.atkBtn.x - Math.cos(angleS1) * arcDist,
      y: uiLayout.atkBtn.y - Math.sin(angleS1) * arcDist,
      r: skillR,
      label: 'SHOT'
    };
    uiLayout.s2Btn = {
      x: uiLayout.atkBtn.x - Math.cos(angleS2) * arcDist,
      y: uiLayout.atkBtn.y - Math.sin(angleS2) * arcDist,
      r: skillR,
      label: 'DASH'
    };
    uiLayout.s3Btn = {
      x: uiLayout.atkBtn.x - Math.cos(angleS3) * ultDist,
      y: uiLayout.atkBtn.y - Math.sin(angleS3) * ultDist,
      r: ultR,
      label: 'ULT'
    };

    // Ukuran tombol Recall & Regen HP sejajar rapi di kiri tombol SHOT dengan celah aman
    const utilityR = Math.max(17, Math.round(atkR * 0.42));
    const utilityY = Math.min(h - utilityR - 14, uiLayout.atkBtn.y + Math.round(atkR * 0.42));
    const recallX = uiLayout.s1Btn.x - skillR - utilityR - 24;
    const regenX = recallX - utilityR * 2 - 16;

    uiLayout.recallBtn = {
      x: recallX,
      y: utilityY,
      r: utilityR,
      label: 'RECALL'
    };
    uiLayout.regenBtn = {
      x: regenX,
      y: utilityY,
      r: utilityR,
      label: 'REGEN'
    };

    uiLayout.settingsBtn = { x: w - 48, y: 14, w: 34, h: 34 };

    uiLayout.goldShopBar = { x: 14, y: 97, w: 156, h: 28 };
    uiLayout.quickBuyBtn = { x: 14, y: 130, w: 156, h: 34 };
    uiLayout.miniBuildBar = { x: 14, y: 169, w: 156, h: 22 };

    // Modal Victory/Defeat: hitung presisi di dalam batas kotak kartu (cardW = 356, cardH = 230)
    const endCardW = Math.min(356, w - 32);
    const endCardH = 230;
    const endCardX = w / 2 - endCardW / 2;
    const endCardY = h / 2 - endCardH / 2;
    const endPadX = 22;
    const endGap = 14;
    const endBtnH = 42;
    const endBtnY = endCardY + endCardH - endBtnH - 20;
    const endInnerW = endCardW - endPadX * 2 - endGap;
    const playAgainW = Math.round(endInnerW * 0.54);
    const modalLobbyW = endInnerW - playAgainW;

    uiLayout.playAgainBtn = {
      x: endCardX + endPadX,
      y: endBtnY,
      w: playAgainW,
      h: endBtnH
    };
    uiLayout.modalLobbyBtn = {
      x: endCardX + endPadX + playAgainW + endGap,
      y: endBtnY,
      w: modalLobbyW,
      h: endBtnH
    };

    const maxContainerW = Math.min(920, w - 36);
    const maxContainerH = Math.min(340, h - 86);
    const startX = (w - maxContainerW) / 2;
    const topY = Math.max(50, (h - maxContainerH) / 2 + 4);

    const showcaseW = Math.round(maxContainerW * 0.35);
    const gap = 18;
    const rightW = maxContainerW - showcaseW - gap;
    const rightX = startX + showcaseW + gap;

    uiLayout.lobbyShowcaseCard = {
      x: startX,
      y: topY,
      w: showcaseW,
      h: maxContainerH
    };

    const bGap = 6;
    const bW = (showcaseW - 24 - bGap * 2) / 3;
    const bH = 26;
    const bY = topY + maxContainerH - bH - 12;
    uiLayout.lobbyBuildBtns = ['burst', 'skill', 'tank'].map((bid, i) => ({
      id: bid,
      label: bid.toUpperCase(),
      x: startX + 12 + i * (bW + bGap),
      y: bY,
      w: bW,
      h: bH
    }));

    const heroRowY = topY + Math.round(maxContainerH * 0.31);
    const heroCardH = Math.max(54, Math.min(68, Math.round(maxContainerH * 0.21)));
    const heroCardGap = 10;
    const heroCardW = (rightW - heroCardGap * 2) / 3;
    uiLayout.lobbyHeroCards = HERO_ROSTER.map((_, i) => ({
      x: rightX + i * (heroCardW + heroCardGap),
      y: heroRowY,
      w: heroCardW,
      h: heroCardH
    }));

    const laneRowY = heroRowY + heroCardH + Math.max(24, Math.round(maxContainerH * 0.085));
    const laneBtnH = Math.max(32, Math.min(38, Math.round(maxContainerH * 0.115)));
    const laneBtnGap = 10;
    const laneBtnW = (rightW - laneBtnGap * 2) / 3;
    uiLayout.lobbyLaneBtns = LANE_OPTIONS.map((_, i) => ({
      x: rightX + i * (laneBtnW + laneBtnGap),
      y: laneRowY,
      w: laneBtnW,
      h: laneBtnH
    }));

    const playBtnY = laneRowY + laneBtnH + Math.max(12, Math.round(maxContainerH * 0.045));
    const playBtnH = Math.max(44, Math.min(54, topY + maxContainerH - playBtnY));
    uiLayout.lobbyPlayBtn = {
      x: rightX,
      y: playBtnY,
      w: rightW,
      h: playBtnH
    };

    updateSettingsModalLayout();
    updateShopModalLayout();
  }

  function resizeCanvas() {
    viewW = window.innerWidth || document.documentElement.clientWidth || 800;
    viewH = window.innerHeight || document.documentElement.clientHeight || 450;
    dpr = Math.min(window.devicePixelRatio || 1, 3);

    isRotatedPortrait = viewH > viewW;
    logicalW = isRotatedPortrait ? viewH : viewW;
    logicalH = isRotatedPortrait ? viewW : viewH;

    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    canvas.width = Math.max(1, Math.round(viewW * dpr));
    canvas.height = Math.max(1, Math.round(viewH * dpr));

    updateUILayout();
  }

  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('orientationchange', () => {
    resizeCanvas();
    setTimeout(resizeCanvas, 100);
    setTimeout(resizeCanvas, 300);
  });
  document.addEventListener('fullscreenchange', () => {
    resizeCanvas();
    setTimeout(resizeCanvas, 80);
  });
  document.addEventListener('webkitfullscreenchange', () => {
    resizeCanvas();
    setTimeout(resizeCanvas, 80);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !manualFullscreenOff) {
      enterFullscreenAndLandscape();
    }
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', resizeCanvas);
  }
  resizeCanvas();

  enterFullscreenAndLandscape();

  function openSettingsModal() {
    shopOpen = false;
    settingsOpen = true;
    touchState.joyId = null;
    touchState.joyVecX = 0;
    touchState.joyVecY = 0;
    cancelManualSkillAim();
    updateSettingsModalLayout();
    sfx.uiClick();
  }

  function closeSettingsModal() {
    settingsOpen = false;
    sfx.uiClick();
  }

  function openShopModal() {
    if (appMode !== 'playing' || !state || state.gameOver) return;
    settingsOpen = false;
    shopOpen = true;
    shopSelectedSlotIdx = -1;
    const player = state.heroes[0];
    const rec = getNextRecommendedItem(player);
    if (rec) shopSelectedItemId = rec.item.id;
    touchState.joyId = null;
    touchState.joyVecX = 0;
    touchState.joyVecY = 0;
    cancelManualSkillAim();
    updateShopModalLayout();
    sfx.uiClick();
  }

  function closeShopModal() {
    shopOpen = false;
    shopSelectedSlotIdx = -1;
    sfx.uiClick();
  }

  function startMatchFromLobby() {
    settingsOpen = false;
    shopOpen = false;
    sfx.uiStart();
    initGame();
    appMode = 'playing';
  }

  function returnToLobby() {
    settingsOpen = false;
    shopOpen = false;
    sfx.uiClick();
    touchState.joyId = null;
    touchState.joyVecX = 0;
    touchState.joyVecY = 0;
    cancelManualSkillAim();
    appMode = 'lobby';
  }

  window.addEventListener('keydown', (e) => {
    sfx.unlock();
    if (!manualFullscreenOff && (!isFullscreenActive() || isRotatedPortrait)) {
      enterFullscreenAndLandscape();
    }

    const k = e.key.toLowerCase();
    keys[k] = true;

    if (k === 'escape') {
      e.preventDefault();
      if (skillAimState.active) cancelManualSkillAim();
      else if (shopOpen) closeShopModal();
      else if (settingsOpen) closeSettingsModal();
      else openSettingsModal();
      return;
    }

    if (k === 'f') {
      e.preventDefault();
      toggleFullscreen();
      return;
    }

    if (settingsOpen) return;

    if (appMode === 'lobby') {
      if (k === 'enter' || k === ' ') {
        e.preventDefault();
        startMatchFromLobby();
      } else if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        lobbyState.selectedHeroIdx =
          (lobbyState.selectedHeroIdx + HERO_ROSTER.length - 1) % HERO_ROSTER.length;
        const h = HERO_ROSTER[lobbyState.selectedHeroIdx];
        lobbyState.selectedLane = h.defaultLane;
        lobbyState.selectedBuild = h.defaultBuild;
        sfx.uiClick();
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        lobbyState.selectedHeroIdx = (lobbyState.selectedHeroIdx + 1) % HERO_ROSTER.length;
        const h = HERO_ROSTER[lobbyState.selectedHeroIdx];
        lobbyState.selectedLane = h.defaultLane;
        lobbyState.selectedBuild = h.defaultBuild;
        sfx.uiClick();
      } else if (k === '1') {
        lobbyState.selectedLane = 'top';
        sfx.uiClick();
      } else if (k === '2') {
        lobbyState.selectedLane = 'mid';
        sfx.uiClick();
      } else if (k === '3') {
        lobbyState.selectedLane = 'bot';
        sfx.uiClick();
      }
      return;
    }

    if (!state || state.gameOver) return;
    const player = state.heroes[0];

    if (k === 'b') {
      e.preventDefault();
      if (shopOpen) closeShopModal();
      else openShopModal();
      return;
    }

    if (k === 'g') {
      e.preventDefault();
      const rec = getNextRecommendedItem(player);
      if (rec && rec.affordable) {
        purchaseItemForHero(player, rec.item.id, false);
      }
      return;
    }

    if (shopOpen) return;

    if (k === ' ' || k === 'j') {
      e.preventDefault();
      if (skillAimState.active) cancelManualSkillAim();
      performBasicAttack(player);
    } else if (k === 'q' || k === 'k') {
      e.preventDefault();
      if (skillAimState.active) cancelManualSkillAim();
      const ang = getFallbackAimAngle(player, 's1');
      performSkill1BobaShot(player, ang);
    } else if (k === 'e' || k === 'l') {
      e.preventDefault();
      if (skillAimState.active) cancelManualSkillAim();
      const ang = getFallbackAimAngle(player, 's2');
      performSkill2StrawDash(player, ang);
    } else if (k === 'r') {
      e.preventDefault();
      if (skillAimState.active) cancelManualSkillAim();
      const ang = getFallbackAimAngle(player, 's3');
      performSkill3Ultimate(player, ang);
    } else if (k === 'c' || k === 'v') {
      e.preventDefault();
      startPlayerRecall(player);
    } else if (k === 'x' || k === 'h') {
      e.preventDefault();
      performSkillRegenHp(player);
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
  });

  function pointInRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  function handleSettingsModalPointer(x, y) {
    updateSettingsModalLayout();
    const modal = uiLayout.settingsModal;

    if (pointInRect(x, y, modal.closeBtn) || pointInRect(x, y, modal.doneBtn)) {
      closeSettingsModal();
      return;
    }

    for (const item of modal.items) {
      if (pointInRect(x, y, item)) {
        if (item.id === 'sound') {
          sfx.muted = !sfx.muted;
          if (!sfx.muted) sfx.uiClick();
        } else if (item.id === 'fullscreen') {
          sfx.uiClick();
          toggleFullscreen();
        } else if (item.id === 'zoom') {
          wideZoomPref = !wideZoomPref;
          if (state && state.camera) {
            state.camera.wideZoom = wideZoomPref;
          }
          sfx.uiClick();
        } else if (item.id === 'restart') {
          settingsOpen = false;
          sfx.uiClick();
          initGame();
        } else if (item.id === 'lobby') {
          returnToLobby();
        }
        updateSettingsModalLayout();
        return;
      }
    }

    if (!pointInRect(x, y, modal.card)) {
      closeSettingsModal();
    }
  }

  function handleShopModalPointer(x, y) {
    updateShopModalLayout();
    const sm = uiLayout.shopModal;
    const player = state.heroes[0];

    if (pointInRect(x, y, sm.closeBtn)) {
      closeShopModal();
      return;
    }

    for (const pb of sm.presetBtns) {
      if (pointInRect(x, y, pb)) {
        player.buildPreset = pb.id;
        sfx.uiClick();
        return;
      }
    }

    for (const tab of sm.catTabs) {
      if (pointInRect(x, y, tab)) {
        shopCategory = tab.id;
        updateShopModalLayout();
        const filtered = getFilteredShopItems();
        if (filtered.length > 0 && !filtered.some(it => it.id === shopSelectedItemId)) {
          shopSelectedItemId = filtered[0].id;
        }
        sfx.uiClick();
        return;
      }
    }

    for (const slot of sm.equippedSlots) {
      if (pointInRect(x, y, slot)) {
        if (slot.idx < player.items.length) {
          shopSelectedSlotIdx = slot.idx;
          shopSelectedItemId = player.items[slot.idx];
          sfx.uiClick();
        }
        return;
      }
    }

    if (shopSelectedSlotIdx >= 0 && shopSelectedSlotIdx < player.items.length) {
      if (pointInRect(x, y, sm.sellBtn)) {
        sellHeroItemSlot(player, shopSelectedSlotIdx);
        shopSelectedSlotIdx = -1;
        return;
      }
    }

    for (const card of sm.itemCards) {
      if (pointInRect(x, y, card)) {
        shopSelectedItemId = card.itemId;
        shopSelectedSlotIdx = -1;
        sfx.uiClick();
        return;
      }
    }

    if (pointInRect(x, y, sm.buyBtn)) {
      const ok = purchaseItemForHero(player, shopSelectedItemId, false);
      if (ok) {
        const rec = getNextRecommendedItem(player);
        if (rec) shopSelectedItemId = rec.item.id;
      }
      return;
    }

    if (!pointInRect(x, y, sm.card)) {
      closeShopModal();
    }
  }

  function handlePointerDown(id, x, y) {
    sfx.unlock();

    if (id === 'mouse') {
      lastMouseLogical.x = x;
      lastMouseLogical.y = y;
      lastMouseLogical.hasMoved = true;
    }

    if (!manualFullscreenOff && (!isFullscreenActive() || isRotatedPortrait)) {
      enterFullscreenAndLandscape();
    }

    if (settingsOpen) {
      handleSettingsModalPointer(x, y);
      return;
    }

    if (shopOpen) {
      handleShopModalPointer(x, y);
      return;
    }

    if (pointInRect(x, y, uiLayout.settingsBtn)) {
      openSettingsModal();
      return;
    }

    if (appMode === 'lobby') {
      for (const bBtn of uiLayout.lobbyBuildBtns) {
        if (pointInRect(x, y, bBtn)) {
          lobbyState.selectedBuild = bBtn.id;
          sfx.uiClick();
          return;
        }
      }

      for (let i = 0; i < uiLayout.lobbyHeroCards.length; i++) {
        if (pointInRect(x, y, uiLayout.lobbyHeroCards[i])) {
          lobbyState.selectedHeroIdx = i;
          lobbyState.selectedLane = HERO_ROSTER[i].defaultLane;
          lobbyState.selectedBuild = HERO_ROSTER[i].defaultBuild;
          sfx.uiClick();
          return;
        }
      }

      for (let i = 0; i < uiLayout.lobbyLaneBtns.length; i++) {
        if (pointInRect(x, y, uiLayout.lobbyLaneBtns[i])) {
          lobbyState.selectedLane = LANE_OPTIONS[i].id;
          sfx.uiClick();
          return;
        }
      }

      if (pointInRect(x, y, uiLayout.lobbyPlayBtn)) {
        startMatchFromLobby();
        return;
      }
      return;
    }

    if (!state) return;

    if (state.gameOver) {
      if (pointInRect(x, y, uiLayout.playAgainBtn)) {
        sfx.uiStart();
        initGame();
      } else if (pointInRect(x, y, uiLayout.modalLobbyBtn)) {
        returnToLobby();
      }
      return;
    }

    const player = state.heroes[0];
    if (!player) return;

    if (pointInRect(x, y, uiLayout.goldShopBar) || pointInRect(x, y, uiLayout.miniBuildBar)) {
      openShopModal();
      return;
    }

    if (pointInRect(x, y, uiLayout.quickBuyBtn)) {
      const rec = getNextRecommendedItem(player);
      if (rec && rec.affordable) {
        purchaseItemForHero(player, rec.item.id, false);
      } else {
        openShopModal();
      }
      return;
    }

    if (Math.hypot(x - uiLayout.atkBtn.x, y - uiLayout.atkBtn.y) <= uiLayout.atkBtn.r * 1.25) {
      performBasicAttack(player);
      return;
    }
    if (Math.hypot(x - uiLayout.s1Btn.x, y - uiLayout.s1Btn.y) <= uiLayout.s1Btn.r * 1.3) {
      startManualSkillAim('s1', id, x, y);
      return;
    }
    if (Math.hypot(x - uiLayout.s2Btn.x, y - uiLayout.s2Btn.y) <= uiLayout.s2Btn.r * 1.3) {
      startManualSkillAim('s2', id, x, y);
      return;
    }
    if (Math.hypot(x - uiLayout.s3Btn.x, y - uiLayout.s3Btn.y) <= uiLayout.s3Btn.r * 1.35) {
      startManualSkillAim('s3', id, x, y);
      return;
    }
    if (Math.hypot(x - uiLayout.recallBtn.x, y - uiLayout.recallBtn.y) <= uiLayout.recallBtn.r * 1.35) {
      startPlayerRecall(player);
      return;
    }
    if (Math.hypot(x - uiLayout.regenBtn.x, y - uiLayout.regenBtn.y) <= uiLayout.regenBtn.r * 1.35) {
      performSkillRegenHp(player);
      return;
    }

    if (x < logicalW * 0.52 && touchState.joyId === null) {
      touchState.joyId = id;
      const distFromDefault = Math.hypot(x - uiLayout.joyBaseX, y - uiLayout.joyBaseY);
      if (distFromDefault <= uiLayout.joyRadius * 1.5) {
        touchState.joyOriginX = uiLayout.joyBaseX;
        touchState.joyOriginY = uiLayout.joyBaseY;
      } else {
        touchState.joyOriginX = x;
        touchState.joyOriginY = y;
      }
      touchState.joyCurrX = x;
      touchState.joyCurrY = y;
      updateJoystickVector();
    }
  }

  function handlePointerMove(id, x, y) {
    if (id === 'mouse') {
      lastMouseLogical.x = x;
      lastMouseLogical.y = y;
      lastMouseLogical.hasMoved = true;
    }

    if (skillAimState.active && skillAimState.pointerId === id) {
      updateManualSkillAim(id, x, y);
      return;
    }

    if (touchState.joyId === id) {
      touchState.joyCurrX = x;
      touchState.joyCurrY = y;
      updateJoystickVector();
    }
  }

  function handlePointerUp(id, cancelled = false) {
    if (skillAimState.active && skillAimState.pointerId === id) {
      commitManualSkillAim(id, cancelled);
      return;
    }

    if (touchState.joyId === id) {
      touchState.joyId = null;
      touchState.joyVecX = 0;
      touchState.joyVecY = 0;
    }
  }

  function updateJoystickVector() {
    const dx = touchState.joyCurrX - touchState.joyOriginX;
    const dy = touchState.joyCurrY - touchState.joyOriginY;
    const dist = Math.hypot(dx, dy);
    const maxR = uiLayout.joyRadius;
    if (dist < 4) {
      touchState.joyVecX = 0;
      touchState.joyVecY = 0;
    } else {
      const clamped = Math.min(dist, maxR) / maxR;
      touchState.joyVecX = (dx / dist) * clamped;
      touchState.joyVecY = (dy / dist) * clamped;
    }
  }

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const pt = toLogicalCoords(t.clientX, t.clientY);
      handlePointerDown(t.identifier, pt.x, pt.y);
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const pt = toLogicalCoords(t.clientX, t.clientY);
      handlePointerMove(t.identifier, pt.x, pt.y);
    }
  }, { passive: false });

  canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const pt = toLogicalCoords(t.clientX, t.clientY);
      handlePointerMove(t.identifier, pt.x, pt.y);
      handlePointerUp(t.identifier, false);
    }
  }, { passive: false });

  canvas.addEventListener('touchcancel', (e) => {
    for (const t of e.changedTouches) {
      const pt = toLogicalCoords(t.clientX, t.clientY);
      handlePointerMove(t.identifier, pt.x, pt.y);
      handlePointerUp(t.identifier, true);
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    const pt = toLogicalCoords(e.clientX, e.clientY);
    handlePointerDown('mouse', pt.x, pt.y);
  });
  window.addEventListener('mousemove', (e) => {
    if (appMode !== 'playing' && !settingsOpen) return;
    const pt = toLogicalCoords(e.clientX, e.clientY);
    handlePointerMove('mouse', pt.x, pt.y);
  });
  window.addEventListener('mouseup', (e) => {
    if (touchState.joyId !== 'mouse' && !skillAimState.active) return;
    const pt = toLogicalCoords(e.clientX, e.clientY);
    handlePointerMove('mouse', pt.x, pt.y);
    handlePointerUp('mouse', false);
  });

  // --------------------------------------------------------------------------
  // 8. MINION AI & BOT HERO AI (Attack-Range Aware Positioning & Kiting)
  // --------------------------------------------------------------------------
  function updateMinions(dt) {
    for (const m of state.minions) {
      if (!m.alive) continue;
      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);
      if (m.atkCooldown > 0) m.atkCooldown = Math.max(0, m.atkCooldown - dt);
      if (m.atkAnim > 0) m.atkAnim = Math.max(0, m.atkAnim - dt);

      const isBlue = m.team === 'blue';

      let target = null;
      let targetType = null;
      let bestDist = 185;

      for (const other of state.minions) {
        if (!other.alive || other.team === m.team) continue;
        const d = Math.hypot(other.x - m.x, other.y - m.y);
        if (d < bestDist) {
          bestDist = d;
          target = other;
          targetType = 'minion';
        }
      }

      if (!target) {
        bestDist = 195;
        for (const t of state.turrets) {
          if (!t.alive || t.team === m.team) continue;
          const d = Math.hypot(t.x - m.x, t.y - m.y);
          if (d < bestDist + t.radius) {
            bestDist = d;
            target = t;
            targetType = 'turret';
          }
        }
      }

      if (!target) {
        bestDist = 170;
        for (const h of state.heroes) {
          if (!h.alive || h.team === m.team) continue;
          if (!isHeroVisibleToTeam(h, m.team)) continue;
          const d = Math.hypot(h.x - m.x, h.y - m.y);
          if (d < bestDist) {
            bestDist = d;
            target = h;
            targetType = 'hero';
          }
        }
      }

      if (target) {
        const dx = target.x - m.x;
        const dy = target.y - m.y;
        const dist = Math.hypot(dx, dy);
        m.angle = Math.atan2(dy, dx);
        const stopDist = m.range + (target.radius || 12) + 4;

        if (dist > stopDist) {
          m.vx = Math.cos(m.angle) * m.speed;
          m.vy = Math.sin(m.angle) * m.speed;
        } else {
          m.vx = 0;
          m.vy = 0;
          if (m.atkCooldown <= 0) {
            m.atkCooldown = m.atkMaxCd;
            m.atkAnim = 0.16;

            if (m.role === 'ranged') {
              const spd = 335;
              state.projectiles.push({
                kind: 'minion_shot',
                team: m.team,
                owner: null,
                x: m.x + Math.cos(m.angle) * (m.radius + 4),
                y: m.y + Math.sin(m.angle) * (m.radius + 4),
                vx: Math.cos(m.angle) * spd,
                vy: Math.sin(m.angle) * spd,
                radius: 4.5,
                damage: m.damage,
                life: 0.56
              });
            } else {
              if (targetType === 'minion') applyDamageToMinion(target, m.damage, null);
              else if (targetType === 'turret') applyDamageToTurret(target, m.damage, null);
              else if (targetType === 'hero') applyDamageToHero(target, m.damage, null);
            }
          }
        }
      } else {
        const rawPath = LANE_PATHS[m.lane];
        const path = isBlue ? rawPath : [...rawPath].reverse();
        const wp = path[Math.min(m.waypointIdx, path.length - 1)];
        const dx = wp.x - m.x;
        const dy = wp.y - m.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 42 && m.waypointIdx < path.length - 1) {
          m.waypointIdx += 1;
        }
        m.angle = Math.atan2(dy, dx);
        m.vx = Math.cos(m.angle) * m.speed;
        m.vy = Math.sin(m.angle) * m.speed;
      }

      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const mResolved = resolveWallCollisions(m.x, m.y, m.radius);
      m.x = mResolved.x;
      m.y = mResolved.y;
    }

    for (let i = 0; i < state.minions.length; i++) {
      const a = state.minions[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < state.minions.length; j++) {
        const b = state.minions[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius + 3;
        if (dist > 0.01 && dist < minDist) {
          const push = (minDist - dist) * 0.45;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }

    state.minions = state.minions.filter(m => m.alive);
  }

  function updateBotAI(bot, dt) {
    bot.botShopTimer -= dt;
    if (bot.botShopTimer <= 0) {
      bot.botShopTimer = 2.6;
      const rec = getNextRecommendedItem(bot);
      if (rec && rec.affordable) {
        purchaseItemForHero(bot, rec.item.id, true);
      }
    }

    if (!bot.alive) return;

    const isBlue = bot.team === 'blue';
    const basePos = isBlue ? { x: -ARENA.baseOffsetX, y: 0 } : { x: ARENA.baseOffsetX, y: 0 };
    const hpPercent = (bot.hp / bot.maxHp) * 100;
    const isRangedHero = bot.attackType === 'ranged';

    if (hpPercent < 65 && bot.regenHpCooldown <= 0 && bot.regenHpTimer <= 0) {
      bot.regenHpTimer = REGEN_HP_DURATION;
      bot.regenHpDuration = REGEN_HP_DURATION;
      bot.regenHpCooldown = REGEN_HP_COOLDOWN;
      bot.regenHpMaxCd = REGEN_HP_COOLDOWN;
      spawnParticles(bot.x, bot.y, '#69f0ae', 8, 70, 3);
    }

    if (hpPercent < 38) {
      bot.isRetreating = true;
    }

    if (bot.isRetreating) {
      if (bot.hp >= bot.maxHp * 0.92) {
        bot.isRetreating = false;
        bot.waypointIdx = 1;
        spawnFloatingText(bot.x, bot.y - 24, 'SIAP TEMPUR!', '#69f0ae', 11.5);
      } else {
        const rawPath = LANE_PATHS[bot.lane];
        const path = isBlue ? rawPath : [...rawPath].reverse();
        const retreatIdx = Math.max(0, Math.min(bot.waypointIdx - 1, path.length - 1));
        const retreatGoal = segmentIntersectsWall(bot.x, bot.y, basePos.x, basePos.y, 12)
          ? path[retreatIdx]
          : basePos;
        if (retreatGoal !== basePos && Math.hypot(retreatGoal.x - bot.x, retreatGoal.y - bot.y) < 46 && bot.waypointIdx > 1) {
          bot.waypointIdx -= 1;
        }
        const dx = retreatGoal.x - bot.x;
        const dy = retreatGoal.y - bot.y;
        const dist = Math.hypot(basePos.x - bot.x, basePos.y - bot.y);
        if (dist > 34) {
          bot.angle = Math.atan2(dy, dx);
          bot.vx = Math.cos(bot.angle) * bot.speed;
          bot.vy = Math.sin(bot.angle) * bot.speed;
          if (bot.s2Cooldown <= 0) {
            const threatClose = state.heroes.some(
              e => e.alive && e.team !== bot.team && Math.hypot(e.x - bot.x, e.y - bot.y) < 195
            );
            if (threatClose) performSkill2StrawDash(bot);
          }
        } else {
          bot.vx = 0;
          bot.vy = 0;
          bot.angle = isBlue ? 0 : Math.PI;
        }
        return;
      }
    }

    let nearestEnemy = null;
    let nearestEnemyDist = Math.max(300, bot.attackRange + 65);
    for (const enemy of state.heroes) {
      if (!enemy.alive || enemy.team === bot.team) continue;
      if (!isHeroVisibleToTeam(enemy, bot.team)) continue;
      if (segmentIntersectsWall(bot.x, bot.y, enemy.x, enemy.y, 10)) continue;

      const blockingTurret = state.turrets.find(t => {
        if (!t.alive || t.team === bot.team) return false;
        const enemyInTurret = Math.hypot(enemy.x - t.x, enemy.y - t.y) <= t.dangerRadius + 18;
        if (!enemyInTurret) return false;
        const hasMinionTank = state.minions.some(
          m => m.alive && m.team === bot.team && Math.hypot(m.x - t.x, m.y - t.y) <= t.dangerRadius
        );
        const enemyAlmostDead = enemy.hp <= enemy.maxHp * 0.18;
        return !hasMinionTank && (!enemyAlmostDead || hpPercent < 65);
      });
      if (blockingTurret) continue;

      const d = Math.hypot(enemy.x - bot.x, enemy.y - bot.y);
      if (d < nearestEnemyDist) {
        nearestEnemyDist = d;
        nearestEnemy = enemy;
      }
    }

    if (nearestEnemy) {
      const dx = nearestEnemy.x - bot.x;
      const dy = nearestEnemy.y - bot.y;
      bot.angle = Math.atan2(dy, dx);

      const engageRange = isRangedHero
        ? Math.max(115, bot.attackRange - 14)
        : Math.max(48, bot.attackRange - 8);
      const kiteMinRange = isRangedHero ? bot.attackRange * 0.48 : 0;

      if (
        (bot.level || 1) >= ULT_CONFIG.unlockLevel &&
        bot.ultCooldown <= 0 &&
        bot.stunTimer <= 0 &&
        nearestEnemyDist <= ULT_CONFIG.range + 20 &&
        nearestEnemy.hp > 28
      ) {
        performSkill3Ultimate(bot, Math.atan2(dy, dx));
      }
      if (nearestEnemyDist < 310 && nearestEnemyDist > 55 && bot.s1Cooldown <= 0) {
        performSkill1BobaShot(bot);
      }

      if (nearestEnemyDist > engageRange) {
        bot.vx = Math.cos(bot.angle) * bot.speed;
        bot.vy = Math.sin(bot.angle) * bot.speed;
      } else if (isRangedHero && nearestEnemyDist < kiteMinRange) {
        bot.vx = -Math.cos(bot.angle) * (bot.speed * 0.78);
        bot.vy = -Math.sin(bot.angle) * (bot.speed * 0.78);
        performBasicAttack(bot);
      } else {
        bot.vx = 0;
        bot.vy = 0;
        performBasicAttack(bot);
      }
      return;
    }

    let nearestMinion = null;
    let nearestMinionDist = Math.max(250, bot.attackRange + 50);
    for (const m of state.minions) {
      if (!m.alive || m.team === bot.team) continue;
      const d = Math.hypot(m.x - bot.x, m.y - bot.y);
      if (d < nearestMinionDist) {
        nearestMinionDist = d;
        nearestMinion = m;
      }
    }

    if (nearestMinion) {
      const dx = nearestMinion.x - bot.x;
      const dy = nearestMinion.y - bot.y;
      bot.angle = Math.atan2(dy, dx);
      const minionEngageRange = isRangedHero
        ? Math.max(105, bot.attackRange - 12)
        : Math.max(44, bot.attackRange - 8);

      if (nearestMinionDist > minionEngageRange) {
        bot.vx = Math.cos(bot.angle) * bot.speed;
        bot.vy = Math.sin(bot.angle) * bot.speed;
      } else {
        bot.vx = 0;
        bot.vy = 0;
        performBasicAttack(bot);
      }
      return;
    }

    const laneOrder = isBlue
      ? [`r_${bot.lane}_out`, `r_${bot.lane}_mid`, `r_${bot.lane}_in`, 'r_base']
      : [`b_${bot.lane}_out`, `b_${bot.lane}_mid`, `b_${bot.lane}_in`, 'b_base'];

    let targetTurret = null;
    for (const tid of laneOrder) {
      const t = state.turrets.find(item => item.id === tid);
      if (t && t.alive) {
        targetTurret = t;
        break;
      }
    }

    if (targetTurret) {
      const rawPath = LANE_PATHS[bot.lane];
      const path = isBlue ? rawPath : [...rawPath].reverse();
      const wp = path[Math.min(bot.waypointIdx, path.length - 1)];
      const distToWp = Math.hypot(wp.x - bot.x, wp.y - bot.y);
      if (distToWp < 52 && bot.waypointIdx < path.length - 1) {
        bot.waypointIdx += 1;
      }

      const distToTurret = Math.hypot(targetTurret.x - bot.x, targetTurret.y - bot.y);
      const hasFriendlyMinionTank = state.minions.some(
        m => m.alive && m.team === bot.team && Math.hypot(m.x - targetTurret.x, m.y - targetTurret.y) < targetTurret.dangerRadius
      );

      if (!hasFriendlyMinionTank && targetTurret.hp > 35 && distToTurret <= targetTurret.dangerRadius + 28) {
        bot.vx = 0;
        bot.vy = 0;
        return;
      }

      const goal = distToTurret < Math.max(270, bot.attackRange + 50) ? targetTurret : wp;
      const dx = goal.x - bot.x;
      const dy = goal.y - bot.y;
      bot.angle = Math.atan2(dy, dx);

      const turretStopRange = isRangedHero
        ? Math.max(targetTurret.radius + 36, bot.attackRange - 8)
        : targetTurret.radius + 36;

      if (distToTurret > turretStopRange) {
        bot.vx = Math.cos(bot.angle) * bot.speed;
        bot.vy = Math.sin(bot.angle) * bot.speed;
      } else {
        bot.vx = 0;
        bot.vy = 0;
        performBasicAttack(bot);
        if (bot.s1Cooldown <= 0) performSkill1BobaShot(bot);
      }
    }
  }

  // --------------------------------------------------------------------------
  // 9. MAIN UPDATE LOOP
  // --------------------------------------------------------------------------
  function update(dt) {
    if (appMode === 'lobby') {
      lobbyState.time += dt;
      return;
    }

    if (!state || settingsOpen || shopOpen) return;

    if (state.announcer.timer > 0) {
      state.announcer.timer = Math.max(0, state.announcer.timer - dt);
    }

    if (state.camera.shake > 0) {
      state.camera.shake = Math.max(0, state.camera.shake - dt * 28);
    }

    if (state.gameOver) {
      updateParticlesAndTexts(dt);
      return;
    }

    state.time += dt;

    state.waveTimer -= dt;
    if (state.waveTimer <= 0) {
      state.waveTimer = WAVE_INTERVAL;
      spawnMinionWave();
    }

    updateMinions(dt);
    updateNeutrals(dt);

    const player = state.heroes[0];
    for (const hero of state.heroes) {
      if (hero.hitFlash > 0) hero.hitFlash = Math.max(0, hero.hitFlash - dt);
      if (hero.atkCooldown > 0) hero.atkCooldown = Math.max(0, hero.atkCooldown - dt);
      if (hero.atkAnim > 0) hero.atkAnim = Math.max(0, hero.atkAnim - dt);
      if (hero.s1Cooldown > 0) hero.s1Cooldown = Math.max(0, hero.s1Cooldown - dt);
      if (hero.s2Cooldown > 0) hero.s2Cooldown = Math.max(0, hero.s2Cooldown - dt);
      if (hero.ultCooldown > 0) hero.ultCooldown = Math.max(0, hero.ultCooldown - dt);
      if (hero.ultActiveTimer > 0) {
        hero.ultActiveTimer = Math.max(0, hero.ultActiveTimer - dt);
        if (hero.ultActiveTimer === 0) hero.shield = 0;
      }
      if (hero.stunTimer > 0) hero.stunTimer = Math.max(0, hero.stunTimer - dt);
      if (hero.revealTimer > 0) hero.revealTimer = Math.max(0, hero.revealTimer - dt);
      if (hero.slowTimer > 0) hero.slowTimer = Math.max(0, hero.slowTimer - dt);
      if (hero.sugarRushTimer > 0) hero.sugarRushTimer = Math.max(0, hero.sugarRushTimer - dt);
      if (hero.redBuffTimer > 0) hero.redBuffTimer = Math.max(0, hero.redBuffTimer - dt);
      if (hero.blueBuffTimer > 0) {
        hero.blueBuffTimer = Math.max(0, hero.blueBuffTimer - dt);
        if (hero.blueBuffTimer === 0) recalcHeroStats(hero);
      }
      if (hero.regenHpCooldown > 0) hero.regenHpCooldown = Math.max(0, hero.regenHpCooldown - dt);
      if (hero.regenHpTimer > 0) {
        hero.regenHpTimer = Math.max(0, hero.regenHpTimer - dt);
        if (hero.alive && hero.hp < hero.maxHp) {
          const healPerSec = Math.max(14, hero.maxHp * 0.085);
          hero.hp = Math.min(hero.maxHp, hero.hp + healPerSec * dt);
          if (Math.random() < 0.28) {
            spawnParticles(hero.x, hero.y, '#69f0ae', 1, 36, 2.8);
          }
        }
      }

      hero.passiveGoldAcc += GOLD_CONFIG.passivePerSec * dt;
      if (hero.passiveGoldAcc >= 1) {
        const wholeGold = Math.floor(hero.passiveGoldAcc);
        hero.gold += wholeGold;
        hero.passiveGoldAcc -= wholeGold;
      }
      if (hero.alive) {
        grantXp(hero, LEVEL_CONFIG.passiveXpPerSec * dt);
      }

      if (!hero.alive) {
        if (!hero.isPlayer) {
          updateBotAI(hero, dt);
        }
        hero.respawnTimer -= dt;
        if (hero.respawnTimer <= 0) {
          hero.alive = true;
          hero.hp = hero.maxHp;
          hero.x = hero.spawnX;
          hero.y = hero.spawnY;
          hero.waypointIdx = 1;
          hero.isRecalling = false;
          hero.isRetreating = false;
          spawnParticles(hero.x, hero.y, hero.ringColor, 14, 100, 4);
        }
        continue;
      }

      if (hero.hpRegen > 0 && hero.hp < hero.maxHp) {
        hero.hp = Math.min(hero.maxHp, hero.hp + hero.hpRegen * dt);
      }

      const ownBaseX = hero.team === 'blue' ? -ARENA.baseOffsetX : ARENA.baseOffsetX;
      if (Math.hypot(hero.x - ownBaseX, hero.y) < 110 && hero.hp < hero.maxHp) {
        hero.hp = Math.min(hero.maxHp, hero.hp + 34 * dt);
        if (Math.random() < 0.25) {
          spawnParticles(hero.x, hero.y, '#69f0ae', 1, 30, 3);
        }
      }

      const enemyBaseX = hero.team === 'blue' ? ARENA.baseOffsetX : -ARENA.baseOffsetX;
      const distEnemyBase = Math.hypot(hero.x - enemyBaseX, hero.y);
      if (distEnemyBase < 118) {
        hero.fountainLaserCd = Math.max(0, (hero.fountainLaserCd || 0) - dt);
        if (hero.fountainLaserCd <= 0) {
          hero.fountainLaserCd = 0.42;
          const laserDmg = 52 + (hero.level || 1) * 9;
          hero.hp = Math.max(0, hero.hp - laserDmg);
          hero.hitFlash = 0.16;
          spawnParticles(hero.x, hero.y, hero.team === 'blue' ? '#ff5252' : '#40c4ff', 10, 110, 4);
          spawnFloatingText(hero.x, hero.y - 28, `FOUNTAIN -${laserDmg}!`, '#ff5252', 13.5);
          if (hero.hp <= 0) {
            handleHeroDeath(hero, { name: 'BASE FOUNTAIN', team: hero.team === 'blue' ? 'red' : 'blue', isHero: false, isFountain: true });
            continue;
          }
        }
      } else {
        hero.fountainLaserCd = 0;
      }

      const speedMult = (hero.slowTimer > 0 ? 0.72 : 1.0) + (hero.sugarRushTimer > 0 ? 0.16 : 0);
      const effectiveSpeed = hero.speed * speedMult;

      if (hero.isPlayer) {
        let ix = touchState.joyVecX;
        let iy = touchState.joyVecY;
        if (keys['w'] || keys['arrowup']) iy -= 1;
        if (keys['s'] || keys['arrowdown']) iy += 1;
        if (keys['a'] || keys['arrowleft']) ix -= 1;
        if (keys['d'] || keys['arrowright']) ix += 1;

        const mag = Math.hypot(ix, iy);
        if (mag > 0.05) {
          if (hero.isRecalling) {
            cancelPlayerRecall(hero, true);
          }
          const norm = Math.min(1, mag);
          const nx = (ix / mag) * norm;
          const ny = (iy / mag) * norm;
          hero.vx = nx * effectiveSpeed;
          hero.vy = ny * effectiveSpeed;
          if (!skillAimState.active) {
            hero.angle = Math.atan2(ny, nx);
          }
        } else {
          hero.vx = 0;
          hero.vy = 0;
        }

        if (hero.isRecalling) {
          if (hero.stunTimer > 0) {
            cancelPlayerRecall(hero, true);
          } else {
            hero.recallTimer -= dt;
            if (Math.random() < 0.45) {
              spawnParticles(hero.x, hero.y, '#4fc3f7', 1, 45, 3);
            }
            if (hero.recallTimer <= 0) {
              completePlayerRecall(hero);
            }
          }
        }
      } else {
        updateBotAI(hero, dt);
        hero.vx *= speedMult;
        hero.vy *= speedMult;
      }

      if (hero.dashTimer > 0) {
        hero.dashTimer -= dt;
        const dashSpeed = 640;
        hero.x += hero.dashDirX * dashSpeed * dt;
        hero.y += hero.dashDirY * dashSpeed * dt;
        if (Math.random() < 0.7) {
          spawnParticles(hero.x, hero.y, '#fff9c4', 1, 28, 4);
        }
        // Dash tembus tembok pembatas
        const clamped = clampToArena(hero.x, hero.y, hero.radius + 4);
        hero.x = clamped.x;
        hero.y = clamped.y;

        // Jika dash berakhir tepat di dalam tembok, dorong keluar ke sisi terdekat
        if (hero.dashTimer <= 0) {
          const exitWall = resolveWallCollisions(hero.x, hero.y, hero.radius);
          const exitClamp = clampToArena(exitWall.x, exitWall.y, hero.radius + 4);
          hero.x = exitClamp.x;
          hero.y = exitClamp.y;
        }
      } else {
        hero.x += hero.vx * dt;
        hero.y += hero.vy * dt;
        const wallResolved = resolveWallCollisions(hero.x, hero.y, hero.radius);
        const clamped = clampToArena(wallResolved.x, wallResolved.y, hero.radius + 4);
        hero.x = clamped.x;
        hero.y = clamped.y;
      }
    }

    for (let i = 0; i < state.heroes.length; i++) {
      const a = state.heroes[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < state.heroes.length; j++) {
        const b = state.heroes[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius;
        if (dist > 0.01 && dist < minDist) {
          const push = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }

    for (const hero of state.heroes) {
      hero.inBush = false;
      hero.bushId = -1;
      if (!hero.alive) continue;
      for (const bush of state.bushes) {
        if (Math.hypot(hero.x - bush.x, hero.y - bush.y) <= bush.radius) {
          hero.inBush = true;
          hero.bushId = bush.id;
          break;
        }
      }
    }

    for (const bush of state.bushes) {
      const hasBlueInside = state.heroes.some(
        h => h.alive && h.team === 'blue' && h.inBush && h.bushId === bush.id
      );
      const targetOpacity = hasBlueInside ? 0.42 : 1.0;
      bush.opacity += (targetOpacity - bush.opacity) * Math.min(1, dt * 10);
    }

    for (const turret of state.turrets) {
      if (turret.hitFlash > 0) turret.hitFlash = Math.max(0, turret.hitFlash - dt);
      if (!turret.alive) continue;
      if (turret.fireCooldown > 0) turret.fireCooldown = Math.max(0, turret.fireCooldown - dt);
      if (turret.aggroTimer > 0) {
        turret.aggroTimer = Math.max(0, turret.aggroTimer - dt);
        if (turret.aggroTimer <= 0) turret.aggroHero = null;
      }

      let locked = null;

      if (turret.aggroHero && turret.aggroHero.alive) {
        const d = Math.hypot(turret.aggroHero.x - turret.x, turret.aggroHero.y - turret.y);
        if (d <= turret.dangerRadius) {
          locked = turret.aggroHero;
        } else {
          turret.aggroHero = null;
          turret.aggroTimer = 0;
        }
      }

      const hasEnemyMinionInRange = state.minions.some(
        m => m.alive && m.team !== turret.team && Math.hypot(m.x - turret.x, m.y - turret.y) <= turret.dangerRadius
      );

      if (!locked && !hasEnemyMinionInRange) {
        let bestHeroDist = turret.dangerRadius;
        for (const h of state.heroes) {
          if (!h.alive || h.team === turret.team) continue;
          const d = Math.hypot(h.x - turret.x, h.y - turret.y);
          if (d <= bestHeroDist) {
            bestHeroDist = d;
            locked = h;
          }
        }
      }

      if (!locked) {
        let bestMinionDist = turret.dangerRadius;
        for (const m of state.minions) {
          if (!m.alive || m.team === turret.team) continue;
          const d = Math.hypot(m.x - turret.x, m.y - turret.y);
          if (d <= bestMinionDist) {
            bestMinionDist = d;
            locked = m;
          }
        }
      }

      if (!locked) {
        let bestHeroDist = turret.dangerRadius;
        for (const h of state.heroes) {
          if (!h.alive || h.team === turret.team) continue;
          const d = Math.hypot(h.x - turret.x, h.y - turret.y);
          if (d <= bestHeroDist) {
            bestHeroDist = d;
            locked = h;
          }
        }
      }

      if (!locked || !locked.alive || locked !== turret.rampTarget) {
        turret.rampTarget = locked && locked.alive ? locked : null;
        turret.rampStacks = 0;
      }

      turret.target = locked;

      if (locked && turret.fireCooldown <= 0) {
        turret.fireCooldown = 0.88;
        const isHeroTarget = Boolean(locked.isHero || locked.isPlayer !== undefined);
        const stacks = isHeroTarget ? Math.min(4, turret.rampStacks || 0) : 0;
        const baseTurretDmg = turret.tier === 3 ? 34 : 26;
        const shotDamage = isHeroTarget
          ? Math.round(baseTurretDmg * (1 + stacks * 0.42))
          : baseTurretDmg;

        if (isHeroTarget) {
          turret.rampStacks = Math.min(4, (turret.rampStacks || 0) + 1);
          if (stacks >= 1) {
            spawnFloatingText(
              locked.x,
              locked.y - 42,
              stacks >= 4 ? 'TURRET MAX!' : `TURRET x${stacks + 1}`,
              '#ff6e40',
              11.5
            );
          }
        }

        const ang = Math.atan2(locked.y - turret.y, locked.x - turret.x);
        const spd = 485;
        state.projectiles.push({
          kind: 'turret_shot',
          team: turret.team,
          owner: { isTurretShot: true, team: turret.team, name: 'TURRET' },
          targetEntity: locked,
          x: turret.x,
          y: turret.y - 10,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          radius: 6.5,
          damage: shotDamage,
          life: 1.5
        });
        if (player && Math.hypot(turret.x - player.x, turret.y - player.y) < 560) {
          sfx.turretShot(turret.team === 'red');
        }
      }
    }

    function triggerProjectileExplosion(p, directTarget = null, directType = null) {
      const isShot = p.kind === 'boba_shot' || p.kind === 'basic_shot';
      if (!isShot) {
        if (directType === 'hero' && directTarget) {
          applyDamageToHero(directTarget, p.damage, p.owner, Boolean(p.isCrit), Boolean(p.chilled));
        } else if (directType === 'minion' && directTarget) {
          applyDamageToMinion(directTarget, p.damage, p.owner);
        } else if (directType === 'turret' && directTarget) {
          applyDamageToTurret(directTarget, p.damage, p.owner);
        }
        return;
      }

      const blastRadius = p.kind === 'boba_shot' ? 68 : 48;
      const blastColor = p.chilled
        ? '#80deea'
        : (p.kind === 'boba_shot' ? '#ffd54f' : (p.subRole === 'archer' ? '#aed581' : '#ffb74d'));

      if (Array.isArray(state.ultZones)) {
        state.ultZones.push({
          x: p.x,
          y: p.y,
          radius: blastRadius,
          team: p.team,
          color: blastColor,
          life: 0.24,
          maxLife: 0.24
        });
      }
      spawnParticles(p.x, p.y, blastColor, p.kind === 'boba_shot' ? 14 : 9, 115, p.kind === 'boba_shot' ? 4.2 : 3.2);
      if (p.owner && p.owner.isPlayer) {
        sfx.bobaPop();
      }

      const splashScale = directTarget ? 0.65 : 0.85;

      for (const h of state.heroes) {
        if (!h.alive || h.team === p.team) continue;
        if (Math.hypot(h.x - p.x, h.y - p.y) <= blastRadius + h.radius) {
          const isDirect = directType === 'hero' && directTarget === h;
          const dmg = isDirect ? p.damage : Math.max(4, Math.round(p.damage * splashScale));
          applyDamageToHero(h, dmg, p.owner, isDirect && Boolean(p.isCrit), Boolean(p.chilled));
        }
      }

      for (const m of state.minions) {
        if (!m.alive || m.team === p.team) continue;
        if (Math.hypot(m.x - p.x, m.y - p.y) <= blastRadius + m.radius) {
          const isDirect = directType === 'minion' && directTarget === m;
          const minionBonus = p.kind === 'basic_shot' ? 3 : 0;
          const dmg = isDirect
            ? (p.damage + minionBonus)
            : Math.max(3, Math.round((p.damage + minionBonus) * splashScale));
          applyDamageToMinion(m, dmg, p.owner);
        }
      }

      for (const t of state.turrets) {
        if (!t.alive || t.team === p.team) continue;
        if (Math.hypot(t.x - p.x, t.y - p.y) <= blastRadius + t.radius) {
          const isDirect = directType === 'turret' && directTarget === t;
          const baseT = isDirect ? p.damage : Math.max(3, Math.round(p.damage * splashScale));
          const turretDmg = Math.round(baseT * (1 + (p.turretBonus || 0)));
          applyDamageToTurret(t, turretDmg, p.owner);
        }
      }

      if (Array.isArray(state.neutrals)) {
        for (const nm of state.neutrals) {
          if (!nm.alive) continue;
          if (Math.hypot(nm.x - p.x, nm.y - p.y) <= blastRadius + nm.radius) {
            const isDirect = directType === 'neutral' && directTarget === nm;
            const jungleBonus = p.kind === 'basic_shot' ? 4 : 0;
            const dmg = isDirect
              ? (p.damage + jungleBonus)
              : Math.max(4, Math.round((p.damage + jungleBonus) * splashScale));
            applyDamageToNeutral(nm, dmg, p.owner);
          }
        }
      }
    }

    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const p = state.projectiles[i];
      p.life -= dt;

      if (p.kind === 'turret_shot' && p.targetEntity && p.targetEntity.alive) {
        const ang = Math.atan2(p.targetEntity.y - p.y, p.targetEntity.x - p.x);
        const spd = 430;
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.life <= 0) {
        triggerProjectileExplosion(p, null, null);
        state.projectiles.splice(i, 1);
        continue;
      }

      let hit = false;

      // Peluru hero ranged (basic_shot) & skill shot (boba_shot) menembus tembok
      if (p.kind !== 'turret_shot' && p.kind !== 'basic_shot' && p.kind !== 'boba_shot') {
        for (const w of MAP_WALLS) {
          const cp = closestPointOnSegment(p.x, p.y, w.x1, w.y1, w.x2, w.y2);
          if (Math.hypot(p.x - cp.x, p.y - cp.y) <= w.r + p.radius * 0.65) {
            spawnParticles(p.x, p.y, '#d7ccc8', 4, 55, 2.5);
            hit = true;
            break;
          }
        }
      }

      if (!hit) {
        for (const h of state.heroes) {
          if (!h.alive || h.team === p.team) continue;
          if (p.kind === 'turret_shot' && p.targetEntity && h !== p.targetEntity) continue;
          if (Math.hypot(h.x - p.x, h.y - p.y) <= h.radius + p.radius) {
            triggerProjectileExplosion(p, h, 'hero');
            hit = true;
            break;
          }
        }
      }

      if (!hit) {
        for (const m of state.minions) {
          if (!m.alive || m.team === p.team) continue;
          if (p.kind === 'turret_shot' && p.targetEntity && m !== p.targetEntity) continue;
          if (Math.hypot(m.x - p.x, m.y - p.y) <= m.radius + p.radius) {
            triggerProjectileExplosion(p, m, 'minion');
            hit = true;
            break;
          }
        }
      }

      if (!hit && (p.kind === 'boba_shot' || p.kind === 'basic_shot' || p.kind === 'minion_shot')) {
        for (const t of state.turrets) {
          if (!t.alive || t.team === p.team) continue;
          if (Math.hypot(t.x - p.x, t.y - p.y) <= t.radius + p.radius) {
            triggerProjectileExplosion(p, t, 'turret');
            hit = true;
            break;
          }
        }
      }

      if (!hit && Array.isArray(state.neutrals) && (p.kind === 'boba_shot' || p.kind === 'basic_shot')) {
        for (const nm of state.neutrals) {
          if (!nm.alive) continue;
          if (Math.hypot(nm.x - p.x, nm.y - p.y) <= nm.radius + p.radius) {
            triggerProjectileExplosion(p, nm, 'neutral');
            hit = true;
            break;
          }
        }
      }

      if (hit) {
        state.projectiles.splice(i, 1);
      }
    }

    updateParticlesAndTexts(dt);

    const targetZoom = state.camera.wideZoom ? 0.60 : 0.86;
    state.camera.zoom += (targetZoom - state.camera.zoom) * Math.min(1, dt * 6);
    if (player) {
      state.camera.x += (player.x - state.camera.x) * Math.min(1, dt * 7.5);
      state.camera.y += (player.y - state.camera.y) * Math.min(1, dt * 7.5);
    }
  }

  function updateParticlesAndTexts(dt) {
    if (Array.isArray(state.ultZones)) {
      for (let i = state.ultZones.length - 1; i >= 0; i--) {
        state.ultZones[i].life -= dt;
        if (state.ultZones[i].life <= 0) state.ultZones.splice(i, 1);
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }
  }

  // --------------------------------------------------------------------------
  // 10. RENDERING ENGINE (Vector Icons + Lobby + Shop + Settings + Arena + Aim)
  // --------------------------------------------------------------------------
  function drawOutlinedText(text, x, y, fillColor, strokeColor = 'rgba(0, 0, 0, 0.85)', lineWidth = 2.5) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = strokeColor;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fillColor;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
    } else {
      const rad = Math.min(r, w / 2, h / 2);
      ctx.moveTo(x + rad, y);
      ctx.lineTo(x + w - rad, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h - rad);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      ctx.lineTo(x + rad, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
      ctx.closePath();
    }
  }

  function drawGoldCoinIcon(cx, cy, r) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#ffb300';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#fff59d';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.strokeStyle = '#8d5524';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }

  function drawItemIcon(itemId, cx, cy, r) {
    ctx.save();
    ctx.translate(cx, cy);

    if (itemId === 'tapioca_pearl') {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = '#3e200d';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#ffb74d';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.3, r * 0.26, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe0b2';
      ctx.fill();
    } else if (itemId === 'ice_cube') {
      const s = r * 1.45;
      drawRoundedRect(-s / 2, -s / 2, s, s, 4);
      ctx.fillStyle = '#29b6f6';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#e1f5fe';
      ctx.stroke();
      drawRoundedRect(-s * 0.28, -s * 0.28, s * 0.56, s * 0.56, 2);
      ctx.fillStyle = '#b3e5fc';
      ctx.fill();
    } else if (itemId === 'cheese_foam') {
      ctx.beginPath();
      ctx.arc(-r * 0.35, 0, r * 0.55, 0, Math.PI * 2);
      ctx.arc(r * 0.35, 0, r * 0.55, 0, Math.PI * 2);
      ctx.arc(0, -r * 0.28, r * 0.65, 0, Math.PI * 2);
      ctx.fillStyle = '#fff59d';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#fbc02d';
      ctx.stroke();
    } else if (itemId === 'wide_straw') {
      ctx.rotate(-0.65);
      drawRoundedRect(-r * 0.9, -r * 0.26, r * 1.8, r * 0.52, 3);
      ctx.fillStyle = '#66bb6a';
      ctx.fill();
      ctx.fillStyle = '#e8f5e9';
      ctx.fillRect(-r * 0.25, -r * 0.26, r * 0.35, r * 0.52);
    } else if (itemId === 'brown_sugar_blast') {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = '#e65100';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#ffd54f';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
      ctx.fillStyle = '#3e1f09';
      ctx.fill();
      ctx.fillStyle = '#fff59d';
      ctx.beginPath();
      ctx.arc(-r * 0.25, -r * 0.25, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (itemId === 'dragon_cannon') {
      ctx.beginPath();
      ctx.arc(-r * 0.22, 0, r * 0.72, 0, Math.PI * 2);
      ctx.fillStyle = '#ff7043';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.26, 0, r * 0.68, 0, Math.PI * 2);
      ctx.fillStyle = '#29b6f6';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = '#fff59d';
      ctx.fill();
    } else if (itemId === 'matcha_frost_orb') {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = '#0288d1';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#b3e5fc';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.fillStyle = '#7cb342';
      ctx.fill();
    } else if (itemId === 'taro_milk_shield') {
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.85, -r * 0.52);
      ctx.lineTo(r * 0.68, r * 0.48);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.68, r * 0.48);
      ctx.lineTo(-r * 0.85, -r * 0.52);
      ctx.closePath();
      ctx.fillStyle = '#8e24aa';
      ctx.fill();
      ctx.lineWidth = 1.7;
      ctx.strokeStyle = '#f3e5f5';
      ctx.stroke();
    } else if (itemId === 'aloe_regenerator') {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = '#2e7d32';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#a5d6a7';
      ctx.stroke();
      ctx.fillStyle = '#e8f5e9';
      ctx.fillRect(-r * 0.16, -r * 0.52, r * 0.32, r * 1.04);
      ctx.fillRect(-r * 0.52, -r * 0.16, r * 1.04, r * 0.32);
    } else if (itemId === 'rocket_straw') {
      ctx.rotate(-0.65);
      drawRoundedRect(-r * 0.95, -r * 0.28, r * 1.9, r * 0.56, 3);
      ctx.fillStyle = '#9ccc65';
      ctx.fill();
      ctx.fillStyle = '#ff7043';
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, -r * 0.28);
      ctx.lineTo(-r * 1.25, -r * 0.55);
      ctx.lineTo(-r * 0.55, -r * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, r * 0.28);
      ctx.lineTo(-r * 1.25, r * 0.55);
      ctx.lineTo(-r * 0.55, r * 0.28);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd54f';
      ctx.fill();
    }

    ctx.restore();
  }

  function drawGearIcon(cx, cy, outerR, innerR, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    const teeth = 8;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const r = i % 2 === 0 ? outerR : outerR * 0.74;
      const a = (i * Math.PI) / teeth;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, innerR, 0, Math.PI * 2);
    ctx.fillStyle = '#1c0f08';
    ctx.fill();
    ctx.restore();
  }

  function drawSettingsButton() {
    const rect = uiLayout.settingsBtn;
    ctx.save();
    drawRoundedRect(rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fillStyle = settingsOpen ? 'rgba(255, 213, 79, 0.28)' : 'rgba(20, 12, 6, 0.62)';
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = settingsOpen ? '#ffd54f' : 'rgba(255, 255, 255, 0.36)';
    ctx.stroke();

    drawGearIcon(rect.x + rect.w / 2, rect.y + rect.h / 2, 8.5, 3.3, '#ffd54f');
    ctx.restore();
  }

  function renderSettingsModal() {
    if (!settingsOpen) return;
    updateSettingsModalLayout();

    const w = logicalW;
    const h = logicalH;
    const modal = uiLayout.settingsModal;
    const card = modal.card;

    ctx.save();
    ctx.fillStyle = 'rgba(12, 6, 3, 0.74)';
    ctx.fillRect(0, 0, w, h);

    drawRoundedRect(card.x, card.y, card.w, card.h, 18);
    ctx.fillStyle = 'rgba(34, 19, 10, 0.96)';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#ffd54f';
    ctx.stroke();

    drawGearIcon(card.x + 24, card.y + 24, 8.5, 3.4, '#ffd54f');
    ctx.font = `900 15px ${UI_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd54f';
    ctx.fillText('PENGATURAN', card.x + 40, card.y + 29);

    const cb = modal.closeBtn;
    drawRoundedRect(cb.x, cb.y, cb.w, cb.h, 8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fill();
    ctx.font = `800 13px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('✕', cb.x + cb.w / 2, cb.y + 19);

    for (const item of modal.items) {
      drawRoundedRect(item.x, item.y, item.w, item.h, 10);
      if (item.type === 'danger') {
        ctx.fillStyle = 'rgba(211, 47, 47, 0.24)';
        ctx.strokeStyle = 'rgba(255, 112, 67, 0.55)';
      } else if (item.type === 'action') {
        ctx.fillStyle = 'rgba(2, 136, 209, 0.22)';
        ctx.strokeStyle = 'rgba(79, 195, 247, 0.45)';
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      }
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = `700 11.5px ${UI_FONT}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = item.type === 'danger' ? '#ffab91' : '#ffffff';
      ctx.fillText(item.label, item.x + 12, item.y + item.h / 2 + 4);

      const pillW = 86;
      const pillH = 24;
      const pillX = item.x + item.w - pillW - 8;
      const pillY = item.y + (item.h - pillH) / 2;
      drawRoundedRect(pillX, pillY, pillW, pillH, 7);

      if (item.type === 'danger') {
        ctx.fillStyle = '#d32f2f';
      } else if (item.type === 'action') {
        ctx.fillStyle = '#0288d1';
      } else {
        ctx.fillStyle = item.active ? '#059669' : 'rgba(255, 255, 255, 0.16)';
      }
      ctx.fill();

      ctx.font = `800 10px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(item.value, pillX + pillW / 2, pillY + 15.5);
    }

    const db = modal.doneBtn;
    drawRoundedRect(db.x, db.y, db.w, db.h, 11);
    ctx.fillStyle = '#ffd54f';
    ctx.fill();
    ctx.font = `900 11.5px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#261206';
    ctx.fillText(appMode === 'playing' ? 'LANJUTKAN' : 'TUTUP', db.x + db.w / 2, db.y + 21.5);

    ctx.restore();
  }

  function renderShopModal() {
    if (!shopOpen || !state) return;
    updateShopModalLayout();

    const w = logicalW;
    const h = logicalH;
    const sm = uiLayout.shopModal;
    const card = sm.card;
    const player = state.heroes[0];
    if (!player) return;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 5, 2, 0.76)';
    ctx.fillRect(0, 0, w, h);

    drawRoundedRect(card.x, card.y, card.w, card.h, 18);
    ctx.fillStyle = 'rgba(30, 16, 8, 0.97)';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#ffd54f';
    ctx.stroke();

    drawGoldCoinIcon(card.x + 24, card.y + 24, 9);
    ctx.font = `900 14px ${UI_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd54f';
    ctx.fillText(`TOKO ITEM  •  ${Math.floor(player.gold)} G`, card.x + 39, card.y + 29);

    for (const pb of sm.presetBtns) {
      const isAct = player.buildPreset === pb.id;
      drawRoundedRect(pb.x, pb.y, pb.w, pb.h, 7);
      ctx.fillStyle = isAct ? 'rgba(255, 213, 79, 0.28)' : 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = isAct ? '#ffd54f' : 'rgba(255, 255, 255, 0.2)';
      ctx.stroke();
      ctx.font = `800 9.5px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = isAct ? '#ffd54f' : '#d7ccc8';
      ctx.fillText(pb.label, pb.x + pb.w / 2, pb.y + 15.5);
    }

    const cb = sm.closeBtn;
    drawRoundedRect(cb.x, cb.y, cb.w, cb.h, 8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fill();
    ctx.font = `800 13px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('✕', cb.x + cb.w / 2, cb.y + 19);

    const bodyTop = card.y + 46;
    const bodyH = card.h - 56;
    const leftW = Math.round(card.w * 0.36);
    const leftX = card.x + 12;

    drawRoundedRect(leftX, bodyTop, leftW, bodyH, 12);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.stroke();

    ctx.font = `800 10px ${UI_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff59d';
    ctx.fillText(`LV.${player.level || 1} • ${player.roleLabel}`, leftX + 10, bodyTop + 15);

    const statRows = [
      { k: 'Basic ATK', v: `${player.baseAtk + player.bonusAtk}`, c: '#ffb74d' },
      { k: 'Jarak Serang', v: `${player.attackRange} px`, c: '#aed581' },
      { k: 'Skill DMG', v: `${28 + player.bonusSkillDmg}`, c: '#4fc3f7' },
      { k: 'Max HP', v: `${Math.round(player.maxHp)} (+${player.hpRegen}/s)`, c: '#81c784' },
      { k: 'Speed / CDR', v: `${Math.round(player.speed)} / ${Math.round(player.cdr * 100)}%`, c: '#e0d6cc' }
    ];
    statRows.forEach((sr, idx) => {
      const sy = bodyTop + 30 + idx * 16;
      ctx.font = `600 9.5px ${UI_FONT}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#bcaaa4';
      ctx.fillText(sr.k, leftX + 10, sy);
      ctx.font = `800 9.5px ${UI_FONT}`;
      ctx.textAlign = 'right';
      ctx.fillStyle = sr.c;
      ctx.fillText(sr.v, leftX + leftW - 10, sy);
    });

    ctx.font = `800 10px ${UI_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff59d';
    ctx.fillText(`SLOT ITEM (${player.items.length}/6)`, leftX + 10, sm.equippedSlots[0].y - 6);

    for (const slot of sm.equippedSlots) {
      const ownedId = player.items[slot.idx];
      const isSelectedSlot = shopSelectedSlotIdx === slot.idx && Boolean(ownedId);
      drawRoundedRect(slot.x, slot.y, slot.w, slot.h, 9);
      ctx.fillStyle = isSelectedSlot
        ? 'rgba(255, 213, 79, 0.22)'
        : (ownedId ? 'rgba(255, 255, 255, 0.09)' : 'rgba(0, 0, 0, 0.32)');
      ctx.fill();
      ctx.lineWidth = isSelectedSlot ? 1.6 : 1;
      ctx.strokeStyle = isSelectedSlot
        ? '#ffd54f'
        : (ownedId ? 'rgba(255, 255, 255, 0.25)' : 'rgba(255, 255, 255, 0.1)');
      ctx.stroke();

      if (ownedId) {
        const it = ITEM_MAP[ownedId];
        drawItemIcon(ownedId, slot.x + slot.w / 2, slot.y + slot.h * 0.4, 9);
        ctx.font = `700 8px ${UI_FONT}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(it.shortName, slot.x + slot.w / 2, slot.y + slot.h - 4);
      } else {
        ctx.font = `700 9px ${UI_FONT}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.fillText(`${slot.idx + 1}`, slot.x + slot.w / 2, slot.y + slot.h / 2 + 3);
      }
    }

    const sb = sm.sellBtn;
    const hasSellTarget = shopSelectedSlotIdx >= 0 && shopSelectedSlotIdx < player.items.length;
    drawRoundedRect(sb.x, sb.y, sb.w, sb.h, 8);
    if (hasSellTarget) {
      const sellItem = ITEM_MAP[player.items[shopSelectedSlotIdx]];
      const refund = Math.round(sellItem.cost * GOLD_CONFIG.sellRefundRatio);
      ctx.fillStyle = '#c62828';
      ctx.fill();
      ctx.font = `800 10px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`JUAL ${sellItem.shortName.toUpperCase()} (+${refund}G)`, sb.x + sb.w / 2, sb.y + sb.h / 2 + 3.5);
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fill();
      ctx.font = `600 9.5px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.fillText('Ketuk slot item terpasang untuk menjual', sb.x + sb.w / 2, sb.y + sb.h / 2 + 3.5);
    }

    for (const tab of sm.catTabs) {
      const active = shopCategory === tab.id;
      drawRoundedRect(tab.x, tab.y, tab.w, tab.h, 8);
      ctx.fillStyle = active ? '#0288d1' : 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.font = `800 10px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(tab.label, tab.x + tab.w / 2, tab.y + 15.5);
    }

    for (const ic of sm.itemCards) {
      const it = ITEM_MAP[ic.itemId];
      const check = canPurchaseItem(player, it.id);
      const isSelected = shopSelectedItemId === it.id;

      drawRoundedRect(ic.x, ic.y, ic.w, ic.h, 10);
      ctx.fillStyle = isSelected
        ? 'rgba(255, 213, 79, 0.2)'
        : (check.ok ? 'rgba(5, 150, 105, 0.16)' : 'rgba(255, 255, 255, 0.06)');
      ctx.fill();
      ctx.lineWidth = isSelected ? 1.8 : 1;
      ctx.strokeStyle = isSelected
        ? '#ffd54f'
        : (check.ok ? 'rgba(52, 211, 153, 0.55)' : 'rgba(255, 255, 255, 0.16)');
      ctx.stroke();

      const iconR = Math.min(11, Math.round(ic.h * 0.27));
      const iconX = ic.x + iconR + 10;
      const iconY = ic.y + ic.h / 2;
      drawItemIcon(it.id, iconX, iconY, iconR);

      const textX = iconX + iconR + 9;
      ctx.font = `800 10px ${UI_FONT}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(it.shortName.toUpperCase(), textX, ic.y + ic.h * 0.42);

      ctx.font = `600 8.5px ${UI_FONT}`;
      ctx.fillStyle = '#d7ccc8';
      ctx.fillText(it.statLine, textX, ic.y + ic.h * 0.74);

      ctx.font = `800 9.5px ${UI_FONT}`;
      ctx.textAlign = 'right';
      if (check.reason === 'DIMILIKI') {
        ctx.fillStyle = '#81d4fa';
        ctx.fillText('OWNED', ic.x + ic.w - 8, ic.y + ic.h * 0.42);
      } else {
        ctx.fillStyle = check.ok ? '#6ee7b7' : '#ffd54f';
        ctx.fillText(`${check.cost}G`, ic.x + ic.w - 8, ic.y + ic.h * 0.42);
        if (check.isUpgrade) {
          ctx.font = `700 7.5px ${UI_FONT}`;
          ctx.fillStyle = '#fff59d';
          ctx.fillText('UPGRADE', ic.x + ic.w - 8, ic.y + ic.h * 0.74);
        }
      }
    }

    const selItem = ITEM_MAP[shopSelectedItemId] || ITEM_CATALOG[0];
    const selCheck = canPurchaseItem(player, selItem.id);
    const rightX = sm.catTabs[0].x;
    const detailY = sm.buyBtn.y;

    ctx.font = `800 10.5px ${UI_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = selItem.accent;
    ctx.fillText(`${selItem.name} (Tier ${selItem.tier})`, rightX, detailY + 13);

    ctx.font = `600 9.5px ${UI_FONT}`;
    ctx.fillStyle = '#e0d6cc';
    ctx.fillText(selItem.passiveDesc, rightX, detailY + 28);

    const buyBtn = sm.buyBtn;
    drawRoundedRect(buyBtn.x, buyBtn.y, buyBtn.w, buyBtn.h, 10);
    ctx.fillStyle = selCheck.ok ? '#059669' : 'rgba(255, 255, 255, 0.14)';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = selCheck.ok ? '#6ee7b7' : 'rgba(255, 255, 255, 0.25)';
    ctx.stroke();

    ctx.font = `900 10.5px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = selCheck.ok ? '#ffffff' : '#bcaaa4';
    const buyLabel = selCheck.ok
      ? `${selCheck.reason} • ${selCheck.cost}G`
      : (selCheck.reason === 'DIMILIKI' ? 'SUDAH DIMILIKI' : `${selCheck.reason} (${selCheck.cost}G)`);
    ctx.fillText(buyLabel, buyBtn.x + buyBtn.w / 2, buyBtn.y + buyBtn.h / 2 + 4);

    ctx.restore();
  }

  function drawFlatBobaCharacter(cx, cy, radius, fillPrimary, fillSecondary, ringColor, angle = -0.25, showSplash = false) {
    ctx.save();
    ctx.translate(cx, cy);

    if (showSplash) {
      ctx.beginPath();
      ctx.arc(0, 0, radius + 16, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(223, 204, 99, 0.14)';
      ctx.fill();

      ctx.fillStyle = '#dfcc63';
      const droplets = [
        { x: -radius - 14, y: -radius * 0.55, r: 5 },
        { x: radius + 15, y: -radius * 0.35, r: 4.5 },
        { x: -radius - 10, y: radius * 0.65, r: 4 },
        { x: radius + 12, y: radius * 0.6, r: 5.5 }
      ];
      for (const d of droplets) {
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius + 4, 0, Math.PI * 2);
    ctx.fillStyle = ringColor;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = fillPrimary;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.68, 0, Math.PI * 2);
    ctx.fillStyle = fillSecondary;
    ctx.fill();

    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = '#fffde7';
    ctx.fillRect(radius * 0.2, -radius * 0.17, radius + 10, radius * 0.34);

    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(radius * 0.34, -radius * 0.28, Math.max(2.2, radius * 0.11), 0, Math.PI * 2);
    ctx.arc(radius * 0.34, radius * 0.28, Math.max(2.2, radius * 0.11), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function drawFittedText(text, x, y, maxWidth, baseSize, weight = '700', color = '#ffffff', align = 'left') {
    ctx.save();
    let size = baseSize;
    ctx.font = `${weight} ${size}px ${UI_FONT}`;
    while (size > 7.5 && ctx.measureText(text).width > maxWidth) {
      size -= 0.5;
      ctx.font = `${weight} ${size}px ${UI_FONT}`;
    }
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y, maxWidth);
    ctx.restore();
  }

  function drawWrappedText(text, cx, startY, maxWidth, lineHeight, maxLines = 2) {
    const words = String(text).split(' ');
    const lines = [];
    let currentLine = '';

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(testLine).width <= maxWidth) {
        currentLine = testLine;
      } else {
        if (currentLine) lines.push(currentLine);
        currentLine = word;
      }
    }
    if (currentLine) lines.push(currentLine);

    const visibleLines = lines.slice(0, maxLines);
    if (lines.length > maxLines) {
      let last = visibleLines[maxLines - 1];
      while (last.length > 3 && ctx.measureText(`${last}...`).width > maxWidth) {
        last = last.slice(0, -1);
      }
      visibleLines[maxLines - 1] = `${last}...`;
    }

    visibleLines.forEach((line, idx) => {
      ctx.fillText(line, cx, startY + idx * lineHeight);
    });
    return visibleLines.length;
  }

  function renderLobby() {
    const w = logicalW;
    const h = logicalH;
    const t = lobbyState.time;
    const selectedHero = HERO_ROSTER[lobbyState.selectedHeroIdx];

    ctx.fillStyle = '#3b1908';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.42, 0);
    ctx.lineTo(w * 0.26, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = 'rgba(2, 136, 209, 0.13)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w * 0.74, 0);
    ctx.lineTo(w * 0.58, h);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = 'rgba(229, 57, 53, 0.13)';
    ctx.fill();
    ctx.restore();

    const pearlColors = ['#6f3e18', '#52290e', '#8d5524'];
    for (const p of lobbyState.pearls) {
      const px = p.rx * w + Math.sin(t * 0.9 + p.phase) * 14;
      const py = ((p.ry * h - t * p.speedY) % h + h) % h;
      ctx.beginPath();
      ctx.arc(px, py, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = pearlColors[p.tone];
      ctx.fill();
    }

    drawSettingsButton();

    // --- PANEL KIRI: SHOWCASE HERO ---
    const sc = uiLayout.lobbyShowcaseCard;
    const scPad = 14;
    const scInnerW = sc.w - scPad * 2;
    const scCenterX = sc.x + sc.w / 2;

    ctx.save();
    drawRoundedRect(sc.x, sc.y, sc.w, sc.h, 18);
    ctx.fillStyle = 'rgba(20, 10, 5, 0.66)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255, 213, 79, 0.45)';
    ctx.stroke();

    const pillW = Math.min(176, scInnerW);
    drawRoundedRect(scCenterX - pillW / 2, sc.y + 12, pillW, 20, 10);
    ctx.fillStyle = 'rgba(2, 136, 209, 0.35)';
    ctx.fill();
    drawFittedText(selectedHero.tag, scCenterX, sc.y + 25, pillW - 14, 9, '800', '#81d4fa', 'center');

    const bobOffset = Math.sin(t * 3.2) * 3.5;
    const heroRadius = Math.max(22, Math.min(34, Math.round(sc.h * 0.12)));
    const heroCenterY = sc.y + Math.round(sc.h * 0.31) + bobOffset;
    drawFlatBobaCharacter(
      scCenterX,
      heroCenterY,
      heroRadius,
      selectedHero.fillPrimary,
      selectedHero.fillSecondary,
      '#00b4ff',
      -0.22 + Math.sin(t * 1.8) * 0.08,
      true
    );

    const bBtn0 = uiLayout.lobbyBuildBtns[0];
    const buildHeaderY = bBtn0.y - 7;
    const nameY = sc.y + Math.round(sc.h * 0.53);

    const nameSize = Math.max(14, Math.min(18, Math.round(sc.w * 0.068)));
    ctx.font = `900 ${nameSize}px ${UI_FONT}`;
    ctx.textAlign = 'center';
    drawOutlinedText(selectedHero.name, scCenterX, nameY, '#ffd54f', 'rgba(0,0,0,0.85)', 2.4);

    // Sub-info tipe & range otomatis mengecil jika kartu sempit
    const roleInfoY = nameY + 15;
    drawFittedText(
      `TIPE: ${selectedHero.roleLabel} • RANGE: ${selectedHero.attackRange} px`,
      scCenterX,
      roleInfoY,
      scInnerW,
      9.2,
      '800',
      '#aed581',
      'center'
    );

    // Deskripsi hero otomatis di-wrap maksimal 2 baris di dalam batas kartu
    const descStartY = roleInfoY + 14;
    const availDescH = Math.max(14, buildHeaderY - 10 - descStartY);
    const maxDescLines = availDescH >= 24 ? 2 : 1;
    ctx.font = `600 9px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e0d6cc';
    drawWrappedText(selectedHero.desc, scCenterX, descStartY, scInnerW, 12, maxDescLines);

    drawFittedText('REKOMENDASI BUILD ITEM', scCenterX, buildHeaderY, scInnerW, 8.5, '800', '#ffd54f', 'center');

    for (const bBtn of uiLayout.lobbyBuildBtns) {
      const active = lobbyState.selectedBuild === bBtn.id;
      drawRoundedRect(bBtn.x, bBtn.y, bBtn.w, bBtn.h, 7);
      ctx.fillStyle = active ? 'rgba(255, 213, 79, 0.25)' : 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.lineWidth = active ? 1.4 : 1;
      ctx.strokeStyle = active ? '#ffd54f' : 'rgba(255, 255, 255, 0.2)';
      ctx.stroke();

      drawFittedText(
        bBtn.label,
        bBtn.x + bBtn.w / 2,
        bBtn.y + bBtn.h / 2 + 3,
        bBtn.w - 8,
        8.5,
        '800',
        active ? '#ffd54f' : '#ffffff',
        'center'
      );
    }
    ctx.restore();

    // --- PANEL KANAN: JUDUL, HERO CARDS, LANE & PLAY ---
    const rightX = uiLayout.lobbyPlayBtn.x;
    const rightW = uiLayout.lobbyPlayBtn.w;
    const rightCenterX = rightX + rightW / 2;

    ctx.save();
    const titleSize = Math.max(22, Math.min(32, Math.round(sc.h * 0.105)));
    ctx.font = `900 ${titleSize}px ${UI_FONT}`;
    ctx.textAlign = 'left';
    const maxTitleW = rightW - 88;
    drawOutlinedText('BOBA LEGEND', rightX, sc.y + titleSize, '#ffd54f', 'rgba(0, 0, 0, 0.9)', 3.5);

    const titleTextW = Math.min(maxTitleW, ctx.measureText('BOBA LEGEND').width);
    const badgeX = Math.min(rightX + rightW - 76, rightX + titleTextW + 12);
    const badgeY = sc.y + Math.max(4, titleSize - 22);
    drawRoundedRect(badgeX, badgeY, 76, 24, 8);
    ctx.fillStyle = '#e53935';
    ctx.fill();
    ctx.font = `900 12px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('3v3 MOBA', badgeX + 38, badgeY + 16.5);

    const activeLaneOpt = LANE_OPTIONS.find(l => l.id === lobbyState.selectedLane) || LANE_OPTIONS[0];
    drawFittedText(
      `Hero: ${selectedHero.name} (${selectedHero.roleLabel}) • Lane: ${activeLaneOpt.label} • Range: ${selectedHero.attackRange} px`,
      rightX,
      sc.y + titleSize + 17,
      rightW,
      10.5,
      '600',
      '#d7ccc8',
      'left'
    );
    ctx.restore();

    const heroCard0 = uiLayout.lobbyHeroCards[0];
    drawFittedText('1. PILIH RASA & TIPE HERO BOBA', rightX, heroCard0.y - 7, rightW, 10, '800', '#fff59d', 'left');

    uiLayout.lobbyHeroCards.forEach((card, idx) => {
      const hero = HERO_ROSTER[idx];
      const isSelected = lobbyState.selectedHeroIdx === idx;
      ctx.save();
      drawRoundedRect(card.x, card.y, card.w, card.h, 12);
      ctx.fillStyle = isSelected ? 'rgba(255, 213, 79, 0.2)' : 'rgba(20, 10, 5, 0.56)';
      ctx.fill();
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.strokeStyle = isSelected ? '#ffd54f' : 'rgba(255, 255, 255, 0.22)';
      ctx.stroke();

      const miniR = Math.min(12, Math.round(card.h * 0.21));
      const iconX = card.x + miniR + 9;
      const iconY = card.y + card.h / 2;
      drawFlatBobaCharacter(
        iconX,
        iconY,
        miniR,
        hero.fillPrimary,
        hero.fillSecondary,
        isSelected ? '#ffd54f' : '#29b6f6',
        -0.2,
        false
      );

      const textX = iconX + miniR + 8;
      const availCardTextW = Math.max(36, card.x + card.w - textX - 8);

      drawFittedText(
        hero.name,
        textX,
        card.y + card.h * 0.34,
        availCardTextW,
        9.8,
        '800',
        isSelected ? '#ffffff' : '#e0d6cc',
        'left'
      );

      drawFittedText(
        `${hero.defaultLane.toUpperCase()} • ${hero.roleLabel}`,
        textX,
        card.y + card.h * 0.59,
        availCardTextW,
        8.2,
        '700',
        isSelected ? '#ffd54f' : '#90caf9',
        'left'
      );

      drawFittedText(
        `Range: ${hero.attackRange} px`,
        textX,
        card.y + card.h * 0.82,
        availCardTextW,
        8,
        '600',
        '#aed581',
        'left'
      );
      ctx.restore();
    });

    const laneBtn0 = uiLayout.lobbyLaneBtns[0];
    drawFittedText('2. PILIH JALUR PERTEMPURAN (LANE)', rightX, laneBtn0.y - 7, rightW, 10, '800', '#fff59d', 'left');

    uiLayout.lobbyLaneBtns.forEach((btn, idx) => {
      const laneOpt = LANE_OPTIONS[idx];
      const active = lobbyState.selectedLane === laneOpt.id;
      ctx.save();
      drawRoundedRect(btn.x, btn.y, btn.w, btn.h, 10);
      ctx.fillStyle = active ? 'rgba(2, 136, 209, 0.72)' : 'rgba(20, 10, 5, 0.56)';
      ctx.fill();
      ctx.lineWidth = active ? 1.8 : 1;
      ctx.strokeStyle = active ? '#4fc3f7' : 'rgba(255, 255, 255, 0.22)';
      ctx.stroke();

      drawFittedText(
        `${laneOpt.label} (${laneOpt.sub})`,
        btn.x + btn.w / 2,
        btn.y + btn.h / 2 + 3.5,
        btn.w - 12,
        10,
        '800',
        '#ffffff',
        'center'
      );
      ctx.restore();
    });

    const pb = uiLayout.lobbyPlayBtn;
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.5);
    ctx.save();
    drawRoundedRect(pb.x, pb.y, pb.w, pb.h, 14);
    ctx.fillStyle = '#059669';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = pulse > 0.5 ? '#6ee7b7' : '#34d399';
    ctx.stroke();

    const playFontSize = Math.max(14, Math.min(18, Math.round(pb.h * 0.36)));
    ctx.font = `900 ${playFontSize}px ${UI_FONT}`;
    ctx.textAlign = 'center';
    drawOutlinedText(
      'MULAI PERTANDINGAN 3v3  ▶',
      rightCenterX,
      pb.y + pb.h / 2 + 5.5,
      '#ffffff',
      'rgba(0, 0, 0, 0.55)',
      2.2
    );
    ctx.restore();

    drawFittedText(
      'Tekan ENTER / SPACE atau ketuk MULAI PERTANDINGAN untuk masuk ke arena',
      w / 2,
      h - 12,
      w - 32,
      9.8,
      '600',
      'rgba(255, 255, 255, 0.55)',
      'center'
    );

    renderSettingsModal();
  }

  function drawCapsulePath(ctxRef, halfW, radius) {
    ctxRef.beginPath();
    ctxRef.moveTo(-halfW, -radius);
    ctxRef.lineTo(halfW, -radius);
    ctxRef.arc(halfW, 0, radius, -Math.PI / 2, Math.PI / 2);
    ctxRef.lineTo(-halfW, radius);
    ctxRef.arc(-halfW, 0, radius, Math.PI / 2, -Math.PI / 2);
    ctxRef.closePath();
  }

  function renderArena() {
    const sw = ARENA.straightHalfW;
    const r = ARENA.capRadius;

    ctx.save();
    ctx.shadowColor = 'rgba(16, 185, 129, 0.35)';
    ctx.shadowBlur = 42;
    drawCapsulePath(ctx, sw, r);
    ctx.fillStyle = '#057a55';
    ctx.fill();
    ctx.restore();

    drawCapsulePath(ctx, sw, r - 6);
    ctx.strokeStyle = '#046c4e';
    ctx.lineWidth = 12;
    ctx.stroke();

    ctx.save();
    drawCapsulePath(ctx, sw, r - 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    for (let gx = -1600; gx <= 1600; gx += 150) {
      ctx.fillRect(gx, -740, 75, 1480);
    }

    // Central MOBA River (vertical crossing at x = 0 connecting Top, Mid, and Bot)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.strokeStyle = 'rgba(2, 136, 209, 0.34)';
    ctx.lineWidth = 148;
    ctx.lineCap = 'butt';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.strokeStyle = 'rgba(79, 195, 247, 0.25)';
    ctx.lineWidth = 88;
    ctx.stroke();
    ctx.restore();

    // Outer Stone Curb for Wide MOBA Lanes
    ctx.strokeStyle = '#9e8c3a';
    ctx.lineWidth = ARENA.laneHalfWidth * 2 + 12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const laneName of ['top', 'mid', 'bot']) {
      const pts = LANE_PATHS[laneName];
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
    }

    // Main Wide Lane Road Surface
    ctx.strokeStyle = '#dfcc63';
    ctx.lineWidth = ARENA.laneHalfWidth * 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const laneName of ['top', 'mid', 'bot']) {
      const pts = LANE_PATHS[laneName];
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
    }

    // Subtle Inner Lane Trim & Center Guide
    ctx.strokeStyle = 'rgba(255, 249, 196, 0.38)';
    ctx.lineWidth = 6;
    for (const laneName of ['top', 'mid', 'bot']) {
      const pts = LANE_PATHS[laneName];
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(-ARENA.baseOffsetX, 0, 96, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(ARENA.baseOffsetX, 0, 96, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(248, 113, 113, 0.35)';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(252, 165, 165, 0.7)';
    ctx.stroke();

    ctx.restore();
  }

  function renderTurretDangerZones() {
    for (const t of state.turrets) {
      if (!t.alive) continue;
      const isEnemy = t.team === 'red';
      const active = Boolean(t.target);

      ctx.save();
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.dangerRadius, 0, Math.PI * 2);

      if (active) {
        ctx.fillStyle = isEnemy ? 'rgba(239, 68, 68, 0.14)' : 'rgba(59, 130, 246, 0.14)';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = isEnemy ? 'rgba(248, 113, 113, 0.85)' : 'rgba(96, 165, 250, 0.85)';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(t.x, t.y - 10);
        ctx.lineTo(t.target.x, t.target.y);
        ctx.strokeStyle = isEnemy ? 'rgba(255, 82, 82, 0.65)' : 'rgba(64, 196, 255, 0.65)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
      } else {
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = isEnemy ? 'rgba(248, 113, 113, 0.22)' : 'rgba(96, 165, 250, 0.22)';
        ctx.setLineDash([5, 5]);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function renderTurrets() {
    for (const t of state.turrets) {
      if (!t.alive) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius * 0.75, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(30, 20, 10, 0.45)';
        ctx.fill();
        ctx.restore();
        continue;
      }

      const s = t.radius / 22;
      const mainColor = t.hitFlash > 0
        ? '#ffffff'
        : (t.team === 'blue' ? '#0066ff' : '#c93b0b');
      const vulnerable = isTurretVulnerable(t);

      ctx.save();
      ctx.translate(t.x, t.y);

      ctx.beginPath();
      ctx.ellipse(0, 18 * s, 20 * s, 8 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fill();

      ctx.fillStyle = mainColor;
      ctx.fillRect(-18 * s, 11 * s, 36 * s, 6 * s);

      ctx.beginPath();
      ctx.moveTo(-14 * s, 11 * s);
      ctx.lineTo(-11 * s, -12 * s);
      ctx.lineTo(11 * s, -12 * s);
      ctx.lineTo(14 * s, 11 * s);
      ctx.closePath();
      ctx.fill();

      ctx.fillRect(-17 * s, -19 * s, 34 * s, 7 * s);
      ctx.fillRect(-17 * s, -25 * s, 8 * s, 6 * s);
      ctx.fillRect(-4 * s, -25 * s, 8 * s, 6 * s);
      ctx.fillRect(9 * s, -25 * s, 8 * s, 6 * s);

      ctx.fillStyle = '#1b1109';
      ctx.fillRect(-3.5 * s, -6 * s, 7 * s, 6 * s);
      ctx.fillRect(-3.5 * s, 2 * s, 7 * s, 6 * s);

      if (!vulnerable) {
        ctx.beginPath();
        ctx.arc(0, -3 * s, 25 * s, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      const barW = t.tier === 3 ? 58 : 42;
      const barH = 5;
      const barY = -33 * s;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(-barW / 2, barY, barW, barH);
      ctx.fillStyle = t.team === 'blue' ? '#29b6f6' : '#ff5252';
      ctx.fillRect(-barW / 2 + 1, barY + 1, (barW - 2) * (t.hp / t.maxHp), barH - 2);

      ctx.restore();
    }
  }

  function renderMinions() {
    for (const m of state.minions) {
      if (!m.alive) continue;
      const isBlue = m.team === 'blue';

      ctx.save();
      ctx.translate(m.x, m.y);

      ctx.beginPath();
      ctx.arc(0, 2.5, m.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.fill();

      if (m.atkAnim > 0 && m.role === 'melee') {
        ctx.save();
        ctx.rotate(m.angle);
        ctx.beginPath();
        ctx.arc(0, 0, m.radius + 10, -0.8, 0.8);
        ctx.strokeStyle = isBlue ? 'rgba(129, 212, 250, 0.8)' : 'rgba(255, 138, 128, 0.8)';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      ctx.beginPath();
      ctx.arc(0, 0, m.radius + 1.5, 0, Math.PI * 2);
      ctx.fillStyle = m.hitFlash > 0 ? '#ffffff' : (isBlue ? '#0288d1' : '#d32f2f');
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
      ctx.fillStyle = m.hitFlash > 0 ? '#ffffff' : (isBlue ? '#4fc3f7' : '#ff7043');
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, m.radius * 0.58, 0, Math.PI * 2);
      ctx.fillStyle = isBlue ? '#01579b' : '#8e0000';
      ctx.fill();

      if (m.role === 'ranged') {
        ctx.save();
        ctx.rotate(m.angle);
        ctx.fillStyle = '#fffde7';
        ctx.fillRect(2, -1.8, m.radius + 4, 3.6);
        ctx.restore();
      }

      if (m.role === 'boba_lord') {
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.moveTo(-10, -m.radius + 1);
        ctx.lineTo(-5, -m.radius - 9);
        ctx.lineTo(0, -m.radius - 3);
        ctx.lineTo(5, -m.radius - 9);
        ctx.lineTo(10, -m.radius + 1);
        ctx.closePath();
        ctx.fill();
      }

      ctx.save();
      ctx.rotate(m.angle);
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.arc(3.5, -2.8, 1.3, 0, Math.PI * 2);
      ctx.arc(3.5, 2.8, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const barW = 20;
      const barH = 3;
      const barY = -m.radius - 6;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(-barW / 2, barY, barW, barH);
      ctx.fillStyle = isBlue ? '#4fc3f7' : '#ff5252';
      ctx.fillRect(-barW / 2 + 0.5, barY + 0.5, (barW - 1) * (m.hp / m.maxHp), barH - 1);

      ctx.restore();
    }
  }

  function renderWalls() {
    ctx.save();
    ctx.lineCap = 'round';

    // 1. Ground Shadow
    for (const w of MAP_WALLS) {
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1 + 7);
      ctx.lineTo(w.x2, w.y2 + 7);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.lineWidth = w.r * 2 + 4;
      ctx.stroke();
    }

    // 2. Dark Stone Wall Base / Cliff Rim
    for (const w of MAP_WALLS) {
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1 + 2);
      ctx.lineTo(w.x2, w.y2 + 2);
      ctx.strokeStyle = '#3e2723';
      ctx.lineWidth = w.r * 2;
      ctx.stroke();
    }

    // 3. Stone Body
    for (const w of MAP_WALLS) {
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1 - 2);
      ctx.lineTo(w.x2, w.y2 - 2);
      ctx.strokeStyle = '#6d4c41';
      ctx.lineWidth = w.r * 2 - 5;
      ctx.stroke();
    }

    // 4. Moss / Jungle Top Cap
    for (const w of MAP_WALLS) {
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1 - 5);
      ctx.lineTo(w.x2, w.y2 - 5);
      ctx.strokeStyle = '#2e7d32';
      ctx.lineWidth = w.r * 2 - 14;
      ctx.stroke();
    }

    // 5. Top Rim Highlight
    for (const w of MAP_WALLS) {
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1 - 6);
      ctx.lineTo(w.x2, w.y2 - 6);
      ctx.strokeStyle = 'rgba(165, 214, 167, 0.45)';
      ctx.lineWidth = Math.max(4, w.r * 0.45);
      ctx.stroke();
    }

    ctx.restore();
  }

  function renderBushes() {
    for (const b of state.bushes) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.globalAlpha = b.opacity;

      const r = b.radius;
      ctx.fillStyle = '#09851a';
      const lobes = [
        { x: -r * 0.34, y: -r * 0.3, rad: r * 0.58 },
        { x: r * 0.32, y: -r * 0.28, rad: r * 0.62 },
        { x: -r * 0.28, y: r * 0.32, rad: r * 0.58 },
        { x: r * 0.32, y: r * 0.32, rad: r * 0.6 }
      ];
      for (const l of lobes) {
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.rad, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#12ad26';
      ctx.beginPath();
      ctx.arc(-r * 0.12, r * 0.08, r * 0.45, 0, Math.PI * 2);
      ctx.arc(r * 0.25, r * 0.25, r * 0.36, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#25d63c';
      ctx.beginPath();
      ctx.arc(-r * 0.14, r * 0.1, r * 0.22, 0, Math.PI * 2);
      ctx.arc(r * 0.26, r * 0.26, r * 0.18, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function renderNeutrals() {
    if (!Array.isArray(state.neutrals)) return;

    for (const m of state.neutrals) {
      if (m.kind === 'turtle' || m.kind === 'lord') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(m.homeX, m.homeY, 64, 0, Math.PI * 2);
        ctx.fillStyle = m.kind === 'turtle' ? 'rgba(255, 213, 79, 0.10)' : 'rgba(171, 71, 188, 0.12)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.strokeStyle = m.kind === 'turtle' ? 'rgba(255, 213, 79, 0.45)' : 'rgba(206, 147, 216, 0.5)';
        ctx.stroke();
        ctx.restore();
      }

      if (!m.alive) {
        if (m.kind === 'turtle' || m.kind === 'lord') {
          ctx.save();
          ctx.font = `800 10px ${UI_FONT}`;
          ctx.textAlign = 'center';
          drawOutlinedText(
            `${m.kind === 'turtle' ? 'BOBA TURTLE' : 'BOBA LORD'}: ${Math.ceil(m.respawnTimer)}s`,
            m.homeX,
            m.homeY + 4,
            '#e0e0e0',
            'rgba(0,0,0,0.8)',
            2.2
          );
          ctx.restore();
        }
        continue;
      }

      ctx.save();
      ctx.translate(m.x, m.y);

      if (m.kind !== 'creep') {
        ctx.beginPath();
        ctx.arc(0, 0, m.radius + 7, 0, Math.PI * 2);
        ctx.strokeStyle = m.primaryColor;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(0, 4, m.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, m.radius + 2, 0, Math.PI * 2);
      ctx.fillStyle = m.hitFlash > 0 ? '#ffffff' : m.secondaryColor;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
      ctx.fillStyle = m.hitFlash > 0 ? '#ffffff' : m.primaryColor;
      ctx.fill();

      ctx.fillStyle = '#261206';
      ctx.beginPath();
      ctx.arc(-m.radius * 0.28, 2, m.radius * 0.22, 0, Math.PI * 2);
      ctx.arc(m.radius * 0.25, 3, m.radius * 0.2, 0, Math.PI * 2);
      ctx.arc(0, -m.radius * 0.26, m.radius * 0.21, 0, Math.PI * 2);
      ctx.fill();

      if (m.kind === 'lord') {
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.moveTo(-12, -m.radius + 2);
        ctx.lineTo(-7, -m.radius - 11);
        ctx.lineTo(0, -m.radius - 4);
        ctx.lineTo(7, -m.radius - 11);
        ctx.lineTo(12, -m.radius + 2);
        ctx.closePath();
        ctx.fill();
      }

      const barW = m.kind === 'creep' ? 28 : (m.kind === 'buff_monster' ? 40 : 58);
      const barH = m.kind === 'creep' ? 3.5 : 5;
      const barY = -m.radius - 12;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.fillRect(-barW / 2, barY, barW, barH);
      ctx.fillStyle = m.primaryColor;
      ctx.fillRect(-barW / 2 + 1, barY + 1, (barW - 2) * (m.hp / m.maxHp), barH - 2);

      ctx.font = `800 ${m.kind === 'creep' ? 8.5 : 9.5}px ${UI_FONT}`;
      ctx.textAlign = 'center';
      drawOutlinedText(m.name, 0, barY - 4, '#ffffff', 'rgba(0,0,0,0.85)', 2.2);

      ctx.restore();
    }
  }

  function renderHeroes() {
    for (const h of state.heroes) {
      if (!h.alive) continue;
      if (!isHeroVisibleToTeam(h, 'blue')) continue;

      ctx.save();
      ctx.translate(h.x, h.y);

      if (h.isPlayer) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, h.attackRange, 0, Math.PI * 2);
        ctx.strokeStyle = h.atkAnim > 0
          ? 'rgba(255, 245, 157, 0.42)'
          : 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = h.atkAnim > 0 ? 1.6 : 1.1;
        ctx.setLineDash([6, 6]);
        ctx.stroke();
        ctx.restore();
      }

      if (h.isPlayer && h.regenHpTimer > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, h.radius + 10, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(105, 240, 174, 0.14)';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = 'rgba(105, 240, 174, 0.75)';
        ctx.stroke();
        ctx.restore();
      }

      if (h.isPlayer && h.isRecalling) {
        const prog = 1 - Math.max(0, h.recallTimer / (h.recallMaxTime || 3.5));
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, h.radius + 14, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(79, 195, 247, 0.14)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(79, 195, 247, 0.45)';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, h.radius + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = '#80deea';
        ctx.stroke();
        ctx.restore();
      }

      if (h.inBush) {
        ctx.globalAlpha = 0.58;
      }

      if ((h.shield || 0) > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, h.radius + 9, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(128, 222, 234, 0.16)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(128, 222, 234, 0.9)';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      if (h.stunTimer > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, h.radius + 13, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 224, 130, 0.95)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (h.slowTimer > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, h.radius + 6, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(128, 222, 234, 0.8)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      if ((h.redBuffTimer || 0) > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, h.radius + 8, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 112, 67, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      if ((h.blueBuffTimer || 0) > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, h.radius + 11, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(79, 195, 247, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(0, 4, h.radius + 1, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fill();

      if (h.atkAnim > 0 && h.attackType === 'melee') {
        const progress = 1 - h.atkAnim / 0.2;
        ctx.save();
        ctx.rotate(h.angle);
        ctx.beginPath();
        ctx.arc(0, 0, h.attackRange - 6, -0.95 + progress * 0.4, 0.95);
        ctx.strokeStyle = h.team === 'blue' ? 'rgba(129, 212, 250, 0.85)' : 'rgba(255, 138, 128, 0.85)';
        ctx.lineWidth = 7 * (1 - progress * 0.5);
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      ctx.beginPath();
      ctx.arc(0, 0, h.radius + 2.5, 0, Math.PI * 2);
      ctx.fillStyle = h.hitFlash > 0 ? '#ffffff' : h.ringColor;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
      ctx.fillStyle = h.hitFlash > 0 ? '#ffffff' : h.fillPrimary;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, h.radius * 0.68, 0, Math.PI * 2);
      ctx.fillStyle = h.fillSecondary;
      ctx.fill();

      ctx.save();
      ctx.rotate(h.angle);
      ctx.fillStyle = '#fffde7';
      ctx.fillRect(4, -3, h.radius + 5, 6);
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.arc(6, -5, 2.2, 0, Math.PI * 2);
      ctx.arc(6, 5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.globalAlpha = 1.0;
      const barW = 36;
      const barH = 4.5;
      const barY = -h.radius - 13;
      const nameY = barY - 11;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(-barW / 2, barY, barW, barH);
      ctx.fillStyle = h.team === 'blue' ? '#29b6f6' : '#ff5252';
      ctx.fillRect(-barW / 2 + 1, barY + 1, (barW - 2) * (h.hp / h.maxHp), barH - 2);

      ctx.font = `800 8.5px ${UI_FONT}`;
      ctx.textAlign = 'center';
      drawOutlinedText(
        `Lv.${h.level || 1}`,
        -barW / 2 - 11,
        barY + 4,
        '#ffd54f',
        'rgba(0, 0, 0, 0.85)',
        2.2
      );

      if (h.items.length > 0) {
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.arc(barW / 2 + 6, barY + 2, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `900 7.5px ${UI_FONT}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#261206';
        ctx.fillText(String(h.items.length), barW / 2 + 6, barY + 4.5);
      }

      ctx.font = `700 10px ${UI_FONT}`;
      ctx.textAlign = 'center';
      drawOutlinedText(
        h.inBush ? `${h.name} (HIDDEN)` : h.name,
        0,
        nameY,
        h.isPlayer ? '#fff59d' : '#ffffff',
        'rgba(0, 0, 0, 0.85)',
        2.4
      );

      ctx.restore();
    }
  }

  function renderProjectilesAndEffects() {
    if (Array.isArray(state.ultZones)) {
      for (const z of state.ultZones) {
        const ratio = Math.max(0, z.life / z.maxLife);
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.globalAlpha = ratio;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * (1.08 - ratio * 0.12), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 213, 79, 0.22)';
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#ffd54f';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, z.radius * 0.45 * ratio, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
    }

    for (const p of state.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === 'boba_shot') {
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 2.5, 0, Math.PI * 2);
        ctx.fillStyle = p.chilled
          ? 'rgba(128, 222, 234, 0.55)'
          : (p.team === 'blue' ? 'rgba(79, 195, 247, 0.45)' : 'rgba(255, 82, 82, 0.45)');
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.chilled ? '#006064' : '#261409';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(-2.5, -2.5, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.fill();
      } else if (p.kind === 'basic_shot') {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.rotate(ang);
        if (p.subRole === 'archer') {
          ctx.fillStyle = p.team === 'blue' ? '#aed581' : '#ffab91';
          ctx.beginPath();
          ctx.moveTo(9, 0);
          ctx.lineTo(-5, -4);
          ctx.lineTo(-3, 0);
          ctx.lineTo(-5, 4);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.radius + 2, 0, Math.PI * 2);
          ctx.fillStyle = p.team === 'blue' ? 'rgba(255, 213, 79, 0.45)' : 'rgba(255, 112, 67, 0.45)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = p.team === 'blue' ? '#ffb74d' : '#ff5252';
          ctx.fill();
        }
      } else if (p.kind === 'minion_shot') {
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.team === 'blue' ? '#81d4fa' : '#ffab91';
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.team === 'blue' ? '#40c4ff' : '#ff5252';
        ctx.fill();
      }
      ctx.restore();
    }

    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();
      ctx.restore();
    }

    for (const ft of state.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = `700 ${ft.size}px ${UI_FONT}`;
      ctx.textAlign = 'center';
      drawOutlinedText(ft.text, ft.x, ft.y, ft.color, 'rgba(0, 0, 0, 0.9)', 2.8);
      ctx.restore();
    }
  }

  function renderManualSkillAimWorld() {
    if (!skillAimState.active || !state || state.gameOver) return;
    const player = state.heroes[0];
    if (!player || !player.alive) return;

    const isUlt = skillAimState.slot === 's3';
    const isCancel = skillAimState.cancelActive;

    ctx.save();
    ctx.translate(player.x, player.y);

    if (isUlt) {
      const maxRange = SKILL_ULT_RANGE;
      ctx.beginPath();
      ctx.arc(0, 0, maxRange, 0, Math.PI * 2);
      ctx.strokeStyle = isCancel
        ? 'rgba(248, 113, 113, 0.38)'
        : 'rgba(255, 213, 79, 0.36)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      const rawDragDist = Math.hypot(
        skillAimState.currX - skillAimState.originX,
        skillAimState.currY - skillAimState.originY
      );
      const castDist = Math.min(
        maxRange,
        Math.max(95, (rawDragDist / (uiLayout.joyRadius * 1.4)) * maxRange)
      );
      const lx = Math.cos(skillAimState.angle) * castDist;
      const ly = Math.sin(skillAimState.angle) * castDist;

      ctx.beginPath();
      ctx.arc(lx, ly, ULT_CONFIG.radius, 0, Math.PI * 2);
      ctx.fillStyle = isCancel
        ? 'rgba(239, 68, 68, 0.22)'
        : 'rgba(255, 213, 79, 0.24)';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = isCancel ? '#f87171' : '#ffd54f';
      ctx.stroke();

      ctx.restore();
      return;
    }

    const isShot = skillAimState.slot === 's1';
    const maxRange = isShot ? SKILL_SHOT_RANGE : SKILL_DASH_RANGE;
    const halfWidth = isShot ? 8 : player.radius * 0.75;

    ctx.beginPath();
    ctx.arc(0, 0, maxRange, 0, Math.PI * 2);
    ctx.strokeStyle = isCancel
      ? 'rgba(248, 113, 113, 0.35)'
      : 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.rotate(skillAimState.angle);
    ctx.fillStyle = isCancel
      ? 'rgba(239, 68, 68, 0.24)'
      : (isShot ? 'rgba(79, 195, 247, 0.28)' : 'rgba(129, 199, 132, 0.28)');
    ctx.strokeStyle = isCancel
      ? '#f87171'
      : (isShot ? '#81d4fa' : '#a5d6a7');
    ctx.lineWidth = 2;

    const arrowTip = maxRange;
    const headBase = Math.max(24, maxRange - 18);

    ctx.beginPath();
    ctx.moveTo(player.radius + 4, -halfWidth);
    ctx.lineTo(headBase, -halfWidth);
    ctx.lineTo(headBase, -halfWidth - 9);
    ctx.lineTo(arrowTip, 0);
    ctx.lineTo(headBase, halfWidth + 9);
    ctx.lineTo(headBase, halfWidth);
    ctx.lineTo(player.radius + 4, halfWidth);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function renderManualSkillAimHUD() {
    if (!skillAimState.active || !state || state.gameOver) return;
    const cancelBtn = getAimCancelButton();
    const isCancel = skillAimState.cancelActive;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cancelBtn.x, cancelBtn.y, cancelBtn.r, 0, Math.PI * 2);
    ctx.fillStyle = isCancel ? 'rgba(220, 38, 38, 0.92)' : 'rgba(20, 12, 8, 0.72)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isCancel ? '#ffffff' : 'rgba(255, 255, 255, 0.55)';
    ctx.stroke();

    ctx.font = `800 ${Math.max(9.5, Math.round(cancelBtn.r * 0.42))}px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('BATAL', cancelBtn.x, cancelBtn.y + 3.5);
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 11. HUD, LIVE MINIMAP, GOLD & SHOP BAR, VIRTUAL CONTROLS & MODALS
  // --------------------------------------------------------------------------
  function renderHUD() {
    if (!state) return;
    const w = logicalW;
    const h = logicalH;
    const player = state.heroes[0];
    if (!player) return;

    const barW = 232;
    const barH = 44;
    const barX = w / 2 - barW / 2;
    const barY = 12;

    ctx.save();
    drawRoundedRect(barX, barY, barW, barH, 22);
    ctx.fillStyle = 'rgba(20, 12, 6, 0.42)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.stroke();

    ctx.font = `800 22px ${UI_FONT}`;
    ctx.textAlign = 'center';
    drawOutlinedText(String(state.blueKills), barX + 42, barY + 30, '#4fc3f7', 'rgba(0,0,0,0.75)', 2.5);

    const mins = Math.floor(state.time / 60);
    const secs = Math.floor(state.time % 60);
    const clockStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    ctx.font = `700 13px ${UI_FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(clockStr, w / 2, barY + 20);

    const blueTurretsAlive = state.turrets.filter(t => t.team === 'blue' && t.alive).length;
    const redTurretsAlive = state.turrets.filter(t => t.team === 'red' && t.alive).length;
    ctx.font = `600 10px ${UI_FONT}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillText(`T:${blueTurretsAlive}  •  W:${state.waveNumber}  •  T:${redTurretsAlive}`, w / 2, barY + 35);

    ctx.font = `800 22px ${UI_FONT}`;
    drawOutlinedText(String(state.redKills), barX + barW - 42, barY + 30, '#ff6b6b', 'rgba(0,0,0,0.75)', 2.5);
    ctx.restore();

    const mmW = 156;
    const mmH = 78;
    const mmX = 14;
    const mmY = 14;
    ctx.save();
    drawRoundedRect(mmX, mmY, mmW, mmH, 12);
    ctx.fillStyle = 'rgba(20, 12, 6, 0.58)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.stroke();

    const worldFullW = (ARENA.straightHalfW + ARENA.capRadius) * 2;
    const worldFullH = ARENA.capRadius * 2;
    const mapScaleX = (mmW - 18) / worldFullW;
    const mapScaleY = (mmH - 14) / worldFullH;
    const mmCx = mmX + mmW / 2;
    const mmCy = mmY + mmH / 2;

    ctx.translate(mmCx, mmCy);
    drawCapsulePath(
      ctx,
      ARENA.straightHalfW * mapScaleX,
      ARENA.capRadius * mapScaleY
    );
    ctx.fillStyle = '#057a55';
    ctx.fill();

    // River on minimap
    ctx.beginPath();
    ctx.moveTo(0, -ARENA.capRadius * mapScaleY);
    ctx.lineTo(0, ARENA.capRadius * mapScaleY);
    ctx.strokeStyle = 'rgba(79, 195, 247, 0.45)';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Wider lanes on minimap
    ctx.strokeStyle = '#dfcc63';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const laneName of ['top', 'mid', 'bot']) {
      const pts = LANE_PATHS[laneName];
      ctx.beginPath();
      ctx.moveTo(pts[0].x * mapScaleX, pts[0].y * mapScaleY);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x * mapScaleX, pts[i].y * mapScaleY);
      }
      ctx.stroke();
    }

    // Jungle walls on minimap
    ctx.strokeStyle = '#3e2723';
    ctx.lineCap = 'round';
    for (const w of MAP_WALLS) {
      ctx.beginPath();
      ctx.moveTo(w.x1 * mapScaleX, w.y1 * mapScaleY);
      ctx.lineTo(w.x2 * mapScaleX, w.y2 * mapScaleY);
      ctx.lineWidth = Math.max(2, w.r * 2 * mapScaleX);
      ctx.stroke();
    }

    for (const t of state.turrets) {
      if (!t.alive) continue;
      ctx.fillStyle = t.team === 'blue' ? '#29b6f6' : '#ff5252';
      const sz = t.tier === 3 ? 4.2 : 2.8;
      ctx.fillRect(t.x * mapScaleX - sz / 2, t.y * mapScaleY - sz / 2, sz, sz);
    }

    for (const m of state.minions) {
      if (!m.alive) continue;
      ctx.fillStyle = m.team === 'blue' ? '#4fc3f7' : '#ff8a80';
      const sz = m.role === 'boba_lord' ? 3.6 : 1.8;
      ctx.fillRect(m.x * mapScaleX - sz / 2, m.y * mapScaleY - sz / 2, sz, sz);
    }

    if (Array.isArray(state.neutrals)) {
      for (const nm of state.neutrals) {
        if (!nm.alive) continue;
        ctx.beginPath();
        const rDot = (nm.kind === 'turtle' || nm.kind === 'lord') ? 3.2 : (nm.kind === 'buff_monster' ? 2.3 : 1.6);
        ctx.arc(nm.x * mapScaleX, nm.y * mapScaleY, rDot, 0, Math.PI * 2);
        ctx.fillStyle = nm.primaryColor;
        ctx.fill();
      }
    }

    for (const hero of state.heroes) {
      if (!hero.alive || !isHeroVisibleToTeam(hero, 'blue')) continue;
      ctx.beginPath();
      ctx.arc(hero.x * mapScaleX, hero.y * mapScaleY, hero.isPlayer ? 3.2 : 2.4, 0, Math.PI * 2);
      ctx.fillStyle = hero.isPlayer ? '#fff59d' : (hero.team === 'blue' ? '#81d4fa' : '#ff8a80');
      ctx.fill();
    }
    ctx.restore();

    const gs = uiLayout.goldShopBar;
    ctx.save();
    drawRoundedRect(gs.x, gs.y, gs.w, gs.h, 9);
    ctx.fillStyle = 'rgba(20, 12, 6, 0.68)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255, 213, 79, 0.5)';
    ctx.stroke();

    drawGoldCoinIcon(gs.x + 14, gs.y + gs.h / 2, 7.5);
    ctx.font = `900 11.5px ${UI_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd54f';
    ctx.fillText(`${Math.floor(player.gold)} G`, gs.x + 26, gs.y + gs.h / 2 + 4);

    const shopPillW = 62;
    const shopPillX = gs.x + gs.w - shopPillW - 3;
    const shopPillY = gs.y + 3;
    const shopPillH = gs.h - 6;
    drawRoundedRect(shopPillX, shopPillY, shopPillW, shopPillH, 7);
    ctx.fillStyle = '#d97706';
    ctx.fill();
    ctx.font = `900 9.5px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('TOKO [B]', shopPillX + shopPillW / 2, shopPillY + shopPillH / 2 + 3.5);
    ctx.restore();

    const qb = uiLayout.quickBuyBtn;
    const rec = getNextRecommendedItem(player);
    ctx.save();
    drawRoundedRect(qb.x, qb.y, qb.w, qb.h, 9);
    if (rec && rec.affordable) {
      ctx.fillStyle = 'rgba(5, 150, 105, 0.82)';
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 1.5;
    } else {
      ctx.fillStyle = 'rgba(20, 12, 6, 0.62)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 1.1;
    }
    ctx.fill();
    ctx.stroke();

    if (rec) {
      drawItemIcon(rec.item.id, qb.x + 17, qb.y + qb.h / 2, 9.5);
      ctx.font = `800 9.5px ${UI_FONT}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(rec.item.shortName.toUpperCase(), qb.x + 33, qb.y + 14);

      ctx.font = `700 8.5px ${UI_FONT}`;
      ctx.fillStyle = rec.affordable ? '#fff59d' : '#ffd54f';
      const actionTag = rec.affordable ? (rec.isUpgrade ? 'UPGRADE' : 'BELI [G]') : 'NEXT';
      ctx.fillText(`${actionTag} • ${rec.cost}G`, qb.x + 33, qb.y + 26);
    } else {
      ctx.font = `800 9.5px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#6ee7b7';
      ctx.fillText('FULL BUILD COMPLETE!', qb.x + qb.w / 2, qb.y + qb.h / 2 + 3.5);
    }
    ctx.restore();

    const mb = uiLayout.miniBuildBar;
    ctx.save();
    drawRoundedRect(mb.x, mb.y, mb.w, mb.h, 7);
    ctx.fillStyle = 'rgba(20, 12, 6, 0.56)';
    ctx.fill();
    const slotW = (mb.w - 14) / 6;
    for (let i = 0; i < 6; i++) {
      const sx = mb.x + 4 + i * (slotW + 1.2);
      const sy = mb.y + 2.5;
      const sh = mb.h - 5;
      drawRoundedRect(sx, sy, slotW, sh, 4);
      const itemId = player.items[i];
      ctx.fillStyle = itemId ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.04)';
      ctx.fill();
      if (itemId) {
        drawItemIcon(itemId, sx + slotW / 2, sy + sh / 2, 5.5);
      }
    }
    ctx.restore();

    drawSettingsButton();

    if (state.announcer.timer > 0) {
      const alpha = Math.min(1, state.announcer.timer * 2.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      const safeLeft = 184;
      const safeRight = w - 62;
      const availW = Math.max(220, safeRight - safeLeft);
      const bW = Math.min(400, availW);
      const bH = 48;
      const bX = Math.max(safeLeft, w / 2 - bW / 2);
      const bCenterX = bX + bW / 2;
      const bY = 64;
      drawRoundedRect(bX, bY, bW, bH, 14);
      ctx.fillStyle = 'rgba(20, 12, 6, 0.8)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = state.announcer.color;
      ctx.stroke();

      const titleFontSize = bW < 280 ? 13 : 15;
      ctx.font = `800 ${titleFontSize}px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = state.announcer.color;
      ctx.fillText(state.announcer.title, bCenterX, bY + 21, bW - 20);

      const subFontSize = bW < 280 ? 9.5 : 10.5;
      ctx.font = `600 ${subFontSize}px ${UI_FONT}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(state.announcer.subtitle, bCenterX, bY + 37, bW - 20);
      ctx.restore();
    }

    if (!player.alive && !state.gameOver) {
      ctx.save();
      drawRoundedRect(w / 2 - 135, h / 2 - 30, 270, 60, 16);
      ctx.fillStyle = 'rgba(20, 10, 10, 0.8)';
      ctx.fill();
      ctx.strokeStyle = '#ff5252';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = `800 16px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff8a80';
      ctx.fillText('YOU HAVE BEEN SLAIN', w / 2, h / 2 - 4);
      ctx.font = `600 13px ${UI_FONT}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`Respawning in ${Math.ceil(player.respawnTimer)}s...`, w / 2, h / 2 + 17);
      ctx.restore();
    }

    const jx = touchState.joyId !== null ? touchState.joyOriginX : uiLayout.joyBaseX;
    const jy = touchState.joyId !== null ? touchState.joyOriginY : uiLayout.joyBaseY;
    const jr = uiLayout.joyRadius;

    ctx.save();
    ctx.beginPath();
    ctx.arc(jx, jy, jr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.stroke();

    const knobX = jx + touchState.joyVecX * (jr * 0.65);
    const knobY = jy + touchState.joyVecY * (jr * 0.65);
    ctx.beginPath();
    ctx.arc(knobX, knobY, jr * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
    ctx.fill();
    ctx.restore();

    drawActionButton(uiLayout.atkBtn, player.atkCooldown, player.atkMaxCd, '#ffd54f', 'SPACE');
    drawActionButton(
      uiLayout.s1Btn,
      player.s1Cooldown,
      player.s1MaxCd,
      '#4fc3f7',
      'Q',
      skillAimState.active && skillAimState.slot === 's1'
    );
    drawActionButton(
      uiLayout.s2Btn,
      player.s2Cooldown,
      player.s2MaxCd,
      '#81c784',
      'E',
      skillAimState.active && skillAimState.slot === 's2'
    );

    const ultLocked = (player.level || 1) < ULT_CONFIG.unlockLevel;
    if (ultLocked) {
      const b3 = uiLayout.s3Btn;
      ctx.save();
      ctx.beginPath();
      ctx.arc(b3.x, b3.y, b3.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(20, 12, 8, 0.72)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 213, 79, 0.35)';
      ctx.stroke();

      ctx.font = `800 10px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd54f';
      ctx.fillText('ULT', b3.x, b3.y - 2);
      ctx.font = `700 8.5px ${UI_FONT}`;
      ctx.fillStyle = '#ffab91';
      ctx.fillText(`LV.${ULT_CONFIG.unlockLevel}`, b3.x, b3.y + 11);
      ctx.restore();
    } else {
      drawActionButton(
        uiLayout.s3Btn,
        player.ultCooldown,
        player.ultMaxCd,
        '#ffd54f',
        'R',
        skillAimState.active && skillAimState.slot === 's3'
      );
    }

    // Tombol Recall (ukuran kecil, di bawah & lebih ke kiri agar tidak menumpuk dengan tombol SHOT)
    const rb = uiLayout.recallBtn;
    ctx.save();
    ctx.beginPath();
    ctx.arc(rb.x, rb.y, rb.r, 0, Math.PI * 2);
    ctx.fillStyle = player.isRecalling
      ? 'rgba(2, 136, 209, 0.58)'
      : 'rgba(20, 12, 8, 0.72)';
    ctx.fill();
    ctx.lineWidth = player.isRecalling ? 2.2 : 1.7;
    ctx.strokeStyle = player.isRecalling ? '#80deea' : '#4fc3f7';
    ctx.stroke();

    if (player.isRecalling) {
      const prog = 1 - Math.max(0, player.recallTimer / (player.recallMaxTime || 3.5));
      ctx.beginPath();
      ctx.arc(rb.x, rb.y, rb.r - 1.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    ctx.strokeStyle = '#80deea';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(rb.x, rb.y - rb.r * 0.42);
    ctx.lineTo(rb.x, rb.y + rb.r * 0.36);
    ctx.moveTo(rb.x - 4, rb.y + rb.r * 0.08);
    ctx.lineTo(rb.x, rb.y + rb.r * 0.4);
    ctx.lineTo(rb.x + 4, rb.y + rb.r * 0.08);
    ctx.stroke();
    ctx.restore();

    // Tombol Regen HP (di sebelah kiri tombol Recall)
    const hb = uiLayout.regenBtn;
    const regenReady = (player.regenHpCooldown || 0) <= 0;
    const regenActive = (player.regenHpTimer || 0) > 0;
    ctx.save();
    ctx.beginPath();
    ctx.arc(hb.x, hb.y, hb.r, 0, Math.PI * 2);
    ctx.fillStyle = regenActive
      ? 'rgba(5, 150, 105, 0.62)'
      : (regenReady ? 'rgba(20, 12, 8, 0.72)' : 'rgba(20, 12, 8, 0.62)');
    ctx.fill();
    ctx.lineWidth = regenActive ? 2.2 : 1.7;
    ctx.strokeStyle = regenActive ? '#a7f3d0' : (regenReady ? '#69f0ae' : 'rgba(255, 255, 255, 0.25)');
    ctx.stroke();

    if (!regenReady && (player.regenHpMaxCd || 25) > 0) {
      const ratio = player.regenHpCooldown / (player.regenHpMaxCd || 25);
      ctx.beginPath();
      ctx.moveTo(hb.x, hb.y);
      ctx.arc(hb.x, hb.y, hb.r - 1.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.closePath();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
      ctx.fill();

      ctx.font = `800 10px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(Math.ceil(player.regenHpCooldown).toString(), hb.x, hb.y + 3.5);
    } else {
      // Ikon tanda tambah (+) hijau untuk Regen HP
      ctx.fillStyle = '#69f0ae';
      const arm = hb.r * 0.38;
      const thick = Math.max(2.4, hb.r * 0.16);
      ctx.fillRect(hb.x - thick / 2, hb.y - arm, thick, arm * 2);
      ctx.fillRect(hb.x - arm, hb.y - thick / 2, arm * 2, thick);
    }
    ctx.restore();

    // Progress bar Recall di bawah tengah layar saat sedang channeling
    if (player.alive && player.isRecalling && !state.gameOver) {
      const prog = 1 - Math.max(0, player.recallTimer / (player.recallMaxTime || 3.5));
      const rBarW = 210;
      const rBarH = 24;
      const rBarX = w / 2 - rBarW / 2;
      const rBarY = h - 42;
      ctx.save();
      drawRoundedRect(rBarX, rBarY, rBarW, rBarH, 12);
      ctx.fillStyle = 'rgba(14, 24, 34, 0.84)';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#4fc3f7';
      ctx.stroke();

      drawRoundedRect(rBarX + 3, rBarY + 3, Math.max(6, (rBarW - 6) * prog), rBarH - 6, 9);
      ctx.fillStyle = '#0288d1';
      ctx.fill();

      ctx.font = `800 10.5px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`RECALLING... ${player.recallTimer.toFixed(1)}s`, w / 2, rBarY + 15.5);
      ctx.restore();
    }


    if (state.gameOver) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 8, 4, 0.72)';
      ctx.fillRect(0, 0, w, h);

      const cardW = Math.min(356, w - 32);
      const cardH = 230;
      const cx = w / 2 - cardW / 2;
      const cy = h / 2 - cardH / 2;
      drawRoundedRect(cx, cy, cardW, cardH, 20);
      ctx.fillStyle = 'rgba(38, 22, 12, 0.94)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = state.winner === 'blue' ? '#4fc3f7' : '#ff5252';
      ctx.stroke();

      ctx.font = `900 32px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = state.winner === 'blue' ? '#4fc3f7' : '#ff5252';
      ctx.fillText(state.winner === 'blue' ? 'VICTORY!' : 'DEFEAT!', w / 2, cy + 54);

      ctx.font = `700 15px ${UI_FONT}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`SCORE: BLUE ${state.blueKills}  —  ${state.redKills} RED`, w / 2, cy + 90);

      ctx.font = `600 13px ${UI_FONT}`;
      ctx.fillStyle = '#d7ccc8';
      ctx.fillText(
        `Lv.${player.level || 1} • K/D: ${player.kills} / ${player.deaths}  •  Gold: ${Math.floor(player.gold)}G  •  ${clockStr}`,
        w / 2,
        cy + 118
      );

      const btn = uiLayout.playAgainBtn;
      drawRoundedRect(btn.x, btn.y, btn.w, btn.h, btn.h / 2);
      ctx.fillStyle = state.winner === 'blue' ? '#0288d1' : '#d32f2f';
      ctx.fill();
      ctx.font = `800 13.5px ${UI_FONT}`;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('PLAY AGAIN', btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);

      const lBtn = uiLayout.modalLobbyBtn;
      drawRoundedRect(lBtn.x, lBtn.y, lBtn.w, lBtn.h, lBtn.h / 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.stroke();
      ctx.font = `800 13.5px ${UI_FONT}`;
      ctx.fillStyle = '#ffd54f';
      ctx.fillText('LOBBY', lBtn.x + lBtn.w / 2, lBtn.y + lBtn.h / 2 + 1);
      ctx.textBaseline = 'alphabetic';
      ctx.restore();
    }

    renderShopModal();
    renderSettingsModal();
  }

  function drawActionButton(btn, cd, maxCd, accentColor, hotkey, isAiming = false) {
    ctx.save();
    const ready = cd <= 0;

    ctx.beginPath();
    ctx.arc(btn.x, btn.y, btn.r, 0, Math.PI * 2);
    ctx.fillStyle = isAiming
      ? 'rgba(255, 245, 157, 0.34)'
      : (ready ? 'rgba(255, 255, 255, 0.22)' : 'rgba(20, 12, 8, 0.58)');
    ctx.fill();
    ctx.lineWidth = isAiming ? 2.8 : 2.2;
    ctx.strokeStyle = isAiming ? '#fff59d' : (ready ? accentColor : 'rgba(255, 255, 255, 0.25)');
    ctx.stroke();

    if (!ready && maxCd > 0) {
      const ratio = cd / maxCd;
      ctx.beginPath();
      ctx.moveTo(btn.x, btn.y);
      ctx.arc(btn.x, btn.y, btn.r - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.closePath();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fill();

      ctx.font = `800 15px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(cd.toFixed(1), btn.x, btn.y + 5);
    } else {
      ctx.font = `800 12px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(btn.label, btn.x, btn.y + 3);

      ctx.font = `600 9px ${UI_FONT}`;
      ctx.fillStyle = accentColor;
      ctx.fillText(hotkey, btn.x, btn.y + 15);
    }
    ctx.restore();
  }

  function render() {
    const w = logicalW;
    const h = logicalH;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.imageSmoothingEnabled = true;

    if (isRotatedPortrait) {
      ctx.translate(viewW, 0);
      ctx.rotate(Math.PI / 2);
    }

    if (appMode === 'lobby') {
      renderLobby();
      ctx.restore();
      return;
    }

    if (!state || !state.camera) {
      ctx.fillStyle = '#3b1908';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      return;
    }

    ctx.fillStyle = '#4c210b';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    const shakeX = state.camera.shake > 0 ? (Math.random() - 0.5) * state.camera.shake : 0;
    const shakeY = state.camera.shake > 0 ? (Math.random() - 0.5) * state.camera.shake : 0;
    ctx.translate(w / 2 + shakeX, h / 2 + shakeY);
    ctx.scale(state.camera.zoom, state.camera.zoom);
    ctx.translate(-state.camera.x, -state.camera.y);

    renderArena();
    renderWalls();
    renderTurretDangerZones();
    renderTurrets();
    renderMinions();
    renderNeutrals();
    renderHeroes();
    renderBushes();
    renderProjectilesAndEffects();
    renderManualSkillAimWorld();

    ctx.restore();

    renderHUD();
    renderManualSkillAimHUD();

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 12. BOOTSTRAP & FIXED-CAP DELTA TIME LOOP
  // --------------------------------------------------------------------------
  let lastTime = performance.now();

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    try {
      update(dt);
      render();
    } catch (err) {
      console.error('BOBA LEGEND loop error:', err);
    }
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
