// ============================================================================
// BOBA LEGEND — 3v3 Assetless HTML5 Canvas MOBA Prototype (HD Retina + Minions)
// Forced Fullscreen & Landscape Enforcement + Auto-Rotation Fallback
// ============================================================================

(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 0. FULLSCREEN, VIEWPORT & LANDSCAPE ORIENTATION ENFORCEMENT
  // --------------------------------------------------------------------------
  function applyViewportAndStyles() {
    if (typeof document === 'undefined') return;

    // Ensure viewport meta tag locks zoom and supports notch/cutout full-bleed
    let viewportMeta = document.querySelector('meta[name="viewport"]');
    if (!viewportMeta) {
      viewportMeta = document.createElement('meta');
      viewportMeta.name = 'viewport';
      document.head.appendChild(viewportMeta);
    }
    viewportMeta.content =
      'width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover';

    // Inject full-bleed lock styles to prevent scrollbars, pull-to-refresh, or selection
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
          background-color: #4c210b !important;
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

  // Viewport & logical landscape dimensions
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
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
    setTimeout(resizeCanvas, 80);
    setTimeout(resizeCanvas, 240);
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

    slash() {
      this.playTone(520, 140, 0.12, 'triangle', 0.15);
      this.playTone(280, 90, 0.1, 'sawtooth', 0.06);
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
  }

  const sfx = new SoundSynth();

  // --------------------------------------------------------------------------
  // 2. ARENA GEOMETRY, LANES, TURRETS & BUSHES
  // --------------------------------------------------------------------------
  const ARENA = {
    straightHalfW: 460,
    capRadius: 385,
    laneHalfWidth: 24,
    baseOffsetX: 690
  };

  function clampToArena(x, y, margin = 22) {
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
      { x: -672, y: 0 },
      { x: -430, y: -320 },
      { x: 0, y: -320 },
      { x: 430, y: -320 },
      { x: 672, y: 0 }
    ],
    mid: [
      { x: -672, y: 0 },
      { x: -345, y: 0 },
      { x: 0, y: 0 },
      { x: 345, y: 0 },
      { x: 672, y: 0 }
    ],
    bot: [
      { x: -672, y: 0 },
      { x: -430, y: 320 },
      { x: 0, y: 320 },
      { x: 430, y: 320 },
      { x: 672, y: 0 }
    ]
  };

  const BUSH_COORDS = [
    { x: -500, y: -80 },
    { x: -200, y: -80 },
    { x: -200, y: -225 },
    { x: 200, y: -80 },
    { x: 200, y: -225 },
    { x: 500, y: -80 },
    { x: -500, y: 80 },
    { x: -200, y: 80 },
    { x: -200, y: 225 },
    { x: 200, y: 80 },
    { x: 200, y: 225 },
    { x: 500, y: 80 }
  ];

  function createTurrets() {
    return [
      // --- BLUE TEAM (Left) ---
      { id: 'b_base', team: 'blue', lane: 'base', tier: 3, x: -725, y: 0, hp: 280, maxHp: 280, radius: 34, dangerRadius: 138, prereq: ['b_top_in', 'b_mid_in', 'b_bot_in'], anyPrereq: true },
      { id: 'b_top_out', team: 'blue', lane: 'top', tier: 1, x: -430, y: -320, hp: 130, maxHp: 130, radius: 22, dangerRadius: 122, prereq: [] },
      { id: 'b_top_in', team: 'blue', lane: 'top', tier: 2, x: -570, y: -175, hp: 150, maxHp: 150, radius: 23, dangerRadius: 122, prereq: ['b_top_out'] },
      { id: 'b_mid_out', team: 'blue', lane: 'mid', tier: 1, x: -345, y: 0, hp: 130, maxHp: 130, radius: 22, dangerRadius: 122, prereq: [] },
      { id: 'b_mid_in', team: 'blue', lane: 'mid', tier: 2, x: -590, y: 0, hp: 150, maxHp: 150, radius: 23, dangerRadius: 122, prereq: ['b_mid_out'] },
      { id: 'b_bot_out', team: 'blue', lane: 'bot', tier: 1, x: -430, y: 320, hp: 130, maxHp: 130, radius: 22, dangerRadius: 122, prereq: [] },
      { id: 'b_bot_in', team: 'blue', lane: 'bot', tier: 2, x: -570, y: 175, hp: 150, maxHp: 150, radius: 23, dangerRadius: 122, prereq: ['b_bot_out'] },

      // --- RED TEAM (Right) ---
      { id: 'r_base', team: 'red', lane: 'base', tier: 3, x: 725, y: 0, hp: 280, maxHp: 280, radius: 34, dangerRadius: 138, prereq: ['r_top_in', 'r_mid_in', 'r_bot_in'], anyPrereq: true },
      { id: 'r_top_out', team: 'red', lane: 'top', tier: 1, x: 430, y: -320, hp: 130, maxHp: 130, radius: 22, dangerRadius: 122, prereq: [] },
      { id: 'r_top_in', team: 'red', lane: 'top', tier: 2, x: 570, y: -175, hp: 150, maxHp: 150, radius: 23, dangerRadius: 122, prereq: ['r_top_out'] },
      { id: 'r_mid_out', team: 'red', lane: 'mid', tier: 1, x: 345, y: 0, hp: 130, maxHp: 130, radius: 22, dangerRadius: 122, prereq: [] },
      { id: 'r_mid_in', team: 'red', lane: 'mid', tier: 2, x: 590, y: 0, hp: 150, maxHp: 150, radius: 23, dangerRadius: 122, prereq: ['r_mid_out'] },
      { id: 'r_bot_out', team: 'red', lane: 'bot', tier: 1, x: 430, y: 320, hp: 130, maxHp: 130, radius: 22, dangerRadius: 122, prereq: [] },
      { id: 'r_bot_in', team: 'red', lane: 'bot', tier: 2, x: 570, y: 175, hp: 150, maxHp: 150, radius: 23, dangerRadius: 122, prereq: ['r_bot_out'] }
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
  // 3. GAME STATE & ENTITIES (3v3 BOBA HEROES + MINION WAVES)
  // --------------------------------------------------------------------------
  const WAVE_INTERVAL = 18.0;
  let state = null;
  let nextMinionUid = 1;

  function initGame() {
    nextMinionUid = 1;

    const bushes = BUSH_COORDS.map((b, idx) => ({
      id: idx,
      x: b.x,
      y: b.y,
      radius: 38,
      opacity: 1.0
    }));

    const turrets = createTurrets();

    const heroes = [
      // Blue Team
      {
        id: 'blue_player',
        name: 'YOU',
        flavor: 'Brown Sugar',
        team: 'blue',
        lane: 'mid',
        isPlayer: true,
        x: -672,
        y: 0,
        spawnX: -672,
        spawnY: 0,
        vx: 0,
        vy: 0,
        angle: 0,
        radius: 17,
        speed: 175,
        hp: 100,
        maxHp: 100,
        alive: true,
        respawnTimer: 0,
        kills: 0,
        deaths: 0,
        streak: 0,
        inBush: false,
        bushId: -1,
        revealTimer: 0,
        hitFlash: 0,
        atkCooldown: 0,
        atkMaxCd: 0.45,
        atkAnim: 0,
        s1Cooldown: 0,
        s1MaxCd: 4.0,
        s2Cooldown: 0,
        s2MaxCd: 7.0,
        dashTimer: 0,
        dashDirX: 1,
        dashDirY: 0,
        fillPrimary: '#c68642',
        fillSecondary: '#6f3e18',
        ringColor: '#00b4ff',
        waypointIdx: 1,
        isRecalling: false
      },
      {
        id: 'blue_ally_u',
        name: 'MATCHA',
        flavor: 'Matcha Boba',
        team: 'blue',
        lane: 'top',
        isPlayer: false,
        x: -672,
        y: -55,
        spawnX: -672,
        spawnY: -55,
        vx: 0,
        vy: 0,
        angle: -0.4,
        radius: 16,
        speed: 148,
        hp: 100,
        maxHp: 100,
        alive: true,
        respawnTimer: 0,
        kills: 0,
        deaths: 0,
        streak: 0,
        inBush: false,
        bushId: -1,
        revealTimer: 0,
        hitFlash: 0,
        atkCooldown: 0,
        atkMaxCd: 0.55,
        atkAnim: 0,
        s1Cooldown: 1.5,
        s1MaxCd: 4.5,
        s2Cooldown: 2.0,
        s2MaxCd: 7.5,
        dashTimer: 0,
        dashDirX: 1,
        dashDirY: 0,
        fillPrimary: '#7cb342',
        fillSecondary: '#33691e',
        ringColor: '#29b6f6',
        waypointIdx: 1,
        isRecalling: false
      },
      {
        id: 'blue_ally_d',
        name: 'TARO',
        flavor: 'Taro Boba',
        team: 'blue',
        lane: 'bot',
        isPlayer: false,
        x: -672,
        y: 55,
        spawnX: -672,
        spawnY: 55,
        vx: 0,
        vy: 0,
        angle: 0.4,
        radius: 16,
        speed: 148,
        hp: 100,
        maxHp: 100,
        alive: true,
        respawnTimer: 0,
        kills: 0,
        deaths: 0,
        streak: 0,
        inBush: false,
        bushId: -1,
        revealTimer: 0,
        hitFlash: 0,
        atkCooldown: 0,
        atkMaxCd: 0.55,
        atkAnim: 0,
        s1Cooldown: 1.5,
        s1MaxCd: 4.5,
        s2Cooldown: 2.0,
        s2MaxCd: 7.5,
        dashTimer: 0,
        dashDirX: 1,
        dashDirY: 0,
        fillPrimary: '#9575cd',
        fillSecondary: '#4527a0',
        ringColor: '#29b6f6',
        waypointIdx: 1,
        isRecalling: false
      },

      // Red Team
      {
        id: 'red_mid',
        name: 'RUBY',
        flavor: 'Strawberry Boba',
        team: 'red',
        lane: 'mid',
        isPlayer: false,
        x: 672,
        y: 0,
        spawnX: 672,
        spawnY: 0,
        vx: 0,
        vy: 0,
        angle: Math.PI,
        radius: 17,
        speed: 152,
        hp: 100,
        maxHp: 100,
        alive: true,
        respawnTimer: 0,
        kills: 0,
        deaths: 0,
        streak: 0,
        inBush: false,
        bushId: -1,
        revealTimer: 0,
        hitFlash: 0,
        atkCooldown: 0,
        atkMaxCd: 0.52,
        atkAnim: 0,
        s1Cooldown: 1.2,
        s1MaxCd: 4.5,
        s2Cooldown: 2.0,
        s2MaxCd: 7.5,
        dashTimer: 0,
        dashDirX: -1,
        dashDirY: 0,
        fillPrimary: '#ef5350',
        fillSecondary: '#8e0000',
        ringColor: '#ff3d3d',
        waypointIdx: 1,
        isRecalling: false
      },
      {
        id: 'red_top',
        name: 'THAI',
        flavor: 'Thai Tea Boba',
        team: 'red',
        lane: 'top',
        isPlayer: false,
        x: 672,
        y: -55,
        spawnX: 672,
        spawnY: -55,
        vx: 0,
        vy: 0,
        angle: Math.PI,
        radius: 16,
        speed: 148,
        hp: 100,
        maxHp: 100,
        alive: true,
        respawnTimer: 0,
        kills: 0,
        deaths: 0,
        streak: 0,
        inBush: false,
        bushId: -1,
        revealTimer: 0,
        hitFlash: 0,
        atkCooldown: 0,
        atkMaxCd: 0.55,
        atkAnim: 0,
        s1Cooldown: 1.8,
        s1MaxCd: 4.5,
        s2Cooldown: 2.0,
        s2MaxCd: 7.5,
        dashTimer: 0,
        dashDirX: -1,
        dashDirY: 0,
        fillPrimary: '#ff7043',
        fillSecondary: '#bf360c',
        ringColor: '#ff3d3d',
        waypointIdx: 1,
        isRecalling: false
      },
      {
        id: 'red_bot',
        name: 'LYCHEE',
        flavor: 'Lychee Rose Boba',
        team: 'red',
        lane: 'bot',
        isPlayer: false,
        x: 672,
        y: 55,
        spawnX: 672,
        spawnY: 55,
        vx: 0,
        vy: 0,
        angle: Math.PI,
        radius: 16,
        speed: 148,
        hp: 100,
        maxHp: 100,
        alive: true,
        respawnTimer: 0,
        kills: 0,
        deaths: 0,
        streak: 0,
        inBush: false,
        bushId: -1,
        revealTimer: 0,
        hitFlash: 0,
        atkCooldown: 0,
        atkMaxCd: 0.55,
        atkAnim: 0,
        s1Cooldown: 1.8,
        s1MaxCd: 4.5,
        s2Cooldown: 2.0,
        s2MaxCd: 7.5,
        dashTimer: 0,
        dashDirX: -1,
        dashDirY: 0,
        fillPrimary: '#ec407a',
        fillSecondary: '#880e4f',
        ringColor: '#ff3d3d',
        waypointIdx: 1,
        isRecalling: false
      }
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
        x: -672,
        y: 0,
        zoom: 1.0,
        wideZoom: false,
        shake: 0
      },
      bushes,
      turrets,
      heroes,
      minions: [],
      projectiles: [],
      particles: [],
      floatingTexts: [],
      announcer: {
        title: 'WELCOME TO BOBA LEGEND',
        subtitle: '3v3 ARENA • MINION WAVES ACTIVE!',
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

    const waveTemplate = [
      { role: 'melee', radius: 10, hp: 56, speed: 112, damage: 7, range: 24, atkCd: 0.95 },
      { role: 'melee', radius: 10, hp: 56, speed: 112, damage: 7, range: 24, atkCd: 0.95 },
      { role: 'ranged', radius: 8.5, hp: 40, speed: 112, damage: 9, range: 108, atkCd: 1.15 }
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
          const backOffset = idx * 24;
          const sideJitter = (idx % 2 === 0 ? -1 : 1) * 4;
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
      triggerAnnouncer('MINIONS DEPLOYED!', 'PUSH WITH BOBA PEARL WAVES', '#80cbc4', 2.2);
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
      life: 0.85,
      maxLife: 0.85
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
  // 4. TURRET & VISION HELPERS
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
      if (Math.hypot(ally.x - hero.x, ally.y - hero.y) < 52) return true;
    }
    for (const m of state.minions) {
      if (!m.alive || m.team !== observerTeam) continue;
      if (Math.hypot(m.x - hero.x, m.y - hero.y) < 48) return true;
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
      if (distAttacker <= t.dangerRadius && distVictim <= t.dangerRadius + 30) {
        t.aggroHero = attacker;
        t.aggroTimer = 2.5;
      }
    }
  }

  // --------------------------------------------------------------------------
  // 5. COMBAT ACTIONS (Basic Attack, Skill 1 Boba Shot, Skill 2 Straw Dash)
  // --------------------------------------------------------------------------
  function performBasicAttack(hero) {
    if (!hero.alive || hero.atkCooldown > 0) return;
    hero.atkCooldown = hero.atkMaxCd;
    hero.atkAnim = 0.2;
    hero.revealTimer = 1.4;

    if (hero.isPlayer) sfx.slash();

    const reach = 58;
    const damage = 14;
    let hitAny = false;

    for (const target of state.heroes) {
      if (!target.alive || target.team === hero.team) continue;
      const dx = target.x - hero.x;
      const dy = target.y - hero.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= reach + target.radius) {
        const angToTarget = Math.atan2(dy, dx);
        const diff = Math.abs(normalizeAngle(angToTarget - hero.angle));
        if (diff <= 1.35 || dist < 34) {
          applyDamageToHero(target, damage, hero);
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
        if (diff <= 1.4 || dist < 34) {
          applyDamageToMinion(m, damage + 4, hero);
          hitAny = true;
        }
      }
    }

    for (const t of state.turrets) {
      if (!t.alive || t.team === hero.team) continue;
      const dist = Math.hypot(t.x - hero.x, t.y - hero.y);
      if (dist <= reach + t.radius) {
        applyDamageToTurret(t, damage, hero);
        hitAny = true;
      }
    }

    if (hitAny && hero.isPlayer) {
      state.camera.shake = Math.max(state.camera.shake, 3);
    }
  }

  function performSkill1BobaShot(hero) {
    if (!hero.alive || hero.s1Cooldown > 0) return;
    hero.s1Cooldown = hero.s1MaxCd;
    hero.revealTimer = 1.6;

    if (hero.isPlayer) sfx.bobaShot();

    let aimAngle = hero.angle;
    if (hero.isPlayer && Math.hypot(hero.vx, hero.vy) < 10) {
      let bestDist = 295;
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
        bestDist = 260;
        for (const m of state.minions) {
          if (!m.alive || m.team === hero.team) continue;
          const d = Math.hypot(m.x - hero.x, m.y - hero.y);
          if (d < bestDist) {
            bestDist = d;
            aimAngle = Math.atan2(m.y - hero.y, m.x - hero.x);
          }
        }
      }
      hero.angle = aimAngle;
    }

    const speed = 460;
    state.projectiles.push({
      kind: 'boba_shot',
      team: hero.team,
      owner: hero,
      x: hero.x + Math.cos(aimAngle) * (hero.radius + 8),
      y: hero.y + Math.sin(aimAngle) * (hero.radius + 8),
      vx: Math.cos(aimAngle) * speed,
      vy: Math.sin(aimAngle) * speed,
      radius: 8,
      damage: 28,
      life: 0.72
    });

    spawnParticles(
      hero.x + Math.cos(aimAngle) * 18,
      hero.y + Math.sin(aimAngle) * 18,
      hero.team === 'blue' ? '#4fc3f7' : '#ff8a80',
      6,
      70,
      3.5
    );
  }

  function performSkill2StrawDash(hero) {
    if (!hero.alive || hero.s2Cooldown > 0) return;
    hero.s2Cooldown = hero.s2MaxCd;
    hero.dashTimer = 0.22;
    hero.dashDirX = Math.cos(hero.angle);
    hero.dashDirY = Math.sin(hero.angle);

    if (hero.isPlayer) sfx.dash();
    spawnParticles(hero.x, hero.y, '#fff59d', 10, 95, 4);
    spawnFloatingText(hero.x, hero.y - 22, 'STRAW DASH!', '#fff59d', 12);
  }

  function applyDamageToHero(target, amount, attacker) {
    if (!target.alive) return;
    target.hp = Math.max(0, target.hp - amount);
    target.hitFlash = 0.14;
    target.revealTimer = 1.4;

    if (attacker && attacker.isPlayer !== undefined) {
      alertTurretsOnHeroAttack({ ...attacker, isHero: true }, { ...target, isHero: true });
    }

    spawnParticles(target.x, target.y, target.team === 'blue' ? '#29b6f6' : '#ff5252', 6, 85, 3);
    spawnFloatingText(target.x, target.y - 24, `-${Math.round(amount)}`, '#ffeb3b', 13);

    if (target.hp <= 0) {
      handleHeroDeath(target, attacker);
    }
  }

  function applyDamageToMinion(minion, amount, attacker) {
    if (!minion.alive) return;
    minion.hp = Math.max(0, minion.hp - amount);
    minion.hitFlash = 0.12;

    spawnParticles(minion.x, minion.y, minion.team === 'blue' ? '#81d4fa' : '#ffab91', 4, 65, 2.5);

    if (minion.hp <= 0) {
      minion.alive = false;
      spawnParticles(minion.x, minion.y, minion.team === 'blue' ? '#29b6f6' : '#ff5252', 10, 95, 3.5);
      if (attacker && attacker.isPlayer) {
        sfx.bobaPop();
        spawnFloatingText(minion.x, minion.y - 16, '+POP!', '#80deea', 11);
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

    spawnParticles(victim.x, victim.y, victim.fillPrimary, 20, 150, 5);

    if (killer && killer.isPlayer !== undefined && killer.team !== victim.team) {
      killer.kills += 1;
      killer.streak += 1;
      if (killer.team === 'blue') state.blueKills += 1;
      else state.redKills += 1;

      if (!state.firstBloodDone) {
        state.firstBloodDone = true;
        sfx.killBanner(1);
        triggerAnnouncer(
          'FIRST BLOOD!',
          `${killer.name} (${killer.flavor}) SLAIN ${victim.name}`,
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
          `${killer.name} DEFEATED ${victim.name}`,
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

      if (turret.id === 'r_base') {
        state.gameOver = true;
        state.winner = 'blue';
        sfx.victory();
        triggerAnnouncer('VICTORY!', 'RED BASE TURRET DESTROYED!', '#4fc3f7', 5.0);
      } else if (turret.id === 'b_base') {
        state.gameOver = true;
        state.winner = 'red';
        sfx.defeat();
        triggerAnnouncer('DEFEAT!', 'BLUE BASE TURRET DESTROYED!', '#ff5252', 5.0);
      } else {
        const isBlueDestroyed = turret.team === 'blue';
        triggerAnnouncer(
          isBlueDestroyed ? 'OUR TURRET DESTROYED!' : 'TURRET DESTROYED!',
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
  // 6. INPUT SYSTEM (Virtual Analog + Action/Skill Buttons + Keyboard)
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

  let uiLayout = {
    joyBaseX: 120,
    joyBaseY: 0,
    joyRadius: 56,
    atkBtn: { x: 0, y: 0, r: 44, label: 'ATK' },
    s1Btn: { x: 0, y: 0, r: 31, label: 'S1' },
    s2Btn: { x: 0, y: 0, r: 31, label: 'S2' },
    fsBtn: { x: 0, y: 14, w: 68, h: 28 },
    zoomBtn: { x: 0, y: 14, w: 78, h: 28 },
    muteBtn: { x: 0, y: 14, w: 68, h: 28 },
    resetBtn: { x: 0, y: 14, w: 76, h: 28 },
    fsBannerBtn: { x: 0, y: 0, w: 300, h: 32 },
    playAgainBtn: { x: 0, y: 0, w: 190, h: 48 }
  };

  function updateUILayout() {
    const w = logicalW;
    const h = logicalH;
    uiLayout.joyBaseX = Math.max(92, Math.min(135, w * 0.14));
    uiLayout.joyBaseY = h - Math.max(90, Math.min(125, h * 0.22));
    uiLayout.joyRadius = Math.max(44, Math.min(60, Math.min(w, h) * 0.11));

    const rightMargin = Math.max(84, Math.min(120, w * 0.12));
    const bottomMargin = Math.max(84, Math.min(115, h * 0.2));
    const atkR = Math.max(36, Math.min(48, Math.min(w, h) * 0.095));
    const skillR = Math.round(atkR * 0.68);

    uiLayout.atkBtn = {
      x: w - rightMargin,
      y: h - bottomMargin,
      r: atkR,
      label: 'ATK'
    };

    const arcDist = atkR + skillR + 20;
    uiLayout.s1Btn = {
      x: uiLayout.atkBtn.x - Math.cos(0.32) * arcDist,
      y: uiLayout.atkBtn.y - Math.sin(0.32) * arcDist,
      r: skillR,
      label: 'SHOT'
    };
    uiLayout.s2Btn = {
      x: uiLayout.atkBtn.x - Math.cos(1.18) * arcDist,
      y: uiLayout.atkBtn.y - Math.sin(1.18) * arcDist,
      r: skillR,
      label: 'DASH'
    };

    // Responsive top-right utility buttons (zero overlap with center scoreboard)
    if (w < 860) {
      uiLayout.resetBtn = { x: w - 82, y: 14, w: 68, h: 26 };
      uiLayout.fsBtn = { x: w - 154, y: 14, w: 66, h: 26 };
      uiLayout.muteBtn = { x: w - 82, y: 44, w: 68, h: 26 };
      uiLayout.zoomBtn = { x: w - 154, y: 44, w: 66, h: 26 };
    } else {
      uiLayout.resetBtn = { x: w - 88, y: 14, w: 74, h: 28 };
      uiLayout.muteBtn = { x: w - 162, y: 14, w: 68, h: 28 };
      uiLayout.zoomBtn = { x: w - 246, y: 14, w: 78, h: 28 };
      uiLayout.fsBtn = { x: w - 320, y: 14, w: 68, h: 28 };
    }

    const bannerW = Math.min(310, w - 40);
    uiLayout.fsBannerBtn = {
      x: w / 2 - bannerW / 2,
      y: h - 54,
      w: bannerW,
      h: 30
    };

    uiLayout.playAgainBtn = { x: w / 2 - 95, y: h / 2 + 88, w: 190, h: 48 };
  }

  function resizeCanvas() {
    viewW = window.innerWidth || document.documentElement.clientWidth || 800;
    viewH = window.innerHeight || document.documentElement.clientHeight || 450;
    dpr = Math.min(window.devicePixelRatio || 1, 3);

    // Enforce landscape logical viewport even if browser/WebView blocks hardware rotation
    isRotatedPortrait = viewH > viewW;
    logicalW = isRotatedPortrait ? viewH : viewW;
    logicalH = isRotatedPortrait ? viewW : viewH;

    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);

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

  // Attempt immediate fullscreen & landscape on load (effective in WebView / standalone apps)
  enterFullscreenAndLandscape();

  window.addEventListener('keydown', (e) => {
    sfx.unlock();
    if (!manualFullscreenOff && (!isFullscreenActive() || isRotatedPortrait)) {
      enterFullscreenAndLandscape();
    }

    const k = e.key.toLowerCase();
    keys[k] = true;
    if (!state || state.gameOver) return;
    const player = state.heroes[0];
    if (k === ' ' || k === 'j') {
      e.preventDefault();
      performBasicAttack(player);
    } else if (k === 'q' || k === 'k') {
      e.preventDefault();
      performSkill1BobaShot(player);
    } else if (k === 'e' || k === 'l') {
      e.preventDefault();
      performSkill2StrawDash(player);
    } else if (k === 'f') {
      e.preventDefault();
      toggleFullscreen();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
  });

  function pointInRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  function handlePointerDown(id, x, y) {
    sfx.unlock();

    if (pointInRect(x, y, uiLayout.fsBtn)) {
      toggleFullscreen();
      return;
    }

    if (!isFullscreenActive() && pointInRect(x, y, uiLayout.fsBannerBtn)) {
      manualFullscreenOff = false;
      enterFullscreenAndLandscape();
      return;
    }

    // Automatically force fullscreen & landscape on first user interaction
    if (!manualFullscreenOff && (!isFullscreenActive() || isRotatedPortrait)) {
      enterFullscreenAndLandscape();
    }

    if (pointInRect(x, y, uiLayout.zoomBtn)) {
      state.camera.wideZoom = !state.camera.wideZoom;
      return;
    }
    if (pointInRect(x, y, uiLayout.muteBtn)) {
      sfx.muted = !sfx.muted;
      return;
    }
    if (pointInRect(x, y, uiLayout.resetBtn)) {
      initGame();
      return;
    }

    if (state.gameOver) {
      if (pointInRect(x, y, uiLayout.playAgainBtn)) {
        initGame();
      }
      return;
    }

    const player = state.heroes[0];

    if (Math.hypot(x - uiLayout.atkBtn.x, y - uiLayout.atkBtn.y) <= uiLayout.atkBtn.r * 1.25) {
      performBasicAttack(player);
      return;
    }
    if (Math.hypot(x - uiLayout.s1Btn.x, y - uiLayout.s1Btn.y) <= uiLayout.s1Btn.r * 1.3) {
      performSkill1BobaShot(player);
      return;
    }
    if (Math.hypot(x - uiLayout.s2Btn.x, y - uiLayout.s2Btn.y) <= uiLayout.s2Btn.r * 1.3) {
      performSkill2StrawDash(player);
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
    if (touchState.joyId === id) {
      touchState.joyCurrX = x;
      touchState.joyCurrY = y;
      updateJoystickVector();
    }
  }

  function handlePointerUp(id) {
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
      handlePointerUp(t.identifier);
    }
  }, { passive: false });

  canvas.addEventListener('touchcancel', (e) => {
    for (const t of e.changedTouches) {
      handlePointerUp(t.identifier);
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    const pt = toLogicalCoords(e.clientX, e.clientY);
    handlePointerDown('mouse', pt.x, pt.y);
  });
  window.addEventListener('mousemove', (e) => {
    const pt = toLogicalCoords(e.clientX, e.clientY);
    handlePointerMove('mouse', pt.x, pt.y);
  });
  window.addEventListener('mouseup', () => {
    handlePointerUp('mouse');
  });

  // --------------------------------------------------------------------------
  // 7. MINION AI & BOT HERO AI (Lane March, Wave Clash, Siege Protection)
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
      let bestDist = 155;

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
        bestDist = 165;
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
        bestDist = 140;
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
              const spd = 310;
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
                life: 0.52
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

        if (dist < 32 && m.waypointIdx < path.length - 1) {
          m.waypointIdx += 1;
        }
        m.angle = Math.atan2(dy, dx);
        m.vx = Math.cos(m.angle) * m.speed;
        m.vy = Math.sin(m.angle) * m.speed;
      }

      m.x += m.vx * dt;
      m.y += m.vy * dt;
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
    if (!bot.alive) return;

    const isBlue = bot.team === 'blue';
    const basePos = isBlue ? { x: -690, y: 0 } : { x: 690, y: 0 };
    const hpPercent = (bot.hp / bot.maxHp) * 100;

    if (hpPercent < 40) {
      bot.isRecalling = true;
    }

    if (bot.isRecalling) {
      if (bot.hp >= bot.maxHp) {
        bot.isRecalling = false;
        bot.waypointIdx = 1;
        spawnFloatingText(bot.x, bot.y - 24, 'FULL HP!', '#69f0ae', 12);
      } else {
        const dx = basePos.x - bot.x;
        const dy = basePos.y - bot.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 22) {
          bot.angle = Math.atan2(dy, dx);
          bot.vx = Math.cos(bot.angle) * bot.speed;
          bot.vy = Math.sin(bot.angle) * bot.speed;
          if (bot.s2Cooldown <= 0) {
            const threatClose = state.heroes.some(
              e => e.alive && e.team !== bot.team && Math.hypot(e.x - bot.x, e.y - bot.y) < 160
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
    let nearestEnemyDist = 230;
    for (const enemy of state.heroes) {
      if (!enemy.alive || enemy.team === bot.team) continue;
      if (!isHeroVisibleToTeam(enemy, bot.team)) continue;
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

      if (nearestEnemyDist < 215 && nearestEnemyDist > 55 && bot.s1Cooldown <= 0) {
        performSkill1BobaShot(bot);
      }

      if (nearestEnemyDist > 42) {
        bot.vx = Math.cos(bot.angle) * bot.speed;
        bot.vy = Math.sin(bot.angle) * bot.speed;
      } else {
        bot.vx = 0;
        bot.vy = 0;
        performBasicAttack(bot);
      }
      return;
    }

    let nearestMinion = null;
    let nearestMinionDist = 195;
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
      if (nearestMinionDist > 38) {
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
      ? [`r_${bot.lane}_out`, `r_${bot.lane}_in`, 'r_base']
      : [`b_${bot.lane}_out`, `b_${bot.lane}_in`, 'b_base'];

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
      if (distToWp < 42 && bot.waypointIdx < path.length - 1) {
        bot.waypointIdx += 1;
      }

      const distToTurret = Math.hypot(targetTurret.x - bot.x, targetTurret.y - bot.y);
      const hasFriendlyMinionTank = state.minions.some(
        m => m.alive && m.team === bot.team && Math.hypot(m.x - targetTurret.x, m.y - targetTurret.y) < targetTurret.dangerRadius
      );

      if (!hasFriendlyMinionTank && targetTurret.hp > 35 && distToTurret <= targetTurret.dangerRadius + 24) {
        bot.vx = 0;
        bot.vy = 0;
        return;
      }

      const goal = distToTurret < 220 ? targetTurret : wp;
      const dx = goal.x - bot.x;
      const dy = goal.y - bot.y;
      bot.angle = Math.atan2(dy, dx);

      if (distToTurret > targetTurret.radius + 32) {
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
  // 8. MAIN UPDATE LOOP
  // --------------------------------------------------------------------------
  function update(dt) {
    if (!state) return;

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

    const player = state.heroes[0];
    for (const hero of state.heroes) {
      if (hero.hitFlash > 0) hero.hitFlash = Math.max(0, hero.hitFlash - dt);
      if (hero.atkCooldown > 0) hero.atkCooldown = Math.max(0, hero.atkCooldown - dt);
      if (hero.atkAnim > 0) hero.atkAnim = Math.max(0, hero.atkAnim - dt);
      if (hero.s1Cooldown > 0) hero.s1Cooldown = Math.max(0, hero.s1Cooldown - dt);
      if (hero.s2Cooldown > 0) hero.s2Cooldown = Math.max(0, hero.s2Cooldown - dt);
      if (hero.revealTimer > 0) hero.revealTimer = Math.max(0, hero.revealTimer - dt);

      if (!hero.alive) {
        hero.respawnTimer -= dt;
        if (hero.respawnTimer <= 0) {
          hero.alive = true;
          hero.hp = hero.maxHp;
          hero.x = hero.spawnX;
          hero.y = hero.spawnY;
          hero.waypointIdx = 1;
          hero.isRecalling = false;
          spawnParticles(hero.x, hero.y, hero.ringColor, 14, 100, 4);
        }
        continue;
      }

      const ownBaseX = hero.team === 'blue' ? -690 : 690;
      if (Math.hypot(hero.x - ownBaseX, hero.y) < 88 && hero.hp < hero.maxHp) {
        hero.hp = Math.min(hero.maxHp, hero.hp + 28 * dt);
        if (Math.random() < 0.25) {
          spawnParticles(hero.x, hero.y, '#69f0ae', 1, 30, 3);
        }
      }

      if (hero.isPlayer) {
        let ix = touchState.joyVecX;
        let iy = touchState.joyVecY;
        if (keys['w'] || keys['arrowup']) iy -= 1;
        if (keys['s'] || keys['arrowdown']) iy += 1;
        if (keys['a'] || keys['arrowleft']) ix -= 1;
        if (keys['d'] || keys['arrowright']) ix += 1;

        const mag = Math.hypot(ix, iy);
        if (mag > 0.05) {
          const norm = Math.min(1, mag);
          const nx = (ix / mag) * norm;
          const ny = (iy / mag) * norm;
          hero.vx = nx * hero.speed;
          hero.vy = ny * hero.speed;
          hero.angle = Math.atan2(ny, nx);
        } else {
          hero.vx = 0;
          hero.vy = 0;
        }
      } else {
        updateBotAI(hero, dt);
      }

      if (hero.dashTimer > 0) {
        hero.dashTimer -= dt;
        const dashSpeed = 520;
        hero.x += hero.dashDirX * dashSpeed * dt;
        hero.y += hero.dashDirY * dashSpeed * dt;
        if (Math.random() < 0.65) {
          spawnParticles(hero.x, hero.y, '#fff9c4', 1, 25, 4);
        }
      } else {
        hero.x += hero.vx * dt;
        hero.y += hero.vy * dt;
      }

      const clamped = clampToArena(hero.x, hero.y, hero.radius + 4);
      hero.x = clamped.x;
      hero.y = clamped.y;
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

      turret.target = locked;

      if (locked && turret.fireCooldown <= 0) {
        turret.fireCooldown = 1.05;
        const ang = Math.atan2(locked.y - turret.y, locked.x - turret.x);
        const spd = 390;
        state.projectiles.push({
          kind: 'turret_shot',
          team: turret.team,
          owner: null,
          targetEntity: locked,
          x: turret.x,
          y: turret.y - 10,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          radius: 6,
          damage: turret.tier === 3 ? 22 : 16,
          life: 1.1
        });
        if (Math.hypot(turret.x - player.x, turret.y - player.y) < 420) {
          sfx.turretShot(turret.team === 'red');
        }
      }
    }

    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const p = state.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.projectiles.splice(i, 1);
        continue;
      }

      if (p.kind === 'turret_shot' && p.targetEntity && p.targetEntity.alive) {
        const ang = Math.atan2(p.targetEntity.y - p.y, p.targetEntity.x - p.x);
        const spd = 390;
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      let hit = false;

      for (const h of state.heroes) {
        if (!h.alive || h.team === p.team) continue;
        if (p.kind === 'turret_shot' && p.targetEntity && h !== p.targetEntity) continue;
        if (Math.hypot(h.x - p.x, h.y - p.y) <= h.radius + p.radius) {
          applyDamageToHero(h, p.damage, p.owner);
          if (p.owner && p.owner.isPlayer) sfx.bobaPop();
          hit = true;
          break;
        }
      }

      if (!hit) {
        for (const m of state.minions) {
          if (!m.alive || m.team === p.team) continue;
          if (p.kind === 'turret_shot' && p.targetEntity && m !== p.targetEntity) continue;
          if (Math.hypot(m.x - p.x, m.y - p.y) <= m.radius + p.radius) {
            applyDamageToMinion(m, p.damage, p.owner);
            hit = true;
            break;
          }
        }
      }

      if (!hit && (p.kind === 'boba_shot' || p.kind === 'minion_shot')) {
        for (const t of state.turrets) {
          if (!t.alive || t.team === p.team) continue;
          if (Math.hypot(t.x - p.x, t.y - p.y) <= t.radius + p.radius) {
            applyDamageToTurret(t, p.damage, p.owner);
            if (p.owner && p.owner.isPlayer) sfx.bobaPop();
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

    const targetZoom = state.camera.wideZoom ? 0.72 : 1.05;
    state.camera.zoom += (targetZoom - state.camera.zoom) * Math.min(1, dt * 6);
    state.camera.x += (player.x - state.camera.x) * Math.min(1, dt * 7.5);
    state.camera.y += (player.y - state.camera.y) * Math.min(1, dt * 7.5);
  }

  function updateParticlesAndTexts(dt) {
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
  // 9. RENDERING ENGINE (Crisp HD Flat 2D Vector Style + Translucent HUD)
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
    ctx.shadowBlur = 36;
    drawCapsulePath(ctx, sw, r);
    ctx.fillStyle = '#057a55';
    ctx.fill();
    ctx.restore();

    drawCapsulePath(ctx, sw, r - 6);
    ctx.strokeStyle = '#046c4e';
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.save();
    drawCapsulePath(ctx, sw, r - 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    for (let gx = -900; gx <= 900; gx += 120) {
      ctx.fillRect(gx, -420, 60, 840);
    }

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

    ctx.strokeStyle = 'rgba(255, 249, 196, 0.35)';
    ctx.lineWidth = 4;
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
    ctx.arc(-690, 0, 74, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(690, 0, 74, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(248, 113, 113, 0.35)';
    ctx.fill();
    ctx.lineWidth = 3;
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

      const barW = t.tier === 3 ? 54 : 38;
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

  function renderHeroes() {
    for (const h of state.heroes) {
      if (!h.alive) continue;
      if (!isHeroVisibleToTeam(h, 'blue')) continue;

      ctx.save();
      ctx.translate(h.x, h.y);

      if (h.inBush) {
        ctx.globalAlpha = 0.58;
      }

      ctx.beginPath();
      ctx.arc(0, 4, h.radius + 1, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fill();

      if (h.atkAnim > 0) {
        const progress = 1 - h.atkAnim / 0.2;
        ctx.save();
        ctx.rotate(h.angle);
        ctx.beginPath();
        ctx.arc(0, 0, h.radius + 32, -0.95 + progress * 0.4, 0.95);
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
      const barW = 34;
      const barH = 4.5;
      const barY = -h.radius - 11;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(-barW / 2, barY, barW, barH);
      ctx.fillStyle = h.team === 'blue' ? '#29b6f6' : '#ff5252';
      ctx.fillRect(-barW / 2 + 1, barY + 1, (barW - 2) * (h.hp / h.maxHp), barH - 2);

      ctx.font = `700 10px ${UI_FONT}`;
      ctx.textAlign = 'center';
      drawOutlinedText(
        h.inBush ? `${h.name} (HIDDEN)` : h.name,
        0,
        barY - 3,
        h.isPlayer ? '#fff59d' : '#ffffff',
        'rgba(0, 0, 0, 0.85)',
        2.4
      );

      ctx.restore();
    }
  }

  function renderProjectilesAndEffects() {
    for (const p of state.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === 'boba_shot') {
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 2, 0, Math.PI * 2);
        ctx.fillStyle = p.team === 'blue' ? 'rgba(79, 195, 247, 0.45)' : 'rgba(255, 82, 82, 0.45)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#261409';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(-2.5, -2.5, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.fill();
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

  // --------------------------------------------------------------------------
  // 10. HUD, LIVE MINIMAP, VIRTUAL CONTROLS & OVERLAYS
  // --------------------------------------------------------------------------
  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function renderHUD() {
    const w = logicalW;
    const h = logicalH;
    const player = state.heroes[0];

    // 1. Top-Center Scoreboard Bar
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

    // 2. Top-Left Live Minimap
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

    const mapScaleX = (mmW - 18) / 1690;
    const mapScaleY = (mmH - 14) / 770;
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

    ctx.strokeStyle = '#dfcc63';
    ctx.lineWidth = 2.2;
    for (const laneName of ['top', 'mid', 'bot']) {
      const pts = LANE_PATHS[laneName];
      ctx.beginPath();
      ctx.moveTo(pts[0].x * mapScaleX, pts[0].y * mapScaleY);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x * mapScaleX, pts[i].y * mapScaleY);
      }
      ctx.stroke();
    }

    for (const t of state.turrets) {
      if (!t.alive) continue;
      ctx.fillStyle = t.team === 'blue' ? '#29b6f6' : '#ff5252';
      const sz = t.tier === 3 ? 4.5 : 3;
      ctx.fillRect(t.x * mapScaleX - sz / 2, t.y * mapScaleY - sz / 2, sz, sz);
    }

    for (const m of state.minions) {
      if (!m.alive) continue;
      ctx.fillStyle = m.team === 'blue' ? '#4fc3f7' : '#ff8a80';
      ctx.fillRect(m.x * mapScaleX - 1, m.y * mapScaleY - 1, 2, 2);
    }

    for (const hero of state.heroes) {
      if (!hero.alive || !isHeroVisibleToTeam(hero, 'blue')) continue;
      ctx.beginPath();
      ctx.arc(hero.x * mapScaleX, hero.y * mapScaleY, hero.isPlayer ? 3.5 : 2.6, 0, Math.PI * 2);
      ctx.fillStyle = hero.isPlayer ? '#fff59d' : (hero.team === 'blue' ? '#81d4fa' : '#ff8a80');
      ctx.fill();
    }
    ctx.restore();

    // 3. Top-Right Utility Buttons (Fullscreen, Zoom, SFX, Restart)
    drawUtilityButton(uiLayout.fsBtn, isFullscreenActive() ? 'FS: ON' : 'FS: OFF', isFullscreenActive());
    drawUtilityButton(uiLayout.zoomBtn, state.camera.wideZoom ? 'ZOOM: WIDE' : 'ZOOM: NORM', false);
    drawUtilityButton(uiLayout.muteBtn, sfx.muted ? 'SFX: OFF' : 'SFX: ON', false);
    drawUtilityButton(uiLayout.resetBtn, 'RESTART', false);

    // 4. Announcer Banner
    if (state.announcer.timer > 0) {
      const alpha = Math.min(1, state.announcer.timer * 2.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      const bW = Math.min(400, w - 340);
      const bH = 50;
      const bX = w / 2 - bW / 2;
      const bY = 66;
      drawRoundedRect(bX, bY, bW, bH, 14);
      ctx.fillStyle = 'rgba(20, 12, 6, 0.76)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = state.announcer.color;
      ctx.stroke();

      ctx.font = `800 16px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = state.announcer.color;
      ctx.fillText(state.announcer.title, w / 2, bY + 22);

      ctx.font = `600 11px ${UI_FONT}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(state.announcer.subtitle, w / 2, bY + 38);
      ctx.restore();
    }

    // 5. Player Respawn Overlay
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

    // 6. Virtual Analog Joystick (Bottom-Left)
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

    // 7. Action & Skill Buttons (Bottom-Right)
    drawActionButton(uiLayout.atkBtn, player.atkCooldown, player.atkMaxCd, '#ffd54f', 'SPACE');
    drawActionButton(uiLayout.s1Btn, player.s1Cooldown, player.s1MaxCd, '#4fc3f7', 'Q');
    drawActionButton(uiLayout.s2Btn, player.s2Cooldown, player.s2MaxCd, '#81c784', 'E');

    // Fullscreen & Landscape quick-activation pill when not yet fullscreen
    if (!isFullscreenActive() && !manualFullscreenOff && !state.gameOver) {
      const fb = uiLayout.fsBannerBtn;
      ctx.save();
      drawRoundedRect(fb.x, fb.y, fb.w, fb.h, 15);
      ctx.fillStyle = 'rgba(20, 12, 6, 0.72)';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#ffd54f';
      ctx.stroke();

      ctx.font = `700 11px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd54f';
      ctx.fillText('TAP LAYAR UNTUK FULLSCREEN & LANDSCAPE', fb.x + fb.w / 2, fb.y + 19);
      ctx.restore();
    }

    ctx.save();
    ctx.font = `600 10px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fillText('WASD / Analog: Move  •  SPACE / ATK: Slash  •  Q / SHOT: Boba Pearl  •  E / DASH: Straw Dash', w / 2, h - 10);
    ctx.restore();

    // 8. Victory / Defeat Modal
    if (state.gameOver) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 8, 4, 0.72)';
      ctx.fillRect(0, 0, w, h);

      const cardW = 340;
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
        `Your K/D: ${player.kills} / ${player.deaths}   •   Time: ${clockStr}`,
        w / 2,
        cy + 118
      );

      const btn = uiLayout.playAgainBtn;
      drawRoundedRect(btn.x, btn.y, btn.w, btn.h, 24);
      ctx.fillStyle = state.winner === 'blue' ? '#0288d1' : '#d32f2f';
      ctx.fill();
      ctx.font = `800 15px ${UI_FONT}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText('PLAY AGAIN', btn.x + btn.w / 2, btn.y + 30);
      ctx.restore();
    }
  }

  function drawUtilityButton(rect, label, highlight = false) {
    ctx.save();
    drawRoundedRect(rect.x, rect.y, rect.w, rect.h, 8);
    ctx.fillStyle = highlight ? 'rgba(2, 136, 209, 0.55)' : 'rgba(20, 12, 6, 0.44)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = highlight ? '#4fc3f7' : 'rgba(255, 255, 255, 0.34)';
    ctx.stroke();

    ctx.font = `700 10px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 3.5);
    ctx.restore();
  }

  function drawActionButton(btn, cd, maxCd, accentColor, hotkey) {
    ctx.save();
    const ready = cd <= 0;

    ctx.beginPath();
    ctx.arc(btn.x, btn.y, btn.r, 0, Math.PI * 2);
    ctx.fillStyle = ready ? 'rgba(255, 255, 255, 0.22)' : 'rgba(20, 12, 8, 0.58)';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = ready ? accentColor : 'rgba(255, 255, 255, 0.25)';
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

    // Auto-rotate 90 degrees into Landscape when device/WebView is held vertically
    if (isRotatedPortrait) {
      ctx.translate(viewW, 0);
      ctx.rotate(Math.PI / 2);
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
    renderTurretDangerZones();
    renderTurrets();
    renderMinions();
    renderHeroes();
    renderBushes();
    renderProjectilesAndEffects();

    ctx.restore();

    renderHUD();

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 11. BOOTSTRAP & FIXED-CAP DELTA TIME LOOP
  // --------------------------------------------------------------------------
  initGame();
  let lastTime = performance.now();

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
