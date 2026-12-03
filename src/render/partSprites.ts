import { PART_SPECS, PartType, RuntimePart } from '../engine/types';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawPart(
  ctx: CanvasRenderingContext2D,
  part: RuntimePart,
  time: number,
  isEditMode: boolean
): void {
  if (part.destroyed) return;

  ctx.save();
  ctx.translate(part.x, part.y);

  switch (part.type) {
    case 'bowling_ball':
      drawBowlingBall(ctx, part);
      break;
    case 'basketball':
      drawBasketball(ctx, part);
      break;
    case 'tennis_ball':
      drawTennisBall(ctx, part);
      break;
    case 'balloon':
      drawBalloon(ctx, part, time);
      break;
    case 'ramp':
      drawRamp(ctx, part);
      break;
    case 'brick_wall':
      drawBrickWall(ctx, part, false);
      break;
    case 'fragile_wall':
      drawBrickWall(ctx, part, true);
      break;
    case 'basket':
      drawBasket(ctx, part);
      break;
    case 'crate':
      drawCrate(ctx, part);
      break;
    case 'seesaw':
      drawSeesaw(ctx, part);
      break;
    case 'trampoline':
      drawTrampoline(ctx, part);
      break;
    case 'conveyor':
      drawConveyor(ctx, part);
      break;
    case 'fan':
      drawFan(ctx, part);
      break;
    case 'bellows':
      drawBellows(ctx, part);
      break;
    case 'boxing_glove':
      drawBoxingGlove(ctx, part);
      break;
    case 'scissors':
      drawScissors(ctx, part);
      break;
    case 'pulley':
      drawPulley(ctx, part);
      break;
    case 'candle':
      drawCandle(ctx, part, time);
      break;
    case 'dynamite':
      drawDynamite(ctx, part, time);
      break;
    case 'rocket':
      drawRocket(ctx, part, time);
      break;
    case 'laser':
      drawLaser(ctx, part);
      break;
    case 'mirror':
      drawMirror(ctx, part);
      break;
    case 'button_switch':
      drawButtonSwitch(ctx, part);
      break;
    case 'cat':
      drawCat(ctx, part, time);
      break;
    case 'mouse':
      drawMouse(ctx, part, time);
      break;
    case 'cheese':
      drawCheese(ctx, part);
      break;
  }

  // Subtle locked rivet badge in edit mode
  if (isEditMode && part.locked) {
    drawLockRivet(ctx, part);
  }

  ctx.restore();
}

function drawLockRivet(ctx: CanvasRenderingContext2D, part: RuntimePart): void {
  const rx = part.width * 0.5 - 4;
  const ry = -part.height * 0.5 + 4;
  ctx.save();
  const g = ctx.createRadialGradient(rx - 1.5, ry - 1.5, 0.5, rx, ry, 5.5);
  g.addColorStop(0, '#a39985');
  g.addColorStop(0.6, '#4f473c');
  g.addColorStop(1, '#26211b');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d8cfb8';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.strokeStyle = '#1b1713';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(rx - 2.6, ry);
  ctx.lineTo(rx + 2.6, ry);
  ctx.moveTo(rx, ry - 2.6);
  ctx.lineTo(rx, ry + 2.6);
  ctx.stroke();
  ctx.restore();
}

function drawScrew(ctx: CanvasRenderingContext2D, x: number, y: number, r = 2.2, brass = false): void {
  ctx.save();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 0.2, x, y, r);
  if (brass) {
    g.addColorStop(0, '#fff2b2');
    g.addColorStop(0.55, '#d49e35');
    g.addColorStop(1, '#6b490e');
  } else {
    g.addColorStop(0, '#f1f5f9');
    g.addColorStop(0.55, '#94a3b8');
    g.addColorStop(1, '#334155');
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = brass ? '#473008' : '#1e293b';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.6, y - r * 0.2);
  ctx.lineTo(x + r * 0.6, y + r * 0.2);
  ctx.stroke();
  ctx.restore();
}

function drawBowlingBall(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  // Subtle drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(2, p.radius * 0.88, p.radius * 0.78, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(p.angle);
  const r = p.radius;

  // Polished dark-cobalt urethane bowling ball with marbled sheen
  const grad = ctx.createRadialGradient(-r * 0.38, -r * 0.38, 1.5, 0, 0, r);
  grad.addColorStop(0, '#8ca4cc');
  grad.addColorStop(0.18, '#3d5073');
  grad.addColorStop(0.58, '#192236');
  grad.addColorStop(0.88, '#0b0f19');
  grad.addColorStop(1, '#1d263b');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Subtle marble swirl band
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(120, 160, 230, 0.14)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(2, 4, r * 0.72, -0.4, 2.3);
  ctx.stroke();
  ctx.restore();

  // Rim light & specular highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.36, -r * 0.38, 4.2, 2.4, -0.6, 0, Math.PI * 2);
  ctx.fill();

  // Three recessed finger holes with inner bevel
  for (const [hx, hy] of [
    [-4.2, -6.2],
    [4.2, -6.2],
    [0, 1.5],
  ]) {
    const holeGrad = ctx.createRadialGradient(hx + 0.8, hy + 0.8, 0.4, hx, hy, 3.0);
    holeGrad.addColorStop(0, '#1f283b');
    holeGrad.addColorStop(1, '#040508');
    ctx.fillStyle = holeGrad;
    ctx.beginPath();
    ctx.arc(hx, hy, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(195, 220, 255, 0.38)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }

  ctx.strokeStyle = '#05070c';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawBasketball(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(2, p.radius * 0.88, p.radius * 0.75, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(p.angle);
  const r = p.radius;
  const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.38, 2, 0, 0, r);
  grad.addColorStop(0, '#ffc078');
  grad.addColorStop(0.28, '#f07b24');
  grad.addColorStop(0.72, '#c84b0f');
  grad.addColorStop(1, '#6e2204');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  // Pebbled leather dimples
  ctx.fillStyle = 'rgba(65, 20, 4, 0.22)';
  for (let gx = -12; gx <= 12; gx += 4) {
    for (let gy = -12; gy <= 12; gy += 4) {
      if (gx * gx + gy * gy < (r - 2) * (r - 2)) {
        ctx.fillRect(gx + ((gy >> 2) & 1) * 1.5, gy, 1.3, 1.3);
      }
    }
  }

  // Molded black rubber ribs with highlight edge
  ctx.strokeStyle = 'rgba(255, 195, 135, 0.35)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-r, 0.8);
  ctx.lineTo(r, 0.8);
  ctx.moveTo(0.8, -r);
  ctx.lineTo(0.8, r);
  ctx.stroke();

  ctx.strokeStyle = '#240f05';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.moveTo(0, -r);
  ctx.lineTo(0, r);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-r * 0.82, 0, r * 0.9, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r * 0.82, 0, r * 0.9, Math.PI / 2, -Math.PI / 2);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#331406';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawTennisBall(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.ellipse(1.5, p.radius * 0.9, p.radius * 0.72, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(p.angle);
  const r = p.radius;
  const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, 1.2, 0, 0, r);
  grad.addColorStop(0, '#f7ff9e');
  grad.addColorStop(0.45, '#cbe832');
  grad.addColorStop(0.85, '#8aad14');
  grad.addColorStop(1, '#556e08');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  // Recessed felt seam
  ctx.strokeStyle = 'rgba(65, 82, 8, 0.55)';
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.arc(-r * 0.82, 0, r * 0.8, -1.2, 1.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r * 0.82, 0, r * 0.8, Math.PI - 1.2, Math.PI + 1.2);
  ctx.stroke();

  ctx.strokeStyle = '#f8ffe5';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(-r * 0.82, 0, r * 0.8, -1.2, 1.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r * 0.82, 0, r * 0.8, Math.PI - 1.2, Math.PI + 1.2);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#3b4a07';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawBalloon(ctx: CanvasRenderingContext2D, p: RuntimePart, time: number): void {
  const bob = Math.sin(time * 4 + p.homeX) * 1.4;
  ctx.translate(0, bob);

  // Braided cotton string tail
  ctx.strokeStyle = '#e7ddc6';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, p.radius + 3);
  ctx.bezierCurveTo(5, p.radius + 9, -4, p.radius + 15, 1, p.radius + 21);
  ctx.stroke();

  // Rolled rubber neck & knot
  ctx.fillStyle = '#a61726';
  ctx.beginPath();
  ctx.moveTo(-4, p.radius + 3.5);
  ctx.lineTo(4, p.radius + 3.5);
  ctx.lineTo(1.5, p.radius - 1);
  ctx.lineTo(-1.5, p.radius - 1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a0913';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Translucent latex bulb with internal bounce light
  const grad = ctx.createRadialGradient(-6, -8, 2, 0, 0, p.radius + 3);
  grad.addColorStop(0, '#ffd4da');
  grad.addColorStop(0.22, '#ff5c6c');
  grad.addColorStop(0.62, '#de1f33');
  grad.addColorStop(0.88, '#870d1b');
  grad.addColorStop(1, '#b51e2f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, -1, p.radius * 0.95, p.radius * 1.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#520710';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Crisp glossy window reflection
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.beginPath();
  ctx.ellipse(-6.5, -7.5, 3.2, 6.5, -0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.arc(-3.5, 1, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawRamp(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  ctx.rotate(p.angle);
  const hw = p.width / 2;
  const hh = p.height / 2;

  // Drop shadow beneath timber beam
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  roundRect(ctx, -hw + 2, -hh + 3, p.width, p.height, 4);
  ctx.fill();

  // Rich varnished oak & pine plank body
  const grad = ctx.createLinearGradient(0, -hh, 0, hh);
  grad.addColorStop(0, '#f3c684');
  grad.addColorStop(0.18, '#df9f53');
  grad.addColorStop(0.65, '#b8762e');
  grad.addColorStop(1, '#784614');
  ctx.fillStyle = grad;
  roundRect(ctx, -hw, -hh, p.width, p.height, 4);
  ctx.fill();

  // Top bevel running rail highlight
  ctx.fillStyle = 'rgba(255, 243, 214, 0.45)';
  ctx.fillRect(-hw + 10, -hh + 1, Math.max(0, p.width - 20), 2.2);

  // Detailed wood grain & knot rings
  ctx.save();
  roundRect(ctx, -hw, -hh, p.width, p.height, 4);
  ctx.clip();
  ctx.strokeStyle = 'rgba(68, 34, 8, 0.36)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-hw + 12, -2.5);
  ctx.bezierCurveTo(-hw * 0.2, -4.5, hw * 0.2, -0.5, hw - 12, -2.5);
  ctx.moveTo(-hw + 12, 2.8);
  ctx.bezierCurveTo(-hw * 0.3, 4.5, hw * 0.3, 1.0, hw - 12, 3.2);
  ctx.stroke();

  if (p.width >= 110) {
    ctx.strokeStyle = 'rgba(68, 34, 8, 0.32)';
    ctx.beginPath();
    ctx.ellipse(-p.width * 0.12, 0.5, 6, 2.3, 0.1, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Brushed steel reinforcement end-caps with dual screws
  const capW = 12;
  for (const cx of [-hw, hw - capW]) {
    const capGrad = ctx.createLinearGradient(0, -hh, 0, hh);
    capGrad.addColorStop(0, '#d8e0e8');
    capGrad.addColorStop(0.45, '#8c96a3');
    capGrad.addColorStop(1, '#49525c');
    ctx.fillStyle = capGrad;
    roundRect(ctx, cx, -hh, capW, p.height, 3);
    ctx.fill();
    ctx.strokeStyle = '#282e36';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const sx = cx + capW / 2;
    drawScrew(ctx, sx, -hh * 0.42, 2.0, true);
    drawScrew(ctx, sx, hh * 0.42, 2.0, true);
  }

  ctx.strokeStyle = '#381f08';
  ctx.lineWidth = 1.6;
  roundRect(ctx, -hw, -hh, p.width, p.height, 4);
  ctx.stroke();
}

function drawBrickWall(ctx: CanvasRenderingContext2D, p: RuntimePart, fragile: boolean): void {
  ctx.rotate(p.angle);
  const hw = p.width / 2;
  const hh = p.height / 2;

  ctx.fillStyle = fragile ? '#8c3f2e' : '#7b4132';
  ctx.fillRect(-hw, -hh, p.width, p.height);

  // Brick mortar pattern
  ctx.save();
  ctx.beginPath();
  ctx.rect(-hw, -hh, p.width, p.height);
  ctx.clip();

  const rowH = 12;
  const brickW = 24;
  for (let y = -hh, row = 0; y < hh; y += rowH, row++) {
    const offset = (row % 2) * (brickW / 2);
    for (let x = -hw - offset; x < hw; x += brickW) {
      ctx.fillStyle = fragile
        ? row % 2 === 0
          ? '#a8513c'
          : '#93412d'
        : row % 2 === 0
          ? '#a24e3b'
          : '#8d3f2f';
      ctx.fillRect(x + 1, y + 1, brickW - 2, rowH - 2);
      ctx.fillStyle = 'rgba(255,215,180,0.16)';
      ctx.fillRect(x + 1, y + 1, brickW - 2, 2);
    }
  }

  // Cracks on fragile wall
  if (fragile) {
    ctx.strokeStyle = '#1f0d09';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.4, -hh);
    ctx.lineTo(2, -hh * 0.25);
    ctx.lineTo(-6, hh * 0.2);
    ctx.lineTo(hw * 0.35, hh);
    ctx.moveTo(2, -hh * 0.25);
    ctx.lineTo(hw * 0.8, -hh * 0.05);
    ctx.stroke();

    // Caution highlight
    ctx.strokeStyle = '#ffcb6b';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(-hw + 2, -hh + 2, p.width - 4, p.height - 4);
    ctx.setLineDash([]);
  }
  ctx.restore();

  ctx.strokeStyle = fragile ? '#3d150c' : '#2d1610';
  ctx.lineWidth = 2;
  ctx.strokeRect(-hw, -hh, p.width, p.height);
}

function drawBasket(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  const hw = p.width / 2;
  const hh = p.height / 2;

  // Backboard mounting plate & inner glow
  ctx.fillStyle = 'rgba(255, 224, 102, 0.14)';
  roundRect(ctx, -hw, -hh, p.width, p.height, 6);
  ctx.fill();

  // Heavy iron mounting bracket at top-center
  const brkGrad = ctx.createLinearGradient(-14, -hh - 4, 14, -hh + 6);
  brkGrad.addColorStop(0, '#94a3b8');
  brkGrad.addColorStop(1, '#334155');
  ctx.fillStyle = brkGrad;
  roundRect(ctx, -14, -hh - 3, 28, 8, 2);
  ctx.fill();
  drawScrew(ctx, -9, -hh + 1, 1.8);
  drawScrew(ctx, 9, -hh + 1, 1.8);

  // Diamond braided nylon net with shadow & cord thickness
  ctx.strokeStyle = 'rgba(25, 20, 15, 0.45)';
  ctx.lineWidth = 2.6;
  for (let i = -3; i <= 3; i++) {
    const topX = i * (hw / 3.3);
    const botX = i * (hw / 4.2);
    ctx.beginPath();
    ctx.moveTo(topX, -hh + 6);
    ctx.lineTo(botX, hh - 3);
    ctx.stroke();
  }
  ctx.strokeStyle = '#f5f0e6';
  ctx.lineWidth = 1.7;
  for (let i = -3; i <= 3; i++) {
    const topX = i * (hw / 3.3);
    const botX = i * (hw / 4.2);
    ctx.beginPath();
    ctx.moveTo(topX, -hh + 6);
    ctx.lineTo(botX, hh - 3);
    ctx.stroke();
  }
  for (let y = -hh + 14; y < hh - 4; y += 10) {
    ctx.beginPath();
    ctx.moveTo(-hw + 6, y);
    ctx.quadraticCurveTo(0, y + 3, hw - 6, y);
    ctx.stroke();
  }

  // Side cage & bottom hoop
  ctx.strokeStyle = '#b83214';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-hw + 2, -hh + 4);
  ctx.lineTo(-hw + 6, hh - 2);
  ctx.lineTo(hw - 6, hh - 2);
  ctx.lineTo(hw - 2, -hh + 4);
  ctx.stroke();

  // Tubular enameled orange steel rim
  const rimGrad = ctx.createLinearGradient(0, -hh + 1, 0, -hh + 8);
  rimGrad.addColorStop(0, '#ff7b54');
  rimGrad.addColorStop(0.5, '#e84a27');
  rimGrad.addColorStop(1, '#8f240c');
  ctx.fillStyle = rimGrad;
  roundRect(ctx, -hw - 2, -hh + 1, p.width + 4, 7, 3.5);
  ctx.fill();
  ctx.strokeStyle = '#4a1105';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawCrate(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  const hw = p.width / 2;
  const hh = p.height / 2;

  // Deep interior shadow cavity
  const cavGrad = ctx.createLinearGradient(0, -hh, 0, hh);
  cavGrad.addColorStop(0, 'rgba(20, 12, 6, 0.72)');
  cavGrad.addColorStop(1, 'rgba(10, 6, 3, 0.88)');
  ctx.fillStyle = cavGrad;
  ctx.fillRect(-hw + 7, -hh + 3, p.width - 14, p.height - 9);

  // Back slats visible inside crate
  ctx.fillStyle = 'rgba(92, 58, 28, 0.45)';
  ctx.fillRect(-hw + 8, -hh + 8, p.width - 16, 10);
  ctx.fillRect(-hw + 8, -hh + 22, p.width - 16, 10);

  // Side & bottom timber walls
  const wood = ctx.createLinearGradient(-hw, 0, hw, 0);
  wood.addColorStop(0, '#b87b35');
  wood.addColorStop(0.5, '#e0a65a');
  wood.addColorStop(1, '#9c6424');
  ctx.fillStyle = wood;
  ctx.fillRect(-hw, -hh, 10, p.height);
  ctx.fillRect(hw - 10, -hh, 10, p.height);
  ctx.fillRect(-hw, hh - 11, p.width, 11);

  // Front lower plank & diagonal brace
  ctx.fillStyle = 'rgba(214, 152, 74, 0.85)';
  ctx.fillRect(-hw + 8, hh - 28, p.width - 16, 17);
  ctx.strokeStyle = '#523010';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-hw + 8, hh - 28, p.width - 16, 17);

  // Stenciled brass goal plate
  ctx.fillStyle = '#2b1b0c';
  roundRect(ctx, -20, hh - 24, 40, 11, 2);
  ctx.fill();
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('GOAL', 0, hh - 15.5);

  // Iron corner brackets & rivets
  ctx.fillStyle = '#525b66';
  for (const [bx, by] of [
    [-hw, -hh],
    [hw - 10, -hh],
    [-hw, hh - 10],
    [hw - 10, hh - 10],
  ]) {
    ctx.fillRect(bx, by, 10, 10);
    drawScrew(ctx, bx + 5, by + 5, 1.8, false);
  }

  ctx.strokeStyle = '#3b2109';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-hw, -hh);
  ctx.lineTo(-hw, hh);
  ctx.lineTo(hw, hh);
  ctx.lineTo(hw, -hh);
  ctx.stroke();
}

function drawSeesaw(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  // Cast-iron A-frame pedestal with base plate & ribs
  const pedGrad = ctx.createLinearGradient(-18, 0, 18, 22);
  pedGrad.addColorStop(0, '#7b8794');
  pedGrad.addColorStop(0.5, '#48525e');
  pedGrad.addColorStop(1, '#262c34');
  ctx.fillStyle = pedGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-19, 22);
  ctx.lineTo(19, 22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1b2026';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Base flange
  ctx.fillStyle = '#38404a';
  roundRect(ctx, -23, 19, 46, 4, 2);
  ctx.fill();
  drawScrew(ctx, -15, 17, 1.7);
  drawScrew(ctx, 15, 17, 1.7);

  // Rotating hardwood lever beam
  ctx.save();
  ctx.translate(0, 4);
  ctx.rotate(p.seesawAngle);
  const hw = p.width / 2;
  const grad = ctx.createLinearGradient(0, -6, 0, 6);
  grad.addColorStop(0, '#fad17a');
  grad.addColorStop(0.45, '#e09f3e');
  grad.addColorStop(1, '#996215');
  ctx.fillStyle = grad;
  roundRect(ctx, -hw, -6, p.width, 12, 4);
  ctx.fill();
  ctx.strokeStyle = '#422808';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Center steel collar clamp
  ctx.fillStyle = '#64748b';
  ctx.fillRect(-12, -6.5, 24, 13);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-12, -6.5, 24, 13);

  // Ribbed red rubber impact pads on both ends
  for (const px of [-hw + 4, hw - 22]) {
    ctx.fillStyle = '#d93829';
    roundRect(ctx, px, -9, 18, 4, 1.5);
    ctx.fill();
    ctx.strokeStyle = '#5c130c';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();

  // Machined brass pivot bearing & bolt
  const bearingGrad = ctx.createRadialGradient(-2, 2, 0.5, 0, 4, 6);
  bearingGrad.addColorStop(0, '#fff3b0');
  bearingGrad.addColorStop(0.6, '#d9a036');
  bearingGrad.addColorStop(1, '#6b470a');
  ctx.fillStyle = bearingGrad;
  ctx.beginPath();
  ctx.arc(0, 4, 5.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d2806';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  drawScrew(ctx, 0, 4, 2.5, false);
}

function drawTrampoline(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  ctx.rotate(p.angle);
  const hw = p.width / 2;
  const hh = p.height / 2;
  const bounceFlex = p.triggerTimer > 0 ? Math.sin(p.triggerTimer * 40) * 4.5 : 0;

  // Heavy tubular steel base & rubber feet
  const baseGrad = ctx.createLinearGradient(0, hh - 7, 0, hh);
  baseGrad.addColorStop(0, '#64748b');
  baseGrad.addColorStop(1, '#27303f');
  ctx.fillStyle = baseGrad;
  roundRect(ctx, -hw, hh - 7, p.width, 7, 3);
  ctx.fill();
  ctx.strokeStyle = '#141921';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 3D Chrome helical springs (back coil shadow + front bright coil)
  for (const sx of [-hw + 14, 0, hw - 14]) {
    const topY = -hh + 9 + bounceFlex;
    const botY = hh - 6;
    const midY = (topY + botY) * 0.5;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(sx - 5, botY);
    ctx.lineTo(sx + 5, midY + 2);
    ctx.lineTo(sx - 5, topY + 2);
    ctx.stroke();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(sx - 5, botY);
    ctx.lineTo(sx + 5, midY);
    ctx.lineTo(sx - 5, midY);
    ctx.lineTo(sx + 5, topY);
    ctx.stroke();
  }

  // Tensioned canvas & elastomer rebound mat
  const matGrad = ctx.createLinearGradient(0, -hh + bounceFlex, 0, -hh + 12 + bounceFlex);
  matGrad.addColorStop(0, '#ff7a66');
  matGrad.addColorStop(0.5, '#e03e2d');
  matGrad.addColorStop(1, '#8c1b10');
  ctx.fillStyle = matGrad;
  roundRect(ctx, -hw, -hh + bounceFlex, p.width, 11, 5);
  ctx.fill();
  ctx.strokeStyle = '#4a0d07';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Stitched target zone stripe & grommets
  ctx.fillStyle = '#fff5d6';
  roundRect(ctx, -20, -hh + 2.5 + bounceFlex, 40, 3.5, 1.5);
  ctx.fill();
  for (let gx = -hw + 8; gx <= hw - 8; gx += 13) {
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(gx, -hh + 8 + bounceFlex, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawConveyor(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  const hw = p.width / 2;
  const hh = p.height / 2;

  // Under-slung electric drive motor & V-belt gearbox housing
  const motorX = -hw + 28;
  const motorY = hh - 1;
  ctx.save();
  // Drive belt from motor pulley to left main roller
  ctx.strokeStyle = '#181a1f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-hw + hh, 0);
  ctx.lineTo(motorX - 6, motorY + 8);
  ctx.stroke();

  const mGrad = ctx.createLinearGradient(motorX - 16, motorY, motorX + 18, motorY + 14);
  mGrad.addColorStop(0, '#5a7d9a');
  mGrad.addColorStop(0.5, '#354f66');
  mGrad.addColorStop(1, '#1d2d3b');
  ctx.fillStyle = mGrad;
  roundRect(ctx, motorX - 15, motorY - 1, 32, 13, 3);
  ctx.fill();
  ctx.strokeStyle = '#111921';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Cooling fins on motor housing
  ctx.strokeStyle = 'rgba(200, 225, 245, 0.35)';
  ctx.lineWidth = 1;
  for (let fx = motorX - 6; fx <= motorX + 10; fx += 4) {
    ctx.beginPath();
    ctx.moveTo(fx, motorY + 1);
    ctx.lineTo(fx, motorY + 10);
    ctx.stroke();
  }
  // Power pilot lamp on motor
  ctx.fillStyle = p.powered ? '#53f291' : '#732c2c';
  ctx.beginPath();
  ctx.arc(motorX + 12, motorY + 5, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outer vulcanized rubber belt loop
  const beltGrad = ctx.createLinearGradient(0, -hh, 0, hh);
  beltGrad.addColorStop(0, '#3a404a');
  beltGrad.addColorStop(0.5, '#1e2228');
  beltGrad.addColorStop(1, '#121519');
  ctx.fillStyle = beltGrad;
  roundRect(ctx, -hw, -hh, p.width, p.height, hh);
  ctx.fill();
  ctx.strokeStyle = p.powered ? '#f2c14e' : '#525b66';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Riveted steel chassis side-rail plate
  const railGrad = ctx.createLinearGradient(0, -hh + 5, 0, hh - 5);
  railGrad.addColorStop(0, '#7c8796');
  railGrad.addColorStop(0.5, '#4b5461');
  railGrad.addColorStop(1, '#2d333b');
  ctx.fillStyle = railGrad;
  roundRect(ctx, -hw + hh, -hh + 5, p.width - hh * 2, p.height - 10, 3);
  ctx.fill();
  ctx.strokeStyle = '#1b1f24';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Moving rubber cleats & directional chevrons
  ctx.save();
  roundRect(ctx, -hw + 8, -hh + 1, p.width - 16, p.height - 2, hh - 1);
  ctx.clip();
  const spacing = 20;
  const offset = ((p.spinPhase * 18) % spacing + spacing) % spacing;
  ctx.strokeStyle = p.powered ? '#ffd166' : '#8b939c';
  ctx.lineWidth = 2.0;
  for (let x = -hw - spacing + offset; x < hw + spacing; x += spacing) {
    ctx.beginPath();
    ctx.moveTo(x - 4 * p.flipX, -hh + 4);
    ctx.lineTo(x + 4 * p.flipX, 0);
    ctx.lineTo(x - 4 * p.flipX, hh - 4);
    ctx.stroke();
  }
  ctx.restore();

  // Intermediate idler rollers along long belts
  const innerSpan = p.width - hh * 2;
  const idlers = Math.max(1, Math.floor(innerSpan / 46));
  for (let i = 1; i <= idlers; i++) {
    const ix = -hw + hh + (innerSpan * i) / (idlers + 1);
    drawScrew(ctx, ix, 0, 2.8, true);
  }

  // Machined steel end drums with ball-bearing spokes
  for (const rx of [-hw + hh, hw - hh]) {
    ctx.save();
    ctx.translate(rx, 0);
    ctx.rotate(p.spinPhase);
    const rGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, hh - 3);
    rGrad.addColorStop(0, '#e2e8f0');
    rGrad.addColorStop(0.65, '#8c98a8');
    rGrad.addColorStop(1, '#47515e');
    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.arc(0, 0, hh - 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1f242b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Cross spokes
    ctx.strokeStyle = '#2d343e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-hh + 5, 0);
    ctx.lineTo(hh - 5, 0);
    ctx.moveTo(0, -hh + 5);
    ctx.lineTo(0, hh - 5);
    ctx.stroke();

    // Brass center axle cap
    ctx.fillStyle = '#e5b84b';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFan(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  ctx.scale(p.flipX, 1);

  // Heavy cast-iron pedestal base with rubber feet & toggle switch
  ctx.fillStyle = '#14181f';
  roundRect(ctx, -20, 24, 9, 4, 1.5);
  ctx.fill();
  roundRect(ctx, 2, 24, 9, 4, 1.5);
  ctx.fill();

  // Tilted neck swan-arm & brass tension knob
  ctx.fillStyle = '#3b4452';
  ctx.beginPath();
  ctx.moveTo(-10, 18);
  ctx.lineTo(-4, 6);
  ctx.lineTo(3, 6);
  ctx.lineTo(0, 18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#181d24';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  drawScrew(ctx, -3, 12, 2.6, true);

  // Tiered vintage cast-iron base
  const baseGrad = ctx.createLinearGradient(-22, 15, 14, 26);
  baseGrad.addColorStop(0, '#6c7a89');
  baseGrad.addColorStop(0.45, '#3d4856');
  baseGrad.addColorStop(1, '#1e242c');
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.moveTo(-21, 25);
  ctx.quadraticCurveTo(-18, 15, -4, 15);
  ctx.quadraticCurveTo(10, 15, 13, 25);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#12161c';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Cylindrical electric motor / engine housing with rear end-bell & cooling fins
  const motorGrad = ctx.createLinearGradient(0, -15, 0, 14);
  motorGrad.addColorStop(0, '#6ba8cf');
  motorGrad.addColorStop(0.28, '#3d769e');
  motorGrad.addColorStop(0.72, '#1f4969');
  motorGrad.addColorStop(1, '#10293d');
  ctx.fillStyle = motorGrad;

  // Rear rounded motor end-cap
  ctx.beginPath();
  ctx.arc(-16, -1, 12, Math.PI * 0.5, Math.PI * 1.5);
  ctx.fill();
  ctx.strokeStyle = '#0f2233';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Main stator barrel
  roundRect(ctx, -18, -14, 25, 26, 5);
  ctx.fill();
  ctx.stroke();

  // Copper rotor winding slots visible through rear vents
  ctx.fillStyle = '#d97736';
  for (let vy = -8; vy <= 6; vy += 4.5) {
    ctx.fillRect(-15, vy, 5, 2.2);
  }

  // Raised cast cooling fins along motor barrel
  ctx.strokeStyle = 'rgba(195, 232, 255, 0.42)';
  ctx.lineWidth = 1.2;
  for (let fy = -10; fy <= 8; fy += 4.5) {
    ctx.beginPath();
    ctx.moveTo(-7, fy);
    ctx.lineTo(4, fy);
    ctx.stroke();
  }

  // Brass manufacturer nameplate & jewel pilot lamp
  ctx.fillStyle = '#d4a23c';
  ctx.fillRect(-9, -3, 9, 5);
  ctx.strokeStyle = '#4a3208';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(-9, -3, 9, 5);

  // Glowing glass indicator dome on top of motor
  ctx.fillStyle = p.powered ? '#4eff91' : '#6e2323';
  ctx.beginPath();
  ctx.arc(-11, -14, 3.2, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#1c2833';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Front rotor assembly & 3D chrome wire safety guard
  ctx.save();
  ctx.translate(14, -1);

  // Rear guard wire struts connecting to motor nose
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-8, -9);
  ctx.lineTo(2, -22);
  ctx.moveTo(-8, 9);
  ctx.lineTo(2, 22);
  ctx.stroke();

  // Back wire cage ring
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(2, 0, 6.5, 23, 0, 0, Math.PI * 2);
  ctx.stroke();

  // High-speed motion blur disc when powered
  if (p.powered) {
    const blurGrad = ctx.createRadialGradient(2, 0, 2, 2, 0, 21);
    blurGrad.addColorStop(0, 'rgba(220, 242, 255, 0.35)');
    blurGrad.addColorStop(0.7, 'rgba(165, 215, 248, 0.22)');
    blurGrad.addColorStop(1, 'rgba(165, 215, 248, 0)');
    ctx.fillStyle = blurGrad;
    ctx.beginPath();
    ctx.ellipse(2, 0, 6, 21, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4-blade pitched brass/aluminum propeller in 3D perspective
  for (let i = 0; i < 4; i++) {
    const a = p.spinPhase + (i * Math.PI) / 2;
    const by = Math.sin(a) * 16;
    const bx = 2 + Math.cos(a) * 2.8;
    const tilt = Math.max(2.2, Math.abs(Math.cos(a)) * 6.5);
    const bGrad = ctx.createLinearGradient(bx - 4, by - 4, bx + 4, by + 4);
    bGrad.addColorStop(0, '#f8fafc');
    bGrad.addColorStop(0.5, '#cbd5e1');
    bGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.ellipse(bx, by * 0.65, 3.8, tilt, a * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // Machined brass spinner nose cone
  const coneGrad = ctx.createRadialGradient(1, -1, 0.5, 2, 0, 4.5);
  coneGrad.addColorStop(0, '#fff3b0');
  coneGrad.addColorStop(0.6, '#d49b30');
  coneGrad.addColorStop(1, '#5e3f09');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.arc(2, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3b2604';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Front chrome wire grill (radial spokes + concentric rings + center badge)
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.9)';
  ctx.lineWidth = 1.3;
  for (const ry of [-19, -12, -5, 5, 12, 19]) {
    const halfW = Math.sqrt(Math.max(0, 1 - (ry / 23) * (ry / 23))) * 7.5;
    ctx.beginPath();
    ctx.moveTo(2 - halfW, ry);
    ctx.lineTo(4.5 + halfW, ry * 0.92);
    ctx.stroke();
  }

  // Outer chrome rim
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.ellipse(3.5, 0, 7.5, 23.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Inner concentric safety ring
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(4.2, 0, 4.2, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawBellows(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  ctx.scale(p.flipX, 1);
  const squish = p.bellowsPress * 12;

  // Multi-pleated burgundy leather accordion chamber
  const topLeftY = -17 + squish;
  const topRightY = -7 + squish * 0.6;
  const botLeftY = 14;
  const botRightY = 12;

  const leatherGrad = ctx.createLinearGradient(0, topLeftY, 0, botLeftY);
  leatherGrad.addColorStop(0, '#b33c3c');
  leatherGrad.addColorStop(0.5, '#7a2020');
  leatherGrad.addColorStop(1, '#4a1010');
  ctx.fillStyle = leatherGrad;
  ctx.beginPath();
  ctx.moveTo(-26, botLeftY);
  ctx.lineTo(-30, (topLeftY + botLeftY) * 0.66);
  ctx.lineTo(-24, (topLeftY + botLeftY) * 0.35);
  ctx.lineTo(-28, topLeftY);
  ctx.lineTo(17, topRightY);
  ctx.lineTo(17, botRightY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2d0808';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Internal pleat crease lines
  ctx.strokeStyle = 'rgba(255, 190, 175, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-24, (topLeftY + botLeftY) * 0.35);
  ctx.lineTo(14, (topRightY + botRightY) * 0.38);
  ctx.moveTo(-30, (topLeftY + botLeftY) * 0.66);
  ctx.lineTo(14, (topRightY + botRightY) * 0.68);
  ctx.stroke();

  // Turned brass tapered nozzle with collar rings
  const nozGrad = ctx.createLinearGradient(0, -6, 0, 10);
  nozGrad.addColorStop(0, '#fff0a8');
  nozGrad.addColorStop(0.45, '#d49d35');
  nozGrad.addColorStop(1, '#6e4c0d');
  ctx.fillStyle = nozGrad;
  ctx.beginPath();
  ctx.moveTo(15, -5);
  ctx.lineTo(35, -1.5);
  ctx.lineTo(35, 5.5);
  ctx.lineTo(15, 9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#422c06';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillRect(14, -6, 4, 16);

  // Bottom hardwood paddle & rear handle grip
  const woodBot = ctx.createLinearGradient(0, 11, 0, 19);
  woodBot.addColorStop(0, '#d6994c');
  woodBot.addColorStop(1, '#85531a');
  ctx.fillStyle = woodBot;
  roundRect(ctx, -33, 11, 51, 8, 3);
  ctx.fill();
  ctx.strokeStyle = '#3d2208';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let rx = -24; rx <= 10; rx += 8.5) {
    drawScrew(ctx, rx, 15, 1.4, true);
  }

  // Top hinged hardwood paddle with brass tack strip
  ctx.save();
  ctx.translate(17, -6 + squish * 0.6);
  ctx.rotate(-0.24 + p.bellowsPress * 0.22);
  const woodTop = ctx.createLinearGradient(0, -6, 0, 3);
  woodTop.addColorStop(0, '#f0b869');
  woodTop.addColorStop(1, '#9e6523');
  ctx.fillStyle = woodTop;
  roundRect(ctx, -50, -6, 52, 8, 3);
  ctx.fill();
  ctx.strokeStyle = '#3d2208';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let rx = -42; rx <= -8; rx += 8.5) {
    drawScrew(ctx, rx, -2, 1.4, true);
  }
  ctx.restore();
}

function drawBoxingGlove(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  ctx.scale(p.flipX, 1);
  const ext = p.gloveExtend * 38;

  // Rear red mechanical impact trigger bumper
  const trigGrad = ctx.createLinearGradient(-37, -9, -31, 9);
  trigGrad.addColorStop(0, p.activated ? '#6bff9c' : '#ffdf6b');
  trigGrad.addColorStop(1, p.activated ? '#1ca64c' : '#b88614');
  ctx.fillStyle = trigGrad;
  roundRect(ctx, -37, -9, 6, 18, 2);
  ctx.fill();
  ctx.strokeStyle = '#2b1e04';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Heavy riveted steel launcher housing box
  const boxGrad = ctx.createLinearGradient(-32, -17, -9, 17);
  boxGrad.addColorStop(0, '#94a3b8');
  boxGrad.addColorStop(0.5, '#526071');
  boxGrad.addColorStop(1, '#2b333d');
  ctx.fillStyle = boxGrad;
  roundRect(ctx, -32, -17, 23, 34, 4);
  ctx.fill();
  ctx.strokeStyle = '#161a20';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  drawScrew(ctx, -28, -12, 1.8, true);
  drawScrew(ctx, -14, -12, 1.8, true);
  drawScrew(ctx, -28, 12, 1.8, true);
  drawScrew(ctx, -14, 12, 1.8, true);

  // Double-pantograph steel scissor linkage with pivot pins
  const span = 18 + ext;
  const seg = span / 2;
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-9, -8);
  ctx.lineTo(-9 + seg, 8);
  ctx.lineTo(-9 + span, -6);
  ctx.moveTo(-9, 8);
  ctx.lineTo(-9 + seg, -8);
  ctx.lineTo(-9 + span, 6);
  ctx.stroke();

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-9, -8);
  ctx.lineTo(-9 + seg, 8);
  ctx.lineTo(-9 + span, -6);
  ctx.moveTo(-9, 8);
  ctx.lineTo(-9 + seg, -8);
  ctx.lineTo(-9 + span, 6);
  ctx.stroke();
  drawScrew(ctx, -9 + seg * 0.5, 0, 1.7);
  drawScrew(ctx, -9 + seg, 0, 1.8, true);
  drawScrew(ctx, -9 + seg * 1.5, 0, 1.7);

  // Padded leather boxing glove with laced cuff & thumb crease
  ctx.save();
  ctx.translate(21 + ext, 0);

  // Laced white leather wrist cuff
  const cuffGrad = ctx.createLinearGradient(-16, -10, -16, 10);
  cuffGrad.addColorStop(0, '#ffffff');
  cuffGrad.addColorStop(0.6, '#dce3eb');
  cuffGrad.addColorStop(1, '#9aa5b4');
  ctx.fillStyle = cuffGrad;
  roundRect(ctx, -17, -10, 8, 20, 3);
  ctx.fill();
  ctx.strokeStyle = '#2b3038';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Red stitching on cuff
  ctx.strokeStyle = '#b81d1d';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-13, -7);
  ctx.lineTo(-13, 7);
  ctx.stroke();

  // Main plump crimson leather fist
  const gGrad = ctx.createRadialGradient(-3, -6, 2, 1, 0, 19);
  gGrad.addColorStop(0, '#ff8585');
  gGrad.addColorStop(0.32, '#e62e2e');
  gGrad.addColorStop(0.75, '#a81414');
  gGrad.addColorStop(1, '#590707');
  ctx.fillStyle = gGrad;
  ctx.beginPath();
  ctx.moveTo(-10, -12);
  ctx.bezierCurveTo(6, -16, 15, -11, 15, 0);
  ctx.bezierCurveTo(15, 11, 6, 15, -10, 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3d0505';
  ctx.lineWidth = 1.7;
  ctx.stroke();

  // Molded thumb bolster on lower-front
  const tGrad = ctx.createRadialGradient(-2, 7, 1, -1, 9, 8);
  tGrad.addColorStop(0, '#ff7070');
  tGrad.addColorStop(1, '#850d0d');
  ctx.fillStyle = tGrad;
  ctx.beginPath();
  ctx.ellipse(0, 9.5, 7.5, 5, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d0505';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Specular leather sheen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(2, -6.5, 6, 2.6, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawScissors(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  ctx.scale(p.flipX, 1);
  const open = p.activated ? 0.05 : 0.42;

  // Lower shear blade & ergonomic red handle ring
  ctx.save();
  ctx.rotate(open);
  const lowGrad = ctx.createLinearGradient(0, -4, 0, 6);
  lowGrad.addColorStop(0, '#94a3b8');
  lowGrad.addColorStop(0.5, '#cbd5e1');
  lowGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = lowGrad;
  ctx.beginPath();
  ctx.moveTo(-6, 2);
  ctx.lineTo(29, 4.5);
  ctx.lineTo(22, -2.8);
  ctx.lineTo(-6, -2.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 5.2;
  ctx.beginPath();
  ctx.ellipse(-16, 5.5, 8.5, 6.5, -0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();

  // Upper tempered steel shear blade with ground bevel edge
  ctx.save();
  ctx.rotate(-open);
  const upGrad = ctx.createLinearGradient(0, -6, 0, 4);
  upGrad.addColorStop(0, '#f8fafc');
  upGrad.addColorStop(0.55, '#cbd5e1');
  upGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = upGrad;
  ctx.beginPath();
  ctx.moveTo(-6, -2);
  ctx.lineTo(29, -4.5);
  ctx.lineTo(22, 2.8);
  ctx.lineTo(-6, 2.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 5.2;
  ctx.beginPath();
  ctx.ellipse(-16, -5.5, 8.5, 6.5, 0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();

  // Center brass pivot bolt
  drawScrew(ctx, 0, 0, 3.8, true);
}

function drawPulley(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  const r = p.radius;

  // Top forged eye-hook & ceiling shackle
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, -r - 5, 3.5, 0, Math.PI * 2);
  ctx.stroke();

  // Grooved machined brass sheave wheel with lightening holes
  const grad = ctx.createRadialGradient(-4, -4, 2, 0, 0, r);
  grad.addColorStop(0, '#fff2ad');
  grad.addColorStop(0.55, '#d49b35');
  grad.addColorStop(0.85, '#8c5d12');
  grad.addColorStop(1, '#593906');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#332004';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Deep rope groove ring
  ctx.strokeStyle = '#523407';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, r - 3.5, 0, Math.PI * 2);
  ctx.stroke();

  // Four machined lightening holes
  ctx.fillStyle = '#3b2606';
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (r * 0.48), Math.sin(a) * (r * 0.48), 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Steel clevis hanger strap & center axle pin
  const strapGrad = ctx.createLinearGradient(-4, -r - 4, 4, 4);
  strapGrad.addColorStop(0, '#cbd5e1');
  strapGrad.addColorStop(0.5, '#64748b');
  strapGrad.addColorStop(1, '#334155');
  ctx.fillStyle = strapGrad;
  roundRect(ctx, -4.5, -r - 4, 9, r + 8, 4);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  drawScrew(ctx, 0, 0, 3.4, false);
}

function drawCandle(ctx: CanvasRenderingContext2D, p: RuntimePart, time: number): void {
  const hh = p.height / 2;

  // Vintage brass chamberstick holder & side finger ring
  ctx.strokeStyle = '#d4a038';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(13, hh - 6, 4, -Math.PI * 0.6, Math.PI * 0.8);
  ctx.stroke();

  const saucerGrad = ctx.createLinearGradient(-15, hh - 8, 15, hh);
  saucerGrad.addColorStop(0, '#fff0a6');
  saucerGrad.addColorStop(0.5, '#d49f35');
  saucerGrad.addColorStop(1, '#6e4c0c');
  ctx.fillStyle = saucerGrad;
  roundRect(ctx, -14, hh - 7, 28, 7, 3);
  ctx.fill();
  ctx.strokeStyle = '#473006';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Cylindrical beeswax column with melted wax drips
  const waxGrad = ctx.createLinearGradient(-8, 0, 8, 0);
  waxGrad.addColorStop(0, '#fffdf7');
  waxGrad.addColorStop(0.55, '#f2e4c9');
  waxGrad.addColorStop(1, '#c7b28f');
  ctx.fillStyle = waxGrad;
  roundRect(ctx, -8, -hh + 12, 16, p.height - 18, 3);
  ctx.fill();
  ctx.strokeStyle = '#8f7d60';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Wax drips along side
  ctx.fillStyle = '#faf3e6';
  ctx.beginPath();
  ctx.moveTo(-6, -hh + 13);
  ctx.quadraticCurveTo(-7, -hh + 22, -4.5, -hh + 24);
  ctx.quadraticCurveTo(-3, -hh + 22, -3.5, -hh + 13);
  ctx.moveTo(3, -hh + 13);
  ctx.quadraticCurveTo(5, -hh + 19, 4, -hh + 21);
  ctx.fill();

  // Charred braided cotton wick
  ctx.strokeStyle = '#261e18';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -hh + 12);
  ctx.lineTo(0.5, -hh + 7);
  ctx.stroke();

  // Multi-layered flickering teardrop flame (outer halo + orange mantle + blue base + white core)
  const sway = Math.sin(time * 14 + p.x) * 2.2;
  const halo = ctx.createRadialGradient(sway * 0.4, -hh + 2, 1, sway * 0.4, -hh + 2, 15);
  halo.addColorStop(0, 'rgba(255, 210, 90, 0.55)');
  halo.addColorStop(1, 'rgba(255, 110, 20, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sway * 0.4, -hh + 2, 15, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(sway * 0.3, -hh + 5, 1, sway * 0.4, -hh + 1, 12);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.32, '#ffe875');
  grad.addColorStop(0.72, '#ff6d14');
  grad.addColorStop(1, 'rgba(220, 40, 10, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-6, -hh + 10);
  ctx.quadraticCurveTo(-6, -hh - 2, sway, -hh - 12);
  ctx.quadraticCurveTo(6, -hh - 2, 6, -hh + 10);
  ctx.closePath();
  ctx.fill();
}

function drawDynamite(ctx: CanvasRenderingContext2D, p: RuntimePart, time: number): void {
  // Three cylindrical red wax-paper dynamite sticks with end-caps
  for (const dx of [-11, 0, 11]) {
    const sGrad = ctx.createLinearGradient(dx - 5, 0, dx + 5, 0);
    sGrad.addColorStop(0, '#ff6b6b');
    sGrad.addColorStop(0.45, '#d62828');
    sGrad.addColorStop(1, '#7a1111');
    ctx.fillStyle = sGrad;
    roundRect(ctx, dx - 5.2, -14, 10.4, 28, 3);
    ctx.fill();
    ctx.strokeStyle = '#4a0808';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Recessed crimped paper top
    ctx.fillStyle = '#b88b58';
    ctx.beginPath();
    ctx.ellipse(dx, -12.5, 3.6, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy black friction tape straps
  ctx.fillStyle = '#181a1f';
  ctx.fillRect(-17, -7, 34, 4.5);
  ctx.fillRect(-17, 4, 34, 4.5);

  // Stenciled yellow hazard band
  ctx.fillStyle = '#ffea85';
  roundRect(ctx, -13, -4, 26, 10, 1.5);
  ctx.fill();
  ctx.strokeStyle = '#3d2b05';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#1a1105';
  ctx.font = 'bold 8.5px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('TNT', 0, 3.5);

  // Braided hemp blasting fuse
  ctx.strokeStyle = '#d8c39e';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.quadraticCurveTo(5, -24, 12, -21);
  ctx.stroke();

  // Sputtering fuse sparks when lit
  if (p.fuseTimer > 0) {
    const r = 4.5 + Math.sin(time * 38) * 2;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(11, -21, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffbe0b';
    ctx.beginPath();
    ctx.arc(11, -21, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRocket(ctx: CanvasRenderingContext2D, p: RuntimePart, time: number): void {
  // Bell-shaped graphite exhaust nozzle at tail
  const nozGrad = ctx.createLinearGradient(-7, 20, 7, 26);
  nozGrad.addColorStop(0, '#64748b');
  nozGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = nozGrad;
  ctx.beginPath();
  ctx.moveTo(-5, 20);
  ctx.lineTo(-8, 26);
  ctx.lineTo(8, 26);
  ctx.lineTo(5, 20);
  ctx.closePath();
  ctx.fill();

  // Swept aerodynamic delta fins
  const finGrad = ctx.createLinearGradient(-18, 8, 18, 26);
  finGrad.addColorStop(0, '#ff5c6c');
  finGrad.addColorStop(0.5, '#d62828');
  finGrad.addColorStop(1, '#6e0d14');
  ctx.fillStyle = finGrad;
  ctx.beginPath();
  ctx.moveTo(-10, 6);
  ctx.lineTo(-19, 26);
  ctx.lineTo(-8, 22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#42070b';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(10, 6);
  ctx.lineTo(19, 26);
  ctx.lineTo(8, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Riveted aluminum fuselage cylinder
  const grad = ctx.createLinearGradient(-11, 0, 11, 0);
  grad.addColorStop(0, '#cbd5e1');
  grad.addColorStop(0.35, '#ffffff');
  grad.addColorStop(0.75, '#94a3b8');
  grad.addColorStop(1, '#475569');
  ctx.fillStyle = grad;
  roundRect(ctx, -10.5, -14, 21, 36, 5);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Red checker band near base
  ctx.fillStyle = '#d62828';
  ctx.fillRect(-9.5, 13, 19, 4);

  // Polished crimson nose cone
  const coneGrad = ctx.createLinearGradient(-10, -28, 8, -12);
  coneGrad.addColorStop(0, '#ff858f');
  coneGrad.addColorStop(0.45, '#e63946');
  coneGrad.addColorStop(1, '#780c16');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(0, -31);
  ctx.lineTo(-11, -12);
  ctx.lineTo(11, -12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4a080e';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Brass-rimmed glass porthole window
  ctx.fillStyle = '#d4a038';
  ctx.beginPath();
  ctx.arc(0, -1, 6.2, 0, Math.PI * 2);
  ctx.fill();
  const winGrad = ctx.createRadialGradient(-2, -3, 0.5, 0, -1, 5);
  winGrad.addColorStop(0, '#d0f4ff');
  winGrad.addColorStop(0.5, '#38bdf8');
  winGrad.addColorStop(1, '#0369a1');
  ctx.fillStyle = winGrad;
  ctx.beginPath();
  ctx.arc(0, -1, 4.6, 0, Math.PI * 2);
  ctx.fill();

  // Multi-stage thruster plume when ignited
  if (p.activated || p.fuseTimer > 0) {
    const fl = p.activated ? 22 + Math.sin(time * 45) * 6 : 9;
    ctx.fillStyle = '#ff6d00';
    ctx.beginPath();
    ctx.moveTo(-7, 25);
    ctx.lineTo(0, 25 + fl);
    ctx.lineTo(7, 25);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.moveTo(-3.5, 25);
    ctx.lineTo(0, 25 + fl * 0.6);
    ctx.lineTo(3.5, 25);
    ctx.closePath();
    ctx.fill();
  }
}

function drawLaser(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  ctx.scale(p.flipX, 1);

  // Heavy laboratory mounting bracket & base feet
  ctx.fillStyle = '#2b323d';
  roundRect(ctx, -24, 12, 38, 5, 2);
  ctx.fill();

  // Brushed gunmetal optical emitter housing
  const grad = ctx.createLinearGradient(0, -15, 0, 15);
  grad.addColorStop(0, '#b0bccb');
  grad.addColorStop(0.35, '#6c7a8c');
  grad.addColorStop(0.8, '#38414f');
  grad.addColorStop(1, '#1e242d');
  ctx.fillStyle = grad;
  roundRect(ctx, -28, -14, 44, 28, 5);
  ctx.fill();
  ctx.strokeStyle = '#12161c';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Top cooling heatsink fins
  ctx.fillStyle = '#252b34';
  for (let fx = -22; fx <= 6; fx += 5) {
    ctx.fillRect(fx, -16.5, 3, 3);
  }

  // Glowing ruby plasma tube window in side of chassis
  ctx.fillStyle = p.powered ? '#ff4d6d' : '#4a1c24';
  roundRect(ctx, -10, -5, 18, 10, 3);
  ctx.fill();
  ctx.strokeStyle = '#1b2028';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Copper induction coils wrapping plasma window
  ctx.strokeStyle = '#d9822b';
  ctx.lineWidth = 1.8;
  for (const cx of [-6, -1, 4]) {
    ctx.beginPath();
    ctx.moveTo(cx, -5);
    ctx.lineTo(cx, 5);
    ctx.stroke();
  }

  // Yellow & black hazard stripe plate
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(-20, -11, 6, 22);
  ctx.fillStyle = '#1c1f24';
  ctx.fillRect(-20, -6, 6, 4);
  ctx.fillRect(-20, 2, 6, 4);

  // Stepped brass & blued-steel collimator lens barrel
  ctx.fillStyle = '#222733';
  roundRect(ctx, 15, -9, 9, 18, 2);
  ctx.fill();
  ctx.strokeStyle = '#0f1319';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.fillStyle = '#d4a038';
  ctx.fillRect(22, -7, 4, 14);

  // Convex ruby objective lens
  const lensGrad = ctx.createRadialGradient(26, -2, 0.5, 26, 0, 6);
  lensGrad.addColorStop(0, p.powered ? '#ffffff' : '#a84452');
  lensGrad.addColorStop(0.45, p.powered ? '#ff2a4b' : '#5e1420');
  lensGrad.addColorStop(1, '#2b050b');
  ctx.fillStyle = lensGrad;
  ctx.beginPath();
  ctx.ellipse(26.5, 0, 3.2, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rear status LED
  ctx.fillStyle = p.powered ? '#53f291' : '#522525';
  ctx.beginPath();
  ctx.arc(-23.5, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawMirror(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  ctx.rotate(p.angle);
  const hw = p.width * 0.58;

  // Machined brass optical mount backing bar & end clips
  const brassGrad = ctx.createLinearGradient(-hw, 0, hw, 8);
  brassGrad.addColorStop(0, '#ffe694');
  brassGrad.addColorStop(0.5, '#c9932e');
  brassGrad.addColorStop(1, '#6e4c0e');
  ctx.fillStyle = brassGrad;
  roundRect(ctx, -hw - 2, -1, hw * 2 + 4, 8, 3);
  ctx.fill();
  ctx.strokeStyle = '#3d2805';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // First-surface silvered optical glass plate with diagonal glint
  const glassGrad = ctx.createLinearGradient(-hw, -6, hw, 0);
  glassGrad.addColorStop(0, '#b8f2ff');
  glassGrad.addColorStop(0.45, '#ffffff');
  glassGrad.addColorStop(0.7, '#d9f8ff');
  glassGrad.addColorStop(1, '#6ed3f7');
  ctx.fillStyle = glassGrad;
  roundRect(ctx, -hw, -6, hw * 2, 6, 2);
  ctx.fill();
  ctx.strokeStyle = '#1f6480';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Brass corner retaining clips & center trunnion screw
  ctx.fillStyle = '#d49d35';
  ctx.fillRect(-hw - 1, -7, 5, 8);
  ctx.fillRect(hw - 4, -7, 5, 8);
  drawScrew(ctx, 0, 3, 2.8, true);
}

function drawButtonSwitch(ctx: CanvasRenderingContext2D, p: RuntimePart): void {
  const hw = p.width / 2;
  const hh = p.height / 2;
  const press = p.buttonDepth * 7;

  // Return spring stem beneath mushroom cap
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-7, -hh + 6 + press, 14, 10);

  // Convex industrial mushroom actuator cap
  const capGrad = ctx.createLinearGradient(-hw + 6, -hh + press, hw - 6, -hh + 13 + press);
  if (p.activated) {
    capGrad.addColorStop(0, '#8affb3');
    capGrad.addColorStop(0.5, '#2bd968');
    capGrad.addColorStop(1, '#127a38');
  } else {
    capGrad.addColorStop(0, '#ff858f');
    capGrad.addColorStop(0.5, '#e63946');
    capGrad.addColorStop(1, '#80111a');
  }
  ctx.fillStyle = capGrad;
  roundRect(ctx, -hw + 6, -hh + press, p.width - 12, 12, 5);
  ctx.fill();
  ctx.strokeStyle = '#1f1214';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Die-cast steel junction box base with brass terminal posts
  const boxGrad = ctx.createLinearGradient(0, -1, 0, hh);
  boxGrad.addColorStop(0, '#7c8796');
  boxGrad.addColorStop(0.5, '#4b5563');
  boxGrad.addColorStop(1, '#262b33');
  ctx.fillStyle = boxGrad;
  roundRect(ctx, -hw, -1, p.width, hh + 1, 4);
  ctx.fill();
  ctx.strokeStyle = '#14171c';
  ctx.lineWidth = 1.7;
  ctx.stroke();

  drawScrew(ctx, -hw + 5.5, hh * 0.45, 1.8, true);
  drawScrew(ctx, hw - 5.5, hh * 0.45, 1.8, true);

  // Engraved status plate
  ctx.fillStyle = p.activated ? '#53f291' : '#f8f9fa';
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(p.activated ? 'ON' : 'OFF', 0, hh - 2.5);
}

function drawCat(ctx: CanvasRenderingContext2D, p: RuntimePart, time: number): void {
  ctx.scale(p.facing, 1);
  const step = Math.sin(p.spinPhase) * 4;

  // Ringed ginger tail
  ctx.strokeStyle = '#d97b24';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-18, 2);
  ctx.quadraticCurveTo(-29, -14 + Math.sin(time * 6) * 4, -20, -21);
  ctx.stroke();

  // Paws & legs
  ctx.strokeStyle = '#b86014';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-10, 10);
  ctx.lineTo(-10 - step, 19);
  ctx.moveTo(10, 10);
  ctx.lineTo(10 + step, 19);
  ctx.stroke();
  ctx.fillStyle = '#fce7cf';
  ctx.beginPath();
  ctx.ellipse(-9 - step, 20, 3.8, 2.2, 0, 0, Math.PI * 2);
  ctx.ellipse(11 + step, 20, 3.8, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Torso with warm fur gradient & cream belly
  const bodyGrad = ctx.createRadialGradient(-2, -2, 3, 0, 4, 21);
  bodyGrad.addColorStop(0, '#ffba66');
  bodyGrad.addColorStop(0.65, '#e08226');
  bodyGrad.addColorStop(1, '#994c0c');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 4, 20, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4d2605';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Tabby back stripes
  ctx.strokeStyle = '#7d3a07';
  ctx.lineWidth = 2.4;
  for (const sx of [-7, -1, 5]) {
    ctx.beginPath();
    ctx.moveTo(sx, -8);
    ctx.lineTo(sx - 2, 0);
    ctx.stroke();
  }

  // Red collar & brass bell
  ctx.strokeStyle = '#c92a2a';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(9, -2);
  ctx.lineTo(15, 7);
  ctx.stroke();
  drawScrew(ctx, 14, 8, 2.2, true);

  // Head
  const headGrad = ctx.createRadialGradient(14, -9, 2, 16, -6, 12);
  headGrad.addColorStop(0, '#ffc478');
  headGrad.addColorStop(0.7, '#e5882e');
  headGrad.addColorStop(1, '#9e4f0e');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(16, -6, 11.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4d2605';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Pointed ears with pink inner pinnae
  ctx.fillStyle = '#df8228';
  ctx.beginPath();
  ctx.moveTo(9.5, -14);
  ctx.lineTo(11.5, -24);
  ctx.lineTo(17, -15.5);
  ctx.moveTo(17, -15.5);
  ctx.lineTo(22.5, -24);
  ctx.lineTo(24.5, -13);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f7a1b0';
  ctx.beginPath();
  ctx.moveTo(11.2, -15);
  ctx.lineTo(12.2, -21);
  ctx.lineTo(15.5, -15.8);
  ctx.fill();

  // Green feline eye with vertical slit pupil, pink nose & whiskers
  ctx.fillStyle = '#d8f564';
  ctx.beginPath();
  ctx.arc(20, -7.2, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111618';
  ctx.fillRect(19.5, -9.2, 1.3, 4);

  ctx.fillStyle = '#ff8fa3';
  ctx.beginPath();
  ctx.arc(25.5, -4, 2.0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 248, 235, 0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(23, -2);
  ctx.lineTo(31, -4);
  ctx.moveTo(23, -1);
  ctx.lineTo(31, 0);
  ctx.stroke();
}

function drawMouse(ctx: CanvasRenderingContext2D, p: RuntimePart, _time: number): void {
  ctx.scale(p.facing, 1);
  const leg = Math.sin(p.spinPhase) * 3;

  // Segmented pink tail
  ctx.strokeStyle = '#f29bb0';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, 4);
  ctx.quadraticCurveTo(-24, -4, -27, 6);
  ctx.stroke();

  // Plump grey furred body
  const bGrad = ctx.createRadialGradient(-2, -2, 2, 0, 2, 15);
  bGrad.addColorStop(0, '#ced6e0');
  bGrad.addColorStop(0.65, '#8e98a6');
  bGrad.addColorStop(1, '#525b66');
  ctx.fillStyle = bGrad;
  ctx.beginPath();
  ctx.ellipse(0, 2, 15, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2d333b';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Large velvety round ear
  ctx.fillStyle = '#7e8896';
  ctx.beginPath();
  ctx.arc(6, -9, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f5a6b8';
  ctx.beginPath();
  ctx.arc(6, -9, 3.9, 0, Math.PI * 2);
  ctx.fill();

  // Scurrying pink paws
  ctx.fillStyle = '#f5a6b8';
  ctx.beginPath();
  ctx.arc(-6 - leg, 11, 2.6, 0, Math.PI * 2);
  ctx.arc(7 + leg, 11, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Glossy bead eye, twitching nose & whiskers
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(10.2, -1.2, 2.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(9.6, -1.8, 0.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ff6b8b';
  ctx.beginPath();
  ctx.arc(16, 2, 2.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(240, 244, 248, 0.75)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(13, 3);
  ctx.lineTo(20, 1);
  ctx.moveTo(13, 4);
  ctx.lineTo(20, 4.5);
  ctx.stroke();

  if (p.scared) {
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('!', 4, -18);
  }
}

function drawCheese(ctx: CanvasRenderingContext2D, _p: RuntimePart): void {
  // 3D Emmental cheese wedge: sloping top face + front vertical rind face
  ctx.fillStyle = '#ffe875';
  ctx.beginPath();
  ctx.moveTo(-18, 2);
  ctx.lineTo(14, -12);
  ctx.lineTo(18, 2);
  ctx.closePath();
  ctx.fill();

  const sideGrad = ctx.createLinearGradient(-18, 0, 18, 12);
  sideGrad.addColorStop(0, '#ffd43b');
  sideGrad.addColorStop(1, '#d99b16');
  ctx.fillStyle = sideGrad;
  ctx.beginPath();
  ctx.moveTo(-18, 2);
  ctx.lineTo(18, 2);
  ctx.lineTo(18, 13);
  ctx.lineTo(-18, 13);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#7a5209';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-18, 2);
  ctx.lineTo(14, -12);
  ctx.lineTo(18, 2);
  ctx.lineTo(18, 13);
  ctx.lineTo(-18, 13);
  ctx.closePath();
  ctx.moveTo(-18, 2);
  ctx.lineTo(18, 2);
  ctx.stroke();

  // Concave Swiss cheese eyes with inner shadow
  for (const [hx, hy, hr] of [
    [-6, 7.5, 3.0],
    [6, 7.2, 2.5],
    [4, -3.5, 2.3],
    [12, -1.5, 1.8],
  ]) {
    ctx.fillStyle = '#b57c0e';
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0a41d';
    ctx.beginPath();
    ctx.arc(hx + 0.5, hy + 0.5, hr * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Render a crisp high-DPI mini preview icon for the parts bin */
export function renderPartIconDataUrl(type: PartType): string {
  const canvas = document.createElement('canvas');
  canvas.width = 88;
  canvas.height = 70;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const spec = PART_SPECS[type];
  const mock: RuntimePart = {
    id: 'icon',
    type,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    width: Math.min(spec.width, 92),
    height: spec.height,
    radius: spec.radius ?? 16,
    flipX: 1,
    angle: type === 'ramp' ? 0.25 : type === 'mirror' ? -Math.PI / 4 : 0,
    angularVel: 0,
    locked: false,
    powered: true,
    destroyed: false,
    activated: false,
    triggerTimer: 0,
    fuseTimer: 0,
    cooldown: 0,
    spinPhase: 0.4,
    facing: 1,
    homeX: 0,
    homeY: 0,
    seesawAngle: -0.2,
    seesawVel: 0,
    plankGrace: 0,
    gloveExtend: 0.15,
    bellowsPress: 0,
    scissorsSnap: 0,
    buttonDepth: 0,
    rocketFuel: 2,
  };

  const scale = Math.min(66 / Math.max(mock.width, 34), 52 / Math.max(mock.height, 34), 1.15);
  ctx.save();
  ctx.translate(44, 36);
  ctx.scale(scale, scale);
  drawPart(ctx, mock, 0, false);
  ctx.restore();

  return canvas.toDataURL();
}
