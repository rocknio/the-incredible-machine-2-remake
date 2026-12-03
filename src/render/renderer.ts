import { TimSimulation } from '../engine/simulation';
import {
  BackgroundTheme,
  HintPlacement,
  PART_SPECS,
  PartType,
  RuntimePart,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../engine/types';
import { drawPart } from './partSprites';

export interface RenderOverlayState {
  selectedPartId: string | null;
  hoveredPartId: string | null;
  hoveredRampHandle?: { partId: string; end: 'left' | 'right' } | null;
  draggingRampHandle?: { partId: string; end: 'left' | 'right' } | null;
  hoveredMirrorHandle?: { partId: string; end: 'left' | 'right' } | null;
  draggingMirrorHandle?: { partId: string; end: 'left' | 'right' } | null;
  showHints: boolean;
  hints?: HintPlacement[];
  connectingMode: 'wire' | 'rope' | null;
  connectSourceId: string | null;
  pointerWorld: { x: number; y: number } | null;
  ghostPart: { type: PartType; x: number; y: number; valid: boolean } | null;
}

const bgCache = new Map<BackgroundTheme, HTMLCanvasElement>();

function getBackgroundCanvas(theme: BackgroundTheme): HTMLCanvasElement {
  const cached = bgCache.get(theme);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = WORLD_WIDTH;
  c.height = WORLD_HEIGHT;
  const ctx = c.getContext('2d')!;

  if (theme === 'blueprint') {
    const grad = ctx.createLinearGradient(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    grad.addColorStop(0, '#183450');
    grad.addColorStop(1, '#10253b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Classic Sierra drafting blueprint grid
    ctx.strokeStyle = 'rgba(130, 194, 245, 0.11)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= WORLD_WIDTH; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= WORLD_HEIGHT; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(145, 210, 255, 0.22)';
    for (let x = 0; x <= WORLD_WIDTH; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= WORLD_HEIGHT; y += 120) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
      ctx.stroke();
    }
    // Blueprint drafting corner ticks
    ctx.strokeStyle = 'rgba(200, 232, 255, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, WORLD_WIDTH - 20, WORLD_HEIGHT - 20);
  } else if (theme === 'workshop') {
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    grad.addColorStop(0, '#3e2d20');
    grad.addColorStop(1, '#261a12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Warm timber plank wall
    for (let y = 0; y < WORLD_HEIGHT; y += 40) {
      ctx.fillStyle = y % 80 === 0 ? 'rgba(255, 210, 150, 0.035)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, y, WORLD_WIDTH, 39);
      ctx.strokeStyle = 'rgba(18, 10, 5, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
      ctx.stroke();
    }
    // Subtle pegboard holes
    ctx.fillStyle = 'rgba(18, 10, 5, 0.24)';
    for (let x = 24; x < WORLD_WIDTH; x += 48) {
      for (let y = 20; y < WORLD_HEIGHT; y += 40) {
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (theme === 'brick_lab') {
    ctx.fillStyle = '#26212c';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    const bw = 56;
    const bh = 28;
    for (let row = 0; row * bh < WORLD_HEIGHT; row++) {
      const off = (row % 2) * (bw / 2);
      for (let col = -1; col * bw < WORLD_WIDTH + bw; col++) {
        const bx = col * bw + off;
        const by = row * bh;
        ctx.fillStyle = (row + col) % 3 === 0 ? '#2f2937' : '#2a2431';
        ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
      }
    }
    // Soft ambient vignette
    const vig = ctx.createRadialGradient(
      WORLD_WIDTH / 2,
      WORLD_HEIGHT / 2,
      140,
      WORLD_WIDTH / 2,
      WORLD_HEIGHT / 2,
      WORLD_WIDTH * 0.65
    );
    vig.addColorStop(0, 'rgba(255, 220, 160, 0.05)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  } else {
    // observatory
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    grad.addColorStop(0, '#0f162b');
    grad.addColorStop(1, '#1a2744');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Deterministic stars
    let seed = 4242;
    for (let i = 0; i < 95; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const sx = (seed / 4294967296) * WORLD_WIDTH;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const sy = (seed / 4294967296) * WORLD_HEIGHT;
      const r = i % 5 === 0 ? 1.8 : 1.0;
      ctx.fillStyle = i % 7 === 0 ? 'rgba(255, 232, 160, 0.7)' : 'rgba(210, 230, 255, 0.48)';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Faint orbital arcs
    ctx.strokeStyle = 'rgba(130, 175, 235, 0.12)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(WORLD_WIDTH * 0.5, WORLD_HEIGHT * 0.65, 230, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(WORLD_WIDTH * 0.5, WORLD_HEIGHT * 0.65, 370, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle floor rail & frame bevel
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(0, WORLD_HEIGHT - 6, WORLD_WIDTH, 6);
  ctx.strokeStyle = 'rgba(255, 230, 180, 0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, WORLD_WIDTH - 2, WORLD_HEIGHT - 2);

  bgCache.set(theme, c);
  return c;
}

export function renderSimulation(
  ctx: CanvasRenderingContext2D,
  sim: TimSimulation,
  time: number,
  overlay: RenderOverlayState
): void {
  // 1. Background
  const bg = getBackgroundCanvas(sim.level.theme);
  ctx.drawImage(bg, 0, 0);

  // 2. Hint ghosts (when Professor Tim hint overlay is active in edit mode)
  if (!sim.running && overlay.showHints && overlay.hints) {
    for (const h of overlay.hints) {
      drawHintGhost(ctx, h, time);
    }
  }

  // 3. Fan airflow ribbons (organic tapered streamlines instead of a boxy gradient block)
  for (const p of sim.parts) {
    if (p.destroyed) continue;
    if (p.type === 'fan' && (p.powered || !sim.running)) {
      const dir = p.flipX;
      const nozzleX = p.x + dir * 22;
      const nozzleY = p.y - 1;
      const isHighlighted = !sim.running && (overlay.selectedPartId === p.id || overlay.hoveredPartId === p.id);
      const windLen = p.powered ? 360 : isHighlighted ? 290 : 170;

      ctx.save();
      ctx.lineCap = 'round';

      if (p.powered) {
        // Subtle cone-shaped flowing streamlines with smooth fade-in/fade-out and gentle wave
        const lanes = [-16, -8, 0, 8, 16];
        for (let i = 0; i < lanes.length; i++) {
          const laneY = lanes[i];
          const phase = (time * 2.15 + i * 0.27) % 1;
          const segStart = phase * 0.55;
          const segLen = 0.26 + (i % 2) * 0.08;
          const t0 = Math.max(0.01, segStart);
          const t1 = Math.min(0.98, segStart + segLen);
          if (t1 <= t0) continue;

          const x0 = nozzleX + dir * (t0 * windLen);
          const x1 = nozzleX + dir * (t1 * windLen);
          const spread0 = 1 + t0 * 0.65;
          const spread1 = 1 + t1 * 0.65;
          const waveAmp = 2.6 + t1 * 2.4;
          const y0 = nozzleY + laneY * spread0 + Math.sin(time * 7 + i * 1.9 + t0 * 8) * waveAmp * 0.5;
          const y1 = nozzleY + laneY * spread1 + Math.sin(time * 7 + i * 1.9 + t1 * 8) * waveAmp * 0.6;
          const cx = (x0 + x1) * 0.5;
          const cy =
            nozzleY +
            laneY * ((spread0 + spread1) * 0.5) +
            Math.cos(time * 6.5 + i * 2.1 + (t0 + t1) * 4) * waveAmp;

          const edgeFade = Math.sin(Math.min(1, t0 / 0.14) * (Math.PI * 0.5)) * (1 - t1 * 0.82);
          const centerWeight = 1 - Math.abs(laneY) / 24;
          const peakAlpha = Math.max(0, 0.34 * edgeFade * (0.6 + 0.4 * centerWeight));

          const strokeGrad = ctx.createLinearGradient(x0, y0, x1, y1);
          strokeGrad.addColorStop(0, 'rgba(185, 236, 255, 0)');
          strokeGrad.addColorStop(0.35, `rgba(195, 240, 255, ${peakAlpha.toFixed(3)})`);
          strokeGrad.addColorStop(0.75, `rgba(170, 230, 255, ${(peakAlpha * 0.72).toFixed(3)})`);
          strokeGrad.addColorStop(1, 'rgba(160, 224, 255, 0)');

          ctx.strokeStyle = strokeGrad;
          ctx.lineWidth = 1.45 + centerWeight * 0.75;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.quadraticCurveTo(cx, cy, x1, y1);
          ctx.stroke();
        }
      } else {
        // Edit-mode subtle directional airflow preview (dashed wisps, clearer when selected/hovered)
        const lanes = [-13, 0, 13];
        const baseAlpha = isHighlighted ? 0.28 : 0.13;
        ctx.setLineDash([7, 9]);
        ctx.lineDashOffset = -time * 28;
        for (let i = 0; i < lanes.length; i++) {
          const laneY = lanes[i];
          const x0 = nozzleX + dir * 4;
          const x1 = nozzleX + dir * windLen;
          const y0 = nozzleY + laneY;
          const y1 = nozzleY + laneY * 1.45;
          const grad = ctx.createLinearGradient(x0, y0, x1, y1);
          grad.addColorStop(0, `rgba(165, 228, 255, ${baseAlpha})`);
          grad.addColorStop(0.75, `rgba(165, 228, 255, ${(baseAlpha * 0.35).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(165, 228, 255, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = i === 1 ? 1.5 : 1.15;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.quadraticCurveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5 + (i - 1) * 2, x1, y1);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      ctx.restore();
    }
  }

  // 4. Wires (drawn behind parts)
  for (const w of sim.wires) {
    const a = sim.getPart(w.fromId);
    const b = sim.getPart(w.toId);
    if (!a || !b || a.destroyed || b.destroyed) continue;
    ctx.save();
    ctx.strokeStyle = w.energized ? '#53f291' : '#f2c14e';
    ctx.lineWidth = w.energized ? 3.2 : 2.2;
    ctx.setLineDash(w.energized ? [] : [6, 5]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    const midY = Math.max(a.y, b.y) + 28;
    ctx.bezierCurveTo(a.x, midY, b.x, midY, b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Terminal dots
    ctx.fillStyle = w.energized ? '#53f291' : '#f2c14e';
    ctx.beginPath();
    ctx.arc(a.x, a.y, 4, 0, Math.PI * 2);
    ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 5. Ropes (drawn through pulleys)
  for (const r of sim.ropes) {
    if (r.cut) continue;
    const pts = sim.getRopePointsFromParts(r.aId, r.bId, r.pulleyIds);
    if (pts.length < 2) continue;
    ctx.save();
    ctx.strokeStyle = '#3c250d';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();

    ctx.strokeStyle = '#e0b36a';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }

  // 6. Active connecting preview line
  if (!sim.running && overlay.connectingMode && overlay.connectSourceId && overlay.pointerWorld) {
    const src = sim.getPart(overlay.connectSourceId);
    if (src) {
      ctx.save();
      ctx.strokeStyle = overlay.connectingMode === 'wire' ? '#63f5a0' : '#f0c475';
      ctx.lineWidth = 2.8;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(src.x, src.y);
      ctx.lineTo(overlay.pointerWorld.x, overlay.pointerWorld.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 7. Parts (draw static structures first, then dynamic bodies & foreground)
  const statics = sim.parts.filter((p) => !PART_SPECS[p.type].dynamic);
  const dynamics = sim.parts.filter((p) => PART_SPECS[p.type].dynamic);
  for (const p of statics) {
    drawPart(ctx, p, time, !sim.running);
  }
  for (const p of dynamics) {
    drawPart(ctx, p, time, !sim.running);
  }

  // 8. Laser beams (glowing red optical rays)
  if (sim.laserSegments.length > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const seg of sim.laserSegments) {
      ctx.strokeStyle = 'rgba(255, 45, 70, 0.32)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      ctx.strokeStyle = '#ff384c';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      ctx.strokeStyle = '#ffe5e8';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Impact glow dot
      ctx.fillStyle = '#fff0f2';
      ctx.beginPath();
      ctx.arc(seg.x2, seg.y2, 3.6 + Math.sin(time * 30) * 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 9. Particles
  for (const pt of sim.particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    if (pt.kind === 'wind') {
      const len = pt.size * 5.2;
      const dir = pt.vx >= 0 ? 1 : -1;
      const xStart = pt.x - dir * len * 0.65;
      const xEnd = pt.x + dir * len * 0.35;
      const wGrad = ctx.createLinearGradient(xStart, pt.y, xEnd, pt.y);
      wGrad.addColorStop(0, 'rgba(180, 236, 255, 0)');
      wGrad.addColorStop(0.55, 'rgba(205, 244, 255, 0.55)');
      wGrad.addColorStop(1, 'rgba(205, 244, 255, 0)');
      ctx.strokeStyle = wGrad;
      ctx.lineWidth = Math.max(1.1, pt.size * 0.55);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(xStart, pt.y);
      ctx.lineTo(xEnd, pt.y);
      ctx.stroke();
    } else if (pt.kind === 'confetti') {
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.life * 8);
      ctx.fillRect(-pt.size / 2, -pt.size / 3, pt.size, pt.size * 0.65);
    } else {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 10. Selection / Hover highlight in Edit Mode
  if (!sim.running) {
    if (overlay.hoveredPartId && overlay.hoveredPartId !== overlay.selectedPartId) {
      const hp = sim.getPart(overlay.hoveredPartId);
      if (hp && !hp.destroyed) {
        drawSelectionBox(ctx, hp, false, time, overlay);
      }
    }
    if (overlay.selectedPartId) {
      const sp = sim.getPart(overlay.selectedPartId);
      if (sp && !sp.destroyed) {
        drawSelectionBox(ctx, sp, true, time, overlay);
      }
    }
    if (overlay.ghostPart) {
      drawPlacementGhost(ctx, overlay.ghostPart.type, overlay.ghostPart.x, overlay.ghostPart.y, overlay.ghostPart.valid);
    }
  }
}

function drawSelectionBox(
  ctx: CanvasRenderingContext2D,
  part: RuntimePart,
  selected: boolean,
  time: number,
  overlay: RenderOverlayState
): void {
  const pad = 8;
  const w = part.width + pad * 2;
  const h = part.height + pad * 2;
  ctx.save();
  ctx.translate(part.x, part.y);
  if (part.type === 'ramp') {
    ctx.rotate(part.angle);
  }
  ctx.strokeStyle = selected ? '#ffd166' : 'rgba(255, 224, 130, 0.55)';
  ctx.lineWidth = selected ? 2.2 : 1.4;
  ctx.setLineDash([6, 4]);
  ctx.lineDashOffset = -time * 24;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.setLineDash([]);

  if (selected && !part.locked) {
    // Corner brackets
    ctx.fillStyle = '#ffd166';
    for (const [cx, cy] of [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [-w / 2, h / 2],
      [w / 2, h / 2],
    ]) {
      ctx.fillRect(cx - 3, cy - 3, 6, 6);
    }
  }

  // Interactive endpoint handles for unlocked ramps (drag to adjust length & angle directly)
  if (part.type === 'ramp' && !part.locked) {
    const hw = part.width / 2;
    const ends: Array<{ end: 'left' | 'right'; lx: number }> = [
      { end: 'left', lx: -hw },
      { end: 'right', lx: hw },
    ];
    for (const item of ends) {
      const isDragging =
        overlay.draggingRampHandle?.partId === part.id && overlay.draggingRampHandle.end === item.end;
      const isHovered =
        overlay.hoveredRampHandle?.partId === part.id && overlay.hoveredRampHandle.end === item.end;
      const active = isDragging || isHovered;
      const r = active ? 13 : selected ? 11.5 : 8.5;

      // Outer touch halo ring
      ctx.fillStyle = active ? 'rgba(83, 242, 145, 0.38)' : 'rgba(255, 209, 102, 0.28)';
      ctx.beginPath();
      ctx.arc(item.lx, 0, r + 5.5, 0, Math.PI * 2);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = active ? 'rgba(83, 242, 145, 0.85)' : 'rgba(255, 224, 130, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(item.lx, 0, r + 4.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Handle disc
      const hGrad = ctx.createRadialGradient(item.lx - 2.5, -2.5, 1, item.lx, 0, r);
      if (active) {
        hGrad.addColorStop(0, '#c8ffe0');
        hGrad.addColorStop(0.55, '#42e685');
        hGrad.addColorStop(1, '#157a3c');
      } else {
        hGrad.addColorStop(0, '#fff5c0');
        hGrad.addColorStop(0.6, '#f2b84b');
        hGrad.addColorStop(1, '#8c5811');
      }
      ctx.fillStyle = hGrad;
      ctx.beginPath();
      ctx.arc(item.lx, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1b1408';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Crosshair / rotation arrows icon inside handle
      ctx.strokeStyle = '#1b1408';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(item.lx - 4.5, 0);
      ctx.lineTo(item.lx + 4.5, 0);
      ctx.moveTo(item.lx, -4.5);
      ctx.lineTo(item.lx, 4.5);
      ctx.stroke();
    }
  }
  // Interactive endpoint handles for unlocked mirrors (drag with finger/mouse to rotate or flip / and \)
  if (part.type === 'mirror' && !part.locked) {
    const handleDist = Math.max(30, part.width * 0.72);
    const ends: Array<{ end: 'left' | 'right'; lx: number; ly: number }> = [
      { end: 'left', lx: -Math.cos(part.angle) * handleDist, ly: -Math.sin(part.angle) * handleDist },
      { end: 'right', lx: Math.cos(part.angle) * handleDist, ly: Math.sin(part.angle) * handleDist },
    ];
    for (const item of ends) {
      const isDragging =
        overlay.draggingMirrorHandle?.partId === part.id && overlay.draggingMirrorHandle.end === item.end;
      const isHovered =
        overlay.hoveredMirrorHandle?.partId === part.id && overlay.hoveredMirrorHandle.end === item.end;
      const active = isDragging || isHovered;
      const r = active ? 13 : selected ? 11.5 : 8.5;

      // Connector stem from mirror edge to handle
      ctx.strokeStyle = active ? 'rgba(83, 242, 145, 0.85)' : 'rgba(130, 224, 255, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(item.lx * 0.55, item.ly * 0.55);
      ctx.lineTo(item.lx, item.ly);
      ctx.stroke();

      // Outer touch halo ring
      ctx.fillStyle = active ? 'rgba(83, 242, 145, 0.38)' : 'rgba(125, 218, 255, 0.28)';
      ctx.beginPath();
      ctx.arc(item.lx, item.ly, r + 5.5, 0, Math.PI * 2);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = active ? 'rgba(83, 242, 145, 0.9)' : 'rgba(148, 232, 255, 0.8)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(item.lx, item.ly, r + 4.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Handle disc (cyan-silver optical knob)
      const hGrad = ctx.createRadialGradient(item.lx - 2.5, item.ly - 2.5, 1, item.lx, item.ly, r);
      if (active) {
        hGrad.addColorStop(0, '#c8ffe0');
        hGrad.addColorStop(0.55, '#42e685');
        hGrad.addColorStop(1, '#157a3c');
      } else {
        hGrad.addColorStop(0, '#e6faff');
        hGrad.addColorStop(0.6, '#5ccdf5');
        hGrad.addColorStop(1, '#186a8c');
      }
      ctx.fillStyle = hGrad;
      ctx.beginPath();
      ctx.arc(item.lx, item.ly, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0e2230';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Curved rotation glyph inside handle
      ctx.strokeStyle = '#0e2230';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(item.lx, item.ly, 4.3, -Math.PI * 0.75, Math.PI * 0.5);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Live readout badge when selected or dragging a ramp or mirror handle
  if (part.type === 'ramp' && !part.locked && selected) {
    const deg = Math.round((part.angle * 180) / Math.PI);
    const label = `${Math.round(part.width)}px · ${deg >= 0 ? `+${deg}` : deg}° (拖两端调长短/角度)`;
    ctx.save();
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(label).width + 14;
    const bx = part.x;
    const by = part.y + Math.max(24, Math.abs(Math.sin(part.angle)) * (part.width / 2) + 22);
    ctx.fillStyle = 'rgba(20, 26, 36, 0.88)';
    ctx.fillRect(bx - tw / 2, by - 9, tw, 18);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx - tw / 2, by - 9, tw, 18);
    ctx.fillStyle = '#ffe066';
    ctx.fillText(label, bx, by + 4);
    ctx.restore();
  } else if (part.type === 'mirror' && !part.locked && selected) {
    const deg = Math.round((part.angle * 180) / Math.PI);
    const slash = deg < 0 ? '/' : deg > 0 ? '\\' : '—';
    const label = `${slash} ${deg >= 0 ? `+${deg}` : deg}° (拖两端旋柄/轻点翻转)`;
    ctx.save();
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(label).width + 14;
    const bx = Math.max(tw / 2 + 8, Math.min(WORLD_WIDTH - tw / 2 - 8, part.x));
    const belowY = part.y + 44;
    const by = belowY + 12 > WORLD_HEIGHT ? part.y - 44 : belowY;
    ctx.fillStyle = 'rgba(16, 28, 40, 0.9)';
    ctx.fillRect(bx - tw / 2, by - 9, tw, 18);
    ctx.strokeStyle = '#6ed3f7';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx - tw / 2, by - 9, tw, 18);
    ctx.fillStyle = '#b8f2ff';
    ctx.fillText(label, bx, by + 4);
    ctx.restore();
  }
}

function drawPlacementGhost(
  ctx: CanvasRenderingContext2D,
  type: PartType,
  x: number,
  y: number,
  valid: boolean
): void {
  const spec = PART_SPECS[type];
  const mock: RuntimePart = {
    id: 'ghost',
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    width: spec.width,
    height: spec.height,
    radius: spec.radius ?? 16,
    flipX: 1,
    angle: type === 'ramp' ? (16 * Math.PI) / 180 : type === 'mirror' ? -Math.PI / 4 : 0,
    angularVel: 0,
    locked: false,
    powered: false,
    destroyed: false,
    activated: false,
    triggerTimer: 0,
    fuseTimer: 0,
    cooldown: 0,
    spinPhase: 0,
    facing: 1,
    homeX: x,
    homeY: y,
    seesawAngle: -0.22,
    seesawVel: 0,
    plankGrace: 0,
    gloveExtend: 0,
    bellowsPress: 0,
    scissorsSnap: 0,
    buttonDepth: 0,
    rocketFuel: 2,
  };
  ctx.save();
  ctx.globalAlpha = 0.65;
  drawPart(ctx, mock, 0, false);
  ctx.strokeStyle = valid ? '#53f291' : '#ff5263';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - spec.width / 2 - 4, y - spec.height / 2 - 4, spec.width + 8, spec.height + 8);
  ctx.restore();
}

function drawHintGhost(ctx: CanvasRenderingContext2D, hint: HintPlacement, time: number): void {
  const spec = PART_SPECS[hint.type];
  const w = hint.width ?? spec.width;
  const flipX = hint.flipX ?? 1;
  const angleDeg =
    hint.angle !== undefined
      ? hint.angle
      : hint.type === 'ramp'
        ? flipX === 1
          ? 16
          : -16
        : hint.type === 'mirror'
          ? flipX === 1
            ? -45
            : 45
          : 0;

  const mock: RuntimePart = {
    id: 'hint',
    type: hint.type,
    x: hint.x,
    y: hint.y,
    vx: 0,
    vy: 0,
    width: w,
    height: spec.height,
    radius: spec.radius ?? 16,
    flipX,
    angle: (angleDeg * Math.PI) / 180,
    angularVel: 0,
    locked: false,
    powered: false,
    destroyed: false,
    activated: false,
    triggerTimer: 0,
    fuseTimer: 0,
    cooldown: 0,
    spinPhase: 0,
    facing: flipX,
    homeX: hint.x,
    homeY: hint.y,
    seesawAngle: flipX === 1 ? -0.22 : 0.22,
    seesawVel: 0,
    plankGrace: 0,
    gloveExtend: 0,
    bellowsPress: 0,
    scissorsSnap: 0,
    buttonDepth: 0,
    rocketFuel: 2,
  };

  const pulse = 0.34 + Math.sin(time * 4.5) * 0.12;
  ctx.save();
  ctx.globalAlpha = pulse;
  drawPart(ctx, mock, time, false);
  ctx.globalAlpha = 0.88;
  ctx.strokeStyle = '#ffe066';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.save();
  ctx.translate(hint.x, hint.y);
  if (hint.type === 'ramp') {
    ctx.rotate(mock.angle);
  }
  ctx.strokeRect(-w / 2 - 5, -spec.height / 2 - 5, w + 10, spec.height + 10);
  ctx.restore();
  ctx.setLineDash([]);
  if (hint.note) {
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    const textW = ctx.measureText(hint.note).width + 12;
    const clampedX = Math.max(textW / 2 + 6, Math.min(WORLD_WIDTH - textW / 2 - 6, hint.x));
    const aboveY = hint.y - spec.height / 2 - 32;
    const boxY = aboveY < 6 ? hint.y + spec.height / 2 + 12 : aboveY;
    ctx.fillStyle = 'rgba(20, 26, 36, 0.85)';
    ctx.fillRect(clampedX - textW / 2, boxY, textW, 18);
    ctx.fillStyle = '#ffe066';
    ctx.fillText(hint.note, clampedX, boxY + 13);
  }
  ctx.restore();
}
