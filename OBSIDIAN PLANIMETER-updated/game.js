/**
 * G0947: OBSIDIAN PLANIMETER
 * Complete 2D HTML5 Canvas & JavaScript Territory-Tracing Game
 */

(() => {
  'use strict';

  // =========================================================================
  // GAME STATES & CONSTANTS
  // =========================================================================
  const GAME_STATES = {
    MENU: 'MENU',
    LEVEL_SELECT: 'LEVEL_SELECT',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    VICTORY: 'VICTORY'
  };

  const STORAGE_KEY = 'g0947_obsidian_planimeter_save_v1';

  // =========================================================================
  // SOUND ENGINE (Web Audio API Procedural Synthesis - Zero External Deps)
  // =========================================================================
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.musicVol = 0.45;
      this.sfxVol = 0.7;
      this.musicTimer = null;
      this.musicStep = 0;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
      if (!this.enabled) {
        this.stopMusic();
      }
    }

    playTone(freq, duration, type = 'sine', vol = 0.2, slideTo = null) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      }
      const peak = Math.max(0.001, vol * this.sfxVol);
      gain.gain.setValueAtTime(peak, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playButton() {
      this.playTone(520, 0.08, 'triangle', 0.16, 680);
    }

    playSelect() {
      this.playTone(440, 0.09, 'sine', 0.18, 587);
    }

    playWheelMove() {
      this.playTone(190 + Math.random() * 40, 0.045, 'triangle', 0.09, 140);
    }

    playTerritoryComplete() {
      if (!this.enabled) return;
      const notes = [392, 493.88, 587.33, 783.99];
      notes.forEach((n, i) => {
        setTimeout(() => this.playTone(n, 0.24, 'triangle', 0.22), i * 65);
      });
    }

    playShatter() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 0.28;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.32 * this.sfxVol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
    }

    playFogWarning() {
      this.playTone(135, 0.35, 'sawtooth', 0.08, 95);
    }

    playVictory() {
      if (!this.enabled) return;
      const fanfare = [392, 493.88, 587.33, 783.99, 987.77];
      fanfare.forEach((n, i) => {
        setTimeout(() => this.playTone(n, 0.32, 'triangle', 0.24), i * 110);
      });
    }

    playGameOver() {
      if (!this.enabled) return;
      const notes = [293.66, 261.63, 220, 146.83];
      notes.forEach((n, i) => {
        setTimeout(() => this.playTone(n, 0.34, 'sawtooth', 0.16), i * 130);
      });
    }

    startMusic() {
      if (!this.enabled || this.musicTimer) return;
      this.init();
      const scale = [146.83, 174.61, 220.0, 261.63, 293.66, 220.0, 196.0, 174.61];
      this.musicTimer = setInterval(() => {
        if (!this.enabled || !this.ctx || this.musicVol <= 0.01) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        const note = scale[this.musicStep % scale.length];
        this.musicStep++;
        osc.frequency.setValueAtTime(note, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.06 * this.musicVol, now + 0.12);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.75);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.78);
      }, 650);
    }

    stopMusic() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }
  }

  // =========================================================================
  // PARTICLE SYSTEM
  // =========================================================================
  class ParticleSystem {
    constructor() {
      this.particles = [];
    }

    emit(x, y, count, options = {}) {
      const {
        color = '#ff7b29',
        speedMin = 20,
        speedMax = 90,
        sizeMin = 2,
        sizeMax = 5,
        lifeMin = 0.4,
        lifeMax = 1.1,
        gravity = 0,
        shape = 'circle'
      } = options;

      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        const life = lifeMin + Math.random() * (lifeMax - lifeMin);
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: sizeMin + Math.random() * (sizeMax - sizeMin),
          life,
          maxLife: life,
          color,
          gravity,
          shape,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 8
        });
      }
    }

    emitLavaEmber(canvasW, canvasH) {
      if (this.particles.length > 220) return;
      this.particles.push({
        x: Math.random() * canvasW,
        y: canvasH + 10,
        vx: (Math.random() - 0.5) * 18,
        vy: -(22 + Math.random() * 38),
        size: 1.5 + Math.random() * 2.5,
        life: 2.5 + Math.random() * 2.5,
        maxLife: 4.5,
        color: Math.random() < 0.65 ? '#ff6a1a' : '#fbbf24',
        gravity: -4,
        shape: 'circle',
        rot: 0,
        vrot: 0
      });
    }

    update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
      }
    }

    draw(ctx) {
      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        if (p.shape === 'shard') {
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.moveTo(-p.size, -p.size * 0.6);
          ctx.lineTo(p.size, 0);
          ctx.lineTo(-p.size * 0.3, p.size);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    clear() {
      this.particles = [];
    }
  }

  // =========================================================================
  // GRID SYSTEM
  // =========================================================================
  class Grid {
    constructor(cols, rows, blockedCells = [], canvasW = 1120, canvasH = 680) {
      this.cols = cols;
      this.rows = rows;
      this.blockedCells = new Set(blockedCells.map(c => `${c.x},${c.y}`));
      this.blockedList = blockedCells;
      this.resize(canvasW, canvasH);
    }

    resize(canvasW, canvasH) {
      const padX = 140;
      const padY = 82;
      const availW = canvasW - padX * 2;
      const availH = canvasH - padY * 2;
      this.cellSize = Math.floor(Math.min(availW / this.cols, availH / this.rows));
      this.width = this.cellSize * this.cols;
      this.height = this.cellSize * this.rows;
      this.originX = Math.floor((canvasW - this.width) / 2);
      this.originY = Math.floor((canvasH - this.height) / 2) - 10;
    }

    gridToScreen(gx, gy) {
      return {
        x: this.originX + gx * this.cellSize,
        y: this.originY + gy * this.cellSize
      };
    }

    screenToNearestNode(sx, sy, maxDistRatio = 0.45) {
      const gx = Math.round((sx - this.originX) / this.cellSize);
      const gy = Math.round((sy - this.originY) / this.cellSize);
      if (gx < 0 || gx > this.cols || gy < 0 || gy > this.rows) return null;
      const pos = this.gridToScreen(gx, gy);
      const dist = Math.hypot(sx - pos.x, sy - pos.y);
      if (dist <= this.cellSize * maxDistRatio) {
        return { x: gx, y: gy };
      }
      return null;
    }

    isValidNode(gx, gy) {
      return gx >= 0 && gx <= this.cols && gy >= 0 && gy <= this.rows;
    }

    isCellBlocked(cx, cy) {
      return this.blockedCells.has(`${cx},${cy}`);
    }

    /**
     * An edge between two adjacent vertices (p1, p2) is blocked if BOTH cells
     * sharing it are blocked (or if it passes strictly through a blocked chasm).
     */
    isEdgeBlocked(p1, p2) {
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      if (Math.abs(dx) + Math.abs(dy) !== 1) return true;

      if (dx !== 0) {
        // Horizontal edge at y = p1.y, x from minX to minX+1
        const minX = Math.min(p1.x, p2.x);
        const topBlocked = p1.y - 1 < 0 || this.isCellBlocked(minX, p1.y - 1);
        const botBlocked = p1.y >= this.rows || this.isCellBlocked(minX, p1.y);
        return topBlocked && botBlocked;
      } else {
        // Vertical edge at x = p1.x, y from minY to minY+1
        const minY = Math.min(p1.y, p2.y);
        const leftBlocked = p1.x - 1 < 0 || this.isCellBlocked(p1.x - 1, minY);
        const rightBlocked = p1.x >= this.cols || this.isCellBlocked(p1.x, minY);
        return leftBlocked && rightBlocked;
      }
    }

    draw(ctx, cursor, showCoords, time) {
      // Draw obsidian quarry slab backdrop
      ctx.save();
      ctx.fillStyle = 'rgba(12, 10, 20, 0.92)';
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(this.originX - 18, this.originY - 18, this.width + 36, this.height + 36, 12);
      ctx.fill();
      ctx.stroke();

      // Draw individual cells (obsidian tiles or blocked crystal/chasm cells)
      for (let cy = 0; cy < this.rows; cy++) {
        for (let cx = 0; cx < this.cols; cx++) {
          const px = this.originX + cx * this.cellSize;
          const py = this.originY + cy * this.cellSize;
          if (this.isCellBlocked(cx, cy)) {
            // Volcanic chasm / crystal formation
            ctx.fillStyle = '#180c1c';
            ctx.fillRect(px + 1, py + 1, this.cellSize - 2, this.cellSize - 2);
            // Glowing lava vein inside blocked cell
            ctx.strokeStyle = 'rgba(255, 106, 26, 0.55)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(px + 6, py + this.cellSize - 6);
            ctx.lineTo(px + this.cellSize * 0.5, py + this.cellSize * 0.45);
            ctx.lineTo(px + this.cellSize - 6, py + 6);
            ctx.stroke();

            // Translucent crystal shard
            ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
            ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
            ctx.beginPath();
            ctx.moveTo(px + this.cellSize * 0.5, py + 7);
            ctx.lineTo(px + this.cellSize - 8, py + this.cellSize * 0.55);
            ctx.lineTo(px + this.cellSize * 0.5, py + this.cellSize - 7);
            ctx.lineTo(px + 8, py + this.cellSize * 0.45);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            // Obsidian tile
            ctx.fillStyle = (cx + cy) % 2 === 0 ? 'rgba(20, 18, 32, 0.85)' : 'rgba(15, 13, 25, 0.85)';
            ctx.fillRect(px + 1, py + 1, this.cellSize - 2, this.cellSize - 2);
          }
        }
      }

      // Draw grid boundary lines
      ctx.strokeStyle = 'rgba(245, 184, 65, 0.24)';
      ctx.lineWidth = 1.25;
      for (let gx = 0; gx <= this.cols; gx++) {
        const x = this.originX + gx * this.cellSize;
        ctx.beginPath();
        ctx.moveTo(x, this.originY);
        ctx.lineTo(x, this.originY + this.height);
        ctx.stroke();
      }
      for (let gy = 0; gy <= this.rows; gy++) {
        const y = this.originY + gy * this.cellSize;
        ctx.beginPath();
        ctx.moveTo(this.originX, y);
        ctx.lineTo(this.originX + this.width, y);
        ctx.stroke();
      }

      // Draw intersection nodes
      for (let gy = 0; gy <= this.rows; gy++) {
        for (let gx = 0; gx <= this.cols; gx++) {
          const { x, y } = this.gridToScreen(gx, gy);
          const isCursor = cursor && cursor.x === gx && cursor.y === gy;
          ctx.beginPath();
          ctx.arc(x, y, isCursor ? 6.5 : 3.2, 0, Math.PI * 2);
          ctx.fillStyle = isCursor ? '#fbbf24' : 'rgba(251, 191, 36, 0.55)';
          ctx.fill();

          if (isCursor) {
            const pulse = 10 + Math.sin(time * 6) * 2.5;
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(x, y, pulse, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      // Optional coordinate labels
      if (showCoords) {
        ctx.fillStyle = 'rgba(159, 152, 176, 0.65)';
        ctx.font = '11px monospace';
        ctx.textAlign = 'center';
        for (let gx = 0; gx <= this.cols; gx++) {
          ctx.fillText(String(gx), this.originX + gx * this.cellSize, this.originY - 22);
        }
        ctx.textAlign = 'right';
        for (let gy = 0; gy <= this.rows; gy++) {
          ctx.fillText(String(gy), this.originX - 24, this.originY + gy * this.cellSize + 4);
        }
      }
      ctx.restore();
    }
  }

  // =========================================================================
  // PLANIMETER SYSTEM (Trace, Self-Intersection Prevention & Exact Shoelace Area)
  // =========================================================================
  class Planimeter {
    constructor(grid) {
      this.grid = grid;
      this.points = [];
    }

    reset() {
      this.points = [];
    }

    isClosed() {
      if (this.points.length < 4) return false;
      const first = this.points[0];
      const last = this.points[this.points.length - 1];
      return first.x === last.x && first.y === last.y;
    }

    getTraceLength() {
      return Math.max(0, this.points.length - 1);
    }

    /**
     * Attempts to add a grid intersection (gx, gy) to the trace.
     * Returns { ok: boolean, reason?: string, closed?: boolean }
     */
    addPoint(gx, gy) {
      if (!this.grid.isValidNode(gx, gy)) {
        return { ok: false, reason: 'Out of bounds' };
      }

      if (this.isClosed()) {
        return { ok: false, reason: 'Loop already closed. Press Enter to validate or R to reset.' };
      }

      if (this.points.length === 0) {
        this.points.push({ x: gx, y: gy });
        return { ok: true, closed: false };
      }

      const last = this.points[this.points.length - 1];
      if (last.x === gx && last.y === gy) {
        return { ok: false, reason: 'Same point' };
      }

      const dist = Math.abs(gx - last.x) + Math.abs(gy - last.y);
      if (dist !== 1) {
        return { ok: false, reason: 'Move to an adjacent horizontal or vertical intersection.' };
      }

      if (this.grid.isEdgeBlocked(last, { x: gx, y: gy })) {
        return { ok: false, reason: 'Blocked by obsidian chasm!' };
      }

      // Prevent backtracking immediately onto previous segment
      if (this.points.length >= 2) {
        const prev = this.points[this.points.length - 2];
        if (prev.x === gx && prev.y === gy) {
          return { ok: false, reason: 'Use Backspace to undo instead of backtracking.' };
        }
      }

      // Check closing loop onto points[0]
      const first = this.points[0];
      if (gx === first.x && gy === first.y) {
        if (this.points.length < 4) {
          return { ok: false, reason: 'Need at least 4 edges to enclose a territory.' };
        }
        this.points.push({ x: gx, y: gy });
        return { ok: true, closed: true };
      }

      // Prevent self-intersection with any existing vertex
      for (let i = 1; i < this.points.length; i++) {
        if (this.points[i].x === gx && this.points[i].y === gy) {
          return { ok: false, reason: 'Self-intersection is not allowed!' };
        }
      }

      this.points.push({ x: gx, y: gy });
      return { ok: true, closed: false };
    }

    undo() {
      if (this.points.length > 0) {
        this.points.pop();
        return true;
      }
      return false;
    }

    /**
     * Exact polygon area using the Shoelace Formula.
     * Returns 0 if not closed.
     */
    calculateArea() {
      if (!this.isClosed()) return 0;
      let sum = 0;
      const n = this.points.length - 1;
      for (let i = 0; i < n; i++) {
        const p1 = this.points[i];
        const p2 = this.points[i + 1];
        sum += p1.x * p2.y - p2.x * p1.y;
      }
      return Math.abs(sum) / 2;
    }

    /**
     * Returns list of grid cells {x, y} strictly enclosed by the closed polygon.
     */
    getEnclosedCells() {
      if (!this.isClosed()) return [];
      const cells = [];
      const poly = this.points;
      for (let cy = 0; cy < this.grid.rows; cy++) {
        for (let cx = 0; cx < this.grid.cols; cx++) {
          if (Planimeter.pointInPolygon(cx + 0.5, cy + 0.5, poly)) {
            cells.push({ x: cx, y: cy });
          }
        }
      }
      return cells;
    }

    static pointInPolygon(px, py, poly) {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i].x, yi = poly[i].y;
        const xj = poly[j].x, yj = poly[j].y;
        const intersect = ((yi > py) !== (yj > py)) &&
          (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi);
        if (intersect) inside = !inside;
      }
      return inside;
    }

    draw(ctx, time, targetArea) {
      if (this.points.length === 0) return;

      const closed = this.isClosed();
      const enclosedCells = closed ? this.getEnclosedCells() : [];
      const area = closed ? this.calculateArea() : 0;
      const hasBlockedInside = enclosedCells.some(c => this.grid.isCellBlocked(c.x, c.y));

      ctx.save();

      // Highlight enclosed cells
      if (closed && enclosedCells.length > 0) {
        const isExact = area === targetArea && !hasBlockedInside;
        ctx.fillStyle = isExact
          ? 'rgba(52, 211, 153, 0.28)'
          : 'rgba(248, 113, 113, 0.24)';
        for (const c of enclosedCells) {
          const px = this.grid.originX + c.x * this.grid.cellSize;
          const py = this.grid.originY + c.y * this.grid.cellSize;
          ctx.fillRect(px + 2, py + 2, this.grid.cellSize - 4, this.grid.cellSize - 4);
        }
      }

      // Draw traced boundary path
      if (this.points.length >= 2) {
        ctx.strokeStyle = closed
          ? (area === targetArea && !hasBlockedInside ? '#34d399' : '#f87171')
          : '#38bdf8';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 12;

        ctx.beginPath();
        const p0 = this.grid.gridToScreen(this.points[0].x, this.points[0].y);
        ctx.moveTo(p0.x, p0.y);
        for (let i = 1; i < this.points.length; i++) {
          const p = this.grid.gridToScreen(this.points[i].x, this.points[i].y);
          ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Draw trace vertices & start beacon
      for (let i = 0; i < this.points.length; i++) {
        const pt = this.grid.gridToScreen(this.points[i].x, this.points[i].y);
        if (i === 0) {
          const r = 7 + Math.sin(time * 5) * 1.5;
          ctx.fillStyle = '#ff7b29';
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = '#7dd3fc';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  // =========================================================================
  // BOUNDARY WHEEL
  // =========================================================================
  class BoundaryWheel {
    constructor(x, y, isPrimary = true) {
      this.x = x;
      this.y = y;
      this.targetX = x;
      this.targetY = y;
      this.angle = 0;
      this.isPrimary = isPrimary;
      this.radius = isPrimary ? 14 : 11;
    }

    setTarget(x, y) {
      this.targetX = x;
      this.targetY = y;
    }

    update(dt) {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.5) {
        const step = Math.min(1, dt * 14);
        this.x += dx * step;
        this.y += dy * step;
        this.angle += (dist * step) / this.radius;
      } else if (!this.isPrimary) {
        this.angle += dt * 1.4;
      }
    }

    draw(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.angle);

      // Outer golden/vitric ring
      ctx.strokeStyle = this.isPrimary ? '#fbbf24' : '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = this.isPrimary ? 'rgba(251, 191, 36, 0.7)' : 'rgba(56, 189, 248, 0.6)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Spokes
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -this.radius, Math.sin(a) * -this.radius);
        ctx.lineTo(Math.cos(a) * this.radius, Math.sin(a) * this.radius);
        ctx.stroke();
      }

      // Center jewel
      ctx.fillStyle = this.isPrimary ? '#ff6a1a' : '#a855f7';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  // =========================================================================
  // TERRITORY SYSTEM
  // =========================================================================
  class Territory {
    constructor(config) {
      this.id = config.id;
      this.label = config.label;
      this.targetArea = config.targetArea;
      this.anchorCell = config.anchorCell; // {x, y} cell that must be enclosed
      this.completed = false;
      this.enclosedCells = [];
    }

    containsCell(cells, targetCell) {
      return cells.some(c => c.x === targetCell.x && c.y === targetCell.y);
    }

    drawCompleted(ctx, grid) {
      if (!this.completed || this.enclosedCells.length === 0) return;
      ctx.save();
      ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
      ctx.lineWidth = 1.5;
      for (const c of this.enclosedCells) {
        const px = grid.originX + c.x * grid.cellSize;
        const py = grid.originY + c.y * grid.cellSize;
        ctx.fillRect(px + 2, py + 2, grid.cellSize - 4, grid.cellSize - 4);
        ctx.strokeRect(px + 2, py + 2, grid.cellSize - 4, grid.cellSize - 4);
      }
      ctx.restore();
    }

    drawAnchorIndicator(ctx, grid, time, fogOpacityAtPoint) {
      if (this.completed) return;
      const px = grid.originX + (this.anchorCell.x + 0.5) * grid.cellSize;
      const py = grid.originY + (this.anchorCell.y + 0.5) * grid.cellSize;

      const alpha = Math.max(0.06, 1 - fogOpacityAtPoint);
      ctx.save();
      ctx.globalAlpha = alpha;
      const pulse = 1 + Math.sin(time * 4) * 0.12;
      ctx.translate(px, py);
      ctx.scale(pulse, pulse);

      // Glowing golden crystal beacon
      ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(11, 0);
      ctx.lineTo(0, 13);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(this.targetArea), 0, 0);
      ctx.restore();
    }
  }

  // =========================================================================
  // DRIFTING FOG SYSTEM
  // =========================================================================
  class Fog {
    constructor(speed = 0) {
      this.speed = speed;
      this.phase = 0;
      this.clouds = [];
      for (let i = 0; i < 14; i++) {
        this.clouds.push({
          x: Math.random() * 1120,
          y: Math.random() * 680,
          r: 110 + Math.random() * 140,
          vx: (0.4 + Math.random() * 0.7) * (i % 2 === 0 ? 1 : -0.7),
          color: i % 2 === 0 ? 'rgba(147, 51, 234, 0.22)' : 'rgba(56, 189, 248, 0.16)'
        });
      }
    }

    update(dt, canvasW) {
      if (this.speed <= 0) return;
      this.phase += dt * this.speed;
      for (const c of this.clouds) {
        c.x += c.vx * this.speed * 55 * dt;
        if (c.x - c.r > canvasW) c.x = -c.r;
        if (c.x + c.r < 0) c.x = canvasW + c.r;
      }
    }

    /**
     * Returns overall visibility 0..1 (1 = clear, 0.2 = heavy fog).
     */
    getVisibility() {
      if (this.speed <= 0) return 1;
      const wave = (Math.sin(this.phase * 0.9) + 1) * 0.5; // 0..1
      return Math.max(0.18, 1 - wave * Math.min(0.82, 0.45 + this.speed * 0.35));
    }

    /**
     * Computes how much fog obscures a specific screen point (px, py),
     * keeping points near the player's cursor/wheel clearly visible!
     */
    getObscurationAt(px, py, revealX, revealY) {
      if (this.speed <= 0) return 0;
      const vis = this.getVisibility();
      const baseFog = 1 - vis;
      const dist = Math.hypot(px - revealX, py - revealY);
      if (dist < 130) {
        return baseFog * (dist / 130) * 0.35;
      }
      return Math.min(0.95, baseFog * 1.15);
    }

    draw(ctx, canvasW, canvasH, revealX, revealY) {
      if (this.speed <= 0) return;
      const vis = this.getVisibility();
      const density = 1 - vis;

      ctx.save();
      for (const c of this.clouds) {
        const grad = ctx.createRadialGradient(c.x, c.y, c.r * 0.1, c.x, c.y, c.r);
        grad.addColorStop(0, c.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = Math.min(0.85, 0.25 + density * 0.8);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft lantern reveal halo around cursor/wheel
      const lantern = ctx.createRadialGradient(revealX, revealY, 35, revealX, revealY, 175);
      lantern.addColorStop(0, 'rgba(251, 191, 36, 0.08)');
      lantern.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = lantern;
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.restore();
    }
  }

  // =========================================================================
  // CLEAVAGE PLANE OBSTACLE SYSTEM
  // =========================================================================
  class Obstacle {
    /**
     * config: { orientation: 'h'|'v', lineIndex: number, start: number, end: number, period: number, phaseOffset: number }
     * Represents a cleavage-plane fissure along a grid line segment.
     */
    constructor(config) {
      this.orientation = config.orientation;
      this.lineIndex = config.lineIndex;
      this.start = config.start;
      this.end = config.end;
      this.period = config.period || 7.0;
      this.timer = config.phaseOffset || 0;
      this.state = 'DORMANT'; // DORMANT | WARNING | ACTIVE
      this.justShattered = false;
    }

    update(dt) {
      this.justShattered = false;
      this.timer = (this.timer + dt) % this.period;
      const ratio = this.timer / this.period;
      const prev = this.state;
      if (ratio < 0.45) {
        this.state = 'DORMANT';
      } else if (ratio < 0.72) {
        this.state = 'WARNING';
      } else {
        this.state = 'ACTIVE';
      }
      if (prev !== 'ACTIVE' && this.state === 'ACTIVE') {
        this.justShattered = true;
      }
    }

    /**
     * Checks if a traced edge (p1 -> p2) lies on or crosses this active cleavage plane.
     */
    collidesWithEdge(p1, p2) {
      if (this.state !== 'ACTIVE') return false;
      if (this.orientation === 'h') {
        if (p1.y === this.lineIndex && p2.y === this.lineIndex) {
          const minX = Math.min(p1.x, p2.x);
          const maxX = Math.max(p1.x, p2.x);
          return minX >= this.start && maxX <= this.end;
        }
        // Crossing perpendicular edge through horizontal fissure
        if (p1.x === p2.x && p1.x > this.start && p1.x < this.end) {
          const minY = Math.min(p1.y, p2.y);
          const maxY = Math.max(p1.y, p2.y);
          return minY < this.lineIndex && maxY > this.lineIndex;
        }
      } else {
        if (p1.x === this.lineIndex && p2.x === this.lineIndex) {
          const minY = Math.min(p1.y, p2.y);
          const maxY = Math.max(p1.y, p2.y);
          return minY >= this.start && maxY <= this.end;
        }
      }
      return false;
    }

    collidesWithTrace(points) {
      if (this.state !== 'ACTIVE' || points.length < 2) return false;
      for (let i = 0; i < points.length - 1; i++) {
        if (this.collidesWithEdge(points[i], points[i + 1])) return true;
      }
      return false;
    }

    draw(ctx, grid, time) {
      if (this.state === 'DORMANT') return;

      const pStart = this.orientation === 'h'
        ? grid.gridToScreen(this.start, this.lineIndex)
        : grid.gridToScreen(this.lineIndex, this.start);
      const pEnd = this.orientation === 'h'
        ? grid.gridToScreen(this.end, this.lineIndex)
        : grid.gridToScreen(this.lineIndex, this.end);

      ctx.save();
      if (this.state === 'WARNING') {
        const blink = 0.45 + Math.abs(Math.sin(time * 9)) * 0.5;
        ctx.strokeStyle = `rgba(255, 154, 60, ${blink})`;
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(pStart.x, pStart.y);
        ctx.lineTo(pEnd.x, pEnd.y);
        ctx.stroke();
      } else if (this.state === 'ACTIVE') {
        ctx.strokeStyle = '#ff3b1f';
        ctx.lineWidth = 7;
        ctx.shadowColor = '#ff6a1a';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(pStart.x, pStart.y);
        ctx.lineTo(pEnd.x, pEnd.y);
        ctx.stroke();

        // White-hot fissure core
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2;
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.moveTo(pStart.x, pStart.y);
        ctx.lineTo(pEnd.x, pEnd.y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // =========================================================================
  // PLAYER CLASS
  // =========================================================================
  class Player {
    constructor() {
      this.cursor = { x: 0, y: 0 };
      this.lives = 3;
      this.score = 0;
      this.invalidAttempts = 0;
      this.hazardHits = 0;
    }

    resetForLevel(lives = 3) {
      this.cursor = { x: 0, y: 0 };
      this.lives = lives;
      this.invalidAttempts = 0;
      this.hazardHits = 0;
    }
  }

  // =========================================================================
  // FIVE UNIQUE SOLVABLE LEVELS
  // =========================================================================
  const LEVELS = [
    {
      id: 1,
      name: 'Level 1 – Obsidian Awakening',
      shortDesc: '5×5 tutorial sector. Trace a closed loop enclosing 6 cells.',
      objective: 'Trace a closed boundary around the golden beacon enclosing EXACTLY 6 cells.',
      cols: 5,
      rows: 5,
      timeLimit: 180,
      lives: 3,
      fogSpeed: 0,
      wheelCount: 1,
      blockedCells: [],
      targets: [
        { id: 't1', label: 'Awakening Core', targetArea: 6, anchorCell: { x: 2, y: 2 } }
      ],
      obstacles: []
    },
    {
      id: 2,
      name: 'Level 2 – Split Quarry',
      shortDesc: '7×7 split-lane quarry with drifting fog and 2 target areas.',
      objective: 'Enclose BOTH split-lane beacons: Left Sector (6 cells) and Right Sector (8 cells).',
      cols: 7,
      rows: 7,
      timeLimit: 165,
      lives: 3,
      fogSpeed: 0.38,
      wheelCount: 2,
      blockedCells: [
        { x: 3, y: 0 }, { x: 3, y: 1 }, { x: 3, y: 2 },
        { x: 3, y: 4 }, { x: 3, y: 5 }, { x: 3, y: 6 }
      ],
      targets: [
        { id: 't1', label: 'West Vein', targetArea: 6, anchorCell: { x: 1, y: 3 } },
        { id: 't2', label: 'East Vein', targetArea: 8, anchorCell: { x: 5, y: 3 } }
      ],
      obstacles: []
    },
    {
      id: 3,
      name: 'Level 3 – Shattered Boundaries',
      shortDesc: '8×8 irregular quarry with cleavage-plane hazards and 2 wheels.',
      objective: 'Trace irregular territories of 7 and 9 cells while avoiding shattering cleavage planes!',
      cols: 8,
      rows: 8,
      timeLimit: 155,
      lives: 3,
      fogSpeed: 0.45,
      wheelCount: 2,
      blockedCells: [
        { x: 2, y: 2 }, { x: 5, y: 5 }
      ],
      targets: [
        { id: 't1', label: 'North Shard', targetArea: 7, anchorCell: { x: 2, y: 1 } },
        { id: 't2', label: 'South Shard', targetArea: 9, anchorCell: { x: 5, y: 6 } }
      ],
      obstacles: [
        { orientation: 'h', lineIndex: 4, start: 1, end: 4, period: 7.5, phaseOffset: 0 },
        { orientation: 'v', lineIndex: 4, start: 4, end: 7, period: 7.5, phaseOffset: 3.7 }
      ]
    },
    {
      id: 4,
      name: 'Level 4 – Fog of Obsidian',
      shortDesc: '9×9 dense fog sector with 3 targets and cycling cleavage planes.',
      objective: 'Navigate thick quarry fog to enclose 3 territories: 5, 7, and 10 cells.',
      cols: 9,
      rows: 9,
      timeLimit: 150,
      lives: 3,
      fogSpeed: 0.78,
      wheelCount: 3,
      blockedCells: [
        { x: 4, y: 1 }, { x: 4, y: 4 }, { x: 4, y: 7 }
      ],
      targets: [
        { id: 't1', label: 'Amber Pocket', targetArea: 5, anchorCell: { x: 1, y: 2 } },
        { id: 't2', label: 'Cobalt Pocket', targetArea: 7, anchorCell: { x: 7, y: 2 } },
        { id: 't3', label: 'Deep Basin', targetArea: 10, anchorCell: { x: 4, y: 6 } }
      ],
      obstacles: [
        { orientation: 'h', lineIndex: 3, start: 1, end: 4, period: 6.8, phaseOffset: 0 },
        { orientation: 'h', lineIndex: 6, start: 5, end: 8, period: 6.8, phaseOffset: 2.2 },
        { orientation: 'v', lineIndex: 6, start: 1, end: 4, period: 8.0, phaseOffset: 4.1 }
      ]
    },
    {
      id: 5,
      name: 'Level 5 – Volcanic Master Planimeter',
      shortDesc: '10×10 grand finale: rapid fog, 4 fissures, and 3 exact territories.',
      objective: 'Master the quarry! Enclose West (8), East (11), and Final Exit Territory (12).',
      cols: 10,
      rows: 10,
      timeLimit: 165,
      lives: 3,
      fogSpeed: 1.05,
      wheelCount: 3,
      blockedCells: [
        { x: 4, y: 0 }, { x: 4, y: 1 }, { x: 5, y: 8 }, { x: 5, y: 9 }
      ],
      targets: [
        { id: 't1', label: 'West Crucible', targetArea: 8, anchorCell: { x: 1, y: 4 } },
        { id: 't2', label: 'East Crucible', targetArea: 11, anchorCell: { x: 8, y: 4 } },
        { id: 't3', label: 'Final Exit Core', targetArea: 12, anchorCell: { x: 5, y: 5 } }
      ],
      obstacles: [
        { orientation: 'h', lineIndex: 2, start: 1, end: 4, period: 6.2, phaseOffset: 0 },
        { orientation: 'h', lineIndex: 7, start: 6, end: 9, period: 6.2, phaseOffset: 3.1 },
        { orientation: 'v', lineIndex: 3, start: 5, end: 8, period: 7.2, phaseOffset: 1.5 },
        { orientation: 'v', lineIndex: 7, start: 2, end: 5, period: 7.2, phaseOffset: 4.5 }
      ]
    }
  ];

  // =========================================================================
  // MAIN GAME CONTROLLER
  // =========================================================================
  class Game {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');

      this.sound = new SoundEngine();
      this.particles = new ParticleSystem();
      this.player = new Player();

      this.state = GAME_STATES.MENU;
      this.prevOverlayReturn = GAME_STATES.MENU;
      this.currentLevelIdx = 0;
      this.time = 0;
      this.timeRemaining = 180;
      this.isMouseDragging = false;
      this.showCoords = true;
      this.fogWarnCooldown = 0;

      this.grid = null;
      this.planimeter = null;
      this.wheels = [];
      this.territories = [];
      this.fog = null;
      this.obstacles = [];
      this.activeTargetIdx = 0;

      this.progress = this.loadProgress();
      this.bindDOM();
      this.bindInputs();
      this.syncSoundButtons();
      this.renderLevelSelect();
      this.showScreen(GAME_STATES.MENU);

      this.lastFrame = performance.now();
      requestAnimationFrame((ts) => this.loop(ts));
    }

    loadProgress() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            unlockedLevel: Math.max(1, Math.min(LEVELS.length, parsed.unlockedLevel || 1)),
            bestScores: parsed.bestScores || {}
          };
        }
      } catch (_) {}
      return { unlockedLevel: 1, bestScores: {} };
    }

    saveProgress() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
      } catch (_) {}
    }

    bindDOM() {
      this.el = {
        hudBar: document.getElementById('hud-bar'),
        objBanner: document.getElementById('objective-banner'),
        controlsBar: document.getElementById('game-controls-bar'),
        hudLevel: document.getElementById('hud-level'),
        hudGrid: document.getElementById('hud-grid'),
        hudScore: document.getElementById('hud-score'),
        hudTargetArea: document.getElementById('hud-target-area'),
        hudCurrentArea: document.getElementById('hud-current-area'),
        hudTraceLen: document.getElementById('hud-trace-len'),
        hudProgress: document.getElementById('hud-progress'),
        hudTimer: document.getElementById('hud-timer'),
        hudLives: document.getElementById('hud-lives'),
        hudFogBar: document.getElementById('hud-fog-bar'),
        hudFogPct: document.getElementById('hud-fog-pct'),
        hudHazardStatus: document.getElementById('hud-hazard-status'),
        hudObjective: document.getElementById('hud-objective'),
        hudFeedback: document.getElementById('hud-feedback'),

        screenMenu: document.getElementById('screen-menu'),
        screenLevelSelect: document.getElementById('screen-level-select'),
        screenInstructions: document.getElementById('screen-instructions'),
        screenSettings: document.getElementById('screen-settings'),
        screenPaused: document.getElementById('screen-paused'),
        screenLevelComplete: document.getElementById('screen-level-complete'),
        screenGameOver: document.getElementById('screen-game-over'),
        screenVictory: document.getElementById('screen-victory'),

        levelGrid: document.getElementById('level-grid'),
        pauseLevelName: document.getElementById('pause-level-name'),
        lcStats: document.getElementById('lc-stats'),
        goReason: document.getElementById('go-reason'),
        goStats: document.getElementById('go-stats'),
        victoryStats: document.getElementById('victory-stats'),

        btnMenuSound: document.getElementById('btn-menu-sound'),
        btnPauseSound: document.getElementById('btn-pause-sound'),
        btnHudSound: document.getElementById('btn-hud-sound'),
        chkSound: document.getElementById('chk-sound'),
        rngMusic: document.getElementById('rng-music'),
        rngSfx: document.getElementById('rng-sfx'),
        chkCoords: document.getElementById('chk-coords')
      };

      // Menu buttons
      document.getElementById('btn-play').addEventListener('click', () => {
        this.sound.playButton();
        this.startLevel(this.progress.unlockedLevel - 1);
      });
      document.getElementById('btn-level-select').addEventListener('click', () => {
        this.sound.playButton();
        this.renderLevelSelect();
        this.showScreen(GAME_STATES.LEVEL_SELECT);
      });
      document.getElementById('btn-instructions').addEventListener('click', () => {
        this.sound.playButton();
        this.prevOverlayReturn = GAME_STATES.MENU;
        this.hideAllScreens();
        this.el.screenInstructions.classList.remove('hidden');
      });
      document.getElementById('btn-settings').addEventListener('click', () => {
        this.sound.playButton();
        this.hideAllScreens();
        this.el.screenSettings.classList.remove('hidden');
      });
      this.el.btnMenuSound.addEventListener('click', () => this.toggleSound());

      // Level select buttons
      document.getElementById('btn-levels-back').addEventListener('click', () => {
        this.sound.playButton();
        this.showScreen(GAME_STATES.MENU);
      });
      document.getElementById('btn-reset-progress').addEventListener('click', () => {
        this.sound.playButton();
        this.progress = { unlockedLevel: 1, bestScores: {} };
        this.saveProgress();
        this.renderLevelSelect();
      });

      // Instructions & Settings back
      document.getElementById('btn-inst-back').addEventListener('click', () => {
        this.sound.playButton();
        this.el.screenInstructions.classList.add('hidden');
        this.showScreen(this.prevOverlayReturn);
      });
      document.getElementById('btn-settings-back').addEventListener('click', () => {
        this.sound.playButton();
        this.el.screenSettings.classList.add('hidden');
        this.showScreen(GAME_STATES.MENU);
      });

      this.el.chkSound.addEventListener('change', (e) => {
        this.sound.setEnabled(e.target.checked);
        this.syncSoundButtons();
      });
      this.el.rngMusic.addEventListener('input', (e) => {
        this.sound.musicVol = Number(e.target.value) / 100;
      });
      this.el.rngSfx.addEventListener('input', (e) => {
        this.sound.sfxVol = Number(e.target.value) / 100;
      });
      this.el.chkCoords.addEventListener('change', (e) => {
        this.showCoords = e.target.checked;
      });

      // Gameplay HUD & Action bar
      this.el.btnHudSound.addEventListener('click', () => this.toggleSound());
      document.getElementById('btn-hud-pause').addEventListener('click', () => this.pauseGame());
      document.getElementById('btn-undo').addEventListener('click', () => this.undoTrace());
      document.getElementById('btn-reset-trace').addEventListener('click', () => this.resetTrace());
      document.getElementById('btn-validate').addEventListener('click', () => this.validateTerritory());

      // Pause menu
      document.getElementById('btn-resume').addEventListener('click', () => this.resumeGame());
      document.getElementById('btn-pause-restart').addEventListener('click', () => {
        this.sound.playButton();
        this.startLevel(this.currentLevelIdx);
      });
      document.getElementById('btn-pause-instructions').addEventListener('click', () => {
        this.sound.playButton();
        this.prevOverlayReturn = GAME_STATES.PAUSED;
        this.hideAllScreens();
        this.el.screenInstructions.classList.remove('hidden');
      });
      this.el.btnPauseSound.addEventListener('click', () => this.toggleSound());
      document.getElementById('btn-pause-menu').addEventListener('click', () => {
        this.sound.playButton();
        this.sound.stopMusic();
        this.showScreen(GAME_STATES.MENU);
      });

      // Level complete
      document.getElementById('btn-next-level').addEventListener('click', () => {
        this.sound.playButton();
        if (this.currentLevelIdx + 1 < LEVELS.length) {
          this.startLevel(this.currentLevelIdx + 1);
        } else {
          this.showVictory();
        }
      });
      document.getElementById('btn-lc-replay').addEventListener('click', () => {
        this.sound.playButton();
        this.startLevel(this.currentLevelIdx);
      });
      document.getElementById('btn-lc-menu').addEventListener('click', () => {
        this.sound.playButton();
        this.showScreen(GAME_STATES.MENU);
      });

      // Game Over
      document.getElementById('btn-go-retry').addEventListener('click', () => {
        this.sound.playButton();
        this.startLevel(this.currentLevelIdx);
      });
      document.getElementById('btn-go-levels').addEventListener('click', () => {
        this.sound.playButton();
        this.renderLevelSelect();
        this.showScreen(GAME_STATES.LEVEL_SELECT);
      });
      document.getElementById('btn-go-menu').addEventListener('click', () => {
        this.sound.playButton();
        this.showScreen(GAME_STATES.MENU);
      });

      // Final Victory
      document.getElementById('btn-vic-levels').addEventListener('click', () => {
        this.sound.playButton();
        this.renderLevelSelect();
        this.showScreen(GAME_STATES.LEVEL_SELECT);
      });
      document.getElementById('btn-vic-menu').addEventListener('click', () => {
        this.sound.playButton();
        this.showScreen(GAME_STATES.MENU);
      });
    }

    bindInputs() {
      window.addEventListener('keydown', (e) => {
        if (this.state === GAME_STATES.PLAYING) {
          const key = e.key.toLowerCase();
          if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'backspace', 'enter'].includes(key)) {
            e.preventDefault();
          }
          if (key === 'arrowup' || key === 'w') this.moveCursor(0, -1);
          else if (key === 'arrowdown' || key === 's') this.moveCursor(0, 1);
          else if (key === 'arrowleft' || key === 'a') this.moveCursor(-1, 0);
          else if (key === 'arrowright' || key === 'd') this.moveCursor(1, 0);
          else if (key === ' ') this.selectCurrentCursorNode();
          else if (key === 'enter') this.validateTerritory();
          else if (key === 'backspace') this.undoTrace();
          else if (key === 'r') this.resetTrace();
          else if (key === 'escape' || key === 'p') this.pauseGame();
        } else if (this.state === GAME_STATES.PAUSED) {
          if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
            this.resumeGame();
          }
        }
      });

      const getCanvasPos = (evt) => {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        return {
          x: (evt.clientX - rect.left) * scaleX,
          y: (evt.clientY - rect.top) * scaleY
        };
      };

      this.canvas.addEventListener('mousedown', (e) => {
        if (this.state !== GAME_STATES.PLAYING || !this.grid) return;
        const pos = getCanvasPos(e);
        const node = this.grid.screenToNearestNode(pos.x, pos.y);
        if (node) {
          this.isMouseDragging = true;
          this.player.cursor = { ...node };
          this.tryTracePoint(node.x, node.y);
        }
      });

      this.canvas.addEventListener('mousemove', (e) => {
        if (this.state !== GAME_STATES.PLAYING || !this.grid) return;
        const pos = getCanvasPos(e);
        const node = this.grid.screenToNearestNode(pos.x, pos.y);
        if (node) {
          this.player.cursor = { ...node };
          if (this.isMouseDragging) {
            this.tryTracePoint(node.x, node.y);
          }
        }
      });

      window.addEventListener('mouseup', () => {
        this.isMouseDragging = false;
      });
    }

    toggleSound() {
      this.sound.setEnabled(!this.sound.enabled);
      if (this.sound.enabled && this.state === GAME_STATES.PLAYING) {
        this.sound.startMusic();
      }
      this.syncSoundButtons();
      this.sound.playButton();
    }

    syncSoundButtons() {
      const on = this.sound.enabled;
      this.el.btnMenuSound.textContent = on ? '🔊 Sound: ON' : '🔇 Sound: OFF';
      this.el.btnPauseSound.textContent = on ? '🔊 Sound: ON' : '🔇 Sound: OFF';
      this.el.btnHudSound.textContent = on ? '🔊' : '🔇';
      this.el.chkSound.checked = on;
    }

    hideAllScreens() {
      [
        this.el.screenMenu,
        this.el.screenLevelSelect,
        this.el.screenInstructions,
        this.el.screenSettings,
        this.el.screenPaused,
        this.el.screenLevelComplete,
        this.el.screenGameOver,
        this.el.screenVictory
      ].forEach(s => s.classList.add('hidden'));
    }

    showScreen(state) {
      this.state = state;
      this.hideAllScreens();

      const inPlayOrPause = state === GAME_STATES.PLAYING || state === GAME_STATES.PAUSED;
      this.el.hudBar.classList.toggle('hidden', !inPlayOrPause);
      this.el.objBanner.classList.toggle('hidden', !inPlayOrPause);
      this.el.controlsBar.classList.toggle('hidden', state !== GAME_STATES.PLAYING);

      if (state === GAME_STATES.MENU) this.el.screenMenu.classList.remove('hidden');
      else if (state === GAME_STATES.LEVEL_SELECT) this.el.screenLevelSelect.classList.remove('hidden');
      else if (state === GAME_STATES.PAUSED) this.el.screenPaused.classList.remove('hidden');
      else if (state === GAME_STATES.LEVEL_COMPLETE) this.el.screenLevelComplete.classList.remove('hidden');
      else if (state === GAME_STATES.GAME_OVER) this.el.screenGameOver.classList.remove('hidden');
      else if (state === GAME_STATES.VICTORY) this.el.screenVictory.classList.remove('hidden');
    }

    renderLevelSelect() {
      this.el.levelGrid.innerHTML = '';
      LEVELS.forEach((lvl, idx) => {
        const unlocked = lvl.id <= this.progress.unlockedLevel;
        const best = this.progress.bestScores[lvl.id] || 0;
        const card = document.createElement('div');
        card.className = `level-card ${unlocked ? '' : 'locked'}`;
        card.innerHTML = `
          <h3>${lvl.name}</h3>
          <div class="level-meta">
            <span>Grid: ${lvl.cols}×${lvl.rows}</span>
            <span>Best: ${best}</span>
          </div>
          <p>${lvl.shortDesc}</p>
          <button class="btn ${unlocked ? 'btn-primary' : ''}" ${unlocked ? '' : 'disabled'}>
            ${unlocked ? '▶ Play Sector' : '🔒 Locked'}
          </button>
        `;
        const btn = card.querySelector('button');
        if (unlocked) {
          btn.addEventListener('click', () => {
            this.sound.playButton();
            this.startLevel(idx);
          });
        }
        this.el.levelGrid.appendChild(card);
      });
    }

    startLevel(idx) {
      this.currentLevelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
      const cfg = LEVELS[this.currentLevelIdx];

      this.grid = new Grid(cfg.cols, cfg.rows, cfg.blockedCells, this.canvas.width, this.canvas.height);
      this.planimeter = new Planimeter(this.grid);
      this.fog = new Fog(cfg.fogSpeed);
      this.territories = cfg.targets.map(t => new Territory(t));
      this.obstacles = cfg.obstacles.map(o => new Obstacle(o));
      this.activeTargetIdx = 0;

      this.player.resetForLevel(cfg.lives);
      if (this.currentLevelIdx === 0) {
        this.player.score = 0;
      }
      this.timeRemaining = cfg.timeLimit;
      this.particles.clear();

      // Setup boundary wheels
      const startScreen = this.grid.gridToScreen(0, 0);
      this.wheels = [new BoundaryWheel(startScreen.x, startScreen.y, true)];
      for (let i = 1; i < cfg.wheelCount; i++) {
        const t = this.territories[Math.min(i, this.territories.length - 1)];
        const pos = this.grid.gridToScreen(t.anchorCell.x + 0.5, t.anchorCell.y + 0.5);
        this.wheels.push(new BoundaryWheel(pos.x, pos.y, false));
      }

      this.setFeedback('');
      this.el.hudObjective.textContent = cfg.objective;
      this.el.pauseLevelName.textContent = cfg.name;
      this.showScreen(GAME_STATES.PLAYING);
      this.sound.startMusic();
      this.updateHUD();
    }

    pauseGame() {
      if (this.state !== GAME_STATES.PLAYING) return;
      this.sound.playButton();
      this.showScreen(GAME_STATES.PAUSED);
    }

    resumeGame() {
      if (this.state !== GAME_STATES.PAUSED) return;
      this.sound.playButton();
      this.showScreen(GAME_STATES.PLAYING);
    }

    moveCursor(dx, dy) {
      if (!this.grid) return;
      const nx = Math.max(0, Math.min(this.grid.cols, this.player.cursor.x + dx));
      const ny = Math.max(0, Math.min(this.grid.rows, this.player.cursor.y + dy));
      this.player.cursor = { x: nx, y: ny };
    }

    selectCurrentCursorNode() {
      this.tryTracePoint(this.player.cursor.x, this.player.cursor.y);
    }

    tryTracePoint(gx, gy) {
      if (!this.planimeter) return;
      const prevLen = this.planimeter.points.length;
      const res = this.planimeter.addPoint(gx, gy);
      if (!res.ok) {
        if (res.reason && res.reason !== 'Same point') {
          this.setFeedback(res.reason);
        }
        return;
      }

      // Check immediate collision with active cleavage-plane obstacle
      if (this.planimeter.points.length >= 2) {
        const p1 = this.planimeter.points[this.planimeter.points.length - 2];
        const p2 = this.planimeter.points[this.planimeter.points.length - 1];
        if (this.obstacles.some(o => o.collidesWithEdge(p1, p2))) {
          this.handleHazardCollision(p2);
          return;
        }
      }

      const pos = this.grid.gridToScreen(gx, gy);
      this.wheels[0].setTarget(pos.x, pos.y);
      this.particles.emit(pos.x, pos.y, 7, { color: '#38bdf8', speedMin: 15, speedMax: 55 });

      if (prevLen === 0) {
        this.sound.playSelect();
        this.setFeedback('Trace started! Connect back to the orange beacon.');
      } else if (res.closed) {
        this.sound.playSelect();
        const area = this.planimeter.calculateArea();
        this.setFeedback(`Loop closed (Area: ${area}). Press Enter to validate!`);
      } else {
        this.sound.playWheelMove();
      }
      this.updateHUD();
    }

    undoTrace() {
      if (!this.planimeter) return;
      if (this.planimeter.undo()) {
        this.sound.playButton();
        const pts = this.planimeter.points;
        if (pts.length > 0) {
          const last = pts[pts.length - 1];
          const pos = this.grid.gridToScreen(last.x, last.y);
          this.wheels[0].setTarget(pos.x, pos.y);
        }
        this.setFeedback('Last point undone.');
        this.updateHUD();
      }
    }

    resetTrace() {
      if (!this.planimeter) return;
      this.planimeter.reset();
      this.sound.playButton();
      const pos = this.grid.gridToScreen(this.player.cursor.x, this.player.cursor.y);
      this.wheels[0].setTarget(pos.x, pos.y);
      this.setFeedback('Trace reset.');
      this.updateHUD();
    }

    validateTerritory() {
      if (!this.planimeter || !this.planimeter.isClosed()) {
        this.setFeedback('Close the boundary loop first before validating!');
        return;
      }

      const area = this.planimeter.calculateArea();
      const cells = this.planimeter.getEnclosedCells();

      // Ensure no blocked crystal/chasm cells inside
      if (cells.some(c => this.grid.isCellBlocked(c.x, c.y))) {
        this.penalizeInvalidAttempt('Cannot enclose volcanic chasm/crystal cells!');
        return;
      }

      // Ensure no overlap with already-completed territories
      for (const doneT of this.territories) {
        if (!doneT.completed) continue;
        const overlap = cells.some(c => doneT.enclosedCells.some(dc => dc.x === c.x && dc.y === c.y));
        if (overlap) {
          this.penalizeInvalidAttempt('Territory overlaps an already calibrated sector!');
          return;
        }
      }

      // Match against an uncompleted target whose anchorCell is inside the enclosed cells AND exact area matches
      const matched = this.territories.find(t =>
        !t.completed &&
        t.targetArea === area &&
        t.containsCell(cells, t.anchorCell)
      );

      if (!matched) {
        const active = this.getActiveTarget();
        if (active && area !== active.targetArea) {
          this.penalizeInvalidAttempt(`Area is ${area}, but target requires ${active.targetArea}!`);
        } else {
          this.penalizeInvalidAttempt('Must enclose an uncalibrated golden target beacon!');
        }
        return;
      }

      // Success!
      matched.completed = true;
      matched.enclosedCells = cells;
      this.sound.playTerritoryComplete();

      // Score reward: exact area + trace efficiency
      const efficiencyBonus = Math.max(20, 120 - this.planimeter.getTraceLength() * 3);
      this.player.score += matched.targetArea * 50 + efficiencyBonus;

      // Celebration particles
      for (const c of cells) {
        const p = this.grid.gridToScreen(c.x + 0.5, c.y + 0.5);
        this.particles.emit(p.x, p.y, 10, { color: '#34d399', speedMin: 30, speedMax: 110 });
      }

      this.planimeter.reset();
      this.setFeedback(`${matched.label} calibrated! (+${matched.targetArea * 50 + efficiencyBonus} pts)`);

      if (this.territories.every(t => t.completed)) {
        this.completeLevel();
      } else {
        this.activeTargetIdx = this.territories.findIndex(t => !t.completed);
        this.updateHUD();
      }
    }

    penalizeInvalidAttempt(msg) {
      this.player.invalidAttempts++;
      this.player.lives--;
      this.player.score = Math.max(0, this.player.score - 40);
      this.sound.playShatter();
      this.setFeedback(msg);
      this.planimeter.reset();
      this.updateHUD();

      if (this.player.lives <= 0) {
        this.triggerGameOver('Your planimeter shattered after too many invalid attempts.');
      }
    }

    handleHazardCollision(node) {
      this.player.hazardHits++;
      this.player.lives--;
      this.player.score = Math.max(0, this.player.score - 60);
      this.sound.playShatter();

      const pos = this.grid.gridToScreen(node.x, node.y);
      this.particles.emit(pos.x, pos.y, 24, {
        color: '#ff6a1a',
        speedMin: 40,
        speedMax: 160,
        gravity: 220,
        shape: 'shard'
      });

      this.planimeter.reset();
      this.setFeedback('Hit an active cleavage plane! Trace shattered (-1 Life).');
      this.updateHUD();

      if (this.player.lives <= 0) {
        this.triggerGameOver('Shattered by an obsidian cleavage plane.');
      }
    }

    completeLevel() {
      this.sound.stopMusic();
      const timeBonus = Math.floor(this.timeRemaining) * 5;
      const hazardBonus = this.player.hazardHits === 0 ? 150 : 0;
      this.player.score += timeBonus + hazardBonus;

      const cfg = LEVELS[this.currentLevelIdx];
      if (cfg.id >= this.progress.unlockedLevel && cfg.id < LEVELS.length) {
        this.progress.unlockedLevel = cfg.id + 1;
      }
      const prevBest = this.progress.bestScores[cfg.id] || 0;
      if (this.player.score > prevBest) {
        this.progress.bestScores[cfg.id] = this.player.score;
      }
      this.saveProgress();

      this.el.lcStats.innerHTML = `
        <div class="stat-item"><span>Sector</span><strong>${cfg.name}</strong></div>
        <div class="stat-item"><span>Total Score</span><strong>${this.player.score}</strong></div>
        <div class="stat-item"><span>Time Bonus</span><strong>+${timeBonus}</strong></div>
        <div class="stat-item"><span>Hazard-Free Bonus</span><strong>+${hazardBonus}</strong></div>
      `;

      const nextBtn = document.getElementById('btn-next-level');
      nextBtn.textContent = this.currentLevelIdx + 1 < LEVELS.length ? 'Next Level →' : 'Claim Final Victory →';

      this.sound.playVictory();
      this.showScreen(GAME_STATES.LEVEL_COMPLETE);
    }

    triggerGameOver(reason) {
      this.sound.stopMusic();
      this.sound.playGameOver();
      const cfg = LEVELS[this.currentLevelIdx];
      this.el.goReason.textContent = reason;
      this.el.goStats.innerHTML = `
        <div class="stat-item"><span>Sector</span><strong>${cfg.name}</strong></div>
        <div class="stat-item"><span>Score</span><strong>${this.player.score}</strong></div>
        <div class="stat-item"><span>Targets Done</span><strong>${this.territories.filter(t => t.completed).length} / ${this.territories.length}</strong></div>
        <div class="stat-item"><span>Best Score</span><strong>${this.progress.bestScores[cfg.id] || 0}</strong></div>
      `;
      this.showScreen(GAME_STATES.GAME_OVER);
    }

    showVictory() {
      this.sound.stopMusic();
      this.sound.playVictory();
      const totalBest = Object.values(this.progress.bestScores).reduce((a, b) => a + b, 0);
      this.el.victoryStats.innerHTML = `
        <div class="stat-item"><span>Sectors Cleared</span><strong>5 / 5</strong></div>
        <div class="stat-item"><span>Final Run Score</span><strong>${this.player.score}</strong></div>
        <div class="stat-item"><span>Combined Best</span><strong>${totalBest}</strong></div>
        <div class="stat-item"><span>Rank</span><strong>Grand Planimeter Master</strong></div>
      `;
      this.showScreen(GAME_STATES.VICTORY);
    }

    getActiveTarget() {
      return this.territories.find(t => !t.completed) || null;
    }

    setFeedback(msg) {
      this.el.hudFeedback.textContent = msg;
    }

    updateHUD() {
      if (!this.grid) return;
      const cfg = LEVELS[this.currentLevelIdx];
      const activeTarget = this.getActiveTarget();
      const currentArea = this.planimeter.calculateArea();
      const doneCount = this.territories.filter(t => t.completed).length;

      this.el.hudLevel.textContent = `${cfg.id} / ${LEVELS.length}`;
      this.el.hudGrid.textContent = `${cfg.cols}×${cfg.rows}`;
      this.el.hudScore.textContent = String(this.player.score);
      this.el.hudTargetArea.textContent = activeTarget ? String(activeTarget.targetArea) : '—';

      this.el.hudCurrentArea.textContent = String(currentArea);
      this.el.hudCurrentArea.classList.remove('match', 'over');
      if (activeTarget && this.planimeter.isClosed()) {
        if (currentArea === activeTarget.targetArea) this.el.hudCurrentArea.classList.add('match');
        else this.el.hudCurrentArea.classList.add('over');
      }

      this.el.hudTraceLen.textContent = String(this.planimeter.getTraceLength());
      this.el.hudProgress.textContent = `${doneCount} / ${this.territories.length}`;

      const mins = Math.floor(Math.max(0, this.timeRemaining) / 60);
      const secs = Math.floor(Math.max(0, this.timeRemaining) % 60);
      this.el.hudTimer.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

      this.el.hudLives.textContent = '♥'.repeat(Math.max(0, this.player.lives)) || '✕';

      const visPct = Math.round(this.fog.getVisibility() * 100);
      this.el.hudFogBar.style.width = `${visPct}%`;
      this.el.hudFogPct.textContent = `${visPct}%`;

      const hasActive = this.obstacles.some(o => o.state === 'ACTIVE');
      const hasWarn = this.obstacles.some(o => o.state === 'WARNING');
      this.el.hudHazardStatus.classList.remove('safe', 'warn', 'critical');
      if (hasActive) {
        this.el.hudHazardStatus.textContent = 'ACTIVE!';
        this.el.hudHazardStatus.classList.add('critical');
      } else if (hasWarn) {
        this.el.hudHazardStatus.textContent = 'CRACKING';
        this.el.hudHazardStatus.classList.add('warn');
      } else {
        this.el.hudHazardStatus.textContent = 'CALM';
        this.el.hudHazardStatus.classList.add('safe');
      }
    }

    loop(ts) {
      const dt = Math.min(0.05, (ts - this.lastFrame) / 1000);
      this.lastFrame = ts;
      this.time += dt;

      this.update(dt);
      this.render();

      requestAnimationFrame((nextTs) => this.loop(nextTs));
    }

    update(dt) {
      // Ambient lava embers on all screens
      if (Math.random() < 0.35) {
        this.particles.emitLavaEmber(this.canvas.width, this.canvas.height);
      }
      this.particles.update(dt);

      if (this.state !== GAME_STATES.PLAYING) return;

      this.timeRemaining -= dt;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.updateHUD();
        this.triggerGameOver('Time expired before all quarry sectors were calibrated.');
        return;
      }

      this.fog.update(dt, this.canvas.width);
      if (this.fogWarnCooldown > 0) this.fogWarnCooldown -= dt;
      if (this.fog.speed > 0 && this.fog.getVisibility() < 0.32 && this.fogWarnCooldown <= 0) {
        this.sound.playFogWarning();
        this.fogWarnCooldown = 6.0;
      }

      for (const obs of this.obstacles) {
        obs.update(dt);
        if (obs.justShattered) {
          this.sound.playShatter();
        }
        if (obs.collidesWithTrace(this.planimeter.points)) {
          const last = this.planimeter.points[this.planimeter.points.length - 1];
          this.handleHazardCollision(last);
          break;
        }
      }

      for (const w of this.wheels) {
        w.update(dt);
      }

      this.updateHUD();
    }

    render() {
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;

      // Volcanic quarry background
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.35, 60, w * 0.5, h * 0.5, w * 0.72);
      bg.addColorStop(0, '#1b1128');
      bg.addColorStop(0.55, '#0b0912');
      bg.addColorStop(1, '#050408');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle glowing lava cracks in background
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 94, 26, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(40, h - 30);
      ctx.lineTo(190, h - 140);
      ctx.lineTo(260, h - 110);
      ctx.moveTo(w - 50, 70);
      ctx.lineTo(w - 210, 175);
      ctx.lineTo(w - 160, 260);
      ctx.stroke();
      ctx.restore();

      if (this.grid && (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.PAUSED)) {
        const cursorPos = this.grid.gridToScreen(this.player.cursor.x, this.player.cursor.y);

        this.grid.draw(ctx, this.player.cursor, this.showCoords, this.time);

        for (const t of this.territories) {
          t.drawCompleted(ctx, this.grid);
          const ax = this.grid.originX + (t.anchorCell.x + 0.5) * this.grid.cellSize;
          const ay = this.grid.originY + (t.anchorCell.y + 0.5) * this.grid.cellSize;
          const fogAlpha = this.fog.getObscurationAt(ax, ay, cursorPos.x, cursorPos.y);
          t.drawAnchorIndicator(ctx, this.grid, this.time, fogAlpha);
        }

        for (const obs of this.obstacles) {
          obs.draw(ctx, this.grid, this.time);
        }

        const activeTarget = this.getActiveTarget();
        this.planimeter.draw(ctx, this.time, activeTarget ? activeTarget.targetArea : 0);

        for (const wheel of this.wheels) {
          wheel.draw(ctx);
        }

        this.fog.draw(ctx, w, h, cursorPos.x, cursorPos.y);
      }

      this.particles.draw(ctx);
    }
  }

  // Expose classes for optional testing and boot game
  window.ObsidianPlanimeter = {
    GAME_STATES,
    LEVELS,
    Grid,
    Planimeter,
    BoundaryWheel,
    Territory,
    Fog,
    Obstacle,
    Player,
    ParticleSystem,
    SoundEngine,
    Game
  };

  window.addEventListener('DOMContentLoaded', () => {
    window.__game = new Game();
  });
})();
