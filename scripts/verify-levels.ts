import { TimSimulation } from '../src/engine/simulation';
import { CAMPAIGN_LEVELS } from '../src/levels/levels';

const target = process.argv[2];
for (const lvl of CAMPAIGN_LEVELS) {
  if (target && lvl.code !== target) continue;
  const sim = new TimSimulation(lvl);
  if (lvl.hints) {
    lvl.hints.forEach((h, i) => {
      sim.blueprintParts.push({
        id: `hint_part_${i}`,
        type: h.type,
        x: h.x,
        y: h.y,
        width: h.width,
        flipX: h.flipX,
        angle: h.angle,
        locked: false,
      });
    });
  }
  sim.start();
  let wonAt = -1;
  for (let frame = 0; frame < 60 * 14; frame++) {
    sim.step(1 / 60);
    if (target && frame % 15 === 0 && frame < 60 * 6) {
      const balls = sim.parts.filter((p) => ['bowling_ball', 'basketball', 'tennis_ball'].includes(p.type));
      console.log(
        `t=${sim.elapsed.toFixed(2)}`,
        balls.map((b) => `${b.id}@(${Math.round(b.x)},${Math.round(b.y)}) v=(${Math.round(b.vx)},${Math.round(b.vy)})`).join(' | '),
        'lasers:',
        sim.laserSegments.map((s) => `(${Math.round(s.x1)},${Math.round(s.y1)})->(${Math.round(s.x2)},${Math.round(s.y2)})`).join(' ')
      );
    }
    if (sim.won && wonAt < 0) {
      wonAt = sim.elapsed;
      break;
    }
  }
  if (wonAt >= 0) {
    console.log(`[PASS] ${lvl.code} ${lvl.title} — solved in ${wonAt.toFixed(2)}s`);
  } else {
    console.log(`[FAIL] ${lvl.code} ${lvl.title}`);
    console.log('  objectives:', sim.objectiveStatuses);
  }
}
