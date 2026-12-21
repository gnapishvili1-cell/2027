const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");

const CHARS = " .:-=+*#%@";
const STAR_CHARS = ["·", "+", "*", "✦"];

let width = 0;
let height = 0;
let dpr = 1;
let stars = [];
let rains = [];
let fireworks = [];
let particles = [];
let lastFrameMs = 0;
let lastFireworkMs = -1000;

const FIREWORK_COLORS = [
  [255, 55, 75],
  [70, 145, 255],
  [75, 225, 105],
  [255, 225, 55],
];

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // ფონის ვარსკვლავები და თოვლი
  const starCount = Math.floor((width * height) / 11000);
  stars = Array.from({ length: starCount }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: Math.random() * 1.5 + 0.4,
    speedY: Math.random() * 16 + 8,
    driftX: (Math.random() - 0.5) * 6,
    phase: Math.random() * Math.PI * 2,
    char: STAR_CHARS[Math.floor(Math.random() * STAR_CHARS.length)],
    isText: Math.random() < 0.25,
  }));

  // საახალწლო წვიმები: წითელი, ოქროსფერი და ვერცხლისფერი
  const rainCount = Math.floor(width / 16);
  rains = Array.from({ length: rainCount }, () => {
    const roll = Math.random();
    let color = "255, 70, 95";
    if (roll < 0.4) color = "255, 70, 95";
    else if (roll < 0.75) color = "244, 204, 139";
    else color = "217, 234, 230";

    return {
      x: Math.random() * width,
      y: Math.random() * height,
      len: Math.random() * 30 + 14,
      speed: Math.random() * 115 + 75,
      alpha: Math.random() * 0.5 + 0.2,
      color,
    };
  });
}

window.addEventListener("resize", resize);
resize();

function spawnFirework(nowMs) {
  const startX = width * (0.12 + Math.random() * 0.76);
  const targetX = width * (0.1 + Math.random() * 0.8);
  const targetY = height * (0.12 + Math.random() * 0.28);
  const startY = height * 0.96;
  const duration = 0.85 + Math.random() * 0.5;
  const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
  const shape = Math.random() < 0.5 ? "round" : "star";

  fireworks.push({
    x: startX,
    y: startY,
    vx: (targetX - startX) / duration,
    vy: (targetY - startY) / duration,
    age: 0,
    duration,
    targetX,
    targetY,
    color,
    shape,
    trail: [],
  });
  lastFireworkMs = nowMs;
}

function explodeFirework(firework) {
  const burstScale = Math.max(0.75, Math.min(1.35, Math.min(width, height) / 720));
  const particleCount = width > 1000 ? 120 : 90;

  for (let i = 0; i < particleCount; i++) {
    const angle = (i / particleCount) * Math.PI * 2 + Math.random() * 0.12;
    let speed = (110 + Math.random() * 190) * burstScale;

    if (firework.shape === "star") {
      const starPulse = (Math.cos(5 * (angle + Math.PI / 2)) + 1) * 0.5;
      const starRadius = 0.48 + 0.52 * starPulse * starPulse;
      speed = (170 + Math.random() * 105) * burstScale * starRadius;
    }

    const color = firework.color;
    const life = 1.6 + Math.random() * 1.1;

    particles.push({
      x: firework.targetX,
      y: firework.targetY,
      px: firework.targetX,
      py: firework.targetY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      age: 0,
      life,
      color,
      size: 2.2 + Math.random() * 2.8,
    });
  }
}

function updateAndDrawFireworks(nowMs, dt) {
  if (nowMs - lastFireworkMs > 650 + Math.random() * 550) {
    spawnFirework(nowMs);
    if (width > 700 && Math.random() < 0.55) {
      setTimeout(() => spawnFirework(performance.now()), 180);
    }
  }

  for (let i = fireworks.length - 1; i >= 0; i--) {
    const firework = fireworks[i];
    firework.age += dt;
    firework.trail.push({ x: firework.x, y: firework.y });
    if (firework.trail.length > 10) firework.trail.shift();

    firework.x += firework.vx * dt;
    firework.y += firework.vy * dt;

    ctx.save();
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    for (let j = 1; j < firework.trail.length; j++) {
      const alpha = j / firework.trail.length;
      const [trailR, trailG, trailB] = firework.color;
      ctx.strokeStyle = `rgba(${trailR}, ${trailG}, ${trailB}, ${alpha * 0.95})`;
      ctx.beginPath();
      ctx.moveTo(firework.trail[j - 1].x, firework.trail[j - 1].y);
      ctx.lineTo(firework.trail[j].x, firework.trail[j].y);
      ctx.stroke();
    }
    const [headR, headG, headB] = firework.color;
    ctx.fillStyle = `rgb(${headR}, ${headG}, ${headB})`;
    ctx.shadowColor = `rgb(${headR}, ${headG}, ${headB})`;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(firework.x, firework.y, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (firework.age >= firework.duration) {
      explodeFirework(firework);
      fireworks.splice(i, 1);
    }
  }

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.age += dt;
    particle.vx *= Math.pow(0.985, dt * 60);
    particle.vy *= Math.pow(0.985, dt * 60);
    particle.vy += 52 * dt;
    particle.px = particle.x;
    particle.py = particle.y;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;

    const remaining = 1 - particle.age / particle.life;
    if (remaining <= 0) {
      particles.splice(i, 1);
      continue;
    }

    const [r, g, b] = particle.color;
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${remaining * 0.95})`;
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${remaining})`;
    ctx.shadowColor = `rgb(${r}, ${g}, ${b})`;
    ctx.shadowBlur = 12;
    ctx.lineWidth = Math.max(1.2, particle.size * remaining);
    ctx.beginPath();
    ctx.moveTo(particle.px, particle.py);
    ctx.lineTo(particle.x, particle.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size * remaining, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const BUILD_DURATION = 4.2;
const HOLD_DURATION = 5.5;
const RESET_DURATION = 1.2;
const CYCLE_DURATION = BUILD_DURATION + HOLD_DURATION + RESET_DURATION;

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInCubic(t) {
  return t * t * t;
}

const GIFTS = [
  {
    offsetX: -14,
    offsetY: 2,
    boxColor: "#ff5c77",
    ribbonColor: "#f4cc8b",
    art: [" _v_ ", "[=#=]", "[###]"],
  },
  {
    offsetX: -7,
    offsetY: 3,
    boxColor: "#4ea8de",
    ribbonColor: "#d9eae6",
    art: ["  *  ", "[=|=]", "[===]"],
  },
  {
    offsetX: 4,
    offsetY: 2,
    boxColor: "#f4cc8b",
    ribbonColor: "#ff5c77",
    art: [" _o_ ", "[+|+]", "[+++]"],
  },
  {
    offsetX: 11,
    offsetY: 3,
    boxColor: "#80ed99",
    ribbonColor: "#ff6b6b",
    art: [" .+. ", "[=#=]"],
  },
];

function drawBigStar(cx, cy, outerR, scale, time) {
  const pulse = 0.85 + 0.15 * Math.sin(time * 5);
  const rOut = outerR * scale * pulse;
  const rIn = rOut * 0.44;
  const spikes = 5;

  ctx.save();
  ctx.translate(cx, cy);

  const halo = ctx.createRadialGradient(0, 0, rIn * 0.2, 0, 0, rOut * 2.4);
  halo.addColorStop(0, "rgba(255, 236, 179, 0.75)");
  halo.addColorStop(0.45, "rgba(244, 204, 139, 0.28)");
  halo.addColorStop(1, "rgba(244, 204, 139, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, rOut * 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(time * 0.35);
  ctx.strokeStyle = "rgba(255, 240, 195, 0.45)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const len = i % 2 === 0 ? rOut * 1.9 : rOut * 1.35;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * rIn * 0.6, Math.sin(a) * rIn * 0.6);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();

  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? rOut : rIn;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const starGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, rOut);
  starGrad.addColorStop(0, "#fffdf2");
  starGrad.addColorStop(0.55, "#f4cc8b");
  starGrad.addColorStop(1, "#e09f3e");

  ctx.shadowColor = "#f4cc8b";
  ctx.shadowBlur = 24;
  ctx.fillStyle = starGrad;
  ctx.fill();

  ctx.restore();
}

function render(nowMs) {
  const time = nowMs * 0.001;
  const dt = lastFrameMs === 0 ? 0 : Math.min((nowMs - lastFrameMs) / 1000, 0.033);
  lastFrameMs = nowMs;
  const cycleTime = time % CYCLE_DURATION;

  let buildProgress = 1;
  if (cycleTime < BUILD_DURATION) {
    buildProgress = easeOutCubic(cycleTime / BUILD_DURATION);
  } else if (cycleTime >= BUILD_DURATION + HOLD_DURATION) {
    const t = (cycleTime - BUILD_DURATION - HOLD_DURATION) / RESET_DURATION;
    buildProgress = Math.max(0, 1 - easeInCubic(t));
  }

  // ფონი
  const bgGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.42,
    20,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.75,
  );
  bgGrad.addColorStop(0, "#0b1d33");
  bgGrad.addColorStop(1, "#050b14");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 1) წითელი, ოქროსფერი და ვერცხლისფერი წვიმები
  ctx.save();
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  for (const r of rains) {
    const y = ((r.y + time * r.speed) % (height + r.len)) - r.len;
    const x = r.x + Math.sin(time * 0.9 + r.y) * 6;
    const twinkle = 0.65 + 0.35 * Math.sin(time * 4 + r.x);

    const grad = ctx.createLinearGradient(x, y, x, y + r.len);
    grad.addColorStop(0, `rgba(${r.color}, 0)`);
    grad.addColorStop(0.7, `rgba(${r.color}, ${r.alpha * twinkle})`);
    grad.addColorStop(1, `rgba(255, 255, 255, ${r.alpha * twinkle})`);

    ctx.strokeStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + r.len);
    ctx.stroke();
  }
  ctx.restore();

  // 2) ფეიერვერკი: წითელი, ლურჯი, მწვანე და ყვითელი
  updateAndDrawFireworks(nowMs, dt);

  // 2) ფონის ვარსკვლავები და თოვლი
  ctx.save();
  for (const s of stars) {
    const y = (s.y + time * s.speedY) % height;
    const x =
      (s.x + Math.sin(time + s.phase) * 10 + time * s.driftX + width) % width;
    const alpha = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.2 + s.phase));

    if (s.isText) {
      ctx.font = "12px Consolas, monospace";
      ctx.fillStyle = `rgba(217, 234, 230, ${alpha * 0.75})`;
      ctx.fillText(s.char, x, y);
    } else {
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(244, 204, 139, ${alpha * 0.65})`;
      ctx.fill();
    }
  }
  ctx.restore();

  const cellW = Math.max(7, Math.min(11, width / 115));
  const cellH = cellW * 1.35;
  const cols = Math.floor(width / cellW);
  const rows = Math.floor(height / cellH);

  const zBuffer = new Float32Array(cols * rows);
  const output = new Array(cols * rows).fill(null);

  const angleY = time * 1.15;
  const cosA = Math.cos(angleY);
  const sinA = Math.sin(angleY);

  const treeHeight = Math.min(rows * 0.56, 40);
  const baseRow = rows * 0.72;
  const centerCol = cols * 0.5;

  // 3) ნაძვის ხე
  const totalPoints = 2600;
  const activePoints = Math.floor(totalPoints * buildProgress);

  for (let i = 0; i < activePoints; i++) {
    const t = i / totalPoints;
    const maxRadius = (1 - t) * Math.min(cols * 0.24, 24) + 0.6;

    const spiralAngle = t * 44 + i * 0.17;
    const r =
      maxRadius *
      (0.35 + 0.65 * Math.sin(i * 12.9898) * 0.5 + 0.5 * maxRadius * 0.02);

    const x3 = Math.cos(spiralAngle) * r;
    const z3 = Math.sin(spiralAngle) * r;

    const xr = x3 * cosA - z3 * sinA;
    const zr = x3 * sinA + z3 * cosA;

    const depth = zr + 45;
    if (depth <= 1) continue;
    const ooz = 1 / depth;

    const screenCol = Math.floor(centerCol + xr * 1.35 * ooz * 42);
    const screenRow = Math.floor(baseRow - t * treeHeight * 0.92 + zr * 0.12);

    if (
      screenCol >= 0 &&
      screenCol < cols &&
      screenRow >= 0 &&
      screenRow < rows
    ) {
      const idx = screenRow * cols + screenCol;
      if (ooz > zBuffer[idx]) {
        zBuffer[idx] = ooz;

        const isOrnament = i % 29 === 0;
        const twinkle = 0.5 + 0.5 * Math.sin(time * 5 + i);
        const lum = Math.min(
          1,
          Math.max(
            0,
            ((zr + maxRadius) / (maxRadius * 2)) * 0.75 + twinkle * 0.35,
          ),
        );
        const ch = isOrnament
          ? twinkle > 0.65
            ? "✦"
            : "o"
          : CHARS[Math.floor(lum * (CHARS.length - 1))];

        let color = "#38b764";
        if (isOrnament) {
          color = i % 58 === 0 ? "#f4cc8b" : "#ff4d6d";
        } else if (lum > 0.78) {
          color = "#d9eae6";
        } else if (lum > 0.5) {
          color = "#7be08a";
        }

        output[idx] = { ch, color };
      }
    }
  }

  // 4) ტანი
  const trunkProgress = Math.min(1, buildProgress * 2.5);
  const trunkRows = Math.max(2, Math.floor(4 * trunkProgress));
  for (let r = 0; r < trunkRows; r++) {
    for (let c = -2; c <= 2; c++) {
      const sc = Math.floor(centerCol + c);
      const sr = Math.floor(baseRow + r + 1);
      if (sc >= 0 && sc < cols && sr >= 0 && sr < rows) {
        output[sr * cols + sc] = { ch: "#", color: "#9c6644" };
      }
    }
  }

  // 5) საჩუქრები
  if (buildProgress > 0.25) {
    const giftProgress = Math.min(1, (buildProgress - 0.25) / 0.35);
    const visibleGifts = Math.ceil(GIFTS.length * giftProgress);

    for (let g = 0; g < visibleGifts; g++) {
      const gift = GIFTS[g];
      for (let r = 0; r < gift.art.length; r++) {
        const line = gift.art[r];
        for (let c = 0; c < line.length; c++) {
          const ch = line[c];
          if (ch === " ") continue;
          const sc = Math.floor(centerCol + gift.offsetX + c);
          const sr = Math.floor(baseRow + gift.offsetY + r);
          if (sc >= 0 && sc < cols && sr >= 0 && sr < rows) {
            const isRibbon = r === 0 || ch === "|" || ch === "=";
            output[sr * cols + sc] = {
              ch,
              color: isRibbon ? gift.ribbonColor : gift.boxColor,
            };
          }
        }
      }
    }
  }

  ctx.save();
  ctx.font = `${Math.round(cellH * 0.92)}px Consolas, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = output[r * cols + c];
      if (!cell) continue;
      ctx.fillStyle = cell.color;
      ctx.fillText(cell.ch, c * cellW + cellW * 0.5, r * cellH);
    }
  }
  ctx.restore();

  // 6) წითელი განათების ზოლები (სპირალური გირლანდა ნაძვის ხეზე)
  const ribbonPoints = 320;
  const activeRibbon = Math.floor(ribbonPoints * buildProgress);
  const turns = 5.5; // რამდენჯერ შემოეხვევა ზოლი ნაძვის ხეს

  ctx.save();
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.shadowColor = "#ff1f4b";
  ctx.shadowBlur = 12;

  let prevX = null;
  let prevY = null;
  let prevFront = false;

  for (let i = 0; i < activeRibbon; i++) {
    const t = i / ribbonPoints;
    const maxRadius = (1 - t) * Math.min(cols * 0.24, 24) + 1.1;
    const a = t * Math.PI * 2 * turns;

    const x3 = Math.cos(a) * maxRadius;
    const z3 = Math.sin(a) * maxRadius;

    const xr = x3 * cosA - z3 * sinA;
    const zr = x3 * sinA + z3 * cosA;

    const depth = zr + 45;
    if (depth <= 1) continue;
    const ooz = 1 / depth;

    const px = (centerCol + xr * 1.35 * ooz * 42) * cellW + cellW * 0.5;
    const py =
      (baseRow - t * treeHeight * 0.92 + zr * 0.12) * cellH + cellH * 0.5;
    const isFront = zr > 0; // წინა მხარე უფრო მკვეთრად ანათებს

    if (prevX !== null && prevFront === isFront) {
      const wave = 0.6 + 0.4 * Math.sin(time * 6 - t * 24);
      const alpha = isFront ? 0.9 * wave : 0.22 * wave;
      ctx.strokeStyle = `rgba(255, 38, 72, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(prevX, prevY);
      ctx.lineTo(px, py);
      ctx.stroke();

      // ყოველ მე-12 წერტილზე წითელი მოციმციმე ნათურა
      if (isFront && i % 12 === 0) {
        ctx.fillStyle = wave > 0.8 ? "#ffd6de" : "#ff2a55";
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    prevX = px;
    prevY = py;
    prevFront = isFront;
  }
  ctx.restore();

  // 7) დიდი ვარსკვლავი
  if (buildProgress > 0.78) {
    const starScale = easeOutCubic(Math.min(1, (buildProgress - 0.78) / 0.22));
    const starX = centerCol * cellW + cellW * 0.5;
    const starY = (baseRow - treeHeight * 0.98) * cellH;
    const starOuterRadius = Math.max(18, cellH * 2.25);

    drawBigStar(starX, starY, starOuterRadius, starScale, time);
  }

  requestAnimationFrame(render);
}

requestAnimationFrame(render);
