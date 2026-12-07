// Interactive 3D Parametric Heart + Ambient 3D Particles + 3D Card Tilt
(function () {
  function initHeart3D(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(220, rect.width || 320);
      height = Math.max(220, rect.height || 300);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      requestAnimationFrame(render);
    }

    // Build 3D volumetric heart mesh triangles
    const U_STEPS = 34;
    const V_STEPS = 12;
    const vertices = [];
    const triangles = [];

    function heartOutline(t) {
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      return { x: x / 17, y: (y - 1.5) / 17 };
    }

    for (let iv = 0; iv <= V_STEPS; iv++) {
      const phi = (iv / V_STEPS) * Math.PI; // 0 (front tip) -> PI (back tip)
      const radial = Math.sin(phi);
      const zVal = Math.cos(phi) * 0.44;
      for (let iu = 0; iu <= U_STEPS; iu++) {
        const u = (iu / U_STEPS) * Math.PI * 2;
        const p = heartOutline(u);
        vertices.push({
          x: p.x * radial,
          y: p.y * radial,
          z: zVal * (0.65 + 0.35 * (1 - Math.abs(p.y) * 0.45)),
        });
      }
    }

    const rowLen = U_STEPS + 1;
    for (let iv = 0; iv < V_STEPS; iv++) {
      for (let iu = 0; iu < U_STEPS; iu++) {
        const a = iv * rowLen + iu;
        const b = a + 1;
        const c = a + rowLen;
        const d = c + 1;
        triangles.push([a, c, b]);
        triangles.push([b, c, d]);
      }
    }

    // Orbiting golden candlelight motes
    const motes = Array.from({ length: 32 }, (_, idx) => ({
      angle: (idx / 32) * Math.PI * 2,
      radius: 1.1 + (idx % 5) * 0.14,
      yOffset: ((idx % 7) - 3) * 0.22,
      speed: 0.25 + (idx % 4) * 0.08,
      size: 1.2 + (idx % 3) * 0.7,
    }));

    let rotY = 0.28;
    let rotX = -0.12;
    let velY = 0.0045;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let hovered = false;

    canvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      rotY += dx * 0.011;
      rotX = Math.max(-0.9, Math.min(0.9, rotX + dy * 0.009));
      velY = dx * 0.002;
      lastX = e.clientX;
      lastY = e.clientY;
      if (reduceMotion) requestAnimationFrame(render);
    });
    canvas.addEventListener('pointerup', () => { dragging = false; });
    canvas.addEventListener('pointercancel', () => { dragging = false; });
    canvas.addEventListener('pointerenter', () => { hovered = true; });
    canvas.addEventListener('pointerleave', () => { hovered = false; });

    function rotatePoint(p, rx, ry) {
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const x1 = p.x * cosY - p.z * sinY;
      const z1 = p.x * sinY + p.z * cosY;

      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const y2 = p.y * cosX - z1 * sinX;
      const z2 = p.y * sinX + z1 * cosX;
      return { x: x1, y: y2, z: z2 };
    }

    function render(now) {
      const t = now * 0.001;
      ctx.clearRect(0, 0, width, height);

      if (!dragging && !reduceMotion) {
        rotY += velY;
        velY = velY * 0.96 + 0.0055 * 0.04;
      }

      // Organic lub-dub heartbeat scale
      const cycle = (t * 1.15) % 1;
      const pulse = reduceMotion
        ? 1
        : 1 + (hovered ? 0.06 : 0.038) * (Math.exp(-Math.pow((cycle - 0.14) * 16, 2)) + 0.65 * Math.exp(-Math.pow((cycle - 0.30) * 16, 2)));

      const scale = Math.min(width, height) * 0.31 * pulse;
      const cx = width * 0.5;
      const cy = height * 0.5;
      const fov = 3.2;

      // Soft warm pearl-rose aura behind the 3D heart on light luxury canvas
      const aura = ctx.createRadialGradient(cx, cy, scale * 0.1, cx, cy, scale * 1.65);
      aura.addColorStop(0, 'rgba(208, 72, 102, 0.22)');
      aura.addColorStop(0.55, 'rgba(216, 167, 106, 0.14)');
      aura.addColorStop(1, 'rgba(247, 233, 228, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, width, height);

      // Transform vertices
      const transformed = vertices.map((v) => {
        const r = rotatePoint(v, rotX, rotY);
        const persp = fov / (fov - r.z);
        return {
          x: r.x,
          y: r.y,
          z: r.z,
          sx: cx + r.x * scale * persp,
          sy: cy + r.y * scale * persp,
        };
      });

      // Light direction (warm top-left candlelight + subtle rim light)
      const lx = -0.45, ly = -0.6, lz = 0.66;
      const drawList = [];

      for (let i = 0; i < triangles.length; i++) {
        const [i0, i1, i2] = triangles[i];
        const v0 = transformed[i0];
        const v1 = transformed[i1];
        const v2 = transformed[i2];

        // Screen-space back-face culling
        const area = (v1.sx - v0.sx) * (v2.sy - v0.sy) - (v2.sx - v0.sx) * (v1.sy - v0.sy);
        if (area <= 0) continue;

        const ax = v1.x - v0.x, ay = v1.y - v0.y, az = v1.z - v0.z;
        const bx = v2.x - v0.x, by = v2.y - v0.y, bz = v2.z - v0.z;
        let nx = ay * bz - az * by;
        let ny = az * bx - ax * bz;
        let nz = ax * by - ay * bx;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        nx /= nLen; ny /= nLen; nz /= nLen;

        const diff = Math.max(0.08, nx * lx + ny * ly + nz * lz);
        const spec = Math.pow(Math.max(0, nz * 0.8 + ny * -0.4 + nx * -0.35), 14);
        const depth = (v0.z + v1.z + v2.z) / 3;

        drawList.push({ v0, v1, v2, diff, spec, depth });
      }

      drawList.sort((a, b) => a.depth - b.depth);

      for (let i = 0; i < drawList.length; i++) {
        const tri = drawList[i];
        const r = Math.min(255, Math.round(145 + tri.diff * 98 + tri.spec * 65));
        const g = Math.min(255, Math.round(38 + tri.diff * 54 + tri.spec * 82));
        const b = Math.min(255, Math.round(68 + tri.diff * 66 + tri.spec * 80));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.strokeStyle = `rgba(255, 240, 236, ${0.18 + tri.spec * 0.35})`;
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(tri.v0.sx, tri.v0.sy);
        ctx.lineTo(tri.v1.sx, tri.v1.sy);
        ctx.lineTo(tri.v2.sx, tri.v2.sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Orbiting warm champagne-gold dust motes
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const ang = m.angle + (reduceMotion ? 0 : t * m.speed);
        const mp = rotatePoint(
          { x: Math.cos(ang) * m.radius, y: m.yOffset + Math.sin(t * 0.8 + i) * 0.08, z: Math.sin(ang) * m.radius },
          rotX * 0.5,
          0
        );
        const persp = fov / (fov - mp.z);
        const sx = cx + mp.x * scale * persp;
        const sy = cy + mp.y * scale * persp;
        const alpha = Math.max(0.25, Math.min(0.85, 0.5 + mp.z * 0.3));
        ctx.fillStyle = `rgba(182, 134, 66, ${alpha})`;
        ctx.beginPath();
        ctx.arc(sx, sy, m.size * persp, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reduceMotion) requestAnimationFrame(render);
    }

    resize();
    window.addEventListener('resize', resize);
    requestAnimationFrame(render);
  }

  function enable3DCardTilt(containerSelector) {
    if (window.matchMedia && window.matchMedia('(hover: none)').matches) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const container = document.querySelector(containerSelector);
    if (!container) return;

    container.addEventListener('pointermove', (e) => {
      const card = e.target.closest('.cafe-card, .spark-card, .feature-card');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `perspective(950px) rotateX(${(-py * 6).toFixed(2)}deg) rotateY(${(px * 6).toFixed(2)}deg) translateY(-3px)`;
    });

    container.addEventListener('pointerout', (e) => {
      const card = e.target.closest('.cafe-card, .spark-card, .feature-card');
      if (!card) return;
      if (!card.contains(e.relatedTarget)) {
        card.style.transform = '';
      }
    });
  }

  window.Heart3D = { initHeart3D, enable3DCardTilt };
})();
