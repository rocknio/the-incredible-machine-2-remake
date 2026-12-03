import {
  DEFAULT_GRAVITY,
  LaserSegment,
  LevelDefinition,
  PART_SPECS,
  PartBlueprint,
  Particle,
  RopeLink,
  RuntimePart,
  RuntimeRope,
  RuntimeWire,
  SimEvent,
  WireLink,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

export interface ObjectiveStatus {
  description: string;
  completed: boolean;
}

export interface SimulationSnapshot {
  running: boolean;
  won: boolean;
  elapsed: number;
  gravity: number;
  objectives: ObjectiveStatus[];
  partsCount: number;
  parts: Array<{
    id: string;
    type: string;
    x: number;
    y: number;
    width: number;
    angleDeg: number;
    vx: number;
    vy: number;
    destroyed: boolean;
    activated: boolean;
    inGoalId?: string;
  }>;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

/** Distance from point P to segment AB, plus closest point */
function closestPointOnSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { x: number; y: number; t: number; dist: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  let t = 0;
  if (lenSq > 1e-6) {
    t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  }
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  return { x: cx, y: cy, t, dist: Math.hypot(px - cx, py - cy) };
}

/** Segment-segment intersection for laser raycasting */
function raySegmentIntersect(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number | null {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const denom = dx * vy - dy * vx;
  if (Math.abs(denom) < 1e-7) return null;
  const qpx = x1 - ox;
  const qpy = y1 - oy;
  const t = (qpx * vy - qpy * vx) / denom;
  const u = (qpx * dy - qpy * dx) / denom;
  if (t > 0.5 && u >= 0 && u <= 1) {
    return t;
  }
  return null;
}

/** Ray-circle intersection */
function rayCircleIntersect(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  cx: number,
  cy: number,
  r: number
): number | null {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  const disc = b * b - 4 * c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const t1 = (-b - s) / 2;
  if (t1 > 0.5) return t1;
  const t2 = (-b + s) / 2;
  if (t2 > 0.5) return t2;
  return null;
}

/** Ray-AABB intersection */
function rayRectIntersect(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): number | null {
  const left = rx - rw / 2;
  const right = rx + rw / 2;
  const top = ry - rh / 2;
  const bottom = ry + rh / 2;
  let tmin = -Infinity;
  let tmax = Infinity;

  if (Math.abs(dx) > 1e-7) {
    const tx1 = (left - ox) / dx;
    const tx2 = (right - ox) / dx;
    tmin = Math.max(tmin, Math.min(tx1, tx2));
    tmax = Math.min(tmax, Math.max(tx1, tx2));
  } else if (ox < left || ox > right) {
    return null;
  }

  if (Math.abs(dy) > 1e-7) {
    const ty1 = (top - oy) / dy;
    const ty2 = (bottom - oy) / dy;
    tmin = Math.max(tmin, Math.min(ty1, ty2));
    tmax = Math.min(tmax, Math.max(ty1, ty2));
  } else if (oy < top || oy > bottom) {
    return null;
  }

  if (tmax >= Math.max(0.5, tmin)) {
    return tmin > 0.5 ? tmin : tmax > 0.5 ? tmax : null;
  }
  return null;
}

export class TimSimulation {
  public level: LevelDefinition;
  public blueprintParts: PartBlueprint[] = [];
  public blueprintRopes: RopeLink[] = [];
  public blueprintWires: WireLink[] = [];

  public parts: RuntimePart[] = [];
  public ropes: RuntimeRope[] = [];
  public wires: RuntimeWire[] = [];
  public laserSegments: LaserSegment[] = [];
  public particles: Particle[] = [];

  public running = false;
  public won = false;
  public winTimer = 0;
  public elapsed = 0;
  public gravity = DEFAULT_GRAVITY;
  public objectiveStatuses: ObjectiveStatus[] = [];
  public pendingEvents: SimEvent[] = [];

  private rngState = 1337;

  constructor(level: LevelDefinition) {
    this.level = level;
    this.loadLevel(level);
  }

  public setSeed(seed: number): void {
    this.rngState = (seed >>> 0) || 1;
  }

  private rand(): number {
    // Deterministic LCG
    this.rngState = (1664525 * this.rngState + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  public loadLevel(level: LevelDefinition): void {
    this.level = level;
    this.gravity = level.gravity ?? DEFAULT_GRAVITY;
    this.blueprintParts = level.parts.map((p) => ({ ...p }));
    this.blueprintRopes = (level.ropes ?? []).map((r) => ({
      ...r,
      pulleyIds: r.pulleyIds ? [...r.pulleyIds] : [],
    }));
    this.blueprintWires = (level.wires ?? []).map((w) => ({ ...w }));
    this.stop();
  }

  /** Rebuild runtime state cleanly from blueprints */
  public stop(): void {
    this.running = false;
    this.won = false;
    this.winTimer = 0;
    this.elapsed = 0;
    this.particles = [];
    this.laserSegments = [];
    this.pendingEvents = [];
    this.rngState = 199402;

    this.parts = this.blueprintParts.map((bp) => this.instantiatePart(bp));
    this.ropes = this.blueprintRopes.map((rl) => {
      const len = rl.length ?? this.computeRopePathLength(rl.aId, rl.bId, rl.pulleyIds ?? []);
      return {
        id: rl.id,
        aId: rl.aId,
        bId: rl.bId,
        pulleyIds: [...(rl.pulleyIds ?? [])],
        length: Math.max(24, len),
        cut: false,
        locked: Boolean(rl.locked),
      };
    });
    this.wires = this.blueprintWires.map((wl) => ({
      id: wl.id,
      fromId: wl.fromId,
      toId: wl.toId,
      locked: Boolean(wl.locked),
      energized: false,
    }));

    this.updateLasers(false);
    this.evaluateObjectives();
  }

  public start(): void {
    this.stop();
    this.running = true;
  }

  private instantiatePart(bp: PartBlueprint): RuntimePart {
    const spec = PART_SPECS[bp.type];
    const width = bp.width ?? spec.width;
    const height = bp.height ?? spec.height;
    const flipX: 1 | -1 = bp.flipX ?? 1;
    let angleDeg = bp.angle;
    if (angleDeg === undefined) {
      if (bp.type === 'ramp') {
        angleDeg = flipX === 1 ? 16 : -16;
      } else if (bp.type === 'mirror') {
        angleDeg = flipX === 1 ? -45 : 45;
      } else {
        angleDeg = 0;
      }
    }
    const seesawInitAngle =
      bp.type === 'seesaw'
        ? bp.angle !== undefined
          ? (bp.angle * Math.PI) / 180
          : flipX === 1
            ? -0.22
            : 0.22
        : 0;

    return {
      id: bp.id,
      type: bp.type,
      x: bp.x,
      y: bp.y,
      vx: 0,
      vy: 0,
      width,
      height,
      radius: spec.radius ?? Math.min(width, height) * 0.45,
      flipX,
      angle: (angleDeg * Math.PI) / 180,
      angularVel: 0,
      locked: Boolean(bp.locked),
      powered: bp.powered ?? (bp.type === 'fan' || bp.type === 'conveyor' || bp.type === 'laser' ? false : false),
      tag: bp.tag,
      destroyed: false,
      activated: false,
      triggerTimer: 0,
      fuseTimer: 0,
      cooldown: 0,
      spinPhase: 0,
      facing: flipX,
      homeX: bp.x,
      homeY: bp.y,
      seesawAngle: seesawInitAngle,
      seesawVel: 0,
      plankGrace: 0,
      gloveExtend: 0,
      bellowsPress: 0,
      scissorsSnap: 0,
      buttonDepth: 0,
      rocketFuel: 2.8,
    };
  }

  public getPart(id: string): RuntimePart | undefined {
    return this.parts.find((p) => p.id === id);
  }

  private computeRopePathLength(aId: string, bId: string, pulleyIds: string[]): number {
    const pts = this.getRopePointsFromParts(aId, bId, pulleyIds);
    if (pts.length < 2) return 100;
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      total += dist(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    }
    return total;
  }

  public getRopePointsFromParts(aId: string, bId: string, pulleyIds: string[]): Array<{ x: number; y: number }> {
    const a = this.getPart(aId);
    const b = this.getPart(bId);
    if (!a || !b) return [];
    const pts: Array<{ x: number; y: number }> = [{ x: a.x, y: a.y }];
    for (const pid of pulleyIds) {
      const p = this.getPart(pid);
      if (p) pts.push({ x: p.x, y: p.y });
    }
    pts.push({ x: b.x, y: b.y });
    return pts;
  }

  public drainEvents(): SimEvent[] {
    const out = this.pendingEvents;
    this.pendingEvents = [];
    return out;
  }

  private emit(event: SimEvent): void {
    this.pendingEvents.push(event);
  }

  private spawnParticles(
    x: number,
    y: number,
    count: number,
    kind: Particle['kind'],
    colors: string[],
    speedMin: number,
    speedMax: number,
    lifeMin: number,
    lifeMax: number,
    sizeMin: number,
    sizeMax: number
  ): void {
    if (this.particles.length > 420) return;
    for (let i = 0; i < count; i++) {
      const ang = this.rand() * Math.PI * 2;
      const spd = speedMin + this.rand() * (speedMax - speedMin);
      const maxLife = lifeMin + this.rand() * (lifeMax - lifeMin);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: maxLife,
        maxLife,
        size: sizeMin + this.rand() * (sizeMax - sizeMin),
        color: colors[Math.floor(this.rand() * colors.length)],
        kind,
      });
    }
  }

  public step(dtSeconds: number): void {
    if (!this.running) {
      // Idle flame flicker in edit mode
      this.updateParticles(dtSeconds);
      this.updateLasers(false);
      return;
    }

    const clampedDt = Math.min(dtSeconds, 0.05);
    const substeps = 4;
    const subDt = clampedDt / substeps;

    for (let s = 0; s < substeps; s++) {
      this.stepSub(subDt);
    }
    this.elapsed += clampedDt;
    this.updateParticles(clampedDt);
    this.evaluateObjectives();

    if (this.objectiveStatuses.length > 0 && this.objectiveStatuses.every((o) => o.completed)) {
      if (!this.won) {
        this.won = true;
        this.emit({ type: 'victory' });
        // Celebratory confetti burst
        for (let k = 0; k < 4; k++) {
          this.spawnParticles(
            180 + k * 200,
            150,
            24,
            'confetti',
            ['#f4c542', '#e85d4a', '#53c87b', '#4cb5f5', '#f7f3e3'],
            70,
            260,
            1.1,
            2.1,
            4,
            8
          );
        }
      }
      this.winTimer += clampedDt;
    }
  }

  private stepSub(dt: number): void {
    // 1. Update wires and powered states
    this.updateWires();

    // 2. Update machines, rockets, fuses, candles, critters
    this.updateActiveDevices(dt);

    // 3. Apply forces (gravity, fans, bellows) & integrate dynamic bodies
    this.integrateBodies(dt);

    // 4. Solve ropes & pulleys
    this.solveRopes(dt);

    // 5. Solve collisions (balls vs static shapes, balls vs seesaws, balls vs balls, goals, triggers)
    this.solveCollisions(dt);

    // 6. Update lasers and optical hits
    this.updateLasers(true);
  }

  private updateWires(): void {
    // Reset wire-controlled receivers if they have incoming wires (unless initially powered)
    const poweredByWire = new Set<string>();
    for (const w of this.wires) {
      const sender = this.getPart(w.fromId);
      const on = Boolean(sender && !sender.destroyed && sender.activated);
      w.energized = on;
      if (on) poweredByWire.add(w.toId);
    }

    for (const p of this.parts) {
      if (p.destroyed) continue;
      if (poweredByWire.has(p.id)) {
        if (p.type === 'boxing_glove' && !p.activated) {
          this.fireBoxingGlove(p);
        } else if (p.type === 'rocket' && !p.activated && p.fuseTimer <= 0) {
          p.fuseTimer = 0.25;
          this.emit({ type: 'ignite' });
        } else {
          p.powered = true;
        }
      }
    }
  }

  private fireBoxingGlove(glove: RuntimePart): void {
    if (glove.activated) return;
    glove.activated = true;
    glove.gloveExtend = 1.0;
    this.emit({ type: 'punch' });

    // Punch zone in front of the glove
    const punchX = glove.x + glove.flipX * (glove.width * 0.68);
    const punchY = glove.y;
    this.spawnParticles(punchX, punchY, 12, 'spark', ['#ffd966', '#ff8c42', '#ffffff'], 40, 170, 0.15, 0.35, 2, 5);

    for (const other of this.parts) {
      if (other.id === glove.id || other.destroyed) continue;
      const spec = PART_SPECS[other.type];
      if (!spec.dynamic && other.type !== 'dynamite') continue;
      const dx = other.x - punchX;
      const dy = other.y - punchY;
      if (Math.abs(dx) < 58 && Math.abs(dy) < 40) {
        if (spec.dynamic) {
          const punchSpeed = other.type === 'bowling_ball' ? 320 : 540;
          other.vx = glove.flipX * punchSpeed;
          other.vy = Math.min(other.vy, -195);
        }
      }
    }
  }

  private triggerBellows(bellows: RuntimePart): void {
    if (bellows.cooldown > 0) return;
    bellows.activated = true;
    bellows.bellowsPress = 1.0;
    bellows.cooldown = 0.85;
    this.emit({ type: 'bellows' });

    const nozzleX = bellows.x + bellows.flipX * (bellows.width * 0.55);
    const nozzleY = bellows.y + 4;

    // Wind puff particles
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        x: nozzleX,
        y: nozzleY + (this.rand() - 0.5) * 18,
        vx: bellows.flipX * (220 + this.rand() * 240),
        vy: (this.rand() - 0.5) * 45,
        life: 0.32 + this.rand() * 0.25,
        maxLife: 0.55,
        size: 3 + this.rand() * 4,
        color: '#dff6ff',
        kind: 'wind',
      });
    }

    // Blast objects in front of nozzle
    for (const other of this.parts) {
      if (other.id === bellows.id || other.destroyed) continue;
      const spec = PART_SPECS[other.type];
      if (!spec.dynamic) continue;
      const dx = (other.x - nozzleX) * bellows.flipX;
      const dy = Math.abs(other.y - nozzleY);
      if (dx > -10 && dx < 270 && dy < 54) {
        const falloff = 1 - clamp(dx / 280, 0, 0.75);
        const impulse = (other.type === 'bowling_ball' ? 160 : other.type === 'balloon' ? 380 : 440) * falloff;
        other.vx += bellows.flipX * impulse;
        other.vy -= 55 * falloff;
      }
    }
  }

  private snapScissors(scissors: RuntimePart): void {
    if (scissors.activated) return;
    scissors.activated = true;
    scissors.scissorsSnap = 1.0;
    this.emit({ type: 'snip' });

    const bladeX = scissors.x + scissors.flipX * 16;
    const bladeY = scissors.y;
    this.spawnParticles(bladeX, bladeY, 8, 'spark', ['#fff4cc', '#d8dee9'], 30, 120, 0.12, 0.28, 2, 3.5);

    // Cut any rope passing near blade
    for (const rope of this.ropes) {
      if (rope.cut) continue;
      const pts = this.getRopePointsFromParts(rope.aId, rope.bId, rope.pulleyIds);
      for (let i = 0; i < pts.length - 1; i++) {
        const c = closestPointOnSegment(bladeX, bladeY, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
        if (c.dist < 32) {
          rope.cut = true;
          this.spawnParticles(c.x, c.y, 10, 'debris', ['#d4a359', '#b88337'], 40, 140, 0.3, 0.6, 2, 4);
          break;
        }
      }
    }

    // Pop nearby balloon
    for (const other of this.parts) {
      if (!other.destroyed && other.type === 'balloon' && dist(other.x, other.y, bladeX, bladeY) < 38) {
        this.popBalloon(other);
      }
    }
  }

  private popBalloon(balloon: RuntimePart): void {
    if (balloon.destroyed) return;
    balloon.destroyed = true;
    this.emit({ type: 'pop' });
    this.spawnParticles(balloon.x, balloon.y, 18, 'pop', ['#ff5964', '#ff99a0', '#ffffff'], 60, 210, 0.22, 0.5, 3, 6);
    // Cut attached ropes
    for (const r of this.ropes) {
      if (r.aId === balloon.id || r.bId === balloon.id) r.cut = true;
    }
  }

  private explodeDynamite(dyn: RuntimePart): void {
    if (dyn.destroyed) return;
    dyn.destroyed = true;
    dyn.activated = true;
    this.emit({ type: 'explosion' });
    this.spawnParticles(dyn.x, dyn.y, 38, 'fire', ['#ff4d2e', '#ff9f1c', '#ffe66d', '#3a3535'], 80, 340, 0.35, 0.9, 5, 13);

    const blastRadius = 115;
    for (const other of this.parts) {
      if (other.id === dyn.id || other.destroyed) continue;
      const d = dist(dyn.x, dyn.y, other.x, other.y);
      if (d < blastRadius) {
        if (other.type === 'fragile_wall') {
          other.destroyed = true;
          this.spawnParticles(other.x, other.y, 20, 'debris', ['#a6503b', '#7d3927', '#c78a6b'], 70, 240, 0.4, 0.95, 4, 9);
        } else if (other.type === 'balloon') {
          this.popBalloon(other);
        } else if (other.type === 'dynamite' && other.fuseTimer <= 0) {
          other.fuseTimer = 0.22;
        } else if (other.type === 'rocket' && !other.activated) {
          other.fuseTimer = 0.15;
        } else if (PART_SPECS[other.type].dynamic) {
          const nx = (other.x - dyn.x) / Math.max(12, d);
          const ny = (other.y - dyn.y) / Math.max(12, d);
          const strength = (1 - d / blastRadius) * 440;
          other.vx += nx * strength;
          other.vy += ny * strength - 110;
        }
      }
    }

    // Also sever ropes in blast radius
    for (const rope of this.ropes) {
      if (rope.cut) continue;
      const pts = this.getRopePointsFromParts(rope.aId, rope.bId, rope.pulleyIds);
      for (let i = 0; i < pts.length - 1; i++) {
        if (closestPointOnSegment(dyn.x, dyn.y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y).dist < blastRadius * 0.8) {
          rope.cut = true;
        }
      }
    }
  }

  private ignitePart(target: RuntimePart): void {
    if (target.destroyed) return;
    if (target.type === 'dynamite' && target.fuseTimer <= 0) {
      target.fuseTimer = 0.65;
      this.emit({ type: 'ignite' });
    } else if (target.type === 'rocket' && !target.activated && target.fuseTimer <= 0) {
      target.fuseTimer = 0.35;
      this.emit({ type: 'ignite' });
    } else if (target.type === 'balloon') {
      this.popBalloon(target);
    }
  }

  private updateActiveDevices(dt: number): void {
    for (const p of this.parts) {
      if (p.destroyed) continue;
      if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - dt);
      if (p.plankGrace > 0) p.plankGrace = Math.max(0, p.plankGrace - dt);

      // Visual animations
      if (p.type === 'fan' && p.powered) {
        p.spinPhase += dt * 21;
        if (this.rand() < 0.34) {
          this.particles.push({
            x: p.x + p.flipX * 26,
            y: p.y + (this.rand() - 0.5) * 38,
            vx: p.flipX * (250 + this.rand() * 165),
            vy: (this.rand() - 0.5) * 16,
            life: 0.5,
            maxLife: 0.5,
            size: 2.6,
            color: 'rgba(210, 244, 255, 0.86)',
            kind: 'wind',
          });
        }
      }

      if (p.type === 'conveyor' && p.powered) {
        p.spinPhase += dt * 5.2 * p.flipX;
      }

      if (p.type === 'bellows') {
        p.bellowsPress = Math.max(0, p.bellowsPress - dt * 2.2);
      }

      if (p.type === 'boxing_glove' && p.activated) {
        p.gloveExtend = Math.max(0.55, p.gloveExtend - dt * 0.9);
      }

      if (p.type === 'button_switch') {
        const target = p.activated ? 1 : 0;
        p.buttonDepth += (target - p.buttonDepth) * Math.min(1, dt * 16);
      }

      // Candle flame heat interaction
      if (p.type === 'candle') {
        const flameX = p.x;
        const flameY = p.y - p.height * 0.55;
        if (this.rand() < 0.2) {
          this.particles.push({
            x: flameX + (this.rand() - 0.5) * 4,
            y: flameY,
            vx: (this.rand() - 0.5) * 10,
            vy: -28 - this.rand() * 20,
            life: 0.3,
            maxLife: 0.3,
            size: 3.5,
            color: this.rand() > 0.4 ? '#ffbe3b' : '#ff6b2b',
            kind: 'fire',
          });
        }
        for (const other of this.parts) {
          if (other.id === p.id || other.destroyed) continue;
          if (dist(flameX, flameY, other.x, other.y) < 42) {
            this.ignitePart(other);
          }
        }
        // Burn rope near candle flame
        for (const rope of this.ropes) {
          if (rope.cut) continue;
          const pts = this.getRopePointsFromParts(rope.aId, rope.bId, rope.pulleyIds);
          for (let i = 0; i < pts.length - 1; i++) {
            if (closestPointOnSegment(flameX, flameY, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y).dist < 18) {
              rope.cut = true;
              this.emit({ type: 'snip' });
            }
          }
        }
      }

      // Fuses for dynamite & rocket
      if (p.fuseTimer > 0) {
        p.fuseTimer -= dt;
        if (this.rand() < 0.55) {
          this.spawnParticles(p.x, p.y - p.height * 0.42, 1, 'spark', ['#fff07c', '#ff7b29'], 25, 95, 0.12, 0.28, 2, 3.5);
        }
        if (p.fuseTimer <= 0) {
          p.fuseTimer = 0;
          if (p.type === 'dynamite') {
            this.explodeDynamite(p);
          } else if (p.type === 'rocket') {
            p.activated = true;
            this.emit({ type: 'rocket' });
          }
        }
      }

      // Active rocket flight
      if (p.type === 'rocket' && p.activated && p.rocketFuel > 0) {
        p.rocketFuel -= dt;
        p.vy = Math.max(p.vy - 920 * dt, -430);
        p.y += p.vy * dt;
        if (this.rand() < 0.85) {
          this.particles.push({
            x: p.x + (this.rand() - 0.5) * 6,
            y: p.y + p.height * 0.5,
            vx: (this.rand() - 0.5) * 35,
            vy: 90 + this.rand() * 80,
            life: 0.35,
            maxLife: 0.35,
            size: 5 + this.rand() * 4,
            color: this.rand() > 0.35 ? '#ff8b2c' : '#d8d8d8',
            kind: 'fire',
          });
        }
        // Rocket hits ceiling or objects
        if (p.y < 18) {
          p.destroyed = true;
          this.spawnParticles(p.x, 22, 18, 'fire', ['#ff6b35', '#ffd166', '#ffffff'], 40, 180, 0.25, 0.6, 3, 7);
        } else {
          for (const other of this.parts) {
            if (other.id === p.id || other.destroyed) continue;
            const hitDist = Math.max(26, other.radius + 14);
            if (dist(p.x, p.y - 10, other.x, other.y) < hitDist) {
              if (other.type === 'balloon') {
                this.popBalloon(other);
              } else if (other.type === 'fragile_wall') {
                other.destroyed = true;
                this.emit({ type: 'explosion' });
                this.spawnParticles(other.x, other.y, 18, 'debris', ['#a6503b', '#7d3927'], 60, 220, 0.4, 0.8, 4, 8);
              } else if (other.type === 'dynamite') {
                this.explodeDynamite(other);
              } else if (other.type === 'button_switch' && !other.activated) {
                other.activated = true;
                this.emit({ type: 'switch' });
              } else if (other.type === 'brick_wall') {
                p.destroyed = true;
                this.spawnParticles(p.x, p.y, 16, 'fire', ['#ff6b35', '#ffd166'], 50, 180, 0.25, 0.55, 3, 6);
                break;
              }
            }
          }
        }
      }

      // Seesaw angular dynamics (damping & soft limits)
      if (p.type === 'seesaw') {
        p.seesawAngle += p.seesawVel * dt;
        p.seesawVel *= Math.pow(0.25, dt);
        const maxAng = 0.28;
        if (p.seesawAngle > maxAng) {
          p.seesawAngle = maxAng;
          if (p.seesawVel > 0) p.seesawVel = 0;
        } else if (p.seesawAngle < -maxAng) {
          p.seesawAngle = -maxAng;
          if (p.seesawVel < 0) p.seesawVel = 0;
        }
      }

      // Critter AI: Cat & Mouse
      if (p.type === 'mouse') {
        p.spinPhase += dt * (Math.abs(p.vx) > 20 ? 22 : 3);
        let runDir: number | null = null;
        for (const other of this.parts) {
          if (other.destroyed) continue;
          if (other.type === 'cat') {
            const dx = p.x - other.x;
            const dy = Math.abs(p.y - other.y);
            if (Math.abs(dx) < 280 && dy < 72) {
              if (!p.scared) {
                p.scared = true;
                this.emit({ type: 'squeak' });
              }
              runDir = dx >= 0 ? 1 : -1;
            }
          }
        }
        // Once scared, or when cheese is close, sprint toward cheese/away from cat
        if (runDir === null) {
          for (const other of this.parts) {
            if (!other.destroyed && other.type === 'cheese') {
              const dx = other.x - p.x;
              const dy = Math.abs(p.y - other.y);
              if ((p.scared || Math.abs(dx) < 160) && dy < 60) {
                runDir = dx >= 0 ? 1 : -1;
              }
            }
          }
        }
        if (runDir !== null) {
          const targetVx = runDir * (p.scared ? 245 : 168);
          p.vx += (targetVx - p.vx) * Math.min(1, dt * 11);
          p.facing = runDir >= 0 ? 1 : -1;
        }
        // Eat cheese
        for (const other of this.parts) {
          if (!other.destroyed && other.type === 'cheese' && dist(p.x, p.y, other.x, other.y) < 34) {
            other.destroyed = true;
            p.activated = true;
            this.emit({ type: 'goal' });
            this.spawnParticles(other.x, other.y, 14, 'spark', ['#ffd94a', '#fff2a8'], 40, 140, 0.3, 0.6, 3, 6);
          }
        }
      }

      if (p.type === 'cat') {
        p.spinPhase += dt * (Math.abs(p.vx) > 15 ? 10 : 2);
        // Chase mouse if not tethered tightly
        for (const other of this.parts) {
          if (!other.destroyed && other.type === 'mouse') {
            const dx = other.x - p.x;
            const dy = Math.abs(p.y - other.y);
            if (Math.abs(dx) < 320 && dy < 72 && Math.abs(dx) > 36) {
              if (!p.activated) {
                p.activated = true;
                this.emit({ type: 'meow' });
              }
              const targetVx = (dx >= 0 ? 1 : -1) * 145;
              p.vx += (targetVx - p.vx) * Math.min(1, dt * 6);
              p.facing = dx >= 0 ? 1 : -1;
            }
          }
        }
      }
    }
  }

  private integrateBodies(dt: number): void {
    // Active fans apply horizontal airflow
    const activeFans = this.parts.filter((p) => !p.destroyed && p.type === 'fan' && p.powered);

    for (const p of this.parts) {
      if (p.destroyed) continue;
      const spec = PART_SPECS[p.type];
      if (!spec.dynamic) continue;

      // Gravity (negative for helium balloon)
      p.vy += this.gravity * spec.gravityScale * dt;

      // Per-object aerodynamic drag (heavy bowling ball cuts through air; light tennis ball & balloon feel more drag)
      const drag = spec.airDrag ?? 0.14;
      p.vx *= Math.max(0, 1 - drag * dt);
      p.vy *= Math.max(0, 1 - drag * dt);

      // Fan wind zone (moderately stronger than original, with smooth distance/vertical falloff)
      for (const fan of activeFans) {
        const dx = (p.x - fan.x) * fan.flipX;
        const dy = Math.abs(p.y - fan.y);
        if (dx > 6 && dx < 420 && dy < 58) {
          const distFactor = 1 - clamp(dx / 470, 0, 0.68);
          const vertFactor = 1 - clamp(dy / 72, 0, 0.5);
          const factor = distFactor * vertFactor;
          const windAccel =
            p.type === 'bowling_ball'
              ? 170
              : p.type === 'basketball'
                ? 580
                : p.type === 'balloon'
                  ? 740
                  : p.type === 'tennis_ball'
                    ? 980
                    : 680;
          p.vx += fan.flipX * windAccel * factor * dt;
        }
      }

      // Integrate position
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Spin angle for rolling balls
      if (p.type === 'bowling_ball' || p.type === 'basketball' || p.type === 'tennis_ball') {
        p.angle += (p.vx * dt) / Math.max(8, p.radius);
      }

      // World boundary containment
      const r = p.radius;
      if (p.x < r + 6) {
        p.x = r + 6;
        if (p.vx < 0) p.vx = -p.vx * spec.restitution;
      } else if (p.x > WORLD_WIDTH - r - 6) {
        p.x = WORLD_WIDTH - r - 6;
        if (p.vx > 0) p.vx = -p.vx * spec.restitution;
      }

      if (p.y < r + 6) {
        p.y = r + 6;
        if (p.vy < 0) p.vy = -p.vy * spec.restitution;
      } else if (p.y > WORLD_HEIGHT - r - 6) {
        p.y = WORLD_HEIGHT - r - 6;
        if (p.vy > 0) {
          const impactVy = p.vy;
          if (impactVy > 95) {
            this.emit({ type: p.type === 'bowling_ball' ? 'heavy_hit' : 'bounce', intensity: clamp(impactVy / 350, 0.2, 1) });
          }
          p.vy = -impactVy * spec.restitution;
          if (impactVy > 65) {
            // Brief impact tangential grip proportional to surface friction
            p.vx *= Math.max(0, 1 - spec.friction * 0.22);
          } else {
            // Smooth dt-scaled rolling resistance on the floor
            const rollRate = spec.rollingFriction ?? spec.friction * 10;
            p.vx *= Math.max(0, 1 - rollRate * dt);
            if (Math.abs(p.vx) < 2.2) p.vx = 0;
          }
          if (Math.abs(p.vy) < 18) p.vy = 0;
        } else {
          // Resting/rolling along the floor when vy === 0
          const rollRate = spec.rollingFriction ?? spec.friction * 10;
          p.vx *= Math.max(0, 1 - rollRate * dt);
          if (Math.abs(p.vx) < 2.2) p.vx = 0;
        }
      }
    }
  }

  private solveRopes(_dt: number): void {
    for (const rope of this.ropes) {
      if (rope.cut) continue;
      const a = this.getPart(rope.aId);
      const b = this.getPart(rope.bId);
      if (!a || !b || a.destroyed || b.destroyed) {
        rope.cut = true;
        continue;
      }
      const pts = this.getRopePointsFromParts(rope.aId, rope.bId, rope.pulleyIds);
      if (pts.length < 2) continue;

      let totalLen = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        totalLen += dist(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      }

      if (totalLen <= rope.length) continue;

      const excess = totalLen - rope.length;
      const specA = PART_SPECS[a.type];
      const specB = PART_SPECS[b.type];
      const invA = specA.dynamic ? 1 / specA.mass : 0;
      const invB = specB.dynamic ? 1 / specB.mass : 0;
      const invSum = invA + invB;
      if (invSum <= 0) continue;

      // Unit direction from A toward next node in rope
      const nextA = pts[1];
      const dA = Math.max(1e-4, dist(a.x, a.y, nextA.x, nextA.y));
      const uxA = (nextA.x - a.x) / dA;
      const uyA = (nextA.y - a.y) / dA;

      // Unit direction from B toward previous node in rope
      const prevB = pts[pts.length - 2];
      const dB = Math.max(1e-4, dist(b.x, b.y, prevB.x, prevB.y));
      const uxB = (prevB.x - b.x) / dB;
      const uyB = (prevB.y - b.y) / dB;

      // Position correction
      const corrA = excess * (invA / invSum);
      const corrB = excess * (invB / invSum);
      a.x += uxA * corrA;
      a.y += uyA * corrA;
      b.x += uxB * corrB;
      b.y += uyB * corrB;

      // Velocity projection along taut rope
      const relVel = -(a.vx * uxA + a.vy * uyA) - (b.vx * uxB + b.vy * uyB);
      if (relVel > 0) {
        const j = relVel / invSum;
        a.vx += uxA * j * invA;
        a.vy += uyA * j * invA;
        b.vx += uxB * j * invB;
        b.vy += uyB * j * invB;
      }
    }
  }

  private solveCollisions(dt: number): void {
    const dynamics = this.parts.filter((p) => !p.destroyed && PART_SPECS[p.type].dynamic);
    const statics = this.parts.filter((p) => !p.destroyed && !PART_SPECS[p.type].dynamic);

    // Dynamic vs Static
    for (const d of dynamics) {
      const dSpec = PART_SPECS[d.type];
      for (const s of statics) {
        if (s.destroyed) continue;

        if (s.type === 'ramp') {
          this.collideCircleWithOrientedBox(d, dSpec, s, s.width, s.height, s.angle, 0, dt);
        } else if (s.type === 'brick_wall' || s.type === 'fragile_wall') {
          this.collideCircleWithOrientedBox(d, dSpec, s, s.width, s.height, s.angle, 0, dt);
        } else if (s.type === 'conveyor') {
          const hit = this.collideCircleWithOrientedBox(d, dSpec, s, s.width, s.height, 0, 0, dt);
          if (hit && s.powered && d.y < s.y) {
            const beltSpeed = 165 * s.flipX;
            d.vx += (beltSpeed - d.vx) * Math.min(1, dt * 14);
          }
        } else if (s.type === 'trampoline') {
          const hit = this.collideCircleWithOrientedBox(d, dSpec, s, s.width, s.height, s.angle, 1.38, dt);
          if (hit && d.y < s.y + 4) {
            // Boost bounce off trampoline normal
            const nx = Math.sin(s.angle);
            const ny = -Math.cos(s.angle);
            const minLaunch = d.type === 'bowling_ball' ? 280 : 470;
            const currentAlongN = d.vx * nx + d.vy * ny;
            if (currentAlongN < minLaunch) {
              const boost = minLaunch - currentAlongN;
              d.vx += nx * boost;
              d.vy += ny * boost;
            }
            if (s.cooldown <= 0) {
              s.cooldown = 0.14;
              s.triggerTimer = 0.22;
              this.emit({ type: 'spring' });
              this.spawnParticles(d.x, s.y - 10, 8, 'spark', ['#ffe066', '#ff8c42'], 30, 120, 0.15, 0.3, 2, 4);
            }
          }
        } else if (s.type === 'seesaw') {
          this.collideCircleWithSeesaw(d, dSpec, s);
        } else if (s.type === 'basket' || s.type === 'crate') {
          this.collideCircleWithContainer(d, dSpec, s, dt);
        } else if (s.type === 'button_switch') {
          const hit = this.collideCircleWithOrientedBox(d, dSpec, s, s.width, s.height * 0.55, 0, 0, dt);
          if (hit || dist(d.x, d.y, s.x, s.y - 4) < d.radius + 22) {
            if (!s.activated) {
              s.activated = true;
              this.emit({ type: 'switch' });
              this.spawnParticles(s.x, s.y - 8, 10, 'spark', ['#53f291', '#fff4a3'], 30, 110, 0.15, 0.35, 2, 4);
            }
            // Allow mice and fast rolling balls to pass cleanly over floor switches
            if (d.type === 'mouse' || d.type === 'cat') {
              d.y = Math.min(d.y, s.y - s.height * 0.3 - d.radius * 0.6);
            }
          }
        } else if (s.type === 'bellows') {
          const hit = this.collideCircleWithOrientedBox(d, dSpec, s, s.width, s.height, 0, 0, dt);
          if (hit && d.y < s.y) {
            this.triggerBellows(s);
          }
        } else if (s.type === 'boxing_glove') {
          const hit = this.collideCircleWithOrientedBox(d, dSpec, s, s.width * 0.85, s.height * 0.85, 0, 0, dt);
          if (hit && !s.activated) {
            // Trigger when hit from behind, top, or bottom
            const inFront = (d.x - s.x) * s.flipX > 14 && Math.abs(d.y - s.y) < 16;
            if (!inFront) {
              this.fireBoxingGlove(s);
            }
          }
        } else if (s.type === 'scissors') {
          if (dist(d.x, d.y, s.x, s.y) < d.radius + 24) {
            if (!s.activated) {
              this.snapScissors(s);
            } else if (d.type === 'balloon') {
              this.popBalloon(d);
            }
          }
        } else if (s.type === 'fan' || s.type === 'laser' || s.type === 'candle' || s.type === 'dynamite' || s.type === 'rocket') {
          if (s.type === 'rocket' && s.activated) continue;
          this.collideCircleWithOrientedBox(d, dSpec, s, s.width * 0.86, s.height * 0.86, 0, 0, dt);
        } else if (s.type === 'mirror') {
          this.collideCircleWithOrientedBox(d, dSpec, s, s.width * 0.9, 10, s.angle, 0, dt);
        }
      }
    }

    // Dynamic vs Dynamic (circle-circle elastic collision)
    for (let i = 0; i < dynamics.length; i++) {
      for (let j = i + 1; j < dynamics.length; j++) {
        const a = dynamics[i];
        const b = dynamics[j];
        if (a.destroyed || b.destroyed) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minD = a.radius + b.radius;
        const dSq = dx * dx + dy * dy;
        if (dSq < minD * minD && dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const ny = dy / d;
          const overlap = minD - d;
          const mA = PART_SPECS[a.type].mass;
          const mB = PART_SPECS[b.type].mass;
          const invA = 1 / mA;
          const invB = 1 / mB;
          const invSum = invA + invB;

          a.x -= nx * overlap * (invA / invSum);
          a.y -= ny * overlap * (invA / invSum);
          b.x += nx * overlap * (invB / invSum);
          b.y += ny * overlap * (invB / invSum);

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            // Geometric/average elasticity so a bouncy ball hitting a heavy ball still rebounds distinctly
            const e = (PART_SPECS[a.type].restitution + PART_SPECS[b.type].restitution) * 0.5;
            const imp = (-(1 + e) * vn) / invSum;
            a.vx -= imp * invA * nx;
            a.vy -= imp * invA * ny;
            b.vx += imp * invB * nx;
            b.vy += imp * invB * ny;
            if (Math.abs(vn) > 100) {
              this.emit({ type: 'bounce', intensity: clamp(Math.abs(vn) / 300, 0.2, 1) });
            }
          }
        }
      }
    }
  }

  private collideCircleWithOrientedBox(
    ball: RuntimePart,
    ballSpec: { restitution: number; friction: number; rollingFriction?: number },
    box: RuntimePart,
    w: number,
    h: number,
    angle: number,
    overrideRestitution: number,
    dt: number
  ): boolean {
    const cos = Math.cos(-angle);
    const sin = Math.sin(-angle);
    const dx = ball.x - box.x;
    const dy = ball.y - box.y;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;

    const hw = w / 2;
    const hh = h / 2;
    const cx = clamp(lx, -hw, hw);
    const cy = clamp(ly, -hh, hh);

    const diffX = lx - cx;
    const diffY = ly - cy;
    const distSq = diffX * diffX + diffY * diffY;
    if (distSq >= ball.radius * ball.radius) return false;

    let nLx = 0;
    let nLy = -1;
    let pen = ball.radius;
    if (distSq > 1e-6) {
      const d = Math.sqrt(distSq);
      nLx = diffX / d;
      nLy = diffY / d;
      pen = ball.radius - d;
    } else {
      // Center inside box: push along shallowest axis
      const px = hw - Math.abs(lx);
      const py = hh - Math.abs(ly);
      if (px < py) {
        nLx = lx >= 0 ? 1 : -1;
        nLy = 0;
        pen = px + ball.radius;
      } else {
        nLx = 0;
        nLy = ly >= 0 ? 1 : -1;
        pen = py + ball.radius;
      }
    }

    // Transform normal back to world
    const wCos = Math.cos(angle);
    const wSin = Math.sin(angle);
    const nx = nLx * wCos - nLy * wSin;
    const ny = nLx * wSin + nLy * wCos;

    ball.x += nx * pen;
    ball.y += ny * pen;

    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      const boxSpec = PART_SPECS[box.type];
      // Ball restitution dominates bounce feel so bowling/basketball/tennis balls behave distinctly
      const e = overrideRestitution > 0 ? overrideRestitution : ballSpec.restitution;
      if (Math.abs(vn) > 105 && overrideRestitution === 0) {
        this.emit({
          type: ball.type === 'bowling_ball' ? 'heavy_hit' : 'bounce',
          intensity: clamp(Math.abs(vn) / 360, 0.2, 1),
        });
      }
      const bounceVn = Math.abs(vn) < 26 && overrideRestitution === 0 ? 0 : -vn * e;
      const deltaN = bounceVn - vn;
      ball.vx += nx * deltaN;
      ball.vy += ny * deltaN;

      // Tangential friction: brief grip on hard impact, smooth dt-scaled rolling resistance while rolling
      const tx = -ny;
      const ty = nx;
      const vt = ball.vx * tx + ball.vy * ty;
      if (Math.abs(vn) > 65 && overrideRestitution === 0) {
        const impactGrip = Math.min(0.14, (ballSpec.friction + boxSpec.friction) * 0.35);
        ball.vx -= tx * vt * impactGrip;
        ball.vy -= ty * vt * impactGrip;
      } else {
        const surfaceMul =
          box.type === 'ramp'
            ? 0.48
            : box.type === 'brick_wall' || box.type === 'fragile_wall'
              ? 1.0
              : 1.15;
        const rollRate = (ballSpec.rollingFriction ?? ballSpec.friction * 10) * surfaceMul;
        const damping = clamp(rollRate * dt, 0, 0.25);
        ball.vx -= tx * vt * damping;
        ball.vy -= ty * vt * damping;
      }
    }
    return true;
  }

  private collideCircleWithSeesaw(
    ball: RuntimePart,
    ballSpec: { mass: number; restitution: number; friction: number },
    seesaw: RuntimePart
  ): void {
    // Just-catapulted objects get a brief grace window so the swinging plank
    // cannot pin them back down against the floor.
    if (ball.plankGrace > 0) return;
    const pivotX = seesaw.x;
    const pivotY = seesaw.y + 4;
    const plankLen = seesaw.width;
    const plankThick = 12;
    const ang = seesaw.seesawAngle;

    const cos = Math.cos(-ang);
    const sin = Math.sin(-ang);
    const dx = ball.x - pivotX;
    const dy = ball.y - pivotY;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;

    const hw = plankLen / 2;
    const hh = plankThick / 2;
    const cx = clamp(lx, -hw, hw);
    const cy = clamp(ly, -hh, hh);
    const diffX = lx - cx;
    const diffY = ly - cy;
    const distSq = diffX * diffX + diffY * diffY;
    if (distSq >= ball.radius * ball.radius) return;

    const d = Math.max(1e-4, Math.sqrt(distSq));
    const nLx = distSq > 1e-6 ? diffX / d : 0;
    const nLy = distSq > 1e-6 ? diffY / d : -1;
    const pen = ball.radius - d;

    const wCos = Math.cos(ang);
    const wSin = Math.sin(ang);
    const nx = nLx * wCos - nLy * wSin;
    const ny = nLx * wSin + nLy * wCos;

    ball.x += nx * pen;
    ball.y += ny * pen;

    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      // Heavy impact flips the seesaw and catapults anything resting on the opposite arm!
      const impactStrength = -vn * ballSpec.mass;
      if (Math.abs(lx) > 16 && nLy < -0.25) {
        const torqueDir = lx > 0 ? 1 : -1;
        const prevAngle = seesaw.seesawAngle;
        if (impactStrength > 180 && (Math.sign(prevAngle) !== torqueDir || Math.abs(prevAngle) < 0.08)) {
          // Flip seesaw sharply and launch opposite-side dynamic objects!
          seesaw.seesawAngle = torqueDir * 0.24;
          seesaw.seesawVel = torqueDir * 3.8;
          this.emit({ type: 'spring' });

          for (const other of this.parts) {
            if (other.id === ball.id || other.destroyed || !PART_SPECS[other.type].dynamic) continue;
            const odx = other.x - pivotX;
            const ody = other.y - pivotY;
            const olx = odx * cos - ody * sin;
            const oly = odx * sin + ody * cos;
            const withinReach = Math.abs(olx) <= hw + 52 && oly < 40 && oly > -100;
            if (!withinReach) continue;

            const launchScale = clamp(impactStrength / 1500, 1.12, 1.3);
            const onOppositeArm = Math.sign(olx) === -torqueDir;
            if (onOppositeArm) {
              // Classic catapult: the arm opposite the impact hurls its load skyward.
              other.vy = -530 * launchScale;
              other.vx = torqueDir * 195 * launchScale;
            } else {
              // Same arm as the impact: the jolt still kicks the load up and away,
              // so a stray hit never leaves a ball dead on the plank.
              other.vy = Math.min(other.vy, -370 * launchScale);
              other.vx = torqueDir * 150 * launchScale;
            }
            // Lift clear of the plank and ignore it for a few frames so the
            // swinging board cannot pin the load back down.
            other.y -= 5;
            other.plankGrace = 0.16;
            this.spawnParticles(other.x, other.y + 10, 10, 'spark', ['#ffd966', '#ffffff'], 40, 160, 0.15, 0.38, 2, 4.5);
          }
        } else {
          seesaw.seesawVel += (torqueDir * impactStrength) / 5200;
        }
      }

      const bounce = Math.abs(vn) < 28 ? 0 : -vn * 0.22;
      ball.vx += nx * (bounce - vn);
      ball.vy += ny * (bounce - vn);
      // Keep resting ball perched stably inside seesaw end bumper until catapulted
      const tx = -ny;
      const ty = nx;
      const vt = ball.vx * tx + ball.vy * ty;
      ball.vx -= tx * vt * 0.88;
      ball.vy -= ty * vt * 0.88;
      // Stop ball sliding past outer bumper lip
      if (Math.abs(lx) > hw - 22 && Math.sign(ball.vx) === Math.sign(lx)) {
        ball.vx *= 0.2;
      }
    }
  }

  private collideCircleWithContainer(
    ball: RuntimePart,
    ballSpec: { restitution: number; friction: number; rollingFriction?: number },
    goal: RuntimePart,
    dt: number
  ): void {
    const hw = goal.width / 2;
    const hh = goal.height / 2;
    const wallT = 8;

    // Left wall, right wall, bottom floor of U-shaped basket/crate
    const leftWall = { ...goal, x: goal.x - hw + wallT / 2, y: goal.y + 2 };
    const rightWall = { ...goal, x: goal.x + hw - wallT / 2, y: goal.y + 2 };
    const bottomWall = { ...goal, x: goal.x, y: goal.y + hh - wallT / 2 };

    this.collideCircleWithOrientedBox(ball, ballSpec, leftWall, wallT, goal.height - 6, 0, 0, dt);
    this.collideCircleWithOrientedBox(ball, ballSpec, rightWall, wallT, goal.height - 6, 0, 0, dt);
    this.collideCircleWithOrientedBox(ball, ballSpec, bottomWall, goal.width, wallT, 0, 0, dt);

    // Check if ball is settled/inside goal cavity
    const insideX = Math.abs(ball.x - goal.x) < hw - 6;
    const insideY = ball.y > goal.y - hh + 4 && ball.y < goal.y + hh;
    if (insideX && insideY && ball.type !== 'balloon') {
      if (ball.inGoalId !== goal.id) {
        ball.inGoalId = goal.id;
        this.emit({ type: 'goal' });
        this.spawnParticles(goal.x, goal.y - 8, 16, 'confetti', ['#ffe066', '#67e89a', '#63c5ff'], 40, 170, 0.35, 0.8, 3, 6);
      }
      // Gentle catch damping inside basket/crate so ball stays put
      ball.vx *= Math.max(0, 1 - 12 * dt);
      if (ball.vy > 0) ball.vy *= Math.max(0, 1 - 6 * dt);
    }
  }

  private updateLasers(applyEffects: boolean): void {
    this.laserSegments = [];
    const emitters = this.parts.filter((p) => !p.destroyed && p.type === 'laser' && p.powered);

    for (const emitter of emitters) {
      let ox = emitter.x + emitter.flipX * (emitter.width * 0.5 + 2);
      let oy = emitter.y;
      let dx: number = emitter.flipX;
      let dy = 0;

      for (let bounce = 0; bounce < 8; bounce++) {
        let bestT = 1400;
        let hitPart: RuntimePart | null = null;
        let hitMirrorNormal: { nx: number; ny: number } | null = null;

        // Check world walls
        if (dx > 1e-5) bestT = Math.min(bestT, (WORLD_WIDTH - ox) / dx);
        if (dx < -1e-5) bestT = Math.min(bestT, (0 - ox) / dx);
        if (dy > 1e-5) bestT = Math.min(bestT, (WORLD_HEIGHT - oy) / dy);
        if (dy < -1e-5) bestT = Math.min(bestT, (0 - oy) / dy);

        for (const p of this.parts) {
          if (p.destroyed || p.id === emitter.id) continue;

          if (p.type === 'mirror') {
            const half = p.width * 0.58;
            const c = Math.cos(p.angle);
            const s = Math.sin(p.angle);
            const x1 = p.x - c * half;
            const y1 = p.y - s * half;
            const x2 = p.x + c * half;
            const y2 = p.y + s * half;
            const t = raySegmentIntersect(ox, oy, dx, dy, x1, y1, x2, y2);
            if (t !== null && t < bestT) {
              bestT = t;
              hitPart = p;
              // Normal to mirror surface
              let nx = -s;
              let ny = c;
              if (dx * nx + dy * ny > 0) {
                nx = -nx;
                ny = -ny;
              }
              hitMirrorNormal = { nx, ny };
            }
          } else if (PART_SPECS[p.type].dynamic) {
            const t = rayCircleIntersect(ox, oy, dx, dy, p.x, p.y, p.radius);
            if (t !== null && t < bestT) {
              bestT = t;
              hitPart = p;
              hitMirrorNormal = null;
            }
          } else if (
            p.type === 'brick_wall' ||
            p.type === 'fragile_wall' ||
            p.type === 'dynamite' ||
            p.type === 'rocket' ||
            p.type === 'button_switch' ||
            p.type === 'conveyor' ||
            p.type === 'fan' ||
            p.type === 'crate'
          ) {
            const t = rayRectIntersect(ox, oy, dx, dy, p.x, p.y, p.width, p.height);
            if (t !== null && t < bestT) {
              bestT = t;
              hitPart = p;
              hitMirrorNormal = null;
            }
          }
        }

        const hx = ox + dx * bestT;
        const hy = oy + dy * bestT;
        this.laserSegments.push({ x1: ox, y1: oy, x2: hx, y2: hy });

        if (!hitPart) break;

        if (hitPart.type === 'mirror' && hitMirrorNormal) {
          const dot = dx * hitMirrorNormal.nx + dy * hitMirrorNormal.ny;
          dx = dx - 2 * dot * hitMirrorNormal.nx;
          dy = dy - 2 * dot * hitMirrorNormal.ny;
          const len = Math.hypot(dx, dy) || 1;
          dx /= len;
          dy /= len;
          ox = hx + dx * 2;
          oy = hy + dy * 2;
          continue;
        }

        if (applyEffects) {
          if (hitPart.type === 'dynamite' || hitPart.type === 'rocket' || hitPart.type === 'balloon') {
            this.ignitePart(hitPart);
          } else if (hitPart.type === 'button_switch' && !hitPart.activated) {
            hitPart.activated = true;
            this.emit({ type: 'switch' });
          }
          if (this.rand() < 0.35) {
            this.spawnParticles(hx, hy, 1, 'spark', ['#ff4d5a', '#ffe066'], 20, 80, 0.08, 0.2, 2, 3.5);
          }
        }
        break;
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (pt.kind === 'confetti' || pt.kind === 'debris') {
        pt.vy += 320 * dt;
      } else if (pt.kind === 'fire' || pt.kind === 'smoke') {
        pt.vy -= 40 * dt;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
  }

  public evaluateObjectives(): void {
    this.objectiveStatuses = this.level.objectives.map((obj) => {
      let completed = false;
      switch (obj.kind) {
        case 'ball_in_goal': {
          const matching = this.parts.filter((p) => {
            if (p.destroyed || !p.inGoalId) return false;
            if (obj.ballType && obj.ballType !== 'any' && p.type !== obj.ballType) return false;
            if (obj.goalTag) {
              const g = this.getPart(p.inGoalId);
              if (!g || g.tag !== obj.goalTag) return false;
            }
            return true;
          });
          completed = matching.length >= (obj.count ?? 1);
          break;
        }
        case 'pop_all_balloons': {
          const balloons = this.parts.filter((p) => p.type === 'balloon');
          completed = balloons.length > 0 && balloons.every((b) => b.destroyed);
          break;
        }
        case 'press_all_buttons': {
          const buttons = this.parts.filter((p) => p.type === 'button_switch');
          completed = buttons.length > 0 && buttons.every((b) => b.activated);
          break;
        }
        case 'destroy_all_fragile': {
          const walls = this.parts.filter((p) => p.type === 'fragile_wall');
          completed = walls.length > 0 && walls.every((w) => w.destroyed);
          break;
        }
        case 'mouse_eat_cheese': {
          const cheeses = this.parts.filter((p) => p.type === 'cheese');
          completed = cheeses.length > 0 && cheeses.every((c) => c.destroyed);
          break;
        }
        case 'ignite_all_rockets': {
          const rockets = this.parts.filter((p) => p.type === 'rocket');
          completed = rockets.length > 0 && rockets.every((r) => r.activated || r.destroyed);
          break;
        }
        case 'ignite_all_dynamite': {
          const dyns = this.parts.filter((p) => p.type === 'dynamite');
          completed = dyns.length > 0 && dyns.every((d) => d.destroyed || d.activated);
          break;
        }
      }
      return { description: obj.description, completed };
    });
  }

  public getSnapshot(): SimulationSnapshot {
    return {
      running: this.running,
      won: this.won,
      elapsed: Number(this.elapsed.toFixed(3)),
      gravity: this.gravity,
      objectives: this.objectiveStatuses.map((o) => ({ ...o })),
      partsCount: this.parts.length,
      parts: this.parts.map((p) => ({
        id: p.id,
        type: p.type,
        x: Math.round(p.x),
        y: Math.round(p.y),
        width: Math.round(p.width),
        angleDeg: Math.round((p.angle * 180) / Math.PI),
        vx: Math.round(p.vx),
        vy: Math.round(p.vy),
        destroyed: p.destroyed,
        activated: p.activated,
        inGoalId: p.inGoalId,
      })),
    };
  }
}
