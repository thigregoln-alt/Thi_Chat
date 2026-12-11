/* =============================================================================
   background.js · Fundo animado
   Fundo claro com linhas finas tipo mapa (curvas de nível) e manchas cinzentas.
   Tudo vem de um "ruído" que muda devagar com o tempo. Perto do rato o campo
   levanta-se um pouco, por isso as linhas dobram-se à volta do cursor.
   Desenhado em Canvas 2D (sem bibliotecas).
   ============================================================================= */
window.THI = window.THI || {};

(function () {
  "use strict";

  /* ---------- Ruído simplex 3D (versão compacta) ---------- */
  const grad = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
  const perm = new Uint8Array(512);
  (function seed() {
    const p = Array.from({ length: 256 }, (_, i) => i);
    let s = 1337;
    for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  })();
  const F3 = 1 / 3, G3 = 1 / 6;
  function noise3(x, y, z) {
    const s = (x + y + z) * F3, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s);
    const t = (i + j + k) * G3, x0 = x - i + t, y0 = y - j + t, z0 = z - k + t;
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) { if (y0 >= z0) { i1=1;j1=0;k1=0;i2=1;j2=1;k2=0; } else if (x0 >= z0) { i1=1;j1=0;k1=0;i2=1;j2=0;k2=1; } else { i1=0;j1=0;k1=1;i2=1;j2=0;k2=1; } }
    else { if (y0 < z0) { i1=0;j1=0;k1=1;i2=0;j2=1;k2=1; } else if (x0 < z0) { i1=0;j1=1;k1=0;i2=0;j2=1;k2=1; } else { i1=0;j1=1;k1=0;i2=1;j2=1;k2=0; } }
    const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
    const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
    const x3 = x0 - 1 + 0.5, y3 = y0 - 1 + 0.5, z3 = z0 - 1 + 0.5;
    const ii = i & 255, jj = j & 255, kk = k & 255;
    let n = 0;
    const c = (tx, ty, tz, gi) => { let tt = 0.6 - tx * tx - ty * ty - tz * tz; if (tt < 0) return 0; tt *= tt; const g = grad[gi % 12]; return tt * tt * (g[0] * tx + g[1] * ty + g[2] * tz); };
    n += c(x0, y0, z0, perm[ii + perm[jj + perm[kk]]]);
    n += c(x1, y1, z1, perm[ii + i1 + perm[jj + j1 + perm[kk + k1]]]);
    n += c(x2, y2, z2, perm[ii + i2 + perm[jj + j2 + perm[kk + k2]]]);
    n += c(x3, y3, z3, perm[ii + 1 + perm[jj + 1 + perm[kk + 1]]]);
    return 32 * n; // aprox. -1..1
  }

  const canvas = document.getElementById("bg");
  const ctx = canvas.getContext("2d");
  const blobCanvas = document.createElement("canvas");
  const bctx = blobCanvas.getContext("2d");
  const reduce = () => document.documentElement.classList.contains("reduce-motion") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(hover: none)").matches;

  let W = 0, H = 0, dpr = 1, cols = 0, rows = 0, field = null, blobImg = null;
  const CELL = touch ? 18 : 13;            // tamanho de cada quadrado da grelha (px)
  const LEVELS = [-0.52, -0.3, -0.1, 0.1, 0.3, 0.52];
  const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, strength: 0, ts: 0 };
  let calm = 0; // 0 = página de entrada, 1 = dentro do chat (mais suave)

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(W / CELL) + 1; rows = Math.ceil(H / CELL) + 1;
    field = new Float32Array(cols * rows);
    blobCanvas.width = Math.ceil(W / 8); blobCanvas.height = Math.ceil(H / 8);
    blobImg = bctx.createImageData(blobCanvas.width, blobCanvas.height);
  }
  resize();
  addEventListener("resize", resize);
  addEventListener("pointermove", e => { mouse.tx = e.clientX; mouse.ty = e.clientY; mouse.ts = 1; }, { passive: true });
  document.addEventListener("pointerleave", () => { mouse.ts = 0; });

  /* ---------- Manchas cinzentas ---------- */
  function drawBlobs(t) {
    const bw = blobCanvas.width, bh = blobCanvas.height, d = blobImg.data;
    const ox = (mouse.x - W / 2) * -0.02, oy = (mouse.y - H / 2) * -0.02; // parallax leve
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const px = x * 8 + ox, py = y * 8 + oy;
        const n = noise3(px * 0.0016, py * 0.0022, t * 0.05 + 40);
        let a = (n - 0.16) / 0.16; a = a < 0 ? 0 : a > 1 ? 1 : a; a = a * a * (3 - 2 * a);
        const i = (y * bw + x) * 4;
        d[i] = 120; d[i + 1] = 124; d[i + 2] = 116; d[i + 3] = a * (36 - calm * 14);
      }
    }
    bctx.putImageData(blobImg, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(blobCanvas, 0, 0, W, H);
  }

  /* ---------- Curvas de nível (marching squares) ---------- */
  function drawContours(t) {
    const m = mouse.strength;
    const r2 = 170 * 170;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = i * CELL, y = j * CELL;
        let v = noise3(x * 0.0021, y * 0.0021, t * 0.07);
        if (m > 0.001) {
          const dx = x - mouse.x, dy = y - mouse.y;
          v += m * 0.62 * Math.exp(-(dx * dx + dy * dy) / r2);
        }
        field[j * cols + i] = v;
      }
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(28, 44, 34, ${0.17 - calm * 0.05})`;
    ctx.beginPath();
    for (const L of LEVELS) {
      for (let j = 0; j < rows - 1; j++) {
        for (let i = 0; i < cols - 1; i++) {
          const a = field[j * cols + i], b = field[j * cols + i + 1], c = field[(j + 1) * cols + i + 1], d = field[(j + 1) * cols + i];
          let k = 0;
          if (a > L) k |= 8; if (b > L) k |= 4; if (c > L) k |= 2; if (d > L) k |= 1;
          if (k === 0 || k === 15) continue;
          const x = i * CELL, y = j * CELL, s = CELL;
          const top = [x + s * (L - a) / (b - a), y], right = [x + s, y + s * (L - b) / (c - b)];
          const bottom = [x + s * (L - d) / (c - d), y + s], left = [x, y + s * (L - a) / (d - a)];
          const seg = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
          switch (k) {
            case 1: case 14: seg(left, bottom); break;
            case 2: case 13: seg(bottom, right); break;
            case 3: case 12: seg(left, right); break;
            case 4: case 11: seg(top, right); break;
            case 5: seg(left, top); seg(bottom, right); break;
            case 6: case 9: seg(top, bottom); break;
            case 7: case 8: seg(left, top); break;
            case 10: seg(left, bottom); seg(top, right); break;
          }
        }
      }
    }
    ctx.stroke();
  }

  /* ---------- Ciclo ---------- */
  let last = 0, t = 0, drawnStatic = false, visible = true;
  document.addEventListener("visibilitychange", () => { visible = !document.hidden; });
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) return;
    if (now - last < 33) return; // ~30 imagens por segundo chegam para um fundo calmo
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (reduce()) { if (!drawnStatic) { paint(12); drawnStatic = true; } return; }
    drawnStatic = false;
    t += dt;
    if (mouse.x < -9000 && mouse.tx > -9000) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
    mouse.x += (mouse.tx - mouse.x) * 0.12;
    mouse.y += (mouse.ty - mouse.y) * 0.12;
    mouse.strength += (mouse.ts - mouse.strength) * 0.06;
    paint(t);
  }
  function paint(time) {
    ctx.clearRect(0, 0, W, H);
    drawBlobs(time);
    drawContours(time);
  }
  requestAnimationFrame(frame);

  THI.Background = {
    setCalm(v) { calm = v; drawnStatic = false; },
    redraw() { drawnStatic = false; }
  };
})();
