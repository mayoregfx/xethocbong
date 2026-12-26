
  /* =======================================================================
     UFX 1/2 — NỀN CLOUD FIELD + GIỌT NƯỚC 3D + CHUYỂN ĐỘNG GIAO DIỆN
     VS và FS của Cloud Field là nguyên văn từ ThreeUI (strata-cloud.html,
     SHA-256 c5a8085b…). Cảnh được vẽ vào texture, rồi một lượt ghép thêm các
     giọt nước khúc xạ chính texture đó.
  ======================================================================= */
  const UFX = (() => {
    'use strict';
    const cfg = { level: 'full', reduce: false, dark: true, hue: 0, accent: [0.3, 0.64, 1], mono: false, coral: false };
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const calm = () => cfg.reduce || mq.matches;
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
    const coarse = window.matchMedia('(pointer: coarse)').matches;

    const VS = `
        attribute vec2 a_pos;
        void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }
        `;

        const FS = `
        precision highp float;
        uniform vec2 u_res;
        uniform float u_time;
        uniform vec2 u_mouse;

        float hash(float n){ return fract(sin(n)*43758.5453123); }
        float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }

        float noise(float x){
            float i = floor(x);
            float f = fract(x);
            f = f*f*(3.0-2.0*f);
            return mix(hash(i), hash(i+1.0), f);
        }

        float fbm(float x, float octaves){
            float val = 0.0;
            float amp = 0.5;
            float freq = 1.0;
            for(int i = 0; i < 6; i++){
                if(float(i) >= octaves) break;
                val += amp * noise(x * freq);
                freq *= 2.17;
                amp *= 0.48;
            }
            return val;
        }

        float meteor(vec2 uv, float t){
            float cycle = mod(t * 0.15, 1.0);
            float seed = floor(t * 0.15);
            float h = hash(seed * 7.31);
            float h2 = hash(seed * 13.17);
            if(h > 0.30) return 0.0;
            vec2 start = vec2(0.2 + h2 * 0.6, 0.7 + h * 0.25);
            vec2 dir = normalize(vec2(1.0, -0.6 - h * 0.3));
            float progress = smoothstep(0.0, 0.7, cycle);
            vec2 pos = start + dir * progress * 0.5;
            vec2 toP = uv - pos;
            float along = dot(toP, dir);
            float perp = length(toP - dir * along);
            float trail = smoothstep(0.0, -0.12, along) * smoothstep(-0.18, -0.04, along);
            float core = smoothstep(0.003, 0.0, perp) * trail;
            float glow = smoothstep(0.012, 0.0, perp) * trail * 0.3;
            float fade = smoothstep(0.0, 0.1, cycle) * smoothstep(0.8, 0.55, cycle);
            return (core + glow) * fade;
        }

        float stars(vec2 uv, float density){
            vec2 cell = floor(uv * density);
            vec2 sub = fract(uv * density);
            float h = hash2(cell);
            float brightness = step(0.975, h);
            float size = 0.025 + h * 0.045;
            float d = length(sub - vec2(hash2(cell + 100.0), hash2(cell + 200.0)));
            float star = brightness * smoothstep(size, 0.0, d);
            star *= 0.5 + 0.5 * sin(u_time * (1.0 + h * 3.0) + h * 6.28);
            return star;
        }

        void main(){
            vec2 uv = gl_FragCoord.xy / u_res;
            float aspect = u_res.x / u_res.y;

            vec2 mouse = u_mouse * 2.0 - 1.0;

            vec3 skyTop    = vec3(0.015, 0.012, 0.045);
            vec3 skyMid    = vec3(0.035, 0.025, 0.085);
            vec3 skyBottom = vec3(0.065, 0.045, 0.14);

            float skyGrad = uv.y;
            vec3 col = mix(skyBottom, skyMid, smoothstep(0.3, 0.6, skyGrad));
            col = mix(col, skyTop, smoothstep(0.6, 1.0, skyGrad));

            float horizonY = 0.35;
            float horizonGlow = exp(-pow((uv.y - horizonY) * 3.8, 2.0));
            col += vec3(0.15, 0.07, 0.26) * horizonGlow * 0.8;

            float centerGlow = exp(-pow((uv.x - 0.5) * 1.5, 2.0)) * exp(-pow((uv.y - horizonY) * 4.0, 2.0));
            col += vec3(0.14, 0.10, 0.24) * centerGlow * 0.6;

            float starField = stars(uv * vec2(aspect, 1.0), 60.0)
                            + stars(uv * vec2(aspect, 1.0) + 500.0, 100.0) * 0.7
                            + stars(uv * vec2(aspect, 1.0) + 900.0, 160.0) * 0.4;

            float starMask = 1.0;
            float xC, yS, prof, mTop, mtn, rDist, rGlow, rAmb;
            vec3 lC;

            // Layer 0
            lC = vec3(0.14, 0.10, 0.24);
            xC = uv.x * aspect * 1.6 + u_time * 0.006 + mouse.x * 0.010;
            yS = mouse.y * 0.003;
            prof = fbm(xC, 5.0) * 0.10 + fbm(xC * 0.3 + 17.0, 3.0) * 0.07;
            mTop = 0.40 + prof + yS;
            mtn = smoothstep(mTop + 0.003, mTop - 0.001, uv.y);
            rDist = abs(uv.y - mTop);
            rGlow = smoothstep(0.012, 0.0, rDist) * 0.18;
            rAmb = smoothstep(0.04, 0.0, rDist) * 0.06;
            col = mix(col, lC, mtn);
            col += vec3(0.20, 0.10, 0.35) * rGlow;
            col += vec3(0.12, 0.06, 0.22) * rAmb;
            starMask *= (1.0 - mtn);

            // Layer 1
            lC = vec3(0.11, 0.07, 0.19);
            xC = uv.x * aspect * 2.0 + u_time * 0.012 + mouse.x * 0.020;
            yS = mouse.y * 0.006;
            prof = fbm(xC, 5.0) * 0.13 + fbm(xC * 0.3 + 34.0, 3.0) * 0.091;
            mTop = 0.33 + prof + yS;
            mtn = smoothstep(mTop + 0.003, mTop - 0.001, uv.y);
            rDist = abs(uv.y - mTop);
            rGlow = smoothstep(0.012, 0.0, rDist) * 0.15;
            rAmb = smoothstep(0.04, 0.0, rDist) * 0.045;
            col = mix(col, lC, mtn);
            col += vec3(0.20, 0.10, 0.35) * rGlow;
            col += vec3(0.12, 0.06, 0.22) * rAmb;
            starMask *= (1.0 - mtn);

            // Layer 2
            lC = vec3(0.08, 0.05, 0.14);
            xC = uv.x * aspect * 2.6 + u_time * 0.020 + mouse.x * 0.034;
            yS = mouse.y * 0.010;
            prof = fbm(xC, 5.0) * 0.16 + fbm(xC * 0.3 + 51.0, 3.0) * 0.112;
            mTop = 0.26 + prof + yS;
            mtn = smoothstep(mTop + 0.003, mTop - 0.001, uv.y);
            rDist = abs(uv.y - mTop);
            rGlow = smoothstep(0.012, 0.0, rDist) * 0.12;
            rAmb = smoothstep(0.04, 0.0, rDist) * 0.03;
            col = mix(col, lC, mtn);
            col += vec3(0.20, 0.10, 0.35) * rGlow;
            col += vec3(0.12, 0.06, 0.22) * rAmb;
            starMask *= (1.0 - mtn);

            // Layer 3
            lC = vec3(0.05, 0.03, 0.09);
            xC = uv.x * aspect * 3.2 + u_time * 0.030 + mouse.x * 0.050;
            yS = mouse.y * 0.015;
            prof = fbm(xC, 5.0) * 0.14 + fbm(xC * 0.3 + 68.0, 3.0) * 0.098;
            mTop = 0.18 + prof + yS;
            mtn = smoothstep(mTop + 0.003, mTop - 0.001, uv.y);
            rDist = abs(uv.y - mTop);
            rGlow = smoothstep(0.012, 0.0, rDist) * 0.09;
            col = mix(col, lC, mtn);
            col += vec3(0.20, 0.10, 0.35) * rGlow;
            starMask *= (1.0 - mtn);

            // Layer 4
            lC = vec3(0.03, 0.018, 0.055);
            xC = uv.x * aspect * 4.0 + u_time * 0.044 + mouse.x * 0.070;
            yS = mouse.y * 0.021;
            prof = fbm(xC, 5.0) * 0.11 + fbm(xC * 0.3 + 85.0, 3.0) * 0.077;
            mTop = 0.09 + prof + yS;
            mtn = smoothstep(mTop + 0.003, mTop - 0.001, uv.y);
            rDist = abs(uv.y - mTop);
            rGlow = smoothstep(0.012, 0.0, rDist) * 0.06;
            col = mix(col, lC, mtn);
            col += vec3(0.20, 0.10, 0.35) * rGlow;
            starMask *= (1.0 - mtn);

            col += vec3(0.9, 0.8, 1.0) * starField * starMask;
            float met = meteor(uv * vec2(aspect, 1.0), u_time);
            col += vec3(0.8, 0.6, 1.0) * met * starMask;

            float vig = 1.0 - 0.3 * pow(length((uv - 0.5) * vec2(1.1, 1.6)), 2.0);
            col *= vig;

            float haze = exp(-pow((uv.y - 0.33) * 5.0, 2.0)) * 0.05;
            col += vec3(0.15, 0.10, 0.30) * haze;

            col = pow(col, vec3(0.95));

            gl_FragColor = vec4(col, 1.0);
        }
        `;

    const MAXD = 22;
    const COMP = `
    precision highp float;
    uniform sampler2D u_bg;
    uniform vec2 u_res;
    uniform float u_time, u_light, u_count;
    uniform float u_mono, u_coral;
    uniform vec2 u_hue;            // cos, sin
    uniform vec3 u_accent;
    uniform vec4 u_d[${MAXD}];     // xy tâm (px, y hướng lên), z bán kính, w pha
    uniform vec4 u_v[${MAXD}];     // xy hướng bay, z độ kéo dài, w biên độ rung

    vec3 grade(vec3 c){
      vec3 k = vec3(0.57735);
      c = max(c * u_hue.x + cross(k, c) * u_hue.y + k * dot(k, c) * (1.0 - u_hue.x), 0.0);
      vec3 m = min(c, vec3(0.42));
      float l = dot(m, vec3(0.3, 0.5, 0.2));
      vec3 day = vec3(0.965, 0.972, 1.0) * (1.0 - l * 1.55) + (m - l) * 1.25;
      c = mix(c, day, u_light);
      // Coral uses the selected accent as a warm tint; monochrome stays neutral.
      c = mix(c, c * vec3(0.92, 0.82, 0.78) + u_accent * 0.10, u_coral);
      float gray = dot(c, vec3(0.299, 0.587, 0.114));
      return mix(c, vec3(gray), u_mono);
    }
    vec3 bg(vec2 px){ return grade(texture2D(u_bg, clamp(px / u_res, 0.002, 0.998)).rgb); }

    void main(){
      vec2 f = gl_FragCoord.xy;
      vec3 col = bg(f);
      float sd = 1e5, R = 1.0; vec2 g = vec2(0.0, 1.0);

      // hợp mềm các giọt: khi lại gần, chúng hút vào nhau rồi nhập làm một
      for(int i = 0; i < ${MAXD}; i++){
        if(float(i) >= u_count) break;
        vec4 D = u_d[i], V = u_v[i];
        vec2 p = f - D.xy;
        if(dot(p, p) > D.z * D.z * 16.0) continue;
        vec2 e = V.xy, n = vec2(-e.y, e.x);
        vec2 q = vec2(dot(p, e) / V.z, dot(p, n) * V.z);
        float L = max(length(q), 1e-3);
        vec2 c = q / L;
        float w = (c.x * c.x - c.y * c.y) * sin(u_time * 2.3 + D.w)
                + 0.6 * (4.0 * c.x * c.x * c.x - 3.0 * c.x) * sin(u_time * 3.1 + D.w * 1.7);
        float d = L - D.z * (1.0 + V.w * w);
        vec2 gi = normalize(e * c.x / V.z + n * c.y * V.z);
        float k = min(D.z, R > 1.0 ? R : D.z) * 0.95;
        float h = clamp(0.5 + 0.5 * (sd - d) / k, 0.0, 1.0);
        sd = mix(sd, d, h) - k * h * (1.0 - h);
        g = mix(g, gi, h); R = mix(R, D.z, h);
      }

      if(sd < R * 1.2){
        g = normalize(g + 1e-5);
        vec2 Lxy = normalize(vec2(-0.55, 0.83));
        // bóng đổ và vệt tụ sáng dưới giọt
        float o = max(sd, 0.0) / R;
        float under = max(dot(g, -Lxy), 0.0);
        col *= 1.0 - mix(0.42, 0.20, u_light) * under * exp(-o * 4.5);
        col += u_accent * 0.10 * under * under * exp(-pow((o - 0.34) * 5.0, 2.0)) * (1.0 - u_light * 0.6);

        float m = smoothstep(0.9, -0.9, sd);
        if(m > 0.0){
          float u = clamp(1.0 + sd / R, 0.0, 1.0);
          float nz = sqrt(max(1.0 - u * u, 0.0));
          vec3 N = vec3(g * u, nz);
          // thấu kính cầu: ảnh nền lật ngược và thu nhỏ, tán sắc nhẹ ở rìa
          float bend = R * u * (2.1 + 1.5 * u * u);
          vec3 w;
          w.r = bg(f - g * bend * 0.95).r;
          w.g = bg(f - g * bend).g;
          w.b = bg(f - g * bend * 1.06).b;
          w = w * mix(1.5, 1.0, u_light) + mix(vec3(0.022, 0.022, 0.058), vec3(0.0), u_light);

          float fres = pow(1.0 - nz, 2.6);
          float side = dot(N.xy, Lxy);
          // rìa phía sáng tối đi, phía đối diện gom sáng — dấu hiệu của khối nước trong
          w *= 1.0 - mix(0.55, 0.24, u_light) * smoothstep(0.35, 1.0, u) * smoothstep(-0.1, 0.9, side);
          float gather = smoothstep(0.25, 0.95, -side) * smoothstep(0.35, 0.9, u);
          w += mix(u_accent, vec3(1.0), 0.45) * gather * mix(0.40, 0.26, u_light);
          w += mix(u_accent, vec3(0.85, 0.88, 1.0), 0.6) * fres * mix(0.34, -0.16, u_light);

          vec3 H = normalize(vec3(Lxy * 0.72, 0.70) + vec3(0.0, 0.0, 1.0));
          float nh = max(dot(N, H), 0.0);
          w += vec3(1.0) * (pow(nh, 260.0) * 1.15 + pow(nh, 38.0) * 0.20);
          // phản chiếu cửa sổ dạng cung mảnh
          float arc = smoothstep(0.76, 0.81, u) * smoothstep(0.91, 0.86, u) * smoothstep(0.80, 0.97, dot(g, Lxy));
          w += vec3(0.42) * arc;
          col = mix(col, w, m);
        }
      }
      // dither chống sọc màu trên nền tối
      col += (fract(sin(dot(f, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
      gl_FragColor = vec4(col, 1.0);
    }`;

    let canvas, gl, P1, P2, fbo, tex, texW = 0, texH = 0, W = 0, H = 0, dpr = 1;
    let ok = false, rafId = 0, last = 0, clock = 0, tier = 0, slow = 0, seen = 0, odd = false;
    const TIERS = [1, 0.7, 0.5, 0.38];

    function program(vs, fs) {
      const p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([t, s]) => {
        const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) || 'shader');
        gl.attachShader(p, o);
      });
      gl.bindAttribLocation(p, 0, 'a_pos'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link');
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n);
      }
      return { p, u };
    }
    function initGL() {
      gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
      if (!gl) return false;
      try {
        P1 = program(VS, FS); P2 = program(VS, COMP);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]
          .forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
        fbo = gl.createFramebuffer(); texW = texH = 0;
        return true;
      } catch (e) { console.warn('Cloud Field:', e.message); return false; }
    }
    function resize() {
      if (!ok) return;
      W = window.innerWidth; H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      dpr = Math.min(dpr, Math.sqrt(5.2e6 / (W * H)));         // chặn trần cho màn 4K
      if (tier > 1) dpr = Math.min(dpr, 1);
      canvas.width = Math.max(2, Math.round(W * dpr)); canvas.height = Math.max(2, Math.round(H * dpr));
      const s = TIERS[tier] * (cfg.level === 'lite' ? 0.6 : 1);
      const w = Math.max(2, Math.round(canvas.width * s)), h = Math.max(2, Math.round(canvas.height * s));
      if (w !== texW || h !== texH) {
        texW = w; texH = h;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      }
      if (!rafId) draw();
    }

    /* ---------- Vật lý giọt nước (px CSS, y hướng xuống) ---------- */
    const drops = [];
    const mouse = { x: -999, y: -999, on: false, sx: 0.5, sy: 0.5, tx: 0.5, ty: 0.5 };
    let scrollKick = 0, lastScroll = 0;
    function seedDrops() {
      drops.length = 0;
      const n = W < 700 ? 6 : 10;
      for (let i = 0; i < n; i++) {
        const big = i < n * 0.4, side = i % 2 ? 1 : -1;
        // neo lệch về hai mép để không nằm sau khối chữ chính
        const hx = 0.5 + side * (0.30 + 0.19 * Math.random());
        const hy = (i + 0.5) / n * 0.9 + 0.04;
        const r = (big ? 34 + Math.random() * 30 : 11 + Math.random() * 14) * (W < 700 ? 0.62 : 1);
        drops.push({ hx, hy, x: hx * W, y: H * (hy + 0.3), vx: 0, vy: -140, r, ph: Math.random() * 6.28, dep: 0.55 + r / 70, wob: 0.12, life: Infinity, a: 0 });
      }
      if (!coarse) drops.push({ cursor: true, x: W / 2, y: H / 2, vx: 0, vy: 0, r: 15, ph: 1, dep: 1, wob: 0.05, life: Infinity, a: 0 });
    }
    function stepDrops(dt) {
      const t = clock, damp = Math.exp(-dt * 1.5);
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]; let ax = 0, ay = 0;
        if (d.cursor) {
          d.a += ((mouse.on ? 1 : 0) - d.a) * Math.min(1, dt * 5);
          ax = (mouse.x - d.x) * 70 - d.vx * 9; ay = (mouse.y - d.y) * 70 - d.vy * 9;
        } else if (d.life !== Infinity) {
          d.life -= dt; ay = 900; d.a = clamp(d.life * 2.4, 0, 1);
          if (d.life <= 0 || d.y > H + 60) { drops.splice(i, 1); continue; }
        } else {
          d.a += (1 - d.a) * Math.min(1, dt * 1.6);
          const tx = d.hx * W + Math.sin(t * 0.17 + d.ph) * W * 0.10 + Math.sin(t * 0.41 + d.ph * 2.1) * 26;
          const ty = d.hy * H + Math.cos(t * 0.13 + d.ph * 1.4) * H * 0.13 + Math.sin(t * 0.53 + d.ph) * 18;
          ax = (tx - d.x) * 1.5; ay = (ty - d.y) * 1.5;
          const mx = d.x - mouse.x, my = d.y - mouse.y, md = Math.hypot(mx, my) || 1, reach = 90 + d.r;
          if (mouse.on && md < reach) { const f = (1 - md / reach) * 900; ax += mx / md * f; ay += my / md * f; d.wob = Math.min(0.13, d.wob + dt * 0.5); }
          ay -= scrollKick * 42 * d.dep;
        }
        d.vx += ax * dt; d.vy += ay * dt;
        if (!d.cursor && d.life === Infinity) { d.vx *= damp; d.vy *= damp; }
        d.x += d.vx * dt; d.y += d.vy * dt;
        d.wob += (0.028 - d.wob) * Math.min(1, dt * 1.1);
      }
      scrollKick *= Math.exp(-dt * 9);
    }
    function burst(x, y) {
      if (!running()) return;
      drops.forEach(d => {
        if (d.cursor || d.life !== Infinity) return;
        const dx = d.x - x, dy = d.y - y, L = Math.hypot(dx, dy) || 1, f = 520 * Math.exp(-L / 260);
        d.vx += dx / L * f; d.vy += dy / L * f; d.wob = Math.min(0.15, d.wob + f / 3500);
      });
      for (let i = 0; i < 6 && drops.length < MAXD; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 220 + Math.random() * 330;
        drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 4 + Math.random() * 8, ph: Math.random() * 6, dep: 1, wob: 0.08, life: 0.9 + Math.random() * 0.5, a: 1 });
      }
    }
    function sweep(dir) {           // đổi tab: cả đám giọt lướt theo hướng chuyển
      drops.forEach(d => { if (d.cursor) return; d.vx -= dir * (420 + Math.random() * 420) * d.dep; d.vy -= 60 + Math.random() * 160; d.wob = 0.12; });
    }

    /* ---------- Khung hình ---------- */
    const dArr = new Float32Array(MAXD * 4), vArr = new Float32Array(MAXD * 4);
    function draw() {
      if (!ok) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, texW, texH);
      gl.useProgram(P1.p);
      gl.uniform2f(P1.u.u_res, texW, texH); gl.uniform1f(P1.u.u_time, clock); gl.uniform2f(P1.u.u_mouse, mouse.sx, mouse.sy);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      let n = 0;
      if (cfg.level === 'full' || cfg.level === 'super-ultra') for (const d of drops) {
        const r = d.r * d.a; if (r < 0.8 || n >= MAXD) continue;
        const sp = Math.hypot(d.vx, d.vy) || 1, o = n * 4;
        dArr[o] = d.x * dpr; dArr[o+1] = (H - d.y) * dpr; dArr[o+2] = r * dpr; dArr[o+3] = d.ph;
        vArr[o] = d.vx / sp; vArr[o+1] = -d.vy / sp; vArr[o+2] = clamp(1 + (sp - 40) / 1900, 1, 1.36); vArr[o+3] = d.wob;
        n++;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(P2.p);
      gl.uniform2f(P2.u.u_res, canvas.width, canvas.height); gl.uniform1f(P2.u.u_time, clock);
      gl.uniform1f(P2.u.u_light, cfg.dark ? 0 : 1); gl.uniform1f(P2.u.u_count, n);
      gl.uniform1f(P2.u.u_mono, cfg.mono ? 1 : 0); gl.uniform1f(P2.u.u_coral, cfg.coral ? 1 : 0);
      const h = cfg.hue * Math.PI / 180; gl.uniform2f(P2.u.u_hue, Math.cos(h), Math.sin(h));
      gl.uniform3fv(P2.u.u_accent, cfg.accent);
      gl.uniform4fv(P2.u.u_d, dArr); gl.uniform4fv(P2.u.u_v, vArr);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const running = () => ok && (cfg.level === 'full' || cfg.level === 'super-ultra' || cfg.level === 'lite') && !calm() && !document.hidden;
    function frame(now) {
      rafId = 0; if (!running()) return;
      rafId = requestAnimationFrame(frame);
      const raw = (now - last) / 1000; last = now;
      // máy yếu thì tự hạ độ phân giải nền thay vì giật
      if (raw < 0.25 && ++seen > 40) {
        slow = slow * 0.96 + raw * 0.04;
        if (slow > 0.024 && tier < TIERS.length - 1) { tier++; seen = 0; slow = 0.016; resize(); }
      }
      const dt = Math.min(raw, 0.034); clock += dt;
      mouse.sx += (mouse.tx - mouse.sx) * 0.04; mouse.sy += (mouse.ty - mouse.sy) * 0.04;
      stepDrops(dt);
      odd = !odd;
      if ((cfg.level === 'lite' || tier === TIERS.length - 1) && odd) return;
      draw();
    }
    function kick() {
      const enabled = cfg.level === 'full' || cfg.level === 'super-ultra' || cfg.level === 'lite';
      document.body.classList.toggle('fx-gl', ok && enabled);
      document.body.classList.toggle('fx-off', cfg.level === 'off');
      if (running()) { if (!rafId) { last = performance.now(); rafId = requestAnimationFrame(frame); } }
      else {
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
        if (ok && enabled) { if (!clock) clock = 12; drops.forEach(d => { d.a = d.cursor ? 0 : 1; }); draw(); }
      }
      if (window.LiquidMetal) {
        if (cfg.level === 'ultra-lite') LiquidMetal.pause();
        else LiquidMetal.wake();
      }
    }

    /* ---------- Chuyển động giao diện (Web Animations API) ---------- */
    const SPRING = (() => {
      // lò xo tắt dần thật, lấy mẫu thành linear()
      const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push((1 - Math.exp(-6.6 * t) * (Math.cos(9 * t) + 0.73 * Math.sin(9 * t))).toFixed(4)); }
      const v = `linear(${pts.join(',')})`;
      return window.CSS && CSS.supports('transition-timing-function', v) ? v : 'cubic-bezier(0.22, 1.38, 0.36, 1)';
    })();
    const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
    let io = null;
    function flyIn(el, i, dir) {
      el.classList.remove('fx-wait');
      const delay = i * 55, big = el.classList.contains('glass-card');
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay, easing: 'ease-out', fill: 'backwards' });
      // cộng dồn vào "translate" nên không đụng hiệu ứng nghiêng (transform) và trôi nổi
      el.animate([{ translate: `${dir * (big ? 74 : 40)}px ${big ? 44 : 16}px` }, { translate: '0px 0px' }], { duration: 950, delay, easing: SPRING, fill: 'backwards', composite: 'add' });
      if (big) el.animate([{ scale: 0.93, rotate: `y ${dir * -11}deg` }, { scale: 1, rotate: 'y 0deg' }], { duration: 900, delay, easing: OUT, fill: 'backwards' });
    }
    function enter(panel, dir) {
      if (io) io.disconnect();
      $$('.fx-wait').forEach(e => e.classList.remove('fx-wait'));
      if (cfg.level === 'off' || cfg.level === 'ultra-lite' || calm() || !panel.animate) return;
      const items = $$('.glass-card, .course-row, .stack-md > .between:first-child, .stack-md > div:first-child:not(.between):not(.glass-card), .stack-sm > .between:first-child, .hero-title ~ *', panel)
        .filter(e => !(e.closest('.glass-card') && !e.matches('.glass-card, .course-row')) && !e.parentElement.closest('.hero-title') && !e.classList.contains('hero-3d-card'));
      items.forEach(e => e.classList.add('fx-wait'));
      let k = 0, reset = 0;
      io = new IntersectionObserver(list => {
        list.filter(x => x.isIntersecting).forEach(x => { io.unobserve(x.target); flyIn(x.target, Math.min(k++, 9), dir); });
        clearTimeout(reset); reset = setTimeout(() => { k = 0; }, 120);
      }, { rootMargin: '0px 0px -4% 0px' });
      items.forEach(e => io.observe(e));
      $$('.hero-title .fx-word', panel).forEach((w, i) => w.animate(
        [{ transform: 'translateY(0.7em) rotate(4deg)', opacity: 0, filter: 'blur(12px)' }, { transform: 'none', opacity: 1, filter: 'blur(0px)' }],
        { duration: 1100, delay: 60 + i * 85, easing: OUT, fill: 'backwards' }));
      $$('.grid-kpis-5 .tabular, .grid-kpis-4 .tabular, #h-gpa', panel).forEach(countUp);
    }
    function countUp(el) {
      const end = el.textContent, m = end.match(/^(\d{1,3}(?:\.\d{3})+|\d+)(,\d+)?/); if (!m) return;
      const dec = m[2] ? m[2].length - 1 : 0, val = parseFloat(m[0].replace(/\./g, '').replace(',', '.')), rest = end.slice(m[0].length);
      if (!val) return;
      const t0 = performance.now(); let mine = end;
      const tick = now => {
        if (el.textContent !== mine) return;          // ứng dụng vừa ghi giá trị mới: nhường
        const p = clamp((now - t0) / 900, 0, 1), e = 1 - Math.pow(1 - p, 4);
        mine = p === 1 ? end : (val * e).toLocaleString('vi-VN', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + rest;
        el.textContent = mine;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    // thanh dock: giọt kéo dài sang mục mới rồi co lại
    function dock(pill, x0, w0, x1, w1) {
      if (cfg.level === 'off' || calm() || !w0 || (x0 === x1 && w0 === w1)) return;
      const l = Math.min(x0, x1), r = Math.max(x0 + w0, x1 + w1);
      pill.getAnimations().forEach(a => a.cancel());
      pill.animate([
        { transform: `translate3d(${x0}px,0,0) scaleY(1)`, width: w0 + 'px', easing: 'cubic-bezier(0.5,0,0.3,1)' },
        { transform: `translate3d(${l}px,0,0) scaleY(0.72)`, width: (r - l) + 'px', offset: 0.36, easing: 'cubic-bezier(0.2,0.9,0.3,1)' },
        { transform: `translate3d(${x1}px,0,0) scaleY(1.1)`, width: (w1 * 0.94) + 'px', offset: 0.72, easing: 'ease-in-out' },
        { transform: `translate3d(${x1}px,0,0) scaleY(1)`, width: w1 + 'px' },
      ], { duration: 620 });
    }
    // giọt văng ở lớp trên cùng khi bấm nút
    function splash(x, y) {
      if (cfg.level === 'off' || calm()) return;
      const layer = document.getElementById('ripple-layer');
      for (let i = 0; i < 7; i++) {
        const b = document.createElement('div'), s = 5 + Math.random() * 9;
        b.className = 'fx-drop'; b.style.cssText = `width:${s}px;height:${s}px;left:${x - s / 2}px;top:${y - s / 2}px;`;
        const dx = (Math.random() - 0.5) * 130, up = 34 + Math.random() * 52;
        layer.appendChild(b);
        const keys = []; for (let k = 0; k <= 10; k++) { const t = k / 10; keys.push({ transform: `translate(${(dx * t).toFixed(1)}px, ${(-up * 4 * t * (1 - t) + 70 * t * t).toFixed(1)}px) scale(${(1 - 0.75 * t * t).toFixed(2)})`, opacity: t < 0.7 ? 1 : (1 - t) / 0.3 }); }
        b.animate(keys, { duration: 620 + Math.random() * 260 }).onfinish = () => b.remove();
      }
      burst(x, y);
    }
    function dew() {
      $$('.hero-3d-card').forEach((card, ci) => {
        const box = document.createElement('div'); box.className = 'fx-dew'; box.setAttribute('aria-hidden', 'true');
        // [trái %, trên %, cỡ px] — bám mép phải và mép dưới, tránh vùng chữ
        const spots = [[[70,20,11],[74,58,7],[64,76,14],[78,82,6]], [[55,14,8],[50,84,13],[57,72,6],[60,30,12]], [[62,88,7],[78,84,9],[91,78,13],[85,66,6]]][ci] || [];
        box.innerHTML = spots.map(([l, t, s], i) => `<i class="fx-drop ${i === 3 && ci < 2 ? 'run' : ''}" style="left:${l}%;top:${t}%;width:${s}px;height:${s * 1.08}px;--dur:${10 + ci * 3}s;--del:${-ci * 4}s"></i>`).join('');
        card.appendChild(box);
      });
    }
    function splitTitle() {
      const h = document.querySelector('.hero-title'); if (!h) return;
      Array.from(h.childNodes).forEach(n => {
        if (n.nodeType === 3 && n.textContent.trim()) {
          const f = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(w => { if (!w.trim()) return f.append(w); const s = document.createElement('span'); s.className = 'fx-word'; s.textContent = w; f.append(s); });
          n.replaceWith(f);
        } else if (n.nodeType === 1 && n.tagName === 'SPAN') n.classList.add('fx-word');
      });
    }

    let initialized = false;
    function init(settings) {
      cfg.level = settings?.fxLevel || cfg.level;
      if (cfg.level === 'ultra-lite' || initialized) return;
      canvas = document.getElementById('fx-bg');
      ok = initGL();
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; kick(); });
      canvas.addEventListener('webglcontextrestored', () => { ok = initGL(); resize(); kick(); });
      W = window.innerWidth; H = window.innerHeight; seedDrops(); resize();
      splitTitle(); dew();
      let mobile = W < 700;
      window.addEventListener('resize', () => { resize(); if ((W < 700) !== mobile) { mobile = W < 700; seedDrops(); } });
      window.addEventListener('scroll', () => { const y = window.scrollY; scrollKick = clamp(scrollKick + (y - lastScroll), -90, 90); lastScroll = y; }, { passive: true });
      let mag = null;
      const drop = () => { if (mag) { mag.style.translate = ''; mag = null; } };
      document.addEventListener('pointermove', e => {
        mouse.tx = e.clientX / W; mouse.ty = 1 - e.clientY / H;
        if (e.pointerType !== 'mouse') return;
        if (!mouse.on) { const c = drops.find(d => d.cursor); if (c) { c.x = e.clientX; c.y = e.clientY; c.vx = c.vy = 0; } }
        mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true;
        // nút hút nhẹ theo con trỏ
        const t = !calm() && cfg.level !== 'off' && cfg.level !== 'ultra-lite' && e.target.closest && e.target.closest('.lm-stage, .btn-lg, .icon-btn');
        if (mag && mag !== t) drop();
        if (t) {
          if (mag !== t) { mag = t; const r = t.getBoundingClientRect(); t._c = [r.left + r.width / 2, r.top + r.height / 2]; }
          t.style.translate = `${((e.clientX - t._c[0]) * 0.13).toFixed(1)}px ${((e.clientY - t._c[1]) * 0.2).toFixed(1)}px`;
        }
      }, { passive: true });
      document.documentElement.addEventListener('pointerleave', () => { mouse.on = false; drop(); });
      document.addEventListener('visibilitychange', kick);
      mq.addEventListener && mq.addEventListener('change', kick);
      initialized = true;
    }
         const HUES = { sapphire: -42, emerald: -105, 'rose-quartz': 62, 'obsidian-gold': 132, amethyst: 78, sunset: 28, crimson: 8, arctic: -72, 'mint-ice': -88, 'indigo-neon': -35, 'coral-peach': 18, 'matcha-lime': -125, 'plum-berry': 52, 'cobalt-steel': -20, 'solar-amber': 145, monochrome: 0 };
    function apply(s, dark) {
      const lv = cfg.level;
      cfg.level = s.fxLevel || 'full'; cfg.reduce = !!s.reduceMotion; cfg.dark = dark;
      if (cfg.level !== 'ultra-lite' && !initialized) init(s);
      cfg.mono = s.palette === 'monochrome';
      cfg.coral = s.palette === 'coral-peach' && !!s.fxTint;
      cfg.hue = s.fxTint && !cfg.mono && !cfg.coral ? (HUES[s.palette] || 0) : 0;
      cfg.accent = getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').split(',').map(v => +v / 255);
      if (lv !== cfg.level) { tier = 0; seen = 0; slow = 0; if (ok) resize(); }
      kick();
    }
    return { init, apply, enter, sweep, splash, dock, calm, get level() { return cfg.level; }, get tier() { return tier; } };
  })();

  /* =======================================================================
     UFX 2/2 — LiquidMetalButton (ThreeUI, bản pill, SHA-256 76624e88…)
     Shader, thông số và các lượt vẽ là nguyên văn; chỉ phần gắn vào trang đổi:
     một canvas dùng chung, bề rộng nút theo nhãn, dừng khi khuất màn hình.
  ======================================================================= */
      const LiquidMetal = { attach(){}, wake(){}, pause(){} };
    window.LiquidMetal = LiquidMetal;
    let liquidMetalReady = false;
    function initLiquidMetal(ultraLite = false){
      if (ultraLite || liquidMetalReady) return;
      try { (api => {
/* =====================================================================
   Liquid metal — a dispersion shader.

   A scalar field V is painted through a soft plateau: dark below it, blown
   white inside, dark above.  The plateau is evaluated once per spectral
   wavelength at a slightly different height in V, so the plateau's lower
   edge fringes warm (red turns on first) and its upper edge fringes cool
   (red turns off first).  Fringe width falls out as dispersion / |grad V|,
   which is why the same shader gives razor-thin rainbow lines where the
   field is pinched and huge navy-to-cyan washes where it is not.

   V itself is built as a family of parallel curves — one swooping valley
   repeated up the button, at a density that varies along its length — so
   the ribbons stay laminar rather than turbulent.  See the shader body.
   ===================================================================== */

const VERT = `#version 300 es
in vec2 position; void main(){ gl_Position = vec4(position,0.,1.); }`;

const HEAD = `#version 300 es
precision highp float;
out vec4 o;

uniform vec2  uC;        // pill centre, device px
uniform vec2  uHalf;     // pill half-extent, device px
uniform float uT;        // seconds
uniform float uHover;    // 0..1
uniform float uPress;    // 0..1, eased
uniform vec4  uRip[3];   // xy centre (button heights, +y down), z start, w live
uniform vec4  uRipK;     // speed, ring width, decay, amplitude
uniform vec4  uRipK2;    // facet depth, facet count, crest sharpness, emission
uniform vec4  uPtr;      // xy trailing cursor, z strength, w normalised speed
uniform vec4  uPtrK;     // radius, base amplitude, speed amplitude, rim lift

#define PI 3.14159265

float sdPill(vec2 p, vec2 b, float r){
  vec2 q = abs(p) - b + r;
  return min(max(q.x,q.y),0.) + length(max(q,0.)) - r;
}

/* Expanding ring from each press, in button-height units.  Three slots so a
   quick double-tap overlaps instead of cutting the first one off.

   Two things keep it from reading as a water ripple: the wavefront is
   faceted rather than circular — its radius is modulated by angle, and the
   facets rotate as it travels — and the crest profile is a cusp rather than
   a gaussian, so it lands as a crease in sheet metal instead of a soft swell. */
float ripple(vec2 p, float t){
  float sum = 0.;
  for(int i = 0; i < 3; i++){
    if(uRip[i].w < 0.5) continue;
    float age = t - uRip[i].z;
    if(age < 0. || age > 4.) continue;
    vec2  rp = p - uRip[i].xy;
    float facet = 1. + uRipK2.x * cos(uRipK2.y * atan(rp.y, rp.x) + age * 2.1 + float(i) * 2.4);
    float x = (length(rp) - age * uRipK.x * facet) / uRipK.y;
    sum += exp(-pow(abs(x) + 1e-4, uRipK2.z)) * exp(-age * uRipK.z);
  }
  return sum;
}

/* A soft well under the cursor.  It lags behind the real pointer and swells
   with speed, so moving across the button drags the metal rather than sliding
   a static blob over it. */
float pointerW(vec2 p){
  if(uPtr.z < 0.001) return 0.;
  float d = length(p - uPtr.xy) / uPtrK.x;
  return exp(-d*d) * uPtr.z;
}
/* Displacing the sample point, not the field value, is what makes this read as
   liquid: the bands bulge and stretch around the cursor like a lens instead of
   just getting brighter under it. */
vec2 pointerWarp(vec2 p){
  float w = pointerW(p);
  if(w <= 0.) return vec2(0.);
  return normalize(p - uPtr.xy + vec2(1e-5)) * w * (uPtrK.y + uPtrK.z * uPtr.w);
}
`;

/* ---- the travelling rim, in its own pass so the blur below never touches it */
const FRAG_RIM = HEAD + `
uniform float uBw;       // stroke half-width, device px
uniform float uE[8];     // base, hot, chroma-across, chroma-along, speed,
                         // topBias, press lift, ripple lift

/* Arc-length position around the pill, 0..1, starting at the right-hand
   extreme and running counter-clockwise.  Straight runs and caps are measured
   in real length so a highlight travels at a constant speed all the way
   round instead of stalling on the caps. */
float perim(vec2 d, float a, float r){
  float P = 4.*a + 2.*PI*r;
  float s;
  if(d.x >= a){                                   // right cap
    float th = atan(d.y, d.x - a); if(th < 0.) th += 2.*PI;
    s = (th <= PI*0.5) ? r*th : P - r*(2.*PI - th);
  } else if(d.x <= -a){                           // left cap
    float th = atan(d.y, d.x + a); if(th < 0.) th += 2.*PI;
    s = r*PI*0.5 + 2.*a + r*(th - PI*0.5);
  } else if(d.y >= 0.){                           // top run
    s = r*PI*0.5 + (a - d.x);
  } else {                                        // bottom run
    s = r*PI*1.5 + 2.*a + (d.x + a);
  }
  return s / P;
}
// periodic bump, so a highlight wraps cleanly at s = 0
float pb(float u, float w){ u = fract(u); float x = min(u, 1.-u); return exp(-(x*x)/(w*w)); }

// travelling brightness around the rim — three lobes at different speeds and
// widths, which never quite re-align, so the light keeps re-pooling
float rimHot(float s, float t){
  float v = uE[0];
  v += 0.62 * pb(s - t*uE[4],             0.075);
  v += 0.44 * pb(s + t*uE[4]*0.63 + 0.41, 0.135);
  v += 0.30 * pb(s - t*uE[4]*0.34 + 0.73, 0.200);
  return v;
}
// soft band riding the pill edge, offset per channel to fringe across the stroke
float rimBand(float sd, float off){ return 1. - smoothstep(0., uBw*1.05, abs(sd + uBw*0.55 + off)); }

void main(){
  vec2  d  = gl_FragCoord.xy - uC;
  float sd = sdPill(d, uHalf, uHalf.y);
  if(sd > uBw*2.5 || sd < -uBw*3.5){ o = vec4(0.); return; }

  /* Each channel is offset both *across* the stroke and *along* it, so the rim
     fringes red-outside / cyan-inside and its hue also drifts as a highlight
     slides past — the two together are what read as metal rather than as a
     moving white dot. */
  float a = max(uHalf.x - uHalf.y, 0.);
  float s = perim(d, a, uHalf.y);
  float top = mix(1., 0.5 + 0.5 * (d.y / uHalf.y), uE[5]);

  // pressing lifts the whole outline, and each ripple flares it again as the
  // ring sweeps past — so the rim reports the press twice, once as a step and
  // once as a wave running round the edge
  // …and the stretch of outline nearest the cursor picks up a little too
  vec2  p   = vec2(d.x, -d.y) / (uHalf.y * 2.);
  float lift = 1. + uPress * uE[6] + ripple(p, uT) * uE[7]
             + pointerW(p) * uPtrK.w;

  o = vec4(vec3(
    rimBand(sd,  uE[2]) * rimHot(s + uE[3], uT),
    rimBand(sd,  0.   ) * rimHot(s,         uT),
    rimBand(sd, -uE[2]) * rimHot(s - uE[3], uT)
  ) * uE[1] * top * lift, 1.);
}`;

const FRAG_SCENE = HEAD + `
uniform float uP[21];    // tunables

float h21(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vn(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  float a = h21(i), b = h21(i+vec2(1,0)), c = h21(i+vec2(0,1)), d = h21(i+vec2(1,1));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y) * 2. - 1.;
}
// normalised to roughly -1..1; low gain keeps the first octave dominant, which
// is what keeps the ribbons big and smooth instead of turbulent
float fbm(vec2 p, float g){
  float s = 0., a = 1., n = 0.;
  for(int i=0;i<4;i++){ s += a*vn(p); n += a; p = p*2.03 + 11.7; a *= g; }
  return s / n;
}
float fbm(vec2 p){ return fbm(p, 0.5); }

/* p is in button-height units, +y down, origin at the pill centre.

   The bands in the reference are a *family of parallel curves*: one swooping
   valley repeated up the button, dense where the light is pinched and pulled
   wide open where it is not.  So the field is built that way explicitly —

       V = (y - valley(x)) * density(x)

   — rather than hoping 2-D noise happens to produce it.  Level sets of V are
   all vertical translates of the same valley curve, which is what makes the
   ribbons laminar and near-parallel; a density that varies along x is what makes
   them crowd into razor fringes at one end and open into a broad wash at the
   other.  A soft plateau over V then paints them, sampled once per
   wavelength at slightly offset heights, so every edge opens into a prism of
   width dispersion / |grad V|.                                             */

// smooth 1-D wiggle that drifts slowly with time
float wig(float x, float t, float seed){
  return vn(vec2(x,          t*0.150 + seed)) * 0.60
       + vn(vec2(x*2.07 + 4., t*0.105 + seed)) * 0.27
       + vn(vec2(x*4.30 - 7., t*0.080 + seed)) * 0.13;
}

float valleyAt(vec2 p, float t){ return wig(p.x*uP[0], t, 0.0) * uP[1]; }
float densAt  (vec2 p, float t){ return uP[2] * exp(uP[3] * wig(p.x*uP[4] + 9.0, t, 2.7)); }

float surface(vec2 p, float t){
  float V = (p.y - valleyAt(p,t)) * densAt(p,t);
  V += uP[5] * fbm(p*vec2(0.8, 1.7)*uP[6] + vec2(t*0.05, -t*0.03), uP[17]);
  return V - uP[7];
}
// One plateau per unit of V — so the density is literally bands per button height.
// A plateau rather than a step is what puts warm on the low edge and cool on
// the high edge of every ribbon.
float tone(float v){
  float u = fract(v);
  float e = uP[9], W = uP[10] * 0.5;
  return smoothstep(0.5-W-e, 0.5-W, u) * (1. - smoothstep(0.5+W, 0.5+W+e, u));
}
vec3 spec(float t){ return clamp(vec3(1.5) - abs(4.*t - vec3(3.,2.,1.)), 0., 1.); }

void main(){
  vec2  d  = gl_FragCoord.xy - uC;
  float sd = sdPill(d, uHalf, uHalf.y);
  float pill = 1. - smoothstep(-1., 1., sd);
  float S = uHalf.y * 2.;                 // button height, device px
  float t = uT;

  // rgb is premultiplied by the mask and alpha carries it, so the blur that
  // follows can normalise and keep a clean edge instead of a dark vignette
  if(uHover <= 0.0015 || pill <= 0.0015){ o = vec4(0., 0., 0., pill); return; }

  vec2  p = vec2(d.x, -d.y) / S;          // gl_FragCoord is y-up
  vec2  q = p + pointerWarp(p);           // the cursor drags the sheet

  // self-refraction: bend the lookup along the field's own slope, which piles
  // iso-lines up into folds instead of leaving them evenly spaced
  float h0 = surface(q, t);
  vec2  gp = vec2(dFdx(h0), -dFdy(h0)) * S;          // grad in p-units
  float V  = surface(q - gp * uP[8] / max(uP[2], .001), t);

  // gradient-aligned filaments: fast variation across the iso-lines, slow
  // along them, so the fine detail reads as drawn-out fibres of light
  vec2  gd = normalize(gp + vec2(1e-5));
  V += uP[13] * fbm(vec2(dot(q,gd)*uP[14], dot(q, vec2(-gd.y,gd.x))*uP[14]*0.04) + vec2(0., t*0.06));

  // press ripple: displacing the field rather than adding light means the
  // bands themselves bow outwards as the ring passes, which is what sells it
  // as a disturbance *in* the metal instead of a decal over it
  float rip  = ripple(p, t);
  float well = pointerW(p);
  V += rip * uRipK.w;

  // Real dispersion is not linear in wavelength — the blue end bends far more
  // than the red (Cauchy).  Skewing the sample offsets the same way is what
  // gives the reference its broad cool wash against a tight warm edge.
  const int N = 21;
  float mid = 1. - pow(0.5, uP[12]);
  vec3 col = vec3(0.), wsum = vec3(0.);
  for(int i=0;i<N;i++){
    float k = float(i)/float(N-1);
    vec3  w = spec(k);
    col  += w * tone(V + ((1. - pow(1. - k, uP[12])) - mid) * uP[11]);
    wsum += w;
  }
  col /= wsum;
  col = pow(col, vec3(uP[15]));

  // light envelope — the ribbons only exist where the sheet is lit, and the
  // dark upper region is bounded by the same valley curve the bands follow
  float lit = smoothstep(uP[18], uP[19], q.y - valleyAt(q, t));
  lit *= mix(1., lit, 0.55);                     // deepen the unlit crescent
  col *= uP[16] * lit;

  // the crest runs hotter, and carries a little light of its own so it stays
  // legible through the softening blur and across the unlit part of the pill
  col = col * (1. + rip * 1.15 + well * 0.60);

  o = vec4(col * pill * uHover, pill);
}`;

/* Downsample; optionally adding a second source (used to fold the rim into
   the bloom input).  Alpha rides along so the metal's coverage mask survives
   the blur chain. */
const FRAG_DOWN = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D uTex, uTex2;
uniform vec2 uDstTexel;   // 1 / destination size  (maps dest fragCoord -> uv)
uniform vec2 uSrcTexel;   // 1 / source size       (tap spacing)
uniform float uAdd;       // 1 to include uTex2
void main(){
  vec2 uv = gl_FragCoord.xy * uDstTexel;
  // Taps sit a quarter of a *destination* texel out, so for a 2x reduction
  // they land exactly on the four source texel centres.  Spacing them by a
  // whole source texel instead — as this did originally — skips every other
  // pixel, and any fine detail in the field folds down into low-frequency
  // moiré that no amount of subsequent blurring can remove.
  vec2 e = uDstTexel * 0.25;
  vec4 s = texture(uTex, uv + vec2(-e.x,-e.y)) + texture(uTex, uv + vec2( e.x,-e.y))
         + texture(uTex, uv + vec2(-e.x, e.y)) + texture(uTex, uv + vec2( e.x, e.y));
  s *= 0.25;
  if(uAdd > 0.5){
    vec4 r = texture(uTex2, uv + vec2(-e.x,-e.y)) + texture(uTex2, uv + vec2( e.x,-e.y))
           + texture(uTex2, uv + vec2(-e.x, e.y)) + texture(uTex2, uv + vec2( e.x, e.y));
    s.rgb += r.rgb * 0.25;
  }
  o = s;
}`;

const FRAG_BLUR = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D uTex; uniform vec2 uTexel; uniform vec2 uDir; uniform float uR;
void main(){
  vec2 uv = gl_FragCoord.xy * uTexel;
  vec2 st = uTexel * uDir * uR;
  vec4 s = texture(uTex, uv) * 0.1964;
  s += (texture(uTex, uv + st*1.4118) + texture(uTex, uv - st*1.4118)) * 0.2969;
  s += (texture(uTex, uv + st*3.2941) + texture(uTex, uv - st*3.2941)) * 0.0944;
  s += (texture(uTex, uv + st*5.1765) + texture(uTex, uv - st*5.1765)) * 0.0104;
  o = s;
}`;

const FRAG_COMP = HEAD + `
uniform sampler2D uSoft, uRim, uGlow;
uniform vec2  uRes;
uniform float uGlowGain, uGlowIn, uOccl, uDim, uPunch;

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 glow = texture(uGlow, uv).rgb;

  vec2  d    = gl_FragCoord.xy - uC;
  float sd   = sdPill(d, uHalf, uHalf.y);
  float pill = 1. - smoothstep(-1., 1., sd);

  // normalised blur: dividing by the blurred coverage keeps the softened metal
  // full strength right up to the edge instead of fading into the mask
  vec4 m = texture(uSoft, uv);

  // Scrim, applied *after* the blur: knock the metal back through the middle
  // where the label sits, leaving the top and bottom at full brightness.  Doing
  // this before the blur would smear the protection away at high blur values.
  float veil = 1. - smoothstep(0.46, 0.88, abs(d.y) / uHalf.y);

  // Blurring flattens the tonal range into a wash; putting the contrast back
  // with a power curve — after the blur, so it costs no smoothness — is what
  // makes it read as poured metal rather than a soft glow.  Highlights keep
  // their level while the mid-tones drop away.
  vec3 metal = pow(max(m.rgb / max(m.a, 1e-3), 0.), vec3(uPunch));

  vec3 core = metal * pill * mix(1., uDim, veil) + texture(uRim, uv).rgb;

  // The ripple's own light is added here, after the blur, so the crease stays
  // a hard line.  Its displacement of the field still rides inside the
  // softened metal — the sheet bows, and the crest glints along the fold.
  float rip = ripple(vec2(d.x, -d.y) / (uHalf.y * 2.), uT);
  core += vec3(rip * rip) * uRipK2.w * pill * mix(1., 0.42, veil);

  // The button occludes its own bloom over the patch where its shadow falls,
  // so the drop shadow keeps its contrast even when the face is blown out.
  float sdSh = sdPill(d + vec2(0., uHalf.y * 0.62), uHalf * 0.94, uHalf.y * 0.94);
  float occl = uOccl * exp(-max(sdSh, 0.) / (uHalf.y * 0.75));

  // Bloom spills mostly outward; a little of it is allowed back inside so the
  // hot rim bleeds onto the face, as it does on the reference component.
  vec3 rgb = core + glow * uGlowGain * mix(1., uGlowIn, pill) * (1. - occl * (1. - pill));

  // premultiplied — the page's ambient pool and the button's drop shadow are
  // CSS underneath, and this layer adds light on top of them
  float a = clamp(max(rgb.r, max(rgb.g, rgb.b)), 0., 1.);
  o = vec4(min(rgb, vec3(1.)), a);
}`;

/* --------------------------------------------------------------- */
const cv = document.createElement('canvas'); cv.className = 'lm-canvas'; cv.setAttribute('aria-hidden', 'true');
const gl = cv.getContext('webgl2', {alpha:true, antialias:false, premultipliedAlpha:true, powerPreference:'high-performance'});
let stage = null, btn = null, visible = false, raf = 0;

// the metal field — uP[0..20]
const P = {
  valFreq:   0.50,   // 0  x-frequency of the valley curve
  valAmp:    0.55,   // 1  valley depth, in button heights (bounded so the
                     //    ribbon can never drift entirely off the pill)
  dens:      2.40,   // 2  band density — bands per button height
  densVar:   2.20,   // 3  how much the density swings along x (exponential)
  densFreq:  0.32,   // 4  x-frequency of the density variation
  wobAmp:    0.12,   // 5  organic 2-D wobble, in field units
  wobFreq:   1.60,   // 6  its frequency
  lift:      0.05,   // 7  phase offset of the band family
  refract:   0.18,   // 8  self-refraction — folds the iso-lines
  edge:      0.04,   // 9  softness of the plateau edges
  width:     0.46,   // 10 plateau width, as a fraction of one band period
  disp:      0.30,   // 11 spectral dispersion, in band periods
  skew:      1.50,   // 12 dispersion skew — >1 spreads the blue end
  // The filaments were 20 cycles per button height — finer than the softening
  // buffer can carry, so they aliased into stripes instead of reading as
  // fibres.  At this blur they contribute nothing but that, so they are off.
  fineAmp:   0.0,    // 13 filament amplitude
  fineFreq:  9.0,    // 14 filament frequency across the iso-lines
  gamma:     1.00,   // 15 tone gamma
  gain:      1.90,   // 16 overall gain
  octGain:   0.32,   // 17 fbm octave gain — low keeps the wobble big
  litLo:    -0.26,   // 18 distance below the valley where light begins
  litHi:     0.10,   // 19 …and where it is full
  dim:       0.44    // 20 how far the metal is knocked back under the label
};
const PKEYS = Object.keys(P);

// the animated rim — uE[0..5]
const E = {
  base:   0.20,      // 0 floor brightness, so the whole outline stays drawn
  hot:    0.82,      // 1 gain on the travelling highlights
  chromA: 0.42,      // 2 chromatic offset across the stroke, device px
  chromS: 0.030,     // 3 chromatic offset along the perimeter, in laps
  speed:  0.070,     // 4 laps per second of the leading highlight
  top:    0.35,      // 5 how much the rim stays biased to the top edge
  press:  0.85,      // 6 how far the outline brightens while held
  ripple: 1.60       // 7 extra flare as a ripple crest crosses the outline
};
const EKEYS = Object.keys(E);

// composite / JS-side only
const C = {
  glow:   1.95,      // outer-glow gain
  glowR:  1.30,      // outer-glow radius
  glowIn: 0.30,      // how much bloom is allowed back inside the pill
  occl:   0.62,      // how much the drop shadow eats the bloom beneath it
  soften: 0.24,      // blur on the metal, in button heights — the "molten" *****
  punch:  1.50       // contrast curve on the softened metal; 1 = off
};

// disturbances — all distances in button heights, times in seconds
const R = {
  // press ripple
  speed:  1.85,      // how fast the ring expands
  width:  0.20,      // ring thickness
  decay:  1.35,      // e-fold fade
  amp:    1.35,      // how far it displaces the metal field
  facet:  0.18,      // depth of the faceting on the wavefront
  lobes:  6.0,       // how many facets
  sharp:  1.15,      // crest profile: 2 = gaussian swell, ~1 = hard crease
  emit:   0.45,      // light the crest carries of its own
  // cursor well
  ptrRad:  0.55,     // radius of the well
  ptrAmp:  0.32,     // how far the sheet is dragged when the cursor is still
  ptrFast: 0.40,     // extra drag at full speed
  ptrRim:  0.80,     // how much the nearest rim brightens
  ptrLag:  0.0016,   // trail: fraction of the gap left after 1s (lower = snappier)
  ptrVref: 4.5       // cursor speed, in button heights/sec, that counts as "fast"
};

if(!gl){
  document.documentElement.classList.add('lm-fallback');
} else {

function sh(type, src){
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src);
  return s;
}
function prog(fs){
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, 'position');
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for(let i=0;i<n;i++){ const info = gl.getActiveUniform(p,i); u[info.name.replace('[0]','')] = gl.getUniformLocation(p, info.name); }
  return {p, u};
}
const pScene = prog(FRAG_SCENE), pRim = prog(FRAG_RIM),
      pDown  = prog(FRAG_DOWN),  pBlur = prog(FRAG_BLUR), pComp = prog(FRAG_COMP);

const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

const hasFloat = !!gl.getExtension('EXT_color_buffer_half_float');
function makeTarget(){
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return {tex, fbo, w:0, h:0};
}
function sizeTarget(t, w, h){
  if(t.w === w && t.h === h) return;
  t.w = w; t.h = h;
  gl.bindTexture(gl.TEXTURE_2D, t.tex);
  if(hasFloat) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else         gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8,   w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
}
const T_core = makeTarget(), T_rim = makeTarget(),   // full res
      T_s1   = makeTarget(), T_s2  = makeTarget(),   // half res: metal softening
      T_a    = makeTarget(), T_b   = makeTarget();   // 1/DOWN: bloom

let W = 0, H = 0, DPR = 1, BW = 0, BH = 0, CX = 0, CY = 0;
// The bloom buffer is downsampled to keep the button ~129 texels tall at any
// size, so one set of blur radii gives a glow of the same *relative* extent
// whether this renders at 52px or as a hero.
let DOWN = 4;
const GLOW_TEX = 129;
let needResize = true;

function resize(){
  // offset* thay cho getBoundingClientRect: thẻ đang nghiêng/bay không làm lệch hình
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(2, Math.round(cv.offsetWidth  * DPR));
  const h = Math.max(2, Math.round(cv.offsetHeight * DPR));
  if(w !== W || h !== H){ W = w; H = h; cv.width = W; cv.height = H; }
  BW = btn.offsetWidth * DPR; BH = btn.offsetHeight * DPR;
  CX = -cv.offsetLeft * DPR + BW/2;
  CY = H - (-cv.offsetTop * DPR + BH/2);        // gl_FragCoord is y-up
  sizeTarget(T_core, W, H); sizeTarget(T_rim, W, H);
  const hw = Math.max(2, Math.ceil(W/2)), hh = Math.max(2, Math.ceil(H/2));
  sizeTarget(T_s1, hw, hh); sizeTarget(T_s2, hw, hh);
  DOWN = Math.max(1, Math.min(4, Math.round(BH / GLOW_TEX)));
  const dw = Math.max(2, Math.ceil(W/DOWN)), dh = Math.max(2, Math.ceil(H/DOWN));
  sizeTarget(T_a, dw, dh); sizeTarget(T_b, dw, dh);
  needResize = false;
}
const ro = new ResizeObserver(() => { needResize = true; drawn = null; });
const seen = new IntersectionObserver(l => { visible = l[l.length - 1].isIntersecting; wake(); }, {rootMargin: '80px'});

function drawTo(t){
  gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
  gl.viewport(0, 0, t ? t.w : W, t ? t.h : H);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

const uArr = new Float32Array(PKEYS.length);
const eArr = new Float32Array(EKEYS.length);
let hover = 0, hoverTarget = 0, clock = 0, last = performance.now();

// three ripple slots, reused round-robin so rapid taps overlap
const RIP = [0,1,2].map(() => ({x:0, y:0, t:-99, on:0}));
const ripArr = new Float32Array(12);
let ripNext = 0, press = 0, pressTarget = 0;

// the cursor well: a target the metal chases, plus how fast it is being moved
const ptr = {x:0, y:0}, ptrS = {x:0, y:0};
let ptrAmt = 0, ptrSpeed = 0;

function addRipple(x, y){
  const r = RIP[ripNext];
  ripNext = (ripNext + 1) % RIP.length;
  r.x = x; r.y = y; r.t = clock; r.on = 1;
}
// pointer position -> button-height units from the pill centre, +y down
function localPt(e){
  const b = btn.getBoundingClientRect(), s = b.height;
  return [(e.clientX - (b.left + b.width/2)) / s,
          (e.clientY - (b.top  + b.height/2)) / s];
}

const calm = {get matches(){ return UFX.calm(); }};
let drawn = null;                  // signature of the last frame actually drawn

const live = () => btn && visible && !document.hidden && btn.offsetWidth > 0;
function wake(){ drawn = null; if(!raf && live()){ last = performance.now(); raf = requestAnimationFrame(frame); } }
function next(){ if(!raf) raf = requestAnimationFrame(frame); }
function frame(now){
  raf = 0; if(!live()) return;
  const dtRaw = (now - last) / 1000; last = now;
  const dt = Math.min(dtRaw, 1/20);
  if(!calm.matches) clock += dt;

  // asymmetric ease: quick to bloom, a touch quicker to die
  const k = hoverTarget > hover ? 1 - Math.pow(0.0012, dt) : 1 - Math.pow(0.00012, dt);
  hover += (hoverTarget - hover) * k;
  if(Math.abs(hoverTarget - hover) < 0.0008) hover = hoverTarget;

  // press snaps on and lets go slowly
  const pk = pressTarget > press ? 1 - Math.pow(1e-9, dt) : 1 - Math.pow(0.004, dt);
  press += (pressTarget - press) * pk;
  if(Math.abs(pressTarget - press) < 0.002) press = pressTarget;

  for(let i = 0; i < RIP.length; i++){
    const r = RIP[i];
    if(r.on && clock - r.t > 4) r.on = 0;
    ripArr[i*4] = r.x; ripArr[i*4+1] = r.y; ripArr[i*4+2] = r.t; ripArr[i*4+3] = r.on;
  }
  const ripLive = RIP.some(r => r.on);

  // the well trails the cursor and swells with how fast it is being dragged
  const lag = 1 - Math.pow(R.ptrLag, dt);
  const dx = (ptr.x - ptrS.x) * lag, dy = (ptr.y - ptrS.y) * lag;
  ptrS.x += dx; ptrS.y += dy;
  const inst = Math.min(Math.hypot(dx, dy) / Math.max(dt, 1e-3) / R.ptrVref, 1);
  ptrSpeed += (inst - ptrSpeed) * (1 - Math.pow(inst > ptrSpeed ? 0.001 : 0.02, dt));
  const wantWell = (on.over || on.press) ? 1 : 0;
  ptrAmt += (wantWell - ptrAmt) * (1 - Math.pow(0.004, dt));
  if(Math.abs(wantWell - ptrAmt) < 0.002) ptrAmt = wantWell;

  if(needResize) resize();

  // The rim keeps travelling even at rest, so the only truly static case is
  // reduced motion with nothing in flight.
  const sig = (calm.matches && !ripLive && ptrAmt < 0.002)
    ? `${hover}|${press}|${W}|${H}` : null;
  if(sig !== null && sig === drawn){ next(); return; }
  drawn = sig;

  for(let i = 0; i < uArr.length; i++) uArr[i] = P[PKEYS[i]];
  for(let i = 0; i < eArr.length; i++) eArr[i] = E[EKEYS[i]];
  const bw = Math.max(1.5, 3.2 * (BH/516));      // stroke half-width, device px

  // 1. metal + travelling rim, masked to the pill
  gl.useProgram(pScene.p);
  gl.uniform2f(pScene.u.uC, CX, CY);
  gl.uniform2f(pScene.u.uHalf, BW/2, BH/2);
  gl.uniform1f(pScene.u.uT, clock);
  gl.uniform1f(pScene.u.uHover, hover);
  gl.uniform1f(pScene.u.uPress, press);
  gl.uniform4fv(pScene.u.uRip, ripArr);
  gl.uniform4f(pScene.u.uRipK, R.speed, R.width, R.decay, R.amp);
  gl.uniform4f(pScene.u.uRipK2, R.facet, R.lobes, R.sharp, R.emit);
  gl.uniform4f(pScene.u.uPtr, ptrS.x, ptrS.y, ptrAmt, ptrSpeed);
  gl.uniform4f(pScene.u.uPtrK, R.ptrRad, R.ptrAmp, R.ptrFast, R.ptrRim);
  gl.uniform1fv(pScene.u.uP, uArr);
  drawTo(T_core);

  // 2. rim, kept out of the softening blur so the outline stays razor thin
  gl.useProgram(pRim.p);
  gl.uniform2f(pRim.u.uC, CX, CY);
  gl.uniform2f(pRim.u.uHalf, BW/2, BH/2);
  gl.uniform1f(pRim.u.uT, clock);
  gl.uniform1f(pRim.u.uBw, bw);
  gl.uniform1f(pRim.u.uPress, press);
  gl.uniform4fv(pRim.u.uRip, ripArr);
  gl.uniform4f(pRim.u.uRipK, R.speed, R.width, R.decay, R.amp);
  gl.uniform4f(pRim.u.uRipK2, R.facet, R.lobes, R.sharp, R.emit);
  gl.uniform4f(pRim.u.uPtr, ptrS.x, ptrS.y, ptrAmt, ptrSpeed);
  gl.uniform4f(pRim.u.uPtrK, R.ptrRad, R.ptrAmp, R.ptrFast, R.ptrRim);
  gl.uniform1fv(pRim.u.uE, eArr);
  drawTo(T_rim);

  // 3. soften the metal — half-res box down, then a separable gaussian.  This
  //    is what turns the prismatic ribbons molten rather than etched.
  gl.useProgram(pDown.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T_core.tex);
  gl.uniform1i(pDown.u.uTex, 0);
  gl.uniform1f(pDown.u.uAdd, 0);
  gl.uniform2f(pDown.u.uDstTexel, 1/T_s1.w, 1/T_s1.h);
  gl.uniform2f(pDown.u.uSrcTexel, 1/W, 1/H);
  drawTo(T_s1);

  gl.useProgram(pBlur.p);
  gl.uniform1i(pBlur.u.uTex, 0);
  gl.uniform2f(pBlur.u.uTexel, 1/T_s1.w, 1/T_s1.h);
  // Target sigma in half-res texels, tied to the button so it scales with any
  // size.  One very wide 9-tap pass leaves visible comb ghosts — the taps end
  // up further apart than the sigma they are meant to describe — so the blur
  // is split into passes whose radii add in quadrature.
  const sigTex = C.soften * (BH * 0.5) * 0.95;
  if(sigTex > 0.1){
    const iters = Math.min(4, Math.max(1, Math.ceil(sigTex / 3.0)));
    gl.uniform1f(pBlur.u.uR, sigTex / Math.sqrt(iters) / 1.95);
    for(let i = 0; i < iters; i++){
      gl.bindTexture(gl.TEXTURE_2D, T_s1.tex); gl.uniform2f(pBlur.u.uDir, 1, 0); drawTo(T_s2);
      gl.bindTexture(gl.TEXTURE_2D, T_s2.tex); gl.uniform2f(pBlur.u.uDir, 0, 1); drawTo(T_s1);
    }
  }

  // 4. bloom, fed by the softened metal plus the crisp rim
  gl.useProgram(pDown.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T_s1.tex);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T_rim.tex);
  gl.uniform1i(pDown.u.uTex, 0);
  gl.uniform1i(pDown.u.uTex2, 1);
  gl.uniform1f(pDown.u.uAdd, 1);
  gl.uniform2f(pDown.u.uDstTexel, 1/T_a.w, 1/T_a.h);
  gl.uniform2f(pDown.u.uSrcTexel, 1/T_s1.w, 1/T_s1.h);
  drawTo(T_a);

  gl.useProgram(pBlur.p);
  gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(pBlur.u.uTex, 0);
  gl.uniform2f(pBlur.u.uTexel, 1/T_a.w, 1/T_a.h);
  const rs = C.glowR * (BH / DOWN) / GLOW_TEX;
  for(const r of [1.0, 2.3, 5.2, 9.0].map(v => v * rs)){
    gl.uniform1f(pBlur.u.uR, r);
    gl.bindTexture(gl.TEXTURE_2D, T_a.tex); gl.uniform2f(pBlur.u.uDir, 1, 0); drawTo(T_b);
    gl.bindTexture(gl.TEXTURE_2D, T_b.tex); gl.uniform2f(pBlur.u.uDir, 0, 1); drawTo(T_a);
  }

  // 5. composite
  gl.useProgram(pComp.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T_s1.tex);  gl.uniform1i(pComp.u.uSoft, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T_rim.tex); gl.uniform1i(pComp.u.uRim, 1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, T_a.tex);   gl.uniform1i(pComp.u.uGlow, 2);
  gl.uniform2f(pComp.u.uRes, W, H);
  gl.uniform2f(pComp.u.uC, CX, CY);
  gl.uniform2f(pComp.u.uHalf, BW/2, BH/2);
  gl.uniform1f(pComp.u.uT, clock);
  gl.uniform4fv(pComp.u.uRip, ripArr);
  gl.uniform4f(pComp.u.uRipK, R.speed, R.width, R.decay, R.amp);
  gl.uniform4f(pComp.u.uRipK2, R.facet, R.lobes, R.sharp, R.emit);
  gl.uniform1f(pComp.u.uGlowGain, C.glow);
  gl.uniform1f(pComp.u.uGlowIn, C.glowIn);
  gl.uniform1f(pComp.u.uOccl, C.occl);
  gl.uniform1f(pComp.u.uDim, P.dim);
  gl.uniform1f(pComp.u.uPunch, C.punch);
  drawTo(null);

  next();
}

/* ---------------- interaction ----------------
   Hover, press and focus all light the metal; press additionally throws a
   ripple from wherever it landed.  Works for mouse, touch and keyboard. */
const on = {over:false, press:false, focus:false};
const sync = () => {
  hoverTarget = (on.over || on.press || on.focus) ? 1 : 0;
  pressTarget = on.press ? 1 : 0;
  if(!stage) return;
  stage.classList.toggle('hot', hoverTarget > 0.5);
  stage.classList.toggle('press', on.press);
};

function bind(btn){
btn.addEventListener('pointerenter', e => {
  if(e.pointerType !== 'mouse') return;
  // land the well where the cursor actually entered, not where it last was
  [ptr.x, ptr.y] = localPt(e);
  ptrS.x = ptr.x; ptrS.y = ptr.y; ptrSpeed = 0;
  on.over = true; sync();
});
btn.addEventListener('pointerleave', e => { if(e.pointerType === 'mouse'){ on.over = false; sync(); } });

btn.addEventListener('pointerdown', e => {
  [ptr.x, ptr.y] = localPt(e);
  on.press = true; sync();
  addRipple(ptr.x, ptr.y);
});
// only keyboard focus keeps it lit — a mouse click shouldn't leave the button
// glowing after the pointer has moved away
btn.addEventListener('focus', () => {
  on.focus = btn.matches(':focus-visible'); sync();
});
btn.addEventListener('blur', () => { on.focus = false; sync(); });

// keyboard activation gets the same treatment, rippling from the centre
btn.addEventListener('keydown', e => {
  if(e.key !== 'Enter' && e.key !== ' ' || e.repeat) return;
  on.press = true; sync(); addRipple(0, 0);
});
btn.addEventListener('keyup', e => {
  if(e.key !== 'Enter' && e.key !== ' ') return;
  on.press = false; sync();
});

}

// the cursor drags the metal; tracked on the window so a press can slide off
// the button, but only measured while the button is actually engaged
window.addEventListener('pointermove', e => {
  if(!on.over && !on.press) return;
  [ptr.x, ptr.y] = localPt(e);
}, {passive:true});

window.addEventListener('pointerup',     () => { on.press = false; sync(); });
window.addEventListener('pointercancel', () => { on.press = false; sync(); });

document.querySelectorAll('.lm-btn').forEach(bind);
// một canvas dùng chung: chuyển sang nút kim loại của tab đang mở
api.wake = () => { if (UFX.level !== 'ultra-lite') wake(); };
api.pause = () => { visible = false; if(raf){ cancelAnimationFrame(raf); raf = 0; } };
api.attach = root => {
  const st = root && root.querySelector('.lm-stage');
  if(st !== stage){
    on.over = on.press = on.focus = false; sync();
    ro.disconnect(); seen.disconnect(); visible = false;
    stage = st; btn = st ? st.querySelector('.lm-btn') : null; hover = press = ptrAmt = 0; RIP.forEach(r => { r.on = 0; });
    if(st){ st.insertBefore(cv, btn); needResize = true; ro.observe(st); seen.observe(st); }
  }
  wake();
};
}

  })(LiquidMetal); liquidMetalReady = true; } catch(e){ console.warn('LiquidMetal:', e.message); document.documentElement.classList.add('lm-fallback'); } }
  let isResettingAllData = false;
  (() => {
    'use strict';

    /* =====================================================================
       A. UNETI CONSTANTS & VERIFIED RULES
    ===================================================================== */
         const STORAGE_KEY = 'unetif_lg3d_v4';
     const TAB_ORDER = ['home', 'calc', 'sem', 'drl', 'goal'];
     const PALETTE_KEYS = ['sapphire', 'emerald', 'rose-quartz', 'obsidian-gold', 'amethyst', 'sunset', 'crimson', 'arctic', 'mint-ice', 'indigo-neon', 'coral-peach', 'matcha-lime', 'plum-berry', 'cobalt-steel', 'solar-amber', 'monochrome'];
    const UNETI_SCALE = [
      { letter: 'A',  min: 8.5, max: 10.0, g4: 4.0, label: 'Giỏi',         pass: true,  color: '#0F9D68' },
      { letter: 'B+', min: 7.8, max: 8.4,  g4: 3.5, label: 'Khá giỏi',     pass: true,  color: '#0071E3' },
      { letter: 'B',  min: 7.0, max: 7.7,  g4: 3.0, label: 'Khá',          pass: true,  color: '#2563EB' },
      { letter: 'C+', min: 6.3, max: 6.9,  g4: 2.5, label: 'TB khá',       pass: true,  color: '#D97706' },
      { letter: 'C',  min: 5.5, max: 6.2,  g4: 2.0, label: 'Trung bình',   pass: true,  color: '#CA8A04' },
      { letter: 'D+', min: 4.8, max: 5.4,  g4: 1.5, label: 'TB yếu',       pass: true,  color: '#EA580C' },
      { letter: 'D',  min: 4.0, max: 4.7,  g4: 1.0, label: 'Yếu (Đạt)',    pass: true,  color: '#F97316' },
      { letter: 'F+', min: 3.0, max: 3.9,  g4: 0.0, label: 'Kém',          pass: false, color: '#E11D48' },
      { letter: 'F',  min: 0.0, max: 2.9,  g4: 0.0, label: 'Rất kém',      pass: false, color: '#BE123C' },
    ];
    const MIN_TARGETS = ['D', 'D+', 'C', 'C+', 'B', 'B+', 'A'];
    const RANK_LABELS = ['Kém', 'Yếu', 'Trung bình', 'Khá', 'Tốt', 'Xuất sắc'];

    const DRL_DEFAULT_SCORE = 65;
    const DRL_AUTO_STUDY_TIER = {
      id: 'B_I_1', no: '1', label: 'Đạt kết quả học tập từ 7,0 trở lên (theo thang điểm 10):',
      tiers: [
        { minExclusive: 9.0, label: 'Đạt điểm trung bình học tập trên 9,0', points: 5 },
        { minInclusive: 8.0, label: 'Đạt điểm trung bình học tập từ 8,0 đến 9,0', points: 3 },
        { minInclusive: 7.0, label: 'Đạt điểm trung bình học tập từ 7,0 đến 8,0', points: 2 }
      ]
    };
    const DRL_BONUS_GROUPS = [
      { id:'B_I', title:'I. Điểm cộng về ý thức tham gia học tập', items:[
        {id:'b_i_2',no:'2',label:'Có tinh thần cố gắng vượt khó, vươn lên trong học tập',points:2},
        {id:'b_i_3',no:'3',label:'Tham gia các CLB học thuật, hoạt động NCKH, các cuộc thi khởi nghiệp sáng tạo; thi học sinh giỏi;… do Nhà trường tổ chức hoặc được cử tham gia',points:2},
        {id:'b_i_4',no:'4',label:'Có thành tích khác',points:2,hasNote:true}
      ]},
      { id:'B_II', title:'II. Điểm cộng về ý thức chấp hành nội quy, quy chế, quy định trong nhà trường', items:[
        {id:'b_ii_5',no:'5',label:'Có các hành động tích cực trên các trang mạng xã hội phù hợp với chủ trương của Nhà trường, Nhà nước được tập thể ghi nhận',points:5},
        {id:'b_ii_6',no:'6',label:'Tham gia tích cực các hoạt động lao động công ích, giữ gìn an ninh trật tự góp phần xây dựng cho sự phát triển của Nhà trường',points:3},
        {id:'b_ii_7',no:'7',label:'Tham gia thực tập tăng cường năng lực nghề nghiệp tại các doanh nghiệp; các buổi hội thảo, khóa đào tạo kỹ năng mềm về hướng nghiệp, tư vấn giới thiệu việc làm,..',points:2},
        {id:'b_ii_8',no:'8',label:'Tham gia hoạt động khác',points:2,hasNote:true}
      ]},
      { id:'B_III', title:'III. Điểm cộng về ý thức tham gia các hoạt động chính trị, xã hội, văn hóa, văn nghệ, thể thao, phòng chống tội phạm và các tệ nạn xã hội', items:[
        {id:'b_iii_9',no:'9',label:'Được tham dự lớp học nhận thức về Đảng, được kết nạp Đảng, là Đảng viên hoàn thành tốt nhiệm vụ, Đoàn viên, Hội viên ưu tú,…',points:3},
        {id:'b_iii_10',no:'10',label:'Tham gia tích cực các hoạt động chính trị, xã hội, văn hóa, văn nghệ, thể thao của Nhà trường, khoa, lớp phát động và tổ chức',points:3},
        {id:'b_iii_11',no:'11',label:'Tham gia các hoạt động tình nguyện, hiến máu nhân đạo, công tác xã hội; tham gia tuyên truyền, phòng chống tội phạm và các tệ nạn xã hội',points:3},
        {id:'b_iii_12',no:'12',label:'Tham gia hoạt động trong các CLB do Đoàn thanh niên, Hội sinh viên tổ chức',points:2},
        {id:'b_iii_13',no:'13',label:'Tham gia hoạt động khác',points:2,hasNote:true}
      ]},
      { id:'B_IV', title:'IV. Điểm cộng về ý thức công dân trong quan hệ cộng đồng', items:[
        {id:'b_iv_14',no:'14',label:'Tích cực tham gia tuyên truyền các chủ trương, đường lối, chính sách của Đảng và pháp luật của Nhà nước',points:3},
        {id:'b_iv_15',no:'15',label:'Tích cực tham gia các hoạt động giữ gìn an ninh trật tự, an toàn xã hội, các hoạt động tìm hiểu pháp luật',points:2},
        {id:'b_iv_16',no:'16',label:'Có thành tích khác',points:2,hasNote:true}
      ]},
      { id:'B_V', title:'V. Điểm cộng về ý thức và kết quả khi tham gia công tác cán bộ lớp, các đoàn thể, tổ chức trong Nhà trường hoặc sinh viên đạt được thành tích đặc biệt trong học tập, rèn luyện', items:[
        {id:'b_v_17',no:'17',label:'Lớp trưởng, Bí thư chi đoàn, Chi hội trưởng HSV, UV BCH ĐTN, UV BCH HSV Nhà trường, Chủ nhiệm các câu lạc bộ, tổ đội trong Nhà trường hoàn thành nhiệm vụ',points:5},
        {id:'b_v_18',no:'18',label:'Lớp phó, Phó bí thư chi đoàn, Chi hội phó HSV, Phó chủ nhiệm các câu lạc bộ, tổ đội trong Nhà trường hoàn thành nhiệm vụ',points:3},
        {id:'b_v_19',no:'19',label:'Tổ trưởng, cán sự bộ môn, ủy viên BCH chi đoàn hoàn thành nhiệm vụ',points:2},
        {id:'b_v_20',no:'20',label:'Được khen thưởng hoặc đạt giải trong học tập và các hoạt động phong trào',points:3},
        {id:'b_v_21',no:'21',label:'Có thành tích khác',points:2,hasNote:true}
      ]}
    ];
    const DRL_PENALTY_GROUPS = [
      { id:'C_I', title:'I. Điểm trừ về ý thức học tập', items:[
        {id:'c_i_1',no:'1',label:'Vi phạm quy chế thi, kiểm tra',points:-4},
        {id:'c_i_2',no:'2',label:'Thi lại môn học, học phần',points:-2},
        {id:'c_i_3a',no:'3a',label:'Vi phạm thời gian học tập, thiếu ý thức trong học tập — Nghỉ học không có lý do',points:-2},
        {id:'c_i_3b',no:'3b',label:'Vi phạm thời gian học tập, thiếu ý thức trong học tập — Đi học muộn, trốn tiết, bỏ giờ,..',points:-1},
        {id:'c_i_4',no:'4',label:'Vi phạm khác',points:-2,hasNote:true}
      ]},
      { id:'C_II', title:'II. Điểm trừ về ý thức chấp hành nội quy, quy chế, quy định trong nhà trường', items:[
        {id:'c_ii_5',no:'5',label:'Đi học hộ hoặc nhờ người khác đi học hộ',points:-5},
        {id:'c_ii_6',no:'6',label:'Không đóng học phí đúng thời hạn',points:-5},
        {id:'c_ii_7',no:'7',label:'Không khai báo, chấp hành các quy định về nội, ngoại trú; Không nộp bài thu hoạch, bản cam kết,… theo quy định',points:-3},
        {id:'c_ii_8',no:'8',label:'Không tham gia BHYT theo quy định',points:-3},
        {id:'c_ii_9a',no:'9a',label:'Sử dụng trang phục không phù hợp khi đến trường, trong lớp học',points:-2},
        {id:'c_ii_9b',no:'9b',label:'Hút thuốc lá, ăn quà trong lớp, trong giờ học',points:-2},
        {id:'c_ii_9c',no:'9c',label:'Sử dụng điện thoại, thiết bị nghe nhìn,… trong giờ học',points:-2},
        {id:'c_ii_9d',no:'9d',label:'Không đeo thẻ sinh viên khi đến trường, trong lớp học',points:-2},
        {id:'c_ii_9e',no:'9e',label:'Không có ý thức giữ gìn vệ sinh lớp học, bỏ rác không đúng nơi quy định',points:-2},
        {id:'c_ii_10',no:'10',label:'Vi phạm khác',points:-2,hasNote:true}
      ]},
      { id:'C_III', title:'III. Điểm trừ về ý thức và kết quả tham gia các hoạt động chính trị, xã hội, văn hóa, văn nghệ, thể thao, phòng chống các tệ nạn xã hội', items:[
        {id:'c_iii_11',no:'11',label:'Vi phạm các quy định về an toàn giao thông, tệ nạn xã hội, các quy định về đời sống văn hóa, các trò chơi có nội dung không lành mạnh,…',points:-5},
        {id:'c_iii_12',no:'12',label:'Không tham gia học tập “Tuần sinh hoạt công dân HSSV” đầu năm học',points:-3},
        {id:'c_iii_13',no:'13',label:'Vi phạm khác',points:-2,hasNote:true}
      ]},
      { id:'C_IV', title:'IV. Điểm trừ về ý thức công dân trong quan hệ cộng đồng', items:[
        {id:'c_iv_14',no:'14',label:'Vi phạm chủ trương, đường lối, chính sách của Đảng, pháp luật của Nhà nước',points:-15},
        {id:'c_iv_15',no:'15',label:'Có hành vi gây mất đoàn kết, mất an ninh trật tự, an toàn xã hội trong trường, lớp và nơi cư trú',points:-5},
        {id:'c_iv_16',no:'16',label:'Vi phạm khác',points:-2,hasNote:true}
      ]},
      { id:'C_V', title:'V. Điểm trừ về ý thức và kết quả tham gia công tác cán bộ lớp, các đoàn thể, tổ chức trong nhà trường', items:[
        {id:'c_v_17',no:'17',label:'Báo cáo không trung thực, có hành vi bao che cho vi phạm của sinh viên trong lớp',points:-5},
        {id:'c_v_18',no:'18',label:'Cán bộ lớp, cán bộ Đoàn, cán bộ Hội sinh viên chưa hoàn thành nhiệm vụ',points:-2},
        {id:'c_v_19',no:'19',label:'Vi phạm khác',points:-2,hasNote:true}
      ]}
    ];
    const DRL_SPECIAL_NOTES = [
      'Sinh viên có kết quả học tập loại Xuất sắc, Giỏi không có các vi phạm trong học kỳ; sinh viên tiêu biểu có nhiều thành tích đóng góp được xác nhận và đề nghị: được xét ĐRL loại Xuất sắc, Tốt.',
      'Bị kỷ luật mức khiển trách trong học kỳ: xếp ĐRL không quá loại Khá.',
      'Bị kỷ luật mức cảnh cáo trong học kỳ: xếp ĐRL không quá loại Trung bình.',
      'Nộp phiếu nhưng không tham gia họp xét (không có lý do chính đáng): hạ một bậc xếp loại ĐRL.',
      'Không nộp Phiếu đánh giá điểm rèn luyện: xếp loại Kém.',
      'Đang trong quá trình bị đình chỉ học tập: không đánh giá.'
    ];
    const DRL_PLUS = DRL_BONUS_GROUPS.map(g => ({...g, items:g.items.map(it=>({...it,pts:it.points}))}));
    const DRL_MINUS = DRL_PENALTY_GROUPS.map(g => ({...g, items:g.items.map(it=>({...it,pts:Math.abs(it.points)}))}));

    /* =====================================================================
       B. HELPERS
    ===================================================================== */
    const uid = () => 'id_' + Math.random().toString(36).slice(2, 9);
    const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
    const round1 = v => Math.round(((Number(v) || 0) + Number.EPSILON) * 10) / 10;
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const fmt = (v, d = 2) => (v === null || v === undefined || Number.isNaN(v)) ? '—' : Number(v).toFixed(d).replace('.', ',');
    function formatCourseCode(raw) {
      let code = String(raw ?? '').trim();
      if (!code) return '';
      if (/^\d+\.0+$/.test(code)) code = code.replace(/\.0+$/, '');
      return /^\d+$/.test(code) && code.length < 6 ? code.padStart(6, '0') : code;
    }
    const fmtVND = v => Math.round(Number(v) || 0).toLocaleString('vi-VN') + 'đ';
    const parseNum = s => {
      if (typeof s === 'number') return Number.isFinite(s) ? s : NaN;
      const t = String(s ?? '').trim().replace(',', '.');
      if (t === '') return NaN;
      const n = parseFloat(t);
      return Number.isFinite(n) ? n : NaN;
    };
    const YEAR_LEVELS = {
      y1_s1: { label: 'Năm 1 (Kỳ 1)', year: '1', termMin: 0.8, cpaMin: 1.2 },
      y1_s2: { label: 'Năm 1 (từ HK2)', year: '1', termMin: 1.0, cpaMin: 1.2 },
      y2: { label: 'Năm 2', year: '2', termMin: 1.0, cpaMin: 1.4 },
      y3: { label: 'Năm 3', year: '3', termMin: 1.0, cpaMin: 1.6 },
      y4: { label: 'Năm 4+', year: '4+', termMin: 1.0, cpaMin: 1.8 },
    };
    const normalizeYearLevel = value => {
      const v = String(value ?? '');
      const legacy = { '1':'y1_s1', '1-hk2':'y1_s2', '2':'y2', '3':'y3', '4':'y4', '4+':'y4' };
      return Object.hasOwn(YEAR_LEVELS, v) ? v : (legacy[v] || 'y1_s1');
    };
    const academicYearLabel = start => `${start}–${Number(start) + 1}`;
    function currentCohort() {
      try { return JSON.parse(localStorage.getItem('cng_student_profile') || 'null')?.cohort || 'Chưa chọn khóa'; } catch { return 'Chưa chọn khóa'; }
    }
              function getAcademicYearInfo(cohort, semMeta = {}) {
       const cohortNum = Number(String(cohort || '').match(/\d+/)?.[0]);
       const entryYear = Number.isFinite(cohortNum) && cohortNum > 0 ? 2006 + cohortNum : 2026;
       const semIndex = Number(semMeta.semesterIndex ?? semMeta.semIndex ?? semMeta.s);
       const hasSemIndex = Number.isFinite(semIndex) && semIndex > 0;
       const rawTerm = semMeta.term ?? semMeta.termCode ?? semMeta.termNumber;
       const termText = String(rawTerm ?? '').trim().toUpperCase();
       let termNo;
       if (/^(?:2|HK2|SUMMER|HÈ|HE)$/.test(termText) || semMeta.termType === 'summer') termNo = 2;
       else if (/^(?:1|HK1)$/.test(termText)) termNo = 1;
       else if (hasSemIndex) termNo = ((Math.floor(semIndex) - 1) % 2) + 1;
       else termNo = 1;

       const levelMatch = String(semMeta.yearLevel || '').match(/^y(\d)/i);
       const labelYearMatch = String(semMeta.name || semMeta.label || '').match(/năm\s*(\d+)/i);
       const storedYear = Number(String(semMeta.academicYear || semMeta.year || semMeta.label || semMeta.name || '').match(/20\d{2}/)?.[0]);
       let yearNum = Number(semMeta.yearNum);
       if (!(Number.isFinite(yearNum) && yearNum >= 1)) {
         if (hasSemIndex) yearNum = Math.floor((Math.floor(semIndex) - 1) / 2) + 1;
         else if (Number(levelMatch?.[1]) >= 1) yearNum = Number(levelMatch[1]);
         else if (Number(labelYearMatch?.[1]) >= 1) yearNum = Number(labelYearMatch[1]);
         else if (Number.isFinite(storedYear)) yearNum = storedYear - entryYear + (termNo === 2 ? 0 : 1);
         else yearNum = 1;
       }
       yearNum = Math.max(1, Math.floor(yearNum));
       const baseYear = entryYear + (yearNum - 1);
       const startYear = baseYear + (termNo === 2 ? 1 : 0);
       const endYear = startYear + 1;
       return { entryYear, yearNum, term: termNo, baseYear, startYear, endYear, academicYear: `${startYear}–${endYear}` };
     }
     function getSemesterLabel(cohort, semIndex) {
       const index = Math.max(1, Math.floor(Number(semIndex) || 1));
       const info = getAcademicYearInfo(cohort, { semesterIndex: index });
       return `HK${info.term} · Năm ${info.yearNum} · ${info.academicYear}`;
     }
     function displaySemesterName(sem) {
       const info = getAcademicYearInfo(currentCohort(), sem || {});
       const termLabel = sem?.term === 'SUMMER' ? 'Hè' : sem?.term === 'HK1' ? 'HK1' : sem?.term === 'HK2' ? 'HK2' : '';
       return termLabel ? `${termLabel} · Năm ${info.yearNum} · ${info.academicYear}` : sem?.name || '';
     }
    function normalizeScoreList(values, source, prefix) {
      const list = Array.isArray(values) ? values.slice(0, 4) : [];
      return Array.from({ length: 4 }, (_, i) => {
        const separate = source?.[`${prefix}${i + 1}`] ?? source?.[`${prefix}_${i + 1}`];
        const value = list[i] ?? separate;
        return value === undefined || value === null ? '' : String(value);
      });
    }
    function normalizeScoreRecord(record) {
      const source = record && typeof record === 'object' ? record : {};
      return { ...source, code: formatCourseCode(source.code), tx: normalizeScoreList(source.tx, source, 'tx'), dk: normalizeScoreList(source.dk, source, 'dk') };
    }
         function normalizeSemester(sem, fallbackYear = '2026') {
       sem = sem && typeof sem === 'object' ? sem : {};
       const name = String(sem.name || '');
       const oldLevel = String(sem.yearLevel ?? '');
       let term = ['HK1','HK2','SUMMER'].includes(sem.term) ? sem.term : (['HK1','HK2','SUMMER'].includes(sem.termCode) ? sem.termCode : null);
       if (!term) term = /(?:^|\b)HK\s*2\b/i.test(name) ? 'HK2' : /(?:^|\b)HK\s*1\b/i.test(name) ? 'HK1' : /hè|summer/i.test(name) ? 'SUMMER' : null;
       if (!term) term = oldLevel === '1-hk2' || oldLevel === 'y1_s2' ? 'HK2' : 'HK1';
       if (sem.termType === 'summer') term = 'SUMMER';
       const yearMap = { '1':'y1_s1', '1-hk2':'y1_s2', '2':'y2', '3':'y3', '4':'y4', '4+':'y4' };
       let yearLevel = YEAR_LEVELS[oldLevel] ? oldLevel : yearMap[oldLevel];
       if (!yearLevel) {
         const yearInfo = getAcademicYearInfo(currentCohort(), { ...sem, name, term });
         yearLevel = yearInfo.yearNum <= 1 ? (term === 'HK2' ? 'y1_s2' : 'y1_s1') : yearInfo.yearNum === 2 ? 'y2' : yearInfo.yearNum === 3 ? 'y3' : 'y4';
       }
       if (yearLevel === 'y1_s1' || yearLevel === 'y1_s2') yearLevel = term === 'HK2' || term === 'SUMMER' ? 'y1_s2' : 'y1_s1';
       const yearInfo = getAcademicYearInfo(currentCohort(), { ...sem, yearLevel, term });
       const resolvedAcademicYear = yearInfo.academicYear;
       const termType = term === 'SUMMER' ? 'summer' : 'main';
       const prefix = term === 'SUMMER' ? 'Hè' : term;
       const defaults = defaultDrl();
       const drl = { ...defaults, ...(sem.drl || {}), plus: { ...defaults.plus, ...(sem.drl?.plus || {}) }, minus: { ...defaults.minus, ...(sem.drl?.minus || {}) }, notes: { ...defaults.notes, ...(sem.drl?.notes || {}) } };
       const courses = Array.isArray(sem.courses) ? sem.courses.map(normalizeScoreRecord) : [];
       return { ...sem, id: sem.id || uid(), name: `${prefix} · ${resolvedAcademicYear}`, academicYear: resolvedAcademicYear, yearNum: yearInfo.yearNum, yearLevel, term, termCode: term, termType, courses, drl };
     }
     function ensureYearOneSemesters(semesters, yearStart = '2026') {
       const normalized = (Array.isArray(semesters) ? semesters : []).map(s => normalizeSemester(s, yearStart));
       const unique = new Map();
       normalized.forEach(sem => {
         const key = `${sem.yearNum}|${sem.term}`;
         const current = unique.get(key);
         if (!current) { unique.set(key, sem); return; }
         const preferred = (sem.courses?.length || 0) > (current.courses?.length || 0) ? sem : current;
         const other = preferred === sem ? current : sem;
         const courses = [...(preferred.courses || [])];
         other.courses?.forEach(c => { if (!courses.some(x => x.id === c.id)) courses.push(c); });
         unique.set(key, { ...preferred, courses });
       });
       const result = [...unique.values()];
       for (const term of ['HK1', 'HK2']) {
         const yearLevel = term === 'HK1' ? 'y1_s1' : 'y1_s2';
         let fixed = result.find(s => Number(s.yearNum) === 1 && s.term === term);
         if (!fixed) {
           const info = getAcademicYearInfo(currentCohort(), { yearNum: 1, term });
           fixed = { id: uid(), name: `${term} · ${info.academicYear}`, academicYear: info.academicYear, yearNum: 1, yearLevel, term, termCode: term, termType: 'main', isFinalTerm: false, courses: [], drl: defaultDrl() };
           result.push(fixed);
         }
         Object.assign(fixed, normalizeSemester({ ...fixed, term, termType: 'main', yearLevel }, yearStart));
       }
       return result;
           }

     /* =====================================================================
        C. STATE, DEBOUNCED SAVE & rAF BATCHER
    ===================================================================== */
    function defaultDrl() {
      return { mode: 'slider', directScore: DRL_DEFAULT_SCORE, gpaBonus: 0, autoGpaSync: true, plus: {}, minus: {}, notes: {}, sanction: 'none', noDiscipline: true, noRetakeOk: true };
    }
    function defaultDraft() {
      return {
        editingId: null, name: '', credits: 3, type: 'lt', // 'lt' | 'th' | 'pf'
        wQt: 40, wCk: 60, cc: '10', ccDeduct: '10',
        tx: ['8,5', '', '', ''], dk: ['8,0', '8,5', '', ''], dkWeight: 2,
        simCk: 8.5, banned: false, isRetake: false, passCond: true,
      };
    }
    function defaultState() {
      const s1 = uid();
      return {
        settings: {
          nickname: 'bạn', yearStart: '2026', currentTerm: '1',
          theme: 'light', palette: 'sapphire', glassClarity: 0.32,
          fxLevel: 'full', fxTint: true, fxSeen: 1,
          enable3D: true, reduceMotion: false,
          tuitionPerCredit: 600000, avgCredits748: 18, hbReg: '863',
        },
        activeTab: 'home', activeSemId: s1, semFilter: 'all',
        subjectTarget: 7.0,
        semesters: [
          { id: s1, name: 'HK1 · 2026–2027', academicYear: '2026–2027', yearLevel: 'y1_s1', term: 'HK1', termCode: 'HK1', termType: 'main', isFinalTerm: false, courses: [], drl: defaultDrl() },
          { id: uid(), name: 'HK2 · 2026–2027', academicYear: '2026–2027', yearLevel: 'y1_s2', term: 'HK2', termCode: 'HK2', termType: 'main', isFinalTerm: false, courses: [], drl: defaultDrl() },
        ],
        goal: { oldGpa4: '', oldCredits: '', totalCredits: 136, targetGpa: 3.20, simFutureGpa: 3.40 },
        draft: defaultDraft(),
      };
    }

    function createSampleCourses() {
      return [
        { id: uid(), name: 'Triết học Mác - Lênin', credits: 3, type: 'lt', wQt: 40, dkWeight: 2, cc: '10', tx: ['8,0', '', '', ''], dk: ['7,5', '', '', ''], qt: 8.5, ck: 7.5, final10: 7.9, letter: 'B+', g4: 3.5, isRetake: false },
        { id: uid(), name: 'Đại số tuyến tính', credits: 3, type: 'lt', wQt: 40, dkWeight: 2, cc: '9,5', tx: ['8,0', '', '', ''], dk: ['8,0', '', '', ''], qt: 8.8, ck: 8.0, final10: 8.3, letter: 'B+', g4: 3.5, isRetake: false },
        { id: uid(), name: 'Vật lý đại cương', credits: 3, type: 'lt', wQt: 40, dkWeight: 2, cc: '9,0', tx: ['7,5', '', '', ''], dk: ['7,0', '', '', ''], qt: 8.1, ck: 7.0, final10: 7.4, letter: 'B', g4: 3.0, isRetake: false },
        { id: uid(), name: 'Kỹ thuật lập trình', credits: 3, type: 'lt', wQt: 40, dkWeight: 2, cc: '10', tx: ['8,5', '', '', ''], dk: ['8,5', '', '', ''], qt: 9.3, ck: 8.5, final10: 8.8, letter: 'A', g4: 4.0, isRetake: false },
        { id: uid(), name: 'Nhập môn Trí tuệ nhân tạo', credits: 3, type: 'lt', wQt: 40, dkWeight: 2, cc: '10', tx: ['9,0', '', '', ''], dk: ['8,5', '', '', ''], qt: 9.3, ck: 8.8, final10: 9.0, letter: 'A', g4: 4.0, isRetake: false },
        { id: uid(), name: 'Giáo dục thể chất 1', credits: 1, type: 'pf', passCond: true, isRetake: false, tag: 'GDTC · Điều kiện' },
      ];
    }

    const PERF_CONFIGURED_KEY = 'cunogpa_perf_configured';
    const USAGE_GUIDE_SEEN_KEY = 'cunogpa_guide_seen';
    const PROFILE_PROMPTED_KEY = 'cunogpa_profile_prompted';
    const VALID_FX_LEVELS = ['ultra-lite', 'off', 'lite', 'full', 'super-ultra'];
    let initialPerfChoicePending = false;
    let initialPerfSavedLevel = null;
    let usageGuideOpen = false;
    let firstLaunchGuide = false;
    let state = loadState();
    let previewPalette = null;
    let saveTimer = null, undoSnap = null, undoTimer = null, exitTimer = null;
    let isDraggingSlider = false;
    let rafQueued = false;
    const rafTasks = new Set();

    function loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaultState();
        const p = JSON.parse(raw), d = defaultState();
        // lần đầu mở bản có nền Cloud Field: chuyển sang giao diện tối (nền gốc là trời đêm)
        if (p.settings && !p.settings.fxSeen) p.settings = { ...p.settings, theme: 'light', fxSeen: 1 };
        const parsedTarget = Number(p.subjectTarget);
        return {
          ...d, ...p,
          subjectTarget: Number.isFinite(parsedTarget) ? clamp(parsedTarget, 0, 10) : 7.0,
                     settings: {
             ...d.settings,
             ...(p.settings || {}),
             palette: PALETTE_KEYS.includes(p.settings?.palette) ? p.settings.palette : d.settings.palette,
             fxLevel: VALID_FX_LEVELS.includes(p.settings?.fxLevel) ? p.settings.fxLevel : d.settings.fxLevel,
           },
          goal: { ...d.goal, ...(p.goal || {}) },
          draft: normalizeScoreRecord({ ...d.draft, ...(p.draft || {}) }),
          semesters: ensureYearOneSemesters(
            (Array.isArray(p.semesters) && p.semesters.length ? p.semesters : d.semesters)
              .map(sem => normalizeSemester(sem, p.settings?.yearStart || d.settings.yearStart)),
            p.settings?.yearStart || d.settings.yearStart
          ),
        };
      } catch { return defaultState(); }
    }
    function saveNow() {
      if (isResettingAllData) return;
      clearTimeout(saveTimer);
      state.semesters = ensureYearOneSemesters(state.semesters, state.settings?.yearStart || '2026');
      state.semesters.forEach(sem => (sem.courses || []).forEach(course => { course.code = formatCourseCode(course.code); course.nameLocked = course.nameLocked === true; }));
      state.draft = normalizeScoreRecord(state.draft);
      if (!state.semesters.some(sem => sem.id === state.activeSemId)) state.activeSemId = state.semesters[0]?.id || null;
      try {
        const stateToPersist = initialPerfChoicePending
          ? { ...state, settings: { ...state.settings, fxLevel: initialPerfSavedLevel } }
          : state;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToPersist));
        return true;
      } catch (error) {
        console.error('CUNOGPA: Không lưu được dữ liệu cục bộ:', error);
        showToast('Không thể lưu vào bộ nhớ trình duyệt. Hãy kiểm tra dung lượng hoặc quyền lưu trữ; dữ liệu đang nhập chưa được xác nhận đã lưu.');
        return false;
      }
    }
    function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 250); }
    function queueUpdate(task) {
      rafTasks.add(task);
      if (rafQueued) return;
      rafQueued = true;
      requestAnimationFrame(() => {
        rafQueued = false;
        const list = Array.from(rafTasks); rafTasks.clear();
        list.forEach(t => {
          if (t === 'home') updateHomeDynamic();
          else if (t === 'calc') updateCalcDynamic();
          else if (t === 'drl') updateDrlDynamic();
          else if (t === 'goal') updateGoalDynamic();
        });
      });
    }
    function getSem() {
      if (!Array.isArray(state.semesters)) state.semesters = [];
      let sem = state.semesters.find(s => s && s.id === state.activeSemId) || state.semesters.find(Boolean);
      if (!sem) {
        const cohort = currentCohort();
        const label = getSemesterLabel(cohort, 1);
        const academicYear = label.split(' · ').pop();
        sem = normalizeSemester({
          id: uid(), name: `HK1 · ${academicYear}`, academicYear, yearLevel: 'y1_s1',
          term: 'HK1', termCode: 'HK1', termType: 'main', isFinalTerm: false,
          courses: [], drl: defaultDrl()
        }, academicYear);
        state.semesters.push(sem);
      }
      if (!Array.isArray(sem.courses)) sem.courses = [];
      if (!sem.drl || typeof sem.drl !== 'object') sem.drl = defaultDrl();
      state.activeSemId = sem.id;
      return sem;
    }

    /* =====================================================================
       D. ACADEMIC ENGINE (UNETI QĐ 832, 848, 863/2025, 748/2018, TT08)
    ===================================================================== */
    const scoreToGrade = raw => {
      const s = clamp(round1(raw), 0, 10);
      return { score10: s, ...(UNETI_SCALE.find(g => s >= g.min && s <= g.max) || UNETI_SCALE[8]) };
    };
    function rankFromGpa4(g4) {
      if (g4 >= 3.60) return { label: 'Xuất sắc', cls: 'b-ok', color: '#0F9D68' };
      if (g4 >= 3.20) return { label: 'Giỏi', cls: 'b-accent', color: '#0071E3' };
      if (g4 >= 2.50) return { label: 'Khá', cls: 'b-accent', color: '#2563EB' };
      if (g4 >= 2.00) return { label: 'Trung bình', cls: 'b-warn', color: '#D97706' };
      if (g4 >= 1.00) return { label: 'Yếu', cls: 'b-warn', color: '#EA580C' };
      return { label: 'Kém', cls: 'b-bad', color: '#E11D48' };
    }
    function computeDraft(d = state.draft) {
      if (d.type === 'pf') {
        return { isPF: true, pass: !!d.passCond, qt: null, ck: null, final10: null, letter: d.passCond ? 'Đạt' : 'K.Đạt', g4: null, label: 'Ngoài GPA', color: d.passCond ? '#0F9D68' : '#E11D48' };
      }
      const wQt = clamp(Number(d.wQt ?? 40), 0, 100);
      const wCk = 100 - wQt;
      let sum = 0, wSum = 0;
      const validScore = value => {
        if (typeof value === 'number') return Number.isFinite(value) && value >= 0 && value <= 10 ? value : NaN;
        const text = String(value ?? '').trim().replace(',', '.');
        if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return NaN;
        const number = Number(text);
        return number >= 0 && number <= 10 ? number : NaN;
      };
      const cc = validScore(d.cc);
      const ccW = Math.max(1, Number(d.credits) || 1);
      if (!Number.isNaN(cc)) { sum += cc * ccW; wSum += ccW; }
      normalizeScoreList(d.tx, d, 'tx').forEach(v => { const n = validScore(v); if (!Number.isNaN(n)) { sum += n; wSum += 1; } });
      const dkW = Math.max(1, Number(d.dkWeight) || 2);
      normalizeScoreList(d.dk, d, 'dk').forEach(v => { const n = validScore(v); if (!Number.isNaN(n)) { sum += n * dkW; wSum += dkW; } });
      const qt = wSum > 0 ? round1(sum / wSum) : 0;
      const ck = d.banned ? 0 : clamp(round1(Number(d.simCk) || 0), 0, 10);
      const raw = d.type === 'th' ? ck : (qt * wQt + ck * wCk) / 100;
      const g = scoreToGrade(raw);
      return { isPF: false, qt: d.type === 'th' ? null : qt, ck, wQt, wCk, final10: g.score10, ...g };
    }
    function computeSemStats(sem) {
      let gpaCr = 0, nonGpaCr = 0, passCr = 0, failCr = 0, failCount = 0, sum4 = 0, sum10 = 0, hasRetake = false;
      (sem.courses || []).forEach(c => {
        const cr = Number(c.credits) || 0;
        if (c.type === 'pf') { nonGpaCr += cr; return; }
        gpaCr += cr; if (c.isRetake) hasRetake = true;
        const g = scoreToGrade(c.final10 ?? 0);
        sum4 += g.g4 * cr; sum10 += g.score10 * cr;
        if (g.pass) passCr += cr; else { failCr += cr; failCount++; }
      });
      const gpa4 = gpaCr > 0 ? sum4 / gpaCr : 0;
      const gpa10 = gpaCr > 0 ? sum10 / gpaCr : 0;
      const nonGpaNames = (sem.courses || []).filter(c => c.type === 'pf').map(c => c.name);
      const rank = gpaCr > 0 ? rankFromGpa4(gpa4) : { label: 'Chưa có', cls: 'b-muted', color: '#64748B' };
      let cpaCr = 0, cpaSum4 = 0, cumulativeFailCr = 0;
      (state.semesters || []).forEach(s => (s.courses || []).forEach(c => {
        if (c.type === 'pf') return;
        const cr = Number(c.credits) || 0;
        const grade = scoreToGrade(c.final10 ?? 0);
        cpaCr += cr;
        cpaSum4 += grade.g4 * cr;
        if (!grade.pass) cumulativeFailCr += cr;
      }));
      const cpa4 = cpaCr > 0 ? cpaSum4 / cpaCr : 0;
      const yearLevel = normalizeYearLevel(sem.yearLevel);
      const yearRule = YEAR_LEVELS[yearLevel];
      const isSummer = sem.termType === 'summer';
      const warnings = [];
      if (!isSummer) {
        if (gpaCr > 0 && failCr / gpaCr > 0.5) warnings.push(`Tín chỉ trượt > 50% kỳ (hiện ${fmt(failCr / gpaCr * 100, 1)}%)`);
        if (cumulativeFailCr > 24) warnings.push(`Nợ đọng > 24 TC (hiện ${cumulativeFailCr} TC)`);
        if (gpaCr > 0 && gpa4 < yearRule.termMin) warnings.push(`GPA học kỳ dưới chuẩn · ${yearRule.label}: ${fmt(gpa4, 2)} < ${fmt(yearRule.termMin, 2)}`);
        if (cpaCr > 0 && cpa4 < yearRule.cpaMin) warnings.push(`CPA tích lũy dưới chuẩn · ${yearRule.label}: ${fmt(cpa4, 2)} < ${fmt(yearRule.cpaMin, 2)}`);
      }
      return { count: (sem.courses || []).length, gpaCr, nonGpaCr, nonGpaNames, totalCr: gpaCr + nonGpaCr, passCr, failCr, cumulativeFailCr, failCount, hasRetake, gpa4, gpa10, cpa4, cpaCr, rank, warnings, isSummer };
    }
    function computeDrl(d, sem) {
      const st = sem ? computeSemStats(sem) : { gpa10: 0 };
      const autoTier = DRL_AUTO_STUDY_TIER.tiers.find(t =>
        t.minExclusive !== undefined ? st.gpa10 > t.minExclusive : st.gpa10 >= t.minInclusive
      );
      const autoBonus = d.autoGpaSync ? (autoTier?.points || 0) : (Number(d.gpaBonus) || 0);
      let raw = DRL_DEFAULT_SCORE, plus = autoBonus, minus = 0;
      if (d.mode === 'slider') {
        raw = clamp(Math.round(Number(d.directScore) || 0), 0, 100);
      } else {
        DRL_PLUS.forEach(g => g.items.forEach(it => { plus += (Number(d.plus?.[it.id]) || 0) * it.pts; }));
        DRL_MINUS.forEach(g => g.items.forEach(it => { minus += (Number(d.minus?.[it.id]) || 0) * it.pts; }));
        raw = clamp(DRL_DEFAULT_SCORE + plus - minus, 0, 100);
      }
      let idx = raw >= 90 ? 5 : raw >= 80 ? 4 : raw >= 65 ? 3 : raw >= 50 ? 2 : raw >= 35 ? 1 : 0;
      let note = '';
      if (d.sanction === 'khientrach') { idx = Math.min(idx, 3); note = 'Khiển trách: tối đa loại Khá'; }
      else if (d.sanction === 'canhcao') { idx = Math.min(idx, 2); note = 'Cảnh cáo: tối đa loại Trung bình'; }
      else if (d.sanction === 'khonghop') { idx = Math.max(0, idx - 1); note = 'Không dự họp xét: hạ một bậc'; }
      else if (d.sanction === 'khongnop') { idx = 0; note = 'Không nộp phiếu: xếp loại Kém'; }
      else if (d.sanction === 'dinhchi') { idx = 0; note = 'Đình chỉ học tập: không đánh giá'; }
      const color = idx >= 5 ? '#0F9D68' : idx === 4 ? '#0071E3' : idx === 3 ? '#2563EB' : idx === 2 ? '#D97706' : '#E11D48';
      return { score: raw, plus, minus, autoBonus, autoTier, idx, label: RANK_LABELS[idx], note, color };
    }
    function computeScholarship(sem) {
      const st = computeSemStats(sem);
      const drl = computeDrl(sem.drl, sem);
      const minCr = sem.isFinalTerm ? 8 : 15;
      const exclNote = st.nonGpaCr > 0 ? ` (đã loại ${st.nonGpaCr} TC ngoài GPA: ${st.nonGpaNames.join(', ')})` : '';
      const checks = [
        { ok: st.gpaCr >= minCr, txt: `Đủ ≥ ${minCr} TC xét học bổng (hiện ${st.gpaCr} TC${exclNote})` },
        { ok: st.failCount === 0 && st.gpaCr > 0, txt: `Không môn nào < D ${st.failCount ? `(có ${st.failCount} môn F/F+)` : ''}` },
        { ok: st.gpa4 >= 2.50, txt: `GPA kỳ ≥ 2,50 (hiện ${fmt(st.gpa4, 2)})` },
        { ok: drl.idx >= 3 && drl.score >= 65, txt: `ĐRL ≥ 65đ / Khá (hiện ${drl.score}đ)` },
        { ok: sem.drl.noDiscipline !== false, txt: 'Không bị kỷ luật từ khiển trách trở lên' },
        { ok: sem.drl.noRetakeOk !== false && !st.hasRetake, txt: 'Không đăng ký học lại / cải thiện trong kỳ' },
      ];
      const allOk = checks.every(c => c.ok);
      let level = 'Chưa đạt', c863 = 0, c748 = 0, cls = 'b-bad', tip = '';
      const unit = Number(state.settings.tuitionPerCredit) || 550000;
      const avgCr = Number(state.settings.avgCredits748) || 18;
      if (allOk) {
        if (st.gpa4 >= 3.60 && drl.idx === 5) { level = 'Xuất sắc'; c863 = 1.2; c748 = 1.4; cls = 'b-ok'; tip = 'Chúc mừng! Bạn đạt bậc học bổng cao nhất.'; }
        else if (st.gpa4 >= 3.20 && drl.idx >= 4) {
          level = 'Giỏi'; c863 = 1.1; c748 = 1.2; cls = 'b-accent';
          const dg = Math.max(0, 3.60 - st.gpa4), dd = Math.max(0, 90 - drl.score);
          const extra = Math.round(st.gpaCr * unit * (1.2 - 1.1));
          tip = `Cần thêm ${dg > 0 ? '+' + fmt(dg,2) + ' GPA' : ''}${dg > 0 && dd > 0 ? ' và ' : ''}${dd > 0 ? '+' + dd + ' ĐRL' : ''} để lên Xuất sắc (+${fmtVND(extra)} theo QĐ 863).`;
        } else {
          level = 'Khá'; c863 = 1.0; c748 = 1.0; cls = 'b-warn';
          const dg = Math.max(0, 3.20 - st.gpa4), dd = Math.max(0, 80 - drl.score);
          const extra = Math.round(st.gpaCr * unit * (1.1 - 1.0));
          tip = `Cần thêm ${dg > 0 ? '+' + fmt(dg,2) + ' GPA' : ''}${dg > 0 && dd > 0 ? ' và ' : ''}${dd > 0 ? '+' + dd + ' ĐRL' : ''} để lên Giỏi (+${fmtVND(extra)} theo QĐ 863).`;
        }
      } else {
        tip = `Còn ${checks.filter(c => !c.ok).length} điều kiện chưa đạt để xét HBKKHT.`;
      }
      return {
        allOk, checks, level, cls, tip, st, drl, c863, c748,
        amt863: allOk ? st.gpaCr * unit * c863 : 0,
        amt748: allOk ? avgCr * unit * c748 : 0,
      };
    }

    /* =====================================================================
       E. 3D LIQUID WAVE RING GAUGE & ZERO-JITTER SLIDER FACTORIES
    ===================================================================== */
    const WAVE_SVG_PATH = 'M0,12 C15,2 35,22 50,12 C65,2 85,22 100,12 C115,2 135,22 150,12 C165,2 185,22 200,12 C215,2 235,22 250,12 C265,2 285,22 300,12 L300,120 L0,120 Z';
    function waveGaugeMarkup(id, size = 122) {
      const r = size / 2 - 2, circ = 2 * Math.PI * r;
      return `
        <div id="${id}" class="wave-gauge" style="width:${size}px;height:${size}px;" data-circ="${circ.toFixed(2)}">
          <div class="wave-orb">
            <div class="wave-level" style="--water-y:50%;">
              <svg class="wave-layer wave-back" viewBox="0 0 300 120" preserveAspectRatio="none"><path fill="var(--accent-2)" d="${WAVE_SVG_PATH}"/></svg>
              <svg class="wave-layer wave-front" viewBox="0 0 300 120" preserveAspectRatio="none"><path fill="var(--accent)" fill-opacity="0.62" d="${WAVE_SVG_PATH}"/></svg>
            </div>
          </div>
          <svg class="wave-svg-ring" viewBox="0 0 ${size+8} ${size+8}">
            <circle cx="${(size+8)/2}" cy="${(size+8)/2}" r="${r}" fill="none" stroke="rgba(var(--accent-rgb),0.15)" stroke-width="5"/>
            <circle class="ring-prog" cx="${(size+8)/2}" cy="${(size+8)/2}" r="${r}" fill="none" stroke="var(--accent)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${circ.toFixed(2)}"/>
          </svg>
          <div class="wave-text">
            <span class="wv-val tight tabular" style="font-size:${Math.round(size*0.23)}px;font-weight:800;line-height:1;">—</span>
            <span class="wv-sub soft" style="font-size:10.5px;margin-top:3px;font-weight:600;">—</span>
          </div>
        </div>`;
    }
    function setWaveGauge(id, pct, color, valTxt, subTxt) {
      const el = document.getElementById(id); if (!el) return;
      const p = clamp(pct, 0, 100);
      const circ = parseFloat(el.dataset.circ) || 300;
      const prog = el.querySelector('.ring-prog');
      prog.style.strokeDashoffset = (circ - (p / 100) * circ).toFixed(2);
      if (color) prog.style.stroke = color;
      el.querySelector('.wave-level').style.setProperty('--water-y', (100 - p * 0.88).toFixed(1) + '%');
      el.querySelector('.wv-val').textContent = valTxt;
      el.querySelector('.wv-sub').textContent = subTxt;
    }

    function sliderMarkup(id, { min = 0, max = 10, step = 0.1, value = 0, label = '' }) {
      const p = (value - min) / (max - min);
      return `
        <div id="${id}-wrap" class="lg-slider" style="--p:${p};">
          <div class="lg-track"><div class="lg-fill"></div></div>
          <div class="lg-thumb"></div>
          <div id="${id}-bub" class="lg-bubble">${value}</div>
          <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${esc(label)}" />
        </div>`;
    }
    function bindSlider(id, { onInput, formatVal, gaugeId }) {
      const inp = document.getElementById(id), wrap = document.getElementById(id + '-wrap'), bub = document.getElementById(id + '-bub');
      const gauge = gaugeId ? document.getElementById(gaugeId) : null;
      if (!inp || !wrap) return;
      const sync = v => {
        const min = +inp.min, max = +inp.max;
        wrap.style.setProperty('--p', String(clamp((v - min) / (max - min), 0, 1)));
        if (bub) bub.textContent = formatVal ? formatVal(v) : String(v);
      };
      const start = () => { isDraggingSlider = true; wrap.classList.add('is-dragging'); if (gauge) gauge.dataset.dragging = 'true'; };
      const end = () => { isDraggingSlider = false; wrap.classList.remove('is-dragging'); if (gauge) delete gauge.dataset.dragging; };
      inp.addEventListener('pointerdown', start);
      inp.addEventListener('pointerup', end);
      inp.addEventListener('pointercancel', end);
      inp.addEventListener('blur', end);
      inp.addEventListener('input', () => { const v = parseFloat(inp.value); sync(v); onInput(v); });
      sync(parseFloat(inp.value));
    }
    function syncSuperUltraSlider(input) {
      const wrap = input?.closest('.lg-sl-wrap');
      if (!wrap) return;
      const min = Number(input.min === '' ? 0 : input.min);
      const max = Number(input.max === '' ? 100 : input.max);
      const val = Number(input.value);
      const ratio = max > min ? Math.max(0, Math.min(1, (val - min) / (max - min))) : 0;
      const pct = ratio * 100;
      const liq = pct <= 10 ? (pct / 10) * 50 : pct <= 80 ? 50 : 50 + ((pct - 80) / 20) * 50;
      wrap.style.setProperty('--lg-sl-complete', pct.toFixed(2));
      wrap.style.setProperty('--lg-sl-liquid', liq.toFixed(2));
      wrap.style.setProperty('--lg-sl-x', `${ratio * Math.max(0, wrap.clientWidth - 44)}px`);
    }

    let superUltraSliderResizeBound = false;
    function enhanceSuperUltraSliders(scope = document) {
      const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!state?.settings?.reduceMotion;
      scope.querySelectorAll('input[type="range"]').forEach(input => {
        if (input.dataset.lgSlReady === '1') {
          syncSuperUltraSlider(input);
          return;
        }
        input.dataset.lgSlReady = '1';
        const wrap = document.createElement('div');
        wrap.className = 'lg-sl-wrap';
        wrap.innerHTML =
          '<div class="lg-sl-knockout" aria-hidden="true">' +
            '<div class="lg-sl-fill"></div>' +
            '<div class="lg-sl-mask-pos"><div class="lg-sl-mask"></div></div>' +
          '</div>' +
          '<div class="lg-sl-thumb" aria-hidden="true">' +
            '<div class="lg-sl-thumb-body">' +
              '<div class="lg-sl-liquid-wrap">' +
                '<div class="lg-sl-liquids lg-sl-liquids--track"><div class="lg-sl-liquid-shadow"></div><div class="lg-sl-liquid-track"></div></div>' +
                '<div class="lg-sl-liquids lg-sl-liquids--fill"><div class="lg-sl-liquid-shadow"></div><div class="lg-sl-liquid-track"></div></div>' +
              '</div>' +
              '<div class="lg-sl-cover"></div>' +
              '<div class="lg-sl-shadow"></div>' +
            '</div>' +
          '</div>';
        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(input);

        let lastX = null, deltaRaf = 0, lastEdge = '';
        const resetState = () => {
          wrap.dataset.active = 'false';
          wrap.style.setProperty('--lg-sl-delta', '0');
          lastX = null;
          document.removeEventListener('pointermove', onMove);
          document.removeEventListener('pointerup', resetState);
          document.removeEventListener('pointercancel', resetState);
        };
        const onMove = event => {
          if (reduce()) return;
          const dx = lastX === null ? 0 : Math.abs(event.clientX - lastX);
          lastX = event.clientX;
          if (deltaRaf) return;
          deltaRaf = requestAnimationFrame(() => {
            deltaRaf = 0;
            wrap.style.setProperty('--lg-sl-delta', String(Math.min(dx, 5).toFixed(2)));
          });
        };
        input.addEventListener('pointerdown', event => {
          if (document.documentElement.dataset.fx !== 'super-ultra' || reduce()) return;
          wrap.dataset.active = 'true';
          lastX = event.clientX;
          document.addEventListener('pointermove', onMove, { passive: true });
          document.addEventListener('pointerup', resetState);
          document.addEventListener('pointercancel', resetState);
        });
        input.addEventListener('input', () => {
          syncSuperUltraSlider(input);
          if (document.documentElement.dataset.fx !== 'super-ultra' || reduce()) return;
          const min = Number(input.min === '' ? 0 : input.min);
          const max = Number(input.max === '' ? 100 : input.max);
          const val = Number(input.value);
          const edge = val >= max ? 'max' : val <= min ? 'min' : '';
          if (edge && edge !== lastEdge) {
            const edgeEl = edge === 'max' ? wrap.nextElementSibling : wrap.previousElementSibling;
            if (edgeEl) {
              edgeEl.classList.remove('lg-sl-bounce-edge');
              void edgeEl.offsetWidth;
              edgeEl.classList.add('lg-sl-bounce-edge');
            }
          }
          lastEdge = edge;
        });
        input.addEventListener('change', () => syncSuperUltraSlider(input));
        window.addEventListener('blur', resetState);
        syncSuperUltraSlider(input);
      });
      if (!superUltraSliderResizeBound) {
        superUltraSliderResizeBound = true;
        window.addEventListener('resize', () => document.querySelectorAll('input[type="range"][data-lg-sl-ready="1"]').forEach(syncSuperUltraSlider));
      }
    }

    function setSliderVal(id, v, formatVal) {
      const inp = document.getElementById(id), wrap = document.getElementById(id + '-wrap'), bub = document.getElementById(id + '-bub');
      if (!inp || !wrap) return;
      inp.value = String(v);
      wrap.style.setProperty('--p', String(clamp((v - +inp.min) / (+inp.max - +inp.min), 0, 1)));
      if (bub) bub.textContent = formatVal ? formatVal(v) : String(v);
      syncSuperUltraSlider(inp);
    }

    /* =====================================================================
       F. APPEARANCE, ELASTIC DOCK & SMOOTH ENTER/EXIT TAB SWITCHER
    ===================================================================== */
    function spawnBgBubbles() {
      if (state.settings.fxLevel === 'ultra-lite') return;
      const bg = document.getElementById('ambient-bg');
      for (let i = 0; i < 10; i++) {
        const b = document.createElement('div');
        b.className = 'bg-bubble';
        const sz = 6 + Math.random() * 14;
        b.style.width = b.style.height = sz + 'px';
        b.style.left = (Math.random() * 96) + 'vw';
        b.style.animationDuration = (14 + Math.random() * 14) + 's';
        b.style.animationDelay = (-Math.random() * 20) + 's';
        bg.appendChild(b);
      }
    }
    let tiltPointerHandler = null, tiltLeaveHandler = null, tiltHandlersBound = false;
    let liquidGlassTrackObserver = null, liquidGlassPointerReady = false;
    function syncTiltHandlers() {
      if (!tiltPointerHandler) return;
             const shouldBind = state.settings.fxLevel !== 'ultra-lite' && !isSuperUltraFx();
      if (shouldBind === tiltHandlersBound) return;
      if (shouldBind) {
        document.addEventListener('pointermove', tiltPointerHandler);
        document.addEventListener('pointerleave', tiltLeaveHandler);
      } else {
        document.removeEventListener('pointermove', tiltPointerHandler);
        document.removeEventListener('pointerleave', tiltLeaveHandler);
      }
      tiltHandlersBound = shouldBind;
    }
    function applyAppearance() {
      const s = state.settings;
      if (!VALID_FX_LEVELS.includes(s.fxLevel)) s.fxLevel = 'off';
      const ultraLite = s.fxLevel === 'ultra-lite';
      const sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      const dark = s.theme === 'dark' || (s.theme === 'system' && sysDark);
             document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
       document.documentElement.setAttribute('data-palette', previewPalette || s.palette || 'sapphire');
       document.documentElement.dataset.fx = s.fxLevel;
      if (ultraLite) document.documentElement.setAttribute('data-perf', 'ultra-lite');
      else document.documentElement.removeAttribute('data-perf');
      document.documentElement.style.setProperty('--glass-clarity', String(clamp(Number(s.glassClarity ?? 0.32), 0, 1)));
             document.body.classList.toggle('reduce-motion', !!s.reduceMotion);
       syncUltraGlassVars();
       if (isSuperUltraFx()) {
         initLiquidGlassMap();
         requestAnimationFrame(() => syncLiquidGlassPills(false));
       }
       const ic = document.getElementById('btn-theme-quick');
      if (ic) {
        ic.innerHTML = dark
          ? '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>'
          : '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20.5 15.2A8.5 8.5 0 0 1 8.8 3.5 8.5 8.5 0 1 0 20.5 15.2Z"/></svg>';
      }
      if (ultraLite) document.querySelectorAll('.bg-bubble').forEach(b => b.remove());
                           UFX.apply(s, dark);
       syncTiltHandlers();
             if (!ultraLite) {
         initLiquidMetal(false);
         const activePanel = document.getElementById('view-' + (state.activeTab || 'home'));
         if (activePanel) LiquidMetal.attach(activePanel);
       }
     }
     let fxTransitionTimer = null, fxTransitionVersion = 0, activeFxViewTransition = null;
     function clearFxTransition() {
       clearTimeout(fxTransitionTimer); fxTransitionTimer = null;
       document.querySelectorAll('#ripple-layer .fx-level-transition').forEach(node => node.remove());
       if (activeFxViewTransition?.skipTransition) activeFxViewTransition.skipTransition();
       activeFxViewTransition = null;
     }
           function syncFxModeButtons(root = document) {
        root.querySelectorAll('[data-fx]').forEach(button => {
          const active = button.dataset.fx === state.settings.fxLevel;
          button.classList.toggle('btn-primary', active);
          button.classList.toggle('btn-glass', !active);
          button.setAttribute('aria-pressed', String(active));
        });
      }
      function transitionToFxLevel(nextLevel, originElOrEvent) {
        const level = VALID_FX_LEVELS.includes(nextLevel) ? nextLevel : 'full';
        const version = ++fxTransitionVersion;
        clearFxTransition();
        const layer = document.getElementById('ripple-layer');
        const event = originElOrEvent instanceof Event ? originElOrEvent : null;
        const origin = event?.currentTarget || originElOrEvent;
        let x = window.innerWidth / 2, y = window.innerHeight / 2;
        if (event && Number.isFinite(event.clientX) && event.clientX !== 0) { x = event.clientX; y = event.clientY; }
        else if (origin?.getBoundingClientRect) { const rect = origin.getBoundingClientRect(); x = rect.left + rect.width / 2; y = rect.top + rect.height / 2; }
        document.documentElement.style.setProperty('--fx-x', `${x}px`);
        document.documentElement.style.setProperty('--fx-y', `${y}px`);
        const reduced = !!state.settings.reduceMotion || UFX.calm();
        const wasInitialChoice = initialPerfChoicePending;

        // Commit the selected mode before rendering so controls and persistence never lag a frame.
        state.settings.fxLevel = level;
        initialPerfChoicePending = false;
        try { localStorage.setItem(PERF_CONFIGURED_KEY, '1'); }
        catch (error) { console.error('CUNOGPA: Không lưu được cờ cấu hình hiệu ứng:', error); showToast('Không lưu được lựa chọn cấu hình máy vào bộ nhớ trình duyệt.'); }
        try { saveNow(); }
        catch (error) { console.error('CUNOGPA: Không lưu được cấu hình hiệu ứng:', error); showToast('Không lưu được cấu hình máy. Hãy kiểm tra bộ nhớ trình duyệt.'); }
        syncFxModeButtons(document.getElementById('overlay-root'));

        if (layer) {
          const wave = document.createElement('span');
          wave.className = `fx-level-transition fx-level-transition--${level}`;
          if (reduced) wave.classList.add('fx-level-transition--ultra-lite');
          layer.appendChild(wave);
          requestAnimationFrame(() => { if (wave.isConnected) wave.classList.add('is-running'); });
          const duration = reduced ? 130 : level === 'ultra-lite' ? 210 : level === 'off' ? 310 : level === 'lite' ? 500 : 650;
          fxTransitionTimer = setTimeout(() => {
            if (version !== fxTransitionVersion) return;
            wave.remove(); fxTransitionTimer = null;
            document.documentElement.style.removeProperty('--fx-x'); document.documentElement.style.removeProperty('--fx-y');
          }, duration);
        }

        applyAppearance();
        if (wasInitialChoice) closeModal(() => {
          window.dispatchEvent(new CustomEvent('cng:open-student-profile', { detail: { onboarding: true } }));
        });
        enhanceSuperUltraSliders();
        syncUltraGlassVars(); initLiquidGlassMap(); syncLiquidGlassPills(false);
      }
     function moveDockPill(animateStretch = false) {
      const tab = state.activeTab || 'home';
      const upd = (dockId, pillId, attr) => {
        const dock = document.getElementById(dockId), pill = document.getElementById(pillId);
        const btn = dock && dock.querySelector(`[${attr}="${tab}"]`);
        if (btn && pill && dock.offsetWidth > 0) {
          const ultraLite = state.settings.fxLevel === 'ultra-lite';
          const canAnimate = animateStretch && !UFX.calm();
          if (animateStretch && !ultraLite) UFX.dock(pill, pill._x || 0, pill._w || 0, btn.offsetLeft, btn.offsetWidth);
          if (ultraLite) pill.style.transition = canAnimate ? '' : 'none';
          pill._x = btn.offsetLeft; pill._w = btn.offsetWidth;
          pill.style.width = btn.offsetWidth + 'px';
          pill.style.transform = `translate3d(${btn.offsetLeft}px, 0, 0)`;
          if (animateStretch && !state.settings.reduceMotion) {
            pill.classList.add('is-stretching');
            setTimeout(() => pill.classList.remove('is-stretching'), 320);
          }
        }
        dock && dock.querySelectorAll(`[${attr}]`).forEach(b => b.classList.toggle('is-active', b.getAttribute(attr) === tab));
      };
             upd('desktop-dock', 'desktop-pill', 'data-nav');
       upd('mobile-dock', 'mobile-pill', 'data-mnav');
       syncLiquidGlassPills(animateStretch);
     }
     function isSuperUltraFx() {
       const fx = document.documentElement.dataset.fx;
       return fx === 'super-ultra';
     }
     function initLiquidGlassMap() {
       const targets = [document.getElementById('lg-map-switcher'), document.getElementById('lg-map-toggler')]
         .filter(el => el && !el.getAttribute('href'));
       if (!targets.length) return;
       const w = 244, h = 70, bevel = 16, canvas = document.createElement('canvas');
       canvas.width = w; canvas.height = h;
       const ctx = canvas.getContext('2d');
       if (!ctx) return;
       const img = ctx.createImageData(w, h), hw = w / 2, hh = h / 2, r = hh;
       for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
         const ax = Math.abs(x - hw) - (hw - r), ay = Math.abs(y - hh);
         let dist = hh - ay, nx = 0, ny = y >= hh ? 1 : -1;
         if (ax > 0) {
           const d = Math.hypot(ax, ay);
           dist = r - d;
           nx = d > 1e-4 ? ((x >= hw ? 1 : -1) * ax) / d : 0;
           ny = d > 1e-4 ? (y - hh) / d : 0;
         }
         const t = Math.max(0, Math.min(1, (bevel - dist) / bevel)), m = t * t * (3 - 2 * t), i = (y * w + x) * 4;
         img.data[i] = Math.round(128 + nx * m * 127); img.data[i + 1] = Math.round(128 + ny * m * 127);
         img.data[i + 2] = 128; img.data[i + 3] = 255;
       }
       ctx.putImageData(img, 0, 0);
       const url = canvas.toDataURL('image/png');
       targets.forEach(el => el.setAttribute('href', url));
     }
     function syncUltraGlassVars() {
       if (!isSuperUltraFx()) return;
       const root = document.documentElement;
       const raw = Number(state?.settings?.glassClarity ?? 0.32), c = Math.max(0, Math.min(1, raw));
       const lerp = (lo, mid, hi) => c <= 0.32 ? lo + c / 0.32 * (mid - lo) : mid + (c - 0.32) / 0.68 * (hi - mid);
       const dark = root.dataset.theme === 'dark', superU = root.dataset.fx === 'super-ultra';
       const baseBlur = Math.max(0, Number.parseFloat(getComputedStyle(root).getPropertyValue('--glass-blur')) || 22);
       const setPct = (name, a, b, d) => root.style.setProperty(name, `${lerp(a, b, d).toFixed(1)}%`);
       setPct('--lg-track-pct', 4, 12, 56); setPct('--lg-pill-pct', 18, 36, 78);
       setPct('--lg-card-pct', dark ? 12 : 8, dark ? 34 : 22, dark ? 74 : 76);
       setPct('--lg-sub-pct', dark ? 4 : 6, dark ? 10 : 14, dark ? 24 : 52);
       setPct('--lg-input-pct', dark ? 6 : 14, dark ? 14 : 28, dark ? 28 : 66);
       setPct('--lg-modal-pct', 46, 62, 86);
       root.style.setProperty('--lg-blur', `${Math.max(3, Math.min(16, baseBlur * (superU ? 0.38 : 0.44))).toFixed(1)}px`);
       root.style.setProperty('--lg-card-blur', `${Math.max(4, Math.min(24, baseBlur * 0.68)).toFixed(1)}px`);
       root.style.setProperty('--lg-modal-blur', `${Math.max(10, Math.min(28, baseBlur * 0.92)).toFixed(1)}px`);
       root.style.setProperty('--lg-saturation', `${Math.round((superU ? 150 : 135) + c * 40)}%`);
       const dispS = document.getElementById('disp-switcher'), dispT = document.getElementById('disp-toggler');
       if (dispS) dispS.setAttribute('scale', superU ? '0.28' : '0.18');
       if (dispT) dispT.setAttribute('scale', superU ? '0.46' : '0.32');
     }
     function syncLiquidGlassPill(track, activeButton, { animate = true } = {}) {
       if (!track || !activeButton || !isSuperUltraFx()) return;
       let pill = track.querySelector(':scope > .lg-pill');
       if (!pill) { pill = document.createElement('span'); pill.className = 'lg-pill'; pill.setAttribute('aria-hidden', 'true'); track.prepend(pill); }
       const buttons = Array.from(track.querySelectorAll(':scope > button:not(.lg-pill):not(.dock-pill)'));
       const nextIndex = buttons.indexOf(activeButton);
       if (nextIndex < 0) return;
       const previousIndex = Number(track.dataset.lgActiveIndex ?? nextIndex);
       track.dataset.lgActiveIndex = String(nextIndex);
       track.setAttribute('c-previous', String(previousIndex));
       track.style.setProperty('--lg-pill-origin', nextIndex > previousIndex ? 'left' : nextIndex < previousIndex ? 'right' : 'center');
       const tr = track.getBoundingClientRect(), br = activeButton.getBoundingClientRect();
       if (!br.width) return;
       track.style.setProperty('--lg-pill-x', `${br.left - tr.left}px`);
       track.style.setProperty('--lg-pill-w', `${br.width}px`);
       pill.style.borderRadius = getComputedStyle(activeButton).borderRadius || '99em';
       const reduce = state.settings.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
       if (animate && Math.abs(nextIndex - previousIndex) > 0 && !reduce) {
         track.classList.remove('is-lg-stretch', 'is-lg-stretch-far'); void track.offsetWidth;
         track.classList.add(Math.abs(nextIndex - previousIndex) >= 2 ? 'is-lg-stretch-far' : 'is-lg-stretch');
         clearTimeout(track._lgTimer);
         track._lgTimer = setTimeout(() => track.classList.remove('is-lg-stretch', 'is-lg-stretch-far'), 460);
       }
     }
     function syncLiquidGlassPills(animate = false) {
       if (!isSuperUltraFx()) return;
       document.querySelectorAll('.lg-track').forEach(track => {
         const active = track.querySelector(':scope > [data-nav].is-active, :scope > [data-mnav].is-active, :scope > button.btn-seg.is-active');
         if (active) syncLiquidGlassPill(track, active, { animate });
       });
     }
     function setupLiquidGlassTracks() {
       const tracks = document.querySelectorAll('.lg-track');
       if ('ResizeObserver' in window) {
         if (!liquidGlassTrackObserver) liquidGlassTrackObserver = new ResizeObserver(() => {
           if (isSuperUltraFx()) requestAnimationFrame(() => syncLiquidGlassPills(false));
         });
         tracks.forEach(track => { if (!track.dataset.lgObserved) { liquidGlassTrackObserver.observe(track); track.dataset.lgObserved = '1'; } });
       }
       const sync = () => { if (isSuperUltraFx()) { syncUltraGlassVars(); initLiquidGlassMap(); syncLiquidGlassPills(false); } };
       if (document.fonts?.ready) document.fonts.ready.then(sync).catch(() => {});
       requestAnimationFrame(sync);
     }
     let suTabGeneration = 0;
     function clearLiquidGlassPanelMotion() {
       document.querySelectorAll('.view-panel').forEach(panel => {
         panel.classList.remove('lg-panel-enter-left', 'lg-panel-enter-right');
         panel._lgPanelTimer && clearTimeout(panel._lgPanelTimer);
       });
     }
     function animateLiquidGlassPanel(panel, direction) {
       if (!panel || !isSuperUltraFx() || state.settings.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
       const cls = direction >= 0 ? 'lg-panel-enter-right' : 'lg-panel-enter-left';
       panel.classList.remove('lg-panel-enter-left', 'lg-panel-enter-right'); void panel.offsetWidth; panel.classList.add(cls);
       panel._lgPanelTimer && clearTimeout(panel._lgPanelTimer);
       const clean = () => { panel.classList.remove(cls); panel.removeEventListener('animationend', clean); };
       panel.addEventListener('animationend', clean, { once: true });
       panel._lgPanelTimer = setTimeout(clean, 300);
     }
     function switchTab(nextTab, instant = false) {
      const prevTab = state.activeTab;
      if (!instant && prevTab === nextTab) return;
      const switchGeneration = ++suTabGeneration;
      clearTimeout(exitTimer);
             const ultraLiteMotion = !instant && state.settings.fxLevel === 'ultra-lite' && !UFX.calm();
       clearLiquidGlassPanelMotion();
       document.querySelectorAll('.view-panel').forEach(p => {
         p.classList.remove('enter-right', 'enter-left', 'exit-left', 'exit-right', 'ultra-lite-enter-from');
       });
      const goRight = TAB_ORDER.indexOf(nextTab) >= TAB_ORDER.indexOf(prevTab);
      const prevEl = document.getElementById('view-' + prevTab);
      const nextEl = document.getElementById('view-' + nextTab);
      state.activeTab = nextTab; scheduleSave();
      moveDockPill(!instant);

      const activateNext = () => {
        if (switchGeneration !== suTabGeneration) return;
        document.querySelectorAll('.view-panel').forEach(p => p.classList.remove('is-active', 'exit-left', 'exit-right'));
        nextEl.classList.add('is-active');
        if (ultraLiteMotion) {
          nextEl.classList.add('ultra-lite-enter-from');
          requestAnimationFrame(() => requestAnimationFrame(() => nextEl.classList.remove('ultra-lite-enter-from')));
        }
        if (nextTab === 'home') updateHomeDynamic();
        else if (nextTab === 'calc') updateCalcDynamic();
        else if (nextTab === 'sem') renderSemView();
        else if (nextTab === 'drl') { syncDrlControls(); updateDrlDynamic(); }
        else if (nextTab === 'goal') { renderGoalChecklist(); updateGoalDynamic(); }
        enhanceSuperUltraSliders(nextEl);
        if (!instant) animateLiquidGlassPanel(nextEl, goRight ? 1 : -1);
         if (!instant) window.scrollTo(0, 0);
        if (state.settings.fxLevel !== 'ultra-lite') LiquidMetal.attach(nextEl);
        else LiquidMetal.pause();
        UFX.enter(nextEl, instant ? 0 : goRight ? 1 : -1);
      };

      if (state.settings.fxLevel === 'super-ultra' || instant || !prevEl || !prevEl.classList.contains('is-active') || state.settings.reduceMotion) {
        activateNext();
      } else {
        prevEl.classList.add(goRight ? 'exit-left' : 'exit-right');
        UFX.sweep(goRight ? 1 : -1);
        exitTimer = setTimeout(activateNext, 185);
      }
    }

    function showToast(msg, withUndo = false) {
      const root = document.getElementById('toast-root');
      root.innerHTML = '';
      const el = document.createElement('div');
      el.className = 'glass-nav toast-pill';
      el.innerHTML = `<span>${esc(msg)}</span>${withUndo ? `<button type="button" id="btn-undo" style="color:var(--accent);font-weight:700;text-decoration:underline;">Hoàn tác</button>` : ''}`;
      root.appendChild(el);
      if (state.settings.fxLevel === 'ultra-lite' && !UFX.calm()) {
        requestAnimationFrame(() => { if (el.isConnected) el.classList.add('is-visible'); });
      } else {
        el.classList.add('is-visible');
      }
      const u = el.querySelector('#btn-undo');
      if (u) u.addEventListener('click', () => {
        if (!undoSnap) return;
        state = JSON.parse(undoSnap); undoSnap = null;
        saveNow(); syncAllViews(); showToast('Đã hoàn tác!');
      });
      clearTimeout(undoTimer);
      undoTimer = setTimeout(() => {
        if (state.settings.fxLevel === 'ultra-lite' && !UFX.calm() && el.isConnected) {
          el.classList.remove('is-visible'); el.classList.add('is-hiding');
          setTimeout(() => { el.remove(); undoSnap = null; }, 170);
                 } else if (state.settings.fxLevel === 'super-ultra' && !state.settings.reduceMotion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && el.isConnected) {
           setTimeout(() => { el.remove(); undoSnap = null; }, 220);
        } else {
          el.remove(); undoSnap = null;
        }
      }, 5200);
    }
    const saveUndo = msg => { undoSnap = JSON.stringify(state); showToast(msg, true); };

    /* =====================================================================
       G. BUILD TAB 1 — HOME (WITH 3D PARALLAX HERO STACK)
    ===================================================================== */
    function buildHomeView() {
      document.getElementById('view-home').innerHTML = `
        <div class="stack-lg">
          <div class="grid-12 perspective-stage" style="align-items:center;padding-top:10px;">
            <div class="col-7 stack-md">
              <div class="cng-hero-badges">
                <div class="hero-eyebrow"><span aria-hidden="true"></span><span>TRƯỜNG ĐẠI HỌC KINH TẾ - KỸ THUẬT CÔNG NGHIỆP · UNETI</span></div>
                <div class="cng-stu-slot" id="cngStudentBadgeSlot"></div>
              </div>
              <h1 class="hero-title hero-title-redesign"><span class="hero-title-main">CHĂM CHÚT GPA</span><span class="hero-title-script"><span>&amp; </span><span class="hero-script-mark">săn học bổng<svg class="hero-underline" viewBox="0 0 320 16" preserveAspectRatio="none" aria-hidden="true"><path d="M7 11 C82 12, 112 4, 160 5 S244 11, 313 5"/></svg></span></span></h1>
              <p class="muted hero-description" style="font-size:16px;line-height:1.6;max-width:530px;">
                Công cụ hỗ trợ tính điểm và dự phóng học bổng dành riêng cho sinh viên UNETI. Tích hợp thang 9 bậc QĐ 832, Phiếu ĐRL QĐ 848/2023 và xét Học bổng KKHT QĐ 863/2025.
              </p>
              <div class="row-wrap" style="padding-top:4px;">
                <span class="lm-stage" style="--h:54px;--fs:17px;"><span class="lm-plate" aria-hidden="true"></span><button type="button" data-action="semester-entry" class="lm-btn hero-start-btn"><span class="lbl">Nhập điểm của bạn </span><span class="hero-action-arrow" aria-hidden="true">→</span></button></span>
                <button type="button" id="btn-home-sample" class="btn btn-glass btn-lg">Tải lại 6 môn mẫu</button>
              </div>
            </div>
            <div class="col-5 hero-3d-stack">
              <div class="glass-card hero-3d-card float-a" style="padding:16px 20px;margin-left:22px;">
                <div class="between pop-z-2">
                  <div>
                    <div class="soft" style="font-size:11px;font-weight:600;text-transform:uppercase;">Cuối kỳ cần</div>
                    <div id="h-need-val" class="tight tabular" style="font-size:24px;font-weight:800;">≥ 6,7</div>
                    <div id="h-need-sub" class="soft" style="font-size:11px;">ĐQT tham chiếu 7,5</div>
                  </div>
                  <div id="h-need-badge" style="width:42px;height:42px;border-radius:14px;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:16px;background:linear-gradient(135deg,#0071E3,#22B8CF);box-shadow:0 8px 18px -6px rgba(0,113,227,0.55);">B</div>
                </div>
              </div>
              <div class="glass-card hero-3d-card float-b" style="padding:20px;margin-right:16px;">
                <div class="between">
                  <div class="pop-z-2">
                    <div class="row" style="gap:6px;"><span class="soft" style="font-size:11px;font-weight:600;text-transform:uppercase;">GPA học kỳ</span><span id="h-sample-tag" class="badge b-muted" style="font-size:10px;padding:1px 7px;">6 môn mẫu</span></div>
                    <div id="h-gpa" class="tight tabular" style="font-size:38px;font-weight:800;color:var(--accent);line-height:1.1;margin-top:4px;">3,58</div>
                    <div id="h-sub" class="muted" style="font-size:12px;margin-top:3px;">15 TC tính GPA · +1 GDTC</div>
                  </div>
                  <div class="pop-z-1">${waveGaugeMarkup('home-wave-gauge', 92)}</div>
                </div>
              </div>
              <div class="glass-card hero-3d-card float-c hero-target-card" style="padding:16px 18px;margin-left:18px;">
                <div class="stack-xs pop-z-2">
                  <div class="between">
                    <span class="soft" style="font-size:11px;font-weight:600;text-transform:uppercase;">Mục tiêu môn học</span>
                    <span id="h-target-badge" class="badge b-accent">B ≥ 7,0</span>
                  </div>
                  <div class="between" style="gap:8px;">
                    <div class="row" style="gap:6px;">
                      <button type="button" id="h-target-minus" class="btn btn-glass btn-sm" style="width:30px;height:30px;padding:0;font-size:16px;" aria-label="Giảm mục tiêu 0,1">−</button>
                      <input id="h-target-input" type="text" inputmode="decimal" class="target-inline-input" value="7,0" aria-label="Mục tiêu điểm môn học" />
                      <button type="button" id="h-target-plus" class="btn btn-glass btn-sm" style="width:30px;height:30px;padding:0;font-size:16px;" aria-label="Tăng mục tiêu 0,1">+</button>
                    </div>
                    <span class="soft" style="font-size:11px;">/ 10,0</span>
                  </div>
                  <div id="h-target-pills" class="row-wrap" style="gap:4px;">
                    ${[['A',8.5],['B+',7.8],['B',7.0],['C+',6.3],['C',5.5],['D',4.0]].map(([lt,v])=>`<button type="button" data-h-target="${v}" class="mini-grade-pill">${lt}</button>`).join('')}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="stack-sm">
            <div class="between">
              <div>
                <h2 id="h-greeting" class="tight" style="font-size:22px;font-weight:700;">Chào mừng bạn đến với CUNOGPA</h2>
                <p id="h-sem-cap" class="muted" style="font-size:13px;">Tóm tắt nhanh học kỳ hiện tại</p>
              </div>
              <button type="button" data-go="sem" style="font-size:13px;font-weight:600;color:var(--accent);">Quản lý học kỳ →</button>
            </div>
            <div class="grid-kpis-5">
              <div class="glass-card tilt-card" style="padding:16px;"><div class="soft" style="font-size:11.5px;">GPA học kỳ</div><div id="hk-gpa" class="tight tabular" style="font-size:28px;font-weight:800;color:var(--accent);margin-top:4px;">—</div><div id="hk-rank" class="soft" style="font-size:11px;">Chưa có</div></div>
              <div class="glass-card tilt-card" style="padding:16px;"><div class="soft" style="font-size:11.5px;">CPA tích lũy</div><div id="hk-cpa" class="tight tabular" style="font-size:28px;font-weight:800;margin-top:4px;">—</div><div id="hk-cr" class="soft" style="font-size:11px;">0 TC GPA</div></div>
              <div class="glass-card tilt-card" style="padding:16px;"><div class="soft" style="font-size:11.5px;">ĐRL dự kiến</div><div id="hk-drl" class="tight tabular" style="font-size:28px;font-weight:800;margin-top:4px;">84đ</div><div id="hk-drl-lbl" class="soft" style="font-size:11px;">Tốt</div></div>
              <div class="glass-card tilt-card" style="padding:16px;"><div class="soft" style="font-size:11.5px;">Học bổng KKHT</div><div id="hk-hb" class="tight tabular" style="font-size:24px;font-weight:800;margin-top:6px;">0đ</div><div id="hk-hb-lbl" class="soft" style="font-size:11px;">Chưa đạt</div></div>
              <div class="glass-card tilt-card" style="padding:16px;"><div class="soft" style="font-size:11.5px;">Cảnh báo học vụ</div><div id="hk-warn" class="tight" style="font-size:20px;font-weight:800;margin-top:8px;color:var(--ok);">An toàn</div><div id="hk-warn-sub" class="soft" style="font-size:11px;">TT08/2021</div></div>
            </div>
          </div>
        </div>`;
      document.getElementById('btn-home-sample').addEventListener('click', () => requestSampleDataLoad(false));
      // Bind editable target controls inside Hero 3D card (stopPropagation prevents jitter/tilt)
      const hIn = document.getElementById('h-target-input');
      const stop = e => e.stopPropagation();
      ['pointerdown','mousedown','click','touchstart'].forEach(ev => {
        document.querySelector('.hero-target-card')?.addEventListener(ev, stop);
      });
      hIn.addEventListener('input', e => {
        e.stopPropagation();
        const raw = e.target.value.trim();
        if (raw === '' || raw === ',' || raw === '.') return;
        const n = parseNum(raw);
        if (Number.isFinite(n)) {
          state.subjectTarget = clamp(round1(n), 0, 10);
          scheduleSave();
          syncTargetUI('hero');
        }
      });
      hIn.addEventListener('blur', () => {
        hIn.value = fmt(state.subjectTarget, 1);
        syncTargetUI('hero');
      });
      document.getElementById('h-target-minus').addEventListener('click', e => {
        e.stopPropagation();
        state.subjectTarget = clamp(round1(state.subjectTarget - 0.1), 0, 10);
        scheduleSave(); syncTargetUI('btn');
      });
      document.getElementById('h-target-plus').addEventListener('click', e => {
        e.stopPropagation();
        state.subjectTarget = clamp(round1(state.subjectTarget + 0.1), 0, 10);
        scheduleSave(); syncTargetUI('btn');
      });
      document.getElementById('h-target-pills').addEventListener('click', e => {
        const b = e.target.closest('[data-h-target]'); if (!b) return;
        e.stopPropagation();
        state.subjectTarget = Number(b.dataset.hTarget);
        scheduleSave(); syncTargetUI('btn');
      });
    }

    function targetMeta(val) {
      const v = clamp(round1(Number(val) || 0), 0, 10);
      const exact = UNETI_SCALE.find(g => Math.abs(g.min - v) < 0.05);
      const matched = scoreToGrade(v);
      const badgeTxt = exact ? `${exact.letter} ≥ ${fmt(exact.min, 1)}` : `Tùy chỉnh · ${matched.letter} (${fmt(v, 1)})`;
      return { val: v, letter: matched.letter, color: matched.color, badgeTxt };
    }
    function calcNeededCk(target, qt, wQt = 40) {
      const wCk = 100 - wQt;
      if (wCk <= 0) return null;
      return ((target - 0.05) * 100 - qt * wQt) / wCk;
    }
    function syncTargetUI(source = 'all') {
      const meta = targetMeta(state.subjectTarget);
      const hIn = document.getElementById('h-target-input');
      if (hIn && source !== 'hero' && document.activeElement !== hIn) hIn.value = fmt(meta.val, 1);
      const cIn = document.getElementById('c-target-input');
      if (cIn && source !== 'calc' && document.activeElement !== cIn) cIn.value = fmt(meta.val, 1);
      const hBadge = document.getElementById('h-target-badge');
      if (hBadge) { hBadge.textContent = meta.badgeTxt; hBadge.style.color = meta.color; }
      const cBadge = document.getElementById('c-target-badge');
      if (cBadge) { cBadge.textContent = meta.badgeTxt; cBadge.style.color = meta.color; }
      document.querySelectorAll('[data-h-target], [data-c-target]').forEach(b => {
        const bv = Number(b.dataset.hTarget ?? b.dataset.cTarget);
        b.classList.toggle('is-active', Math.abs(bv - meta.val) < 0.05);
      });
      updateHeroNeed();
      queueUpdate('calc');
    }
    function updateHeroNeed() {
      const needEl = document.getElementById('h-need-val');
      const subEl = document.getElementById('h-need-sub');
      const bEl = document.getElementById('h-need-badge');
      if (!needEl) return;
      const d = state.draft, r = computeDraft(d);
      const hasDraft = (d.name || '').trim() !== '' && d.type === 'lt' && r.qt !== null;
      const qtRef = hasDraft ? r.qt : 7.5;
      const wQt = hasDraft ? clamp(Number(d.wQt ?? 40), 0, 100) : 40;
      const meta = targetMeta(state.subjectTarget);
      const need = calcNeededCk(meta.val, qtRef, wQt);
      if (need === null || need > 10) {
        needEl.textContent = 'Không thể';
        needEl.style.color = 'var(--bad)';
      } else if (need <= 0) {
        needEl.textContent = 'Đã đạt';
        needEl.style.color = 'var(--ok)';
      } else {
        needEl.textContent = `≥ ${fmt(need, 1)}`;
        needEl.style.color = 'var(--ink)';
      }
      if (subEl) subEl.textContent = hasDraft ? `Theo ĐQT ${fmt(qtRef, 1)} (${wQt}/${100-wQt})` : `ĐQT tham chiếu ${fmt(qtRef, 1)}`;
      if (bEl) { bEl.textContent = meta.letter; bEl.style.background = `linear-gradient(135deg, ${meta.color}, var(--accent-2))`; }
    }
    function updateHomeDynamic() {
      const sem = getSem(), st = computeSemStats(sem), drl = computeDrl(sem.drl, sem), hb = computeScholarship(sem);
      const has = st.count > 0;
      const studentName = readStudentProfile()?.name;
      document.getElementById('h-greeting').textContent = `Chào mừng bạn đến với CUNOGPA, ${studentName || state.settings.nickname || 'bạn'}`;
      const shownSemName = displaySemesterName(sem);
      document.getElementById('h-sem-cap').textContent = `Bảng theo dõi GPA, ĐRL & KKHT · ${shownSemName}`;
      const pill = document.getElementById('top-sem-pill');
      pill.style.display = 'inline-flex'; pill.textContent = shownSemName;

      document.getElementById('h-sample-tag').textContent = has ? `${st.count} môn` : 'Trống';
      document.getElementById('h-gpa').textContent = has ? fmt(st.gpa4, 2) : '—';
      document.getElementById('h-sub').textContent = has ? `${st.gpaCr} TC tính GPA${st.nonGpaCr ? ` · +${st.nonGpaCr} điều kiện` : ''}` : 'Chưa có môn học';
      setWaveGauge('home-wave-gauge', has ? (st.gpa4 / 4) * 100 : 0, has ? st.rank.color : 'var(--accent)', has ? fmt(st.gpa4, 2) : '—', 'Hệ 4');
      updateHeroNeed();

      document.getElementById('hk-gpa').textContent = st.gpaCr ? fmt(st.gpa4, 2) : '—';
      document.getElementById('hk-rank').textContent = st.rank.label;
      document.getElementById('hk-cpa').textContent = st.gpaCr ? fmt(st.gpa4, 2) : '—';
      document.getElementById('hk-cr').textContent = `${st.gpaCr} TC GPA${st.nonGpaCr ? ` (+${st.nonGpaCr} ĐK)` : ''}`;
      document.getElementById('hk-drl').textContent = `${drl.score}đ`;
      document.getElementById('hk-drl-lbl').textContent = drl.label;
      document.getElementById('hk-hb').textContent = hb.allOk ? fmtVND(hb.amt863) : '0đ';
      document.getElementById('hk-hb-lbl').textContent = hb.allOk ? hb.level : 'Chưa đạt';
      const wEl = document.getElementById('hk-warn');
      wEl.textContent = st.warnings.length ? `${st.warnings.length} cảnh báo` : 'An toàn';
      wEl.style.color = st.warnings.length ? 'var(--bad)' : 'var(--ok)';
    }

    /* =====================================================================
       H. BUILD TAB 2 — CALCULATOR (ZERO RE-RENDER + FAST ENTRY)
    ===================================================================== */
         let calcSelectedCourse = null;
     let calcCatalogCourses = [];
     let calcCatalogKey = '';
     let openCalcCoursePicker = null;
     function buildCalcView() {

      document.getElementById('view-calc').innerHTML = `
        <div class="stack-md">
          <div class="between" style="flex-wrap:wrap;">
            <div>
              <h1 class="tight" style="font-size:30px;font-weight:800;">Tính điểm học phần</h1>
              <p class="muted" style="font-size:13.5px;">Nhập nhanh: gõ <strong>89</strong> → tự đổi <strong>8,9</strong> &amp; nhảy ô tiếp theo.</p>
              <button type="button" id="btn-open-guide-mobile" class="calc-mobile-guide btn btn-soft btn-sm">Cách tính</button>
            </div>
            <div class="glass-nav row lg-track" style="padding:3px;">
              <button type="button" data-ctype="lt" class="btn-seg is-active">LT / Tích hợp</button>
              <button type="button" data-ctype="th" class="btn-seg">Thực hành</button>
              <button type="button" data-ctype="pf" class="btn-seg">Đạt / K.Đạt</button>
            </div>
          </div>

          <div class="grid-12 perspective-stage">
            <div class="col-7 glass-card stack-md" style="padding:22px;">
              <div style="display:grid;grid-template-columns:2fr 1fr;gap:10px;">
                                 <div><label class="field-label" for="c-name">Tên môn học</label><div class="calc-course-control"><input id="c-name" class="in" data-course-name-input="calc" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="major-course-popover" placeholder="Chọn đúng môn trong CTĐT…" autocomplete="off" /><span class="calc-course-actions"><button type="button" id="c-name-clear" aria-label="Xóa tên môn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg></button><button type="button" id="c-name-toggle" aria-label="Mở danh sách môn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></span></div><p id="c-name-error" class="strict-course-error" aria-live="polite"></p></div>
                 <div><label class="field-label" for="c-credits">Số tín chỉ (1–15)</label><div id="c-tc-stepper" class="course-credit-stepper"><button type="button" id="c-tc-minus" aria-label="Giảm tín chỉ">−</button><input id="c-credits" type="number" min="1" max="15" step="1" class="in tabular" value="3" aria-label="Số tín chỉ" /><button type="button" id="c-tc-plus" aria-label="Tăng tín chỉ">+</button><button type="button" id="c-tc-reset" class="course-tc-reset" aria-label="Khôi phục tín chỉ mặc định">↺</button></div></div>

              </div>
              <div class="row-wrap" style="font-size:12.5px;">
                <label class="row" style="gap:6px;cursor:pointer;color:var(--bad);"><input id="c-banned" type="checkbox" class="chk"/>Cấm thi / Vắng thi (F)</label>
                <label class="row" style="gap:6px;cursor:pointer;"><input id="c-retake" type="checkbox" class="chk"/>Học lại / Cải thiện (loại HB)</label>
              </div>

              <div id="c-pf-box" class="glass-sub between hidden" style="padding:14px 16px;">
                <span style="font-size:13.5px;font-weight:600;">Kết quả môn điều kiện (GDTC / GDQP)</span>
                <div class="row" style="gap:6px;">
                  <button type="button" id="btn-pf-pass" class="btn btn-sm btn-primary">Đạt</button>
                  <button type="button" id="btn-pf-fail" class="btn btn-sm btn-glass">Không đạt</button>
                </div>
              </div>

              <div id="c-qt-box" class="glass-sub stack-sm" style="padding:16px;">
                <div class="between" style="flex-wrap:wrap;">
                  <div class="row" style="gap:8px;">
                    <label class="field-label" for="c-cc" style="margin:0;">Chuyên cần (CC)</label>
                    <input id="c-cc" data-fast="1" class="in in-sm tabular" style="width:66px;text-align:center;font-weight:700;" value="10" />
                  </div>
                  <select id="c-cc-deduct" class="in in-sm" style="width:auto;" aria-label="Quy tắc chuyên cần UNETI">
                    <option value="10">Đi đủ → 10</option>
                    <option value="8">Nghỉ &lt;10% → 8</option>
                    <option value="6">Nghỉ 10–&lt;20% → 6</option>
                    <option value="4">Nghỉ 20–&lt;35% → 4</option>
                    <option value="2">Nghỉ 35–&lt;50% → 2</option>
                    <option value="0">Nghỉ ≥50% → 0 (Cấm thi)</option>
                  </select>
                </div>
                <div class="score-entry-groups">
                  <div class="score-entry-group stack-xs">
                    <strong class="soft" style="font-size:11.5px;">Thường xuyên (HS 1)</strong>
                    <div class="score-entry-grid">
                      ${[1,2,3,4].map(i => `<div><label class="field-label" for="c-tx${i}">TX ${i} (HS 1)</label><input id="c-tx${i}" data-fast="1" class="in in-sm tabular" placeholder="—" /></div>`).join('')}
                    </div>
                  </div>
                  <div class="score-entry-group stack-xs">
                    <strong class="soft" style="font-size:11.5px;">Định kỳ (HS 2)</strong>
                    <div class="score-entry-grid">
                      ${[1,2,3,4].map(i => `<div><label class="field-label" for="c-dk${i}">ĐK ${i} (HS 2)</label><input id="c-dk${i}" data-fast="1" class="in in-sm tabular" placeholder="—" /></div>`).join('')}
                    </div>
                  </div>
                </div>
                <div class="acc-item" id="acc-weights">
                  <button type="button" class="acc-head" data-acc="acc-weights"><span>Tùy chỉnh tỷ trọng ĐQT / CK (mặc định 40% / 60%)</span><span class="acc-chev">▼</span></button>
                  <div class="acc-body"><div class="acc-inner" style="padding:0 14px 12px;display:flex;gap:10px;align-items:center;">
                    <label class="soft" style="font-size:12px;">% ĐQT:</label><input id="c-wqt" type="number" min="0" max="100" class="in in-sm tabular" style="width:74px;" value="40" />
                    <label class="soft" style="font-size:12px;">HS ĐK:</label><input id="c-dkw" type="number" min="1" max="5" class="in in-sm tabular" style="width:64px;" value="2" />
                  </div></div>
                </div>
              </div>

              <div id="c-ck-box" class="glass-sub stack-xs" style="padding:16px;">
                <div class="between">
                  <div><strong style="font-size:13.5px;">Thử điểm cuối kỳ (<span id="c-ck-pct">60</span>%)</strong><div class="soft" style="font-size:11.5px;">Dự phóng điểm môn — tác động GPA</div></div>
                  <span id="c-ck-out" class="badge b-accent tabular" style="font-size:13px;">8,5</span>
                </div>
                ${sliderMarkup('c-ck-slider', { min: 0, max: 10, step: 0.1, value: 8.5, label: 'Thử điểm cuối kỳ' })}
              </div>
            </div>

            <div class="col-5 sticky-col stack-md">
              <div class="glass-card tilt-card stack-md" style="padding:22px;">
                <div class="between">
                  ${waveGaugeMarkup('calc-gauge', 124)}
                  <div style="text-align:right;">
                    <div class="soft" style="font-size:11.5px;text-transform:uppercase;">Kết quả môn</div>
                    <div id="calc-letter" class="tight" style="font-size:44px;font-weight:800;line-height:1.05;">A</div>
                    <div id="calc-label" class="muted" style="font-size:12.5px;font-weight:600;">Giỏi</div>
                  </div>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:center;">
                  <div class="glass-sub" style="padding:10px;"><div class="soft" style="font-size:11px;">ĐQT hiện tại</div><div id="calc-qt" class="tabular" style="font-size:20px;font-weight:800;">—</div></div>
                  <div class="glass-sub" style="padding:10px;"><div class="soft" style="font-size:11px;">GPA kỳ sau khi thêm</div><div id="calc-delta" class="tabular" style="font-size:18px;font-weight:800;color:var(--accent);">—</div></div>
                </div>
                <div class="row" style="gap:8px;">
                  <button type="button" id="btn-calc-reset" class="btn btn-glass">Đặt lại</button>
                  <span class="lm-stage" style="--h:46px;--fs:14.5px;flex:1;min-width:0;"><span class="lm-plate" aria-hidden="true"></span><button type="button" id="btn-calc-save" class="lm-btn"><svg class="ico" viewBox="0 0 115 115" aria-hidden="true"><g stroke="currentColor" stroke-width="17" stroke-linecap="round"><path d="M57.5 8.5 V106.5"/><path d="M8.5 57.5 H106.5"/></g></svg><span class="lbl">Thêm vào học kỳ</span></button></span>
                </div>
              </div>

              <div id="c-min-card" class="glass-card stack-sm" style="padding:18px;">
                <div class="between" style="flex-wrap:wrap;gap:6px;">
                  <strong style="font-size:13.5px;">Mục tiêu &amp; Điểm CK tối thiểu</strong>
                  <div class="row" style="gap:6px;">
                    <input id="c-target-input" type="text" inputmode="decimal" class="target-inline-input" style="width:58px;font-size:13.5px;padding:3px 6px;" value="7,0" aria-label="Mục tiêu điểm môn học" />
                    <span id="c-target-badge" class="badge b-accent" style="font-size:10.5px;">B ≥ 7,0</span>
                  </div>
                </div>
                <div class="row-wrap" id="c-target-pills" style="gap:4px;">
                  ${[['A',8.5],['B+',7.8],['B',7.0],['C+',6.3],['C',5.5],['D',4.0]].map(([lt,v])=>`<button type="button" data-c-target="${v}" class="mini-grade-pill">${lt}</button>`).join('')}
                </div>
                <div class="min-grid">
                  ${MIN_TARGETS.map(lt => `<button type="button" data-min-lt="${lt}" id="min-${lt.replace('+','p')}" class="min-pill"><strong>${lt}</strong><span class="min-v tabular" style="font-weight:600;">—</span></button>`).join('')}
                </div>
              </div>
            </div>
          </div>
        </div>`;

      document.getElementById('btn-open-guide-mobile').addEventListener('click', openGuideModal);
             document.querySelectorAll('[data-ctype]').forEach(b => b.addEventListener('click', () => {
         state.draft.type = b.dataset.ctype; scheduleSave(); queueUpdate('calc');
         syncLiquidGlassPill(b.closest('.lg-track'), b, { animate:true });
       }));
             const calcName = document.getElementById('c-name');
       const calcCredit = document.getElementById('c-credits');
       calcCredit.addEventListener('input', e => { e.stopPropagation(); const n = Number(e.target.value); if (Number.isInteger(n) && n >= 1 && n <= 15) { state.draft.credits = n; const c = getSem().courses.find(item => item.id === state.draft.editingId); if (c) { c.credits = n; updateHomeDynamic(); updateDrlDynamic(); updateGoalDynamic(); renderSemView(); } scheduleSave(); queueUpdate('calc'); } });
       calcCredit.addEventListener('click', e => e.stopPropagation());
               const calcTcStep = (delta, reset = false) => {
          const c = getSem().courses.find(item => item.id === state.draft.editingId);
          const defaultTc = c?.defaultTc ?? state.draft.defaultTc ?? 1;
          const value = reset ? clamp(Number(defaultTc) || 1, 1, 15) : clamp((Number(state.draft.credits) || 1) + delta, 1, 15);
          state.draft.credits = value;
          if (c) { c.credits = value; saveNow(); }
          calcCredit.value = String(value);
          scheduleSave();
          queueUpdate('calc');
        };
       document.getElementById('c-tc-minus').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); calcTcStep(-1); });
       document.getElementById('c-tc-plus').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); calcTcStep(1); });
       document.getElementById('c-tc-reset').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); calcTcStep(0,true); });
       bindCalcMajorCombobox(calcName);

      document.getElementById('c-banned').addEventListener('change', e => { state.draft.banned = e.target.checked; scheduleSave(); queueUpdate('calc'); });
      document.getElementById('c-retake').addEventListener('change', e => { state.draft.isRetake = e.target.checked; scheduleSave(); });
      document.getElementById('btn-pf-pass').addEventListener('click', () => { state.draft.passCond = true; scheduleSave(); queueUpdate('calc'); });
      document.getElementById('btn-pf-fail').addEventListener('click', () => { state.draft.passCond = false; scheduleSave(); queueUpdate('calc'); });
      document.getElementById('c-cc-deduct').addEventListener('change', e => {
        const v = e.target.value; state.draft.cc = v; document.getElementById('c-cc').value = v;
        if (v === '0') { state.draft.banned = true; document.getElementById('c-banned').checked = true; }
        scheduleSave(); queueUpdate('calc');
      });
      document.getElementById('c-wqt').addEventListener('input', e => { state.draft.wQt = clamp(+e.target.value || 40, 0, 100); scheduleSave(); queueUpdate('calc'); });
      document.getElementById('c-dkw').addEventListener('input', e => { state.draft.dkWeight = clamp(+e.target.value || 2, 1, 5); scheduleSave(); queueUpdate('calc'); });
                document.getElementById('btn-calc-reset').addEventListener('click', () => { state.draft = defaultDraft(); calcSelectedCourse = null; saveNow(); syncCalcInputs(); updateCalcDynamic(); showToast('Đã đặt lại biểu mẫu.'); });
      document.getElementById('btn-calc-save').addEventListener('click', saveDraftCourse);

      // Min-score click-to-jump slider
      document.getElementById('c-min-card').addEventListener('click', e => {
        const tp = e.target.closest('[data-c-target]');
        if (tp) { state.subjectTarget = Number(tp.dataset.cTarget); scheduleSave(); syncTargetUI('btn'); return; }
        const b = e.target.closest('[data-min-lt]'); if (!b || b.classList.contains('is-impossible')) return;
        const val = parseFloat(b.dataset.needVal); if (!Number.isFinite(val)) return;
        state.draft.simCk = clamp(round1(Math.max(0, val)), 0, 10); state.draft.banned = false;
        document.getElementById('c-banned').checked = false;
        setSliderVal('c-ck-slider', state.draft.simCk, v => fmt(v, 1));
        scheduleSave(); updateCalcDynamic();
      });
      const cTargetIn = document.getElementById('c-target-input');
      cTargetIn.addEventListener('input', e => {
        const raw = e.target.value.trim();
        if (raw === '' || raw === ',' || raw === '.') return;
        const n = parseNum(raw);
        if (Number.isFinite(n)) {
          state.subjectTarget = clamp(round1(n), 0, 10);
          scheduleSave(); syncTargetUI('calc');
        }
      });
      cTargetIn.addEventListener('blur', () => { cTargetIn.value = fmt(state.subjectTarget, 1); syncTargetUI('calc'); });

      // Fast-entry listeners: 2-digit scores (20–99) auto-format (89 -> 8,9) & jump to next field
      const fastMap = [
        ['c-cc', ['cc']],
        ...[1,2,3,4].map(i => [`c-tx${i}`, ['tx', i - 1]]),
        ...[1,2,3,4].map(i => [`c-dk${i}`, ['dk', i - 1]]),
      ];
      const fastEls = fastMap.map(([id]) => document.getElementById(id));
      let pastingFast = false;
      fastMap.forEach(([id, m], idx) => {
        const el = fastEls[idx];
        if (!el) return;
        el.addEventListener('paste', () => { pastingFast = true; });
        el.addEventListener('keydown', e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            fastEls[idx + 1]?.focus();
          }
        });
        el.addEventListener('input', e => {
          let v = el.value;
          let auto = false;
          const isPaste = pastingFast || (e && e.inputType === 'insertFromPaste');
          pastingFast = false;
          if (!isPaste && /^\d{2}$/.test(v)) {
            const num = parseInt(v, 10);
            if (num >= 20 && num <= 99) {
              v = v[0] + ',' + v[1];
              el.value = v;
              auto = true;
            }
          }
          if (m.length === 1) state.draft[m[0]] = v;
          else state.draft[m[0]][m[1]] = v;
          scheduleSave(); queueUpdate('calc');
          if (auto) fastEls[idx + 1]?.focus();
        });
      });

      bindSlider('c-ck-slider', {
        gaugeId: 'calc-gauge', formatVal: v => fmt(v, 1),
        onInput: v => { state.draft.simCk = v; state.draft.banned = false; document.getElementById('c-banned').checked = false; scheduleSave(); queueUpdate('calc'); },
      });
      syncCalcInputs(); updateCalcDynamic();
    }
         function bindCalcMajorCombobox(input) {
       let pop = document.getElementById('major-course-popover');
       if (!pop) { pop = document.createElement('ul'); pop.id = 'major-course-popover'; pop.setAttribute('role','listbox'); document.body.appendChild(pop); }
               const error = document.getElementById('c-name-error');
                let courses = [], matches = [], active = -1, loadingToken = 0;
       const close = () => { pop.classList.remove('is-open'); input.setAttribute('aria-expanded','false'); active = -1; };
       const position = () => {
         if (!pop.classList.contains('is-open') || !input.isConnected) return;
         const r = input.getBoundingClientRect(), gap = 6, width = Math.min(Math.max(r.width, 280), window.innerWidth - 16);
         const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
         const below = window.innerHeight - r.bottom - gap, above = r.top - gap, height = Math.min(360, Math.max(90, Math.max(below, above)));
         pop.style.left = `${left}px`; pop.style.width = `${width}px`; pop.style.maxHeight = `${height}px`;
         pop.style.top = below >= Math.min(height, 180) ? `${r.bottom + gap}px` : `${Math.max(8, r.top - height - gap)}px`;
       };
               const render = () => {
          matches = searchMajorCourses(courses, input.value);
          const exactIndex = matches.findIndex(item => normKey(item.course.name) === normKey(input.value) || (item.course.code && normKey(item.course.code) === normKey(input.value)));
          if (exactIndex > 0) matches.unshift(matches.splice(exactIndex, 1)[0]);
          if (active < 0 && exactIndex >= 0) active = 0;
          if (!matches.length && input.value.trim()) {
            const p = readStudentProfile();
            pop.innerHTML = `<li class="cng-major-empty">Không tìm thấy môn phù hợp trong CTĐT ${esc(p?.major || '')} (${esc(p?.cohort || '')}).</li><li><button type="button" class="btn btn-soft btn-sm" data-pop-clear>Xóa để xem tất cả</button></li>`;
          } else pop.innerHTML = matches.map((item,index) => `<li role="option" id="major-pop-option-${index}" aria-selected="${index===active?'true':'false'}"><button type="button" class="major-pop-row${index===active?' is-active':''}" data-pop-index="${index}"><span>${esc(item.course.name || '')}</span><small class="major-pop-meta">${esc(formatCourseCode(item.course.code))}${item.course.code && item.course.tc ? ' · ' : ''}${item.course.tc ? `${esc(item.course.tc)} TC` : ''}</small></button></li>`).join('');
          pop.classList.add('is-open'); input.setAttribute('aria-expanded','true'); position();
        };
               const choose = course => {
          if (!courses.includes(course) || calcCatalogKey !== courseProfileKey(readStudentProfile())) return;
          const sem = getSem(), row = sem.courses.find(item => item.id === state.draft.editingId);
                const duplicate = sem.courses.find(item => item.id !== row?.id && (
        (formatCourseCode(course.code) && formatCourseCode(item.code).toLocaleLowerCase('vi') === formatCourseCode(course.code).toLocaleLowerCase('vi')) ||
        (!formatCourseCode(course.code) && normKey(item.name) === normKey(course.name))
      ));
          if (duplicate) { error.textContent = 'Môn này đã có trong học kỳ hiện tại.'; input.value = state.draft.name || row?.name || ''; close(); return; }
          calcSelectedCourse = course;
          const defaultTc = clamp(Number(course.tc) || 1, 1, 15);
          Object.assign(state.draft, {
            name: String(course.name || ''), code: formatCourseCode(course.code), group: String(course.group || ''),
            nonGpa: !!course.nonGpa, defaultTc, credits: defaultTc,
            type: course.nonGpa ? 'pf' : (state.draft.type === 'pf' ? 'lt' : state.draft.type)
          });
          input.value = state.draft.name;
          document.getElementById('c-credits').value = String(defaultTc);
          error.textContent = '';
          close(); scheduleSave(); updateCalcDynamic();
        };
       const open = async () => {
                   const token = ++loadingToken, profile = readStudentProfile();
          if (!profile?.cohort || !profile?.major) {
           courses = []; pop.innerHTML = `<li class="cng-major-empty">Cần chọn Khóa và Ngành để tải CTĐT.</li><li><button type="button" class="btn btn-glass btn-sm" data-pop-profile>Đổi Khóa &amp; Ngành</button></li>`;
           pop.classList.add('is-open'); input.setAttribute('aria-expanded','true'); position(); return;
         }
         courses = []; pop.innerHTML = '<li class="cng-major-empty">Đang tải danh sách môn...</li>'; pop.classList.add('is-open'); input.setAttribute('aria-expanded','true'); position();
         const loaded = await ensureMajorCoursesLoaded(profile.cohort, profile.major);
         if (token !== loadingToken || !pop.classList.contains('is-open')) return;
         if (!loaded.ok) {
           pop.innerHTML = `<li class="cng-major-empty">${esc(loaded.error || 'Không tải được CTĐT.')}</li><li><button type="button" class="btn btn-soft btn-sm" data-pop-retry>Thử tải lại</button> <button type="button" class="btn btn-glass btn-sm" data-pop-profile>Đổi Khóa &amp; Ngành</button></li>`; position(); return;
         }
                                       courses = loaded.courses;
           calcCatalogCourses = courses;
           calcCatalogKey = courseProfileKey(profile);
           render();
        };
        openCalcCoursePicker = open;
                                                input.__calcPicker = {
           chooseIndex: index => { const item = matches[index]; if (item) choose(item.course); },
           open,
           get courses() { return courses; }
         };
         const delegatedInput = event => event.target === input;
        document.addEventListener('focusin', event => { if (delegatedInput(event)) open(); });
                 document.addEventListener('click', event => {
           if (delegatedInput(event)) { if (!pop.classList.contains('is-open')) open(); return; }
           if (event.target.closest('#c-name-clear, #c-name-toggle')) {
             event.preventDefault(); event.stopPropagation(); input.value = ''; error.textContent = '';
             state.draft.name = ''; state.draft.code = ''; state.draft.group = '';
             state.draft.nonGpa = false; delete state.draft.defaultTc; calcSelectedCourse = null;
             scheduleSave();
             if (courses.length) render(); else open(); input.focus({preventScroll:true});
           }
         });
                 document.addEventListener('input', event => {
           if (!delegatedInput(event)) return;
           error.textContent = '';
           const typedName = input.value;
           if (normKey(typedName) !== normKey(state.draft.name)) {
             state.draft.code = '';
             state.draft.group = '';
             state.draft.nonGpa = false;
             delete state.draft.defaultTc;
           }
           state.draft.name = typedName;
           if (!calcSelectedCourse || normKey(typedName) !== normKey(calcSelectedCourse.name)) calcSelectedCourse = null;
           scheduleSave();
           active = -1;
           if (courses.length) render();
           else if (!pop.classList.contains('is-open')) open();
         });
                 document.addEventListener('keydown', event => {
           if (!delegatedInput(event)) return;
           if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && pop.classList.contains('is-open')) { event.preventDefault(); active = matches.length ? (active + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length : -1; render(); pop.querySelector(`#major-pop-option-${active}`)?.scrollIntoView({block:'nearest'}); }
           else if (event.key === 'Enter' && pop.classList.contains('is-open') && active >= 0 && matches[active]) { event.preventDefault(); choose(matches[active].course); }
           else if (event.key === 'Escape') { event.preventDefault(); input.value = calcSelectedCourse?.name || state.draft.name || ''; error.textContent = ''; close(); }
         });
                 document.addEventListener('focusout', event => {
           if (!delegatedInput(event)) return;
           setTimeout(() => {
             if (pop.contains(document.activeElement)) return;
             const validText = calcSelectedCourse && courses.includes(calcSelectedCourse) && calcCatalogKey === courseProfileKey(readStudentProfile()) && normKey(input.value) === normKey(calcSelectedCourse.name);
             if (!validText) input.value = calcSelectedCourse?.name || state.draft.name || '';
             error.textContent = '';
             close();
           }, 0);
         });

        pop.addEventListener('mousedown', event => { if (event.target.closest('[data-pop-index],[data-pop-clear],[data-pop-retry],[data-pop-profile]')) event.preventDefault(); });
        pop.addEventListener('click', event => {
          if (event.target.closest('[data-pop-clear]')) { input.value = ''; calcSelectedCourse = null; state.draft.name = ''; active = -1; render(); input.focus({preventScroll:true}); return; }
          if (event.target.closest('[data-pop-retry]')) { courses = []; ensureMajorCoursesLoaded(readStudentProfile()?.cohort, readStudentProfile()?.major, true).then(result => { if (result.ok) { courses = result.courses; render(); } else open(); }); return; }
          if (event.target.closest('[data-pop-profile]')) { close(); window.dispatchEvent(new CustomEvent('cng:edit-student-profile')); }
        });
               document.addEventListener('pointerdown', event => { if (event.target !== input && !pop.contains(event.target) && !event.target.closest('#c-name-toggle,#c-name-clear')) close(); });
       window.addEventListener('resize', position);
       window.addEventListener('scroll', event => { if (pop.classList.contains('is-open')) { if (event.target === document || event.target === window || event.target === document.body || event.target === document.documentElement) close(); else position(); } }, true);
     }
     function syncCalcInputs() {

      const d = state.draft;
             document.getElementById('c-name').value = d.name || '';
       document.getElementById('c-name').title = 'Chọn môn hợp lệ từ CTĐT của Khóa và Ngành đã lưu.';
       document.getElementById('c-credits').value = d.credits;
       const tcStep = document.getElementById('c-tc-stepper');
       const activeCourse = getSem().courses.find(item => item.id === d.editingId);
       if (tcStep) tcStep.classList.toggle('is-edited', !!activeCourse && Number(activeCourse.credits) !== Number(activeCourse.defaultTc));

      document.getElementById('c-banned').checked = !!d.banned;
      document.getElementById('c-retake').checked = !!d.isRetake;
      document.getElementById('c-cc').value = d.cc || '10';
      const scores = normalizeScoreRecord(d);
      scores.tx.forEach((value, i) => { document.getElementById(`c-tx${i + 1}`).value = value; });
      scores.dk.forEach((value, i) => { document.getElementById(`c-dk${i + 1}`).value = value; });
      document.getElementById('c-wqt').value = d.wQt ?? 40;
      document.getElementById('c-dkw').value = d.dkWeight ?? 2;
      setSliderVal('c-ck-slider', d.simCk, v => fmt(v, 1));
    }
    function updateCalcDynamic() {
      const d = state.draft, r = computeDraft(d);
      document.querySelectorAll('[data-ctype]').forEach(b => b.classList.toggle('is-active', b.dataset.ctype === d.type));
      document.getElementById('c-pf-box').classList.toggle('hidden', d.type !== 'pf');
      document.getElementById('c-qt-box').classList.toggle('hidden', d.type !== 'lt');
      document.getElementById('c-ck-box').classList.toggle('hidden', d.type === 'pf');
      document.getElementById('c-min-card').classList.toggle('hidden', d.type !== 'lt');
      document.getElementById('btn-pf-pass').className = 'btn btn-sm ' + (d.passCond ? 'btn-primary' : 'btn-glass');
      document.getElementById('btn-pf-fail').className = 'btn btn-sm ' + (!d.passCond ? 'btn-danger' : 'btn-glass');
      document.getElementById('c-ck-pct').textContent = String(d.type === 'th' ? 100 : (100 - (d.wQt ?? 40)));
      document.getElementById('c-ck-out').textContent = d.banned ? '0,0 (F)' : fmt(d.simCk, 1);

      setWaveGauge('calc-gauge', r.isPF ? (r.pass ? 100 : 0) : (r.final10 / 10) * 100, r.color, r.isPF ? r.letter : fmt(r.final10, 1), r.isPF ? 'Điều kiện' : `Hệ 4: ${fmt(r.g4, 1)}`);
      const lt = document.getElementById('calc-letter'); lt.textContent = r.letter; lt.style.color = r.color;
      document.getElementById('calc-label').textContent = r.label;
      document.getElementById('calc-qt').textContent = r.qt !== null ? fmt(r.qt, 1) : '—';

      const sem = getSem(), st = computeSemStats(sem), cr = Number(d.credits) || 0;
      document.getElementById('calc-delta').textContent = !r.isPF && cr > 0 ? `${fmt(st.gpa4, 2)} → ${fmt((st.gpa4*st.gpaCr + r.g4*cr)/(st.gpaCr+cr), 2)}` : 'Không tính';
      const saveBtn = document.getElementById('btn-calc-save');
             saveBtn.querySelector('.lbl').textContent = d.editingId ? 'Lưu điểm' : (calcSelectedCourse ? 'Thêm vào học kỳ' : 'Chọn môn trong CTĐT');
       saveBtn.disabled = false;
       saveBtn.setAttribute('aria-disabled', 'false');
       saveBtn.querySelector('.ico').style.display = d.editingId ? 'none' : '';

      if (d.type === 'lt') {
        const wQt = clamp(Number(d.wQt ?? 40), 0, 100), wCk = 100 - wQt, qt = r.qt || 0, cur = d.banned ? 0 : +d.simCk;
        const tMeta = targetMeta(state.subjectTarget);
        MIN_TARGETS.forEach(t => {
          const el = document.getElementById('min-' + t.replace('+', 'p')); if (!el) return;
          const g = UNETI_SCALE.find(x => x.letter === t);
          const need = wCk > 0 ? ((g.min - 0.05) * 100 - qt * wQt) / wCk : 99;
          el.dataset.needVal = String(need);
          const vs = el.querySelector('.min-v');
          if (need <= 0) { vs.textContent = 'Đã đạt'; vs.style.color = 'var(--ok)'; }
          else if (need > 10) { vs.textContent = 'Không thể'; vs.style.color = 'var(--bad)'; }
          else { vs.textContent = fmt(need, 1); vs.style.color = 'var(--accent)'; }
          el.classList.toggle('is-impossible', need > 10);
          el.classList.toggle('is-hit', need <= 10 && cur + 1e-6 >= Math.max(0, need));
          el.classList.toggle('is-target', g.letter === tMeta.letter);
        });
      }
      updateHeroNeed();
    }
         async function saveDraftCourse() {
       const d = state.draft, r = computeDraft(d), sem = getSem();
       const nameInput = document.getElementById('c-name');
       const error = document.getElementById('c-name-error');
       const name = String(nameInput?.value ?? d.name ?? '').trim();
       const credits = Number(d.credits);
       if (!name) {
         if (error) error.textContent = 'Hãy nhập tên môn học trước khi lưu.';
         showToast('Chưa lưu được: hãy nhập tên môn học.');
         nameInput?.focus({ preventScroll:true });
         return;
       }
       if (!Number.isInteger(credits) || credits < 1 || credits > 15) {
         showToast('Chưa lưu được: số tín chỉ phải là số nguyên từ 1 đến 15.');
         document.getElementById('c-credits')?.focus({ preventScroll:true });
         return;
       }

       const editingIndex = d.editingId ? sem.courses.findIndex(c => c.id === d.editingId) : -1;
       if (d.editingId && editingIndex < 0) {
         showToast('Không tìm thấy môn đang sửa trong học kỳ. Hãy mở lại môn từ danh sách rồi thử lại.');
         return;
       }
       const previous = editingIndex >= 0 ? sem.courses[editingIndex] : null;
       const pickedCourseIsValid = !!calcSelectedCourse && calcCatalogCourses.includes(calcSelectedCourse) &&
         calcCatalogKey === courseProfileKey(readStudentProfile()) && normKey(name) === normKey(calcSelectedCourse.name);
       const samePreviousName = !!previous && normKey(name) === normKey(previous.name);
       const catalogCourse = pickedCourseIsValid ? calcSelectedCourse : null;
       const metadata = catalogCourse ? {
         name, code:formatCourseCode(catalogCourse.code), group:String(catalogCourse.group || ''),
         nonGpa:!!catalogCourse.nonGpa, defaultTc:clamp(Number(catalogCourse.tc) || 1, 1, 15)
       } : samePreviousName ? {
         name, code:formatCourseCode(previous.code), group:String(previous.group || ''),
         nonGpa:!!previous.nonGpa, defaultTc:previous.defaultTc
       } : { name, code:'', group:'', nonGpa:false, defaultTc:undefined };

       const duplicate = sem.courses.find(c => c.id !== previous?.id && (
         (metadata.code && formatCourseCode(c.code).toLocaleLowerCase('vi') === metadata.code.toLocaleLowerCase('vi')) ||
         (!metadata.code && normKey(c.name) === normKey(name))
       ));
       if (duplicate) {
         if (error) error.textContent = 'Môn này đã có trong học kỳ hiện tại.';
         showToast('Chưa lưu được: môn này đã có trong học kỳ hiện tại.');
         return;
       }

       const obj = {
         ...(previous || { id:uid() }), ...metadata,
         credits, nameLocked: samePreviousName && previous?.nameLocked === true ? true : false,
         type:metadata.nonGpa ? 'pf' : d.type, wQt:d.wQt, dkWeight:d.dkWeight, cc:d.cc,
         tx:[...d.tx], dk:[...d.dk], qt:r.qt, ck:r.ck, final10:r.final10,
         letter:r.letter, g4:r.g4, isRetake:!!d.isRetake, banned:!!d.banned, passCond:!!d.passCond
       };
       if (previous) sem.courses[editingIndex] = obj;
       else sem.courses.push(obj);
       const previousDraft = state.draft;
       state.draft = defaultDraft();
       calcSelectedCourse = null;
       if (!saveNow()) {
         if (previous) sem.courses[editingIndex] = previous;
         else sem.courses = sem.courses.filter(c => c.id !== obj.id);
         state.draft = previousDraft;
         return;
       }
       syncAllViews();
       showToast(`Đã lưu điểm "${obj.name}" vào ${displaySemesterName(sem)}!`);
       switchTab('sem');
     }

    /* =====================================================================
       I. BUILD TAB 3 — SEMESTER MANAGER
    ===================================================================== */
    function openAddSemesterModal() {
      const activeLevel = normalizeYearLevel(getSem()?.yearLevel || 'y1_s1');
      const initialLevel = ['y2', 'y3', 'y4'].includes(activeLevel) ? activeLevel : 'y2';
      const yearNumbers = Array.from({ length: 8 }, (_, i) => i + 2);
      const semesterGroupLabel = yearNum => {
        const hk1 = getAcademicYearInfo(currentCohort(), { yearNum, term: 'HK1' }).academicYear;
        const hk2 = getAcademicYearInfo(currentCohort(), { yearNum, term: 'HK2' }).academicYear;
        return `Năm ${yearNum} · HK1 (${hk1}) · HK2 (${hk2})`;
      };
      const terms = [
        { term: 'HK1', type: 'main', label: 'Học kỳ I (HK1)' },
        { term: 'HK2', type: 'main', label: 'Học kỳ II (HK2)' },
        { term: 'SUMMER', type: 'summer', label: 'Học kỳ phụ (Hè)' },
      ];
      openModal(`<div class="glass-modal modal-body stack-md semester-modal" style="max-width:560px;">
        <div class="between"><h2 class="tight" style="font-size:22px;font-weight:800;">Thêm học kỳ</h2><button type="button" id="m-x" class="btn btn-glass btn-sm" aria-label="Đóng">✕</button></div>
        <div class="stack-sm">
          <div><label class="field-label" for="add-sem-level">Trình độ (Năm thứ)</label><select id="add-sem-level" class="in"><option value="y2">Năm 2</option><option value="y3">Năm 3</option><option value="y4">Năm 4+</option></select></div>
          <div><label class="field-label" for="add-sem-year">Năm học của sinh viên</label><select id="add-sem-year" class="in">${yearNumbers.map(yearNum => `<option value="${yearNum}">${semesterGroupLabel(yearNum)}</option>`).join('')}</select></div>
          <div><label class="field-label" for="add-sem-term">Học kỳ</label><select id="add-sem-term" class="in">${terms.map(t => `<option value="${t.term}">${t.label}</option>`).join('')}</select></div>
          <p class="soft" style="font-size:11.5px;line-height:1.45;">Năm 1 đã cố định gồm HK1 và HK2; hãy chọn trực tiếp ở danh sách học kỳ bên ngoài.</p>
        </div>
        <div class="row-wrap" style="justify-content:flex-end;"><button type="button" id="add-sem-cancel" class="btn btn-glass">Hủy</button><button type="button" id="add-sem-confirm" class="btn btn-primary">Tạo học kỳ</button></div>
      </div>`, root => {
        const levelSelect = root.querySelector('#add-sem-level');
        const yearSelect = root.querySelector('#add-sem-year');
        const termSelect = root.querySelector('#add-sem-term');
        levelSelect.value = initialLevel;
        yearSelect.value = String(Number(initialLevel.match(/^y(\d)/)?.[1]) || 2);
        levelSelect.addEventListener('change', () => {
          const suggested = Number(levelSelect.value.match(/^y(\d)/)?.[1]) || 2;
          if (yearNumbers.includes(suggested)) yearSelect.value = String(suggested);
        });
        root.querySelector('#m-x').addEventListener('click', closeModal);
        root.querySelector('#add-sem-cancel').addEventListener('click', closeModal);
        root.querySelector('#add-sem-confirm').addEventListener('click', () => {
          const yearLevel = levelSelect.value;
          const yearNum = Number(yearSelect.value);
          const term = termSelect.value;
          if (!['y2', 'y3', 'y4'].includes(yearLevel) || !yearNumbers.includes(yearNum) || !terms.some(t => t.term === term)) return;
          const yearInfo = getAcademicYearInfo(currentCohort(), { yearNum, term });
          const academicYear = yearInfo.academicYear;
          const duplicate = state.semesters.some(s => Number(s.yearNum) === yearInfo.yearNum && s.term === term);
          if (duplicate) { showToast(`Học kỳ ${term} · Năm ${yearInfo.yearNum} · ${academicYear} đã tồn tại.`); return; }
          const label = term === 'SUMMER' ? 'Hè' : term;
          const sem = normalizeSemester({ id: uid(), name: `${label} · ${academicYear}`, academicYear, yearNum, yearLevel, term, termType: term === 'SUMMER' ? 'summer' : 'main', isFinalTerm: false, courses: [], drl: defaultDrl() });
          state.semesters.push(sem); state.activeSemId = sem.id;
          saveNow(); closeModal(); syncAllViews(); showToast(`Đã thêm ${displaySemesterName(sem)}.`);
        });
      });
    }

    function buildSemView() {
      document.getElementById('view-sem').innerHTML = `
        <div class="stack-md">
          <div class="between semester-toolbar">
            <div class="semester-heading"><h1 class="tight" style="font-size:30px;font-weight:800;">Quản lý học kỳ</h1><p class="muted" style="font-size:13.5px;">Đa học kỳ · Cảnh báo học vụ khung TT08/2021.</p></div>
            <div class="row-wrap semester-controls">
              <select id="sem-sel" class="in in-sm" aria-label="Chọn học kỳ"></select>
              <select id="sem-yl" class="in in-sm" aria-label="Trình độ"><option value="y1_s1">Năm 1 (Kỳ 1)</option><option value="y1_s2">Năm 1 (từ HK2)</option><option value="y2">Năm 2</option><option value="y3">Năm 3</option><option value="y4">Năm 4+</option></select>
              <button type="button" id="btn-sem-add" class="btn btn-primary btn-sm">+ Thêm kỳ</button>
              <button type="button" id="btn-sem-del" class="btn btn-danger btn-sm">Xóa kỳ</button>
            </div>
          </div>
          <div class="grid-kpis-4 semester-kpis">
            <div class="glass-card tilt-card semester-kpi" style="padding:16px;"><div class="soft" style="font-size:12px;">GPA học kỳ</div><div id="sm-gpa4" class="tight tabular" style="font-size:30px;font-weight:800;color:var(--accent);margin-top:4px;">—</div></div>
            <div class="glass-card tilt-card semester-kpi" style="padding:16px;"><div class="soft" style="font-size:12px;">ĐTB hệ 10</div><div id="sm-gpa10" class="tight tabular" style="font-size:30px;font-weight:800;margin-top:4px;">—</div></div>
            <div class="glass-card tilt-card semester-kpi" style="padding:16px;"><div class="soft" style="font-size:12px;">Môn / TC GPA</div><div id="sm-cnt" class="tight tabular" style="font-size:30px;font-weight:800;margin-top:4px;">0</div></div>
            <div class="glass-card tilt-card semester-kpi" style="padding:16px;"><div class="soft" style="font-size:12px;">Cảnh báo TT08</div><div style="margin-top:8px;"><span id="sm-warn-b" class="badge b-ok">An toàn</span></div><div id="sm-warn-t" style="font-size:11px;color:var(--bad);margin-top:4px;"></div></div>
          </div>
          <div class="glass-card stack-md" style="padding:20px;">
            <div class="between" style="flex-wrap:wrap;">
              <div id="sm-filters" class="row-wrap">${[['all','Tất cả'],['pass','Đạt'],['fail','F+ / F'],['pf','Ngoài GPA (GDTC/QP)'],['retake','Học lại']].map(([k,l])=>`<button type="button" data-sf="${k}" class="btn btn-sm btn-glass">${l}</button>`).join('')}</div>
              <div class="row-wrap">
                <button type="button" data-action="pick-major-courses" class="btn btn-glass btn-sm">Chọn môn theo ngành</button>
                <button type="button" data-action="manual-course" class="btn btn-glass btn-sm">+ Thêm môn thủ công</button>
                <button type="button" id="btn-sm-sample" class="btn btn-soft btn-sm">Tải lại 6 môn mẫu</button>
                <button type="button" id="btn-sm-add-pf" class="btn btn-glass btn-sm">+ Thêm GDTC / GDQP-AN</button>
                <span class="lm-stage" style="--h:38px;--fs:13.5px;"><span class="lm-plate" aria-hidden="true"></span><button type="button" data-go="calc" class="lm-btn"><svg class="ico" viewBox="0 0 115 115" aria-hidden="true"><g stroke="currentColor" stroke-width="17" stroke-linecap="round"><path d="M57.5 8.5 V106.5"/><path d="M8.5 57.5 H106.5"/></g></svg><span class="lbl">Thêm môn</span></button></span>
              </div>
            </div>
            <div id="sm-list" class="stack-sm"></div>
          </div>
        </div>`;
      document.getElementById('sem-sel').addEventListener('change', e => {
        const selected = state.semesters.find(s => s.id === e.target.value);
        if (!selected) return renderSemView();
        state.activeSemId = selected.id;
        saveNow(); syncAllViews();
      });
      document.getElementById('sem-yl').addEventListener('change', e => {
        state.semesters = ensureYearOneSemesters(state.semesters, state.settings?.yearStart || '2026');
        const selectedLevel = normalizeYearLevel(e.target.value);
        const current = getSem();
        const yearOneLevels = ['y1_s1', 'y1_s2'];
        const targetSem = yearOneLevels.includes(selectedLevel)
          ? state.semesters.find(s => Number(s.yearNum) === 1 && normalizeYearLevel(s.yearLevel) === selectedLevel)
          : state.semesters.find(s => normalizeYearLevel(s.yearLevel) === selectedLevel && s.term === current.term)
            || state.semesters.find(s => normalizeYearLevel(s.yearLevel) === selectedLevel);
        if (!targetSem) {
          showToast(`Chưa có học kỳ của ${YEAR_LEVELS[selectedLevel].label}. Hãy tạo học kỳ đó trước.`);
          renderSemView();
          return;
        }
        state.activeSemId = targetSem.id;
        saveNow(); syncAllViews();
      });
      document.getElementById('btn-sem-add').addEventListener('click', openAddSemesterModal);
      document.getElementById('btn-sem-del').addEventListener('click', () => {
        if (['y1_s1', 'y1_s2'].includes(normalizeYearLevel(getSem().yearLevel))) return showToast('HK1 và HK2 Năm 1 là hai học kỳ cố định, không thể xóa.');
        if (state.semesters.length <= 1) return showToast('Cần giữ ít nhất 1 học kỳ.');
        saveUndo('Đã xóa học kỳ.'); state.semesters = state.semesters.filter(s => s.id !== state.activeSemId);
        state.activeSemId = state.semesters[0].id; saveNow(); syncAllViews();
      });
              document.getElementById('btn-sm-sample').addEventListener('click', loadSampleData);
        document.getElementById('btn-sm-add-pf').addEventListener('click', () => {
        state.draft = { ...defaultDraft(), type: 'pf', name: 'Giáo dục thể chất ', credits: 1, passCond: true };
        syncCalcInputs(); switchTab('calc');
      });
      document.getElementById('sm-filters').addEventListener('click', e => { const b = e.target.closest('[data-sf]'); if (!b) return; state.semFilter = b.dataset.sf; renderSemView(); });
      const updateCourseCredit = (course, raw) => {
        const value = Number(raw); if (!Number.isFinite(value) || value < 1 || value > 15) return;
        course.credits = clamp(Math.round(value), 1, 15); saveNow();
        const stats = computeSemStats(getSem());
        document.getElementById('sm-gpa4').textContent = stats.gpaCr ? fmt(stats.gpa4, 2) : '—';
        document.getElementById('sm-gpa10').textContent = stats.gpaCr ? fmt(stats.gpa10, 2) : '—';
        document.getElementById('sm-cnt').textContent = `${stats.gpaCr} TC${stats.nonGpaCr ? ` (+${stats.nonGpaCr})` : ''}`;
        updateHomeDynamic(); updateDrlDynamic(); updateGoalDynamic();
      };
                   document.getElementById('sm-list').addEventListener('input', e => {
        const input = e.target.closest('[data-course-credit]'); if (!input) return;


        e.stopPropagation();
        const course = getSem().courses.find(item => item.id === input.dataset.courseCredit); if (course) updateCourseCredit(course, input.value);
      });
             document.getElementById('sm-list').addEventListener('change', e => {
         if (e.target.closest('[data-course-name-input]')) { e.stopPropagation(); return; }
         const input = e.target.closest('[data-course-credit]'); if (!input) return;

        e.stopPropagation();
        const course = getSem().courses.find(item => item.id === input.dataset.courseCredit); if (course) updateCourseCredit(course, input.value);
      });
                   document.getElementById('sm-list').addEventListener('click', e => {
        const lockedName = e.target.closest('[data-course-name-input="semester"][readonly]');
        if (lockedName) { e.preventDefault(); showToast('Tên môn đã bị khóa ở tab Học kỳ — bấm "Sửa" để chỉnh sửa.'); return; }
        const creditStep = e.target.closest('[data-credit-step]');


        if (creditStep) {
          e.preventDefault(); e.stopPropagation();
          const course = getSem().courses.find(item => item.id === creditStep.dataset.cid); if (!course) return;
          course.credits = clamp((Number(course.credits) || 1) + Number(creditStep.dataset.creditStep), 1, 15);
          saveNow(); syncAllViews(); return;
        }
        if (e.target.closest('[data-course-credit]')) { e.stopPropagation(); return; }
        const b = e.target.closest('[data-act]'); if (!b) return;
        const sem = getSem(), c = sem.courses.find(x => x.id === b.dataset.cid); if (!c) return;
        if (b.dataset.act === 'confirm-name' || b.dataset.act === 'unlock-name') {
          openCourseNameLockModal(c.id, b.dataset.act === 'confirm-name' ? 'lock' : 'unlock');
          return;
        }
        if (b.dataset.act === 'del') {
          const row = b.closest('.course-row');
          if (row && !state.settings.reduceMotion) row.classList.add('is-exiting');
          setTimeout(() => {
            saveUndo(`Đã xóa "${c.name}".`);
            sem.courses = sem.courses.filter(x => x.id !== c.id);
            saveNow(); syncAllViews();
          }, state.settings.reduceMotion ? 0 : 210);
        } else if (b.dataset.act === 'edit') {
                     state.draft = normalizeScoreRecord({ ...defaultDraft(), editingId: c.id, name: c.name, code:c.code || '', group:c.group || '', nonGpa:!!c.nonGpa, defaultTc:c.defaultTc || c.credits, credits: c.credits, type: c.type || 'lt', wQt: c.wQt ?? 40, dkWeight: c.dkWeight ?? 2, cc: c.cc || '10', tx: c.tx || ['8,5',''], dk: c.dk || ['8,0','8,5'], simCk: c.ck ?? 8.0, isRetake: !!c.isRetake, banned: !!c.banned, passCond: c.passCond !== false });
           calcSelectedCourse = null;
           syncCalcInputs(); switchTab('calc');
        }
      });
    }
    function renderSemView() {
      state.semesters = ensureYearOneSemesters(state.semesters, state.settings?.yearStart || '2026');
      if (!state.semesters.some(item => item.id === state.activeSemId)) state.activeSemId = state.semesters[0].id;
      const sem = getSem();
      state.activeSemId = sem.id;
      const st = computeSemStats(sem);
            const termOrder = { HK1: 0, HK2: 1, SUMMER: 2 };
      const sortedSemesters = [...state.semesters].sort((a, b) =>
        (Number(a.yearNum) || 1) - (Number(b.yearNum) || 1) || (termOrder[a.term] ?? 9) - (termOrder[b.term] ?? 9)
      );
      const semGroups = new Map();
      sortedSemesters.forEach(item => {
        const info = getAcademicYearInfo(currentCohort(), item);
        if (!semGroups.has(info.yearNum)) semGroups.set(info.yearNum, []);
        semGroups.get(info.yearNum).push(item);
      });
      document.getElementById('sem-sel').innerHTML = [...semGroups].map(([yearNum, items]) =>
        `<optgroup label="Năm ${yearNum}">${items.map(item => {
          const info = getAcademicYearInfo(currentCohort(), item);
          const termLabel = item.term === 'SUMMER' ? 'Hè' : item.term;
          return `<option value="${esc(item.id)}" ${item.id===sem.id?'selected':''}>${termLabel} (${info.academicYear})</option>`;
        }).join('')}</optgroup>`
      ).join('');
      const yearLevelSelect = document.getElementById('sem-yl');
      yearLevelSelect.value = normalizeYearLevel(sem.yearLevel);
      yearLevelSelect.disabled = false;
      yearLevelSelect.title = 'Chọn trình độ để chuyển sang học kỳ tương ứng đã tạo.';
      document.getElementById('sm-gpa4').textContent = st.gpaCr ? fmt(st.gpa4, 2) : '—';
      document.getElementById('sm-gpa10').textContent = st.gpaCr ? fmt(st.gpa10, 2) : '—';
      document.getElementById('sm-cnt').textContent = `${st.gpaCr} TC${st.nonGpaCr ? ` (+${st.nonGpaCr})` : ''}`;
      const wb = document.getElementById('sm-warn-b');
      wb.textContent = st.isSummer ? 'Không xét (Kỳ phụ)' : st.warnings.length ? `${st.warnings.length} cảnh báo` : 'An toàn';
      wb.className = 'badge ' + (st.isSummer ? 'b-muted' : st.warnings.length ? 'b-bad' : 'b-ok');
      document.getElementById('sm-warn-t').textContent = st.isSummer
        ? `Không xét cảnh báo TT08 cho kỳ phụ · Nợ đọng tích lũy: ${st.cumulativeFailCr} TC`
        : st.warnings.join(' · ');

      const profileForCatalog = readStudentProfile();
      if (profileForCatalog?.cohort && profileForCatalog?.major && currentCurriculumCatalog.key !== courseProfileKey(profileForCatalog)) {
        currentCurriculumCatalog = { key:courseProfileKey(profileForCatalog), courses:[], loaded:false, error:'' };
        loadStudentCurriculum(profileForCatalog).then(() => { if (state.activeTab === 'sem') renderSemView(); }).catch(() => {});
      }
      const f = state.semFilter || 'all';
      document.querySelectorAll('#sm-filters [data-sf]').forEach(b => b.className = 'btn btn-sm ' + (b.dataset.sf === f ? 'btn-primary' : 'btn-glass'));
      const list = (sem.courses || []).filter(c => {
        if (f === 'all') return true;
        if (f === 'pf') return c.type === 'pf';
        if (f === 'retake') return !!c.isRetake;
        if (c.type === 'pf') return false;
        return f === 'pass' ? scoreToGrade(c.final10??0).pass : !scoreToGrade(c.final10??0).pass;
      });
      document.getElementById('sm-list').innerHTML = !list.length
        ? (st.count === 0 && f === 'all'
          ? `<div class="semester-empty-state"><p class="muted">Chưa có môn học nào — hãy chọn Khóa &amp; Ngành để chọn môn theo CTĐT, hoặc tự thêm môn mới</p><div class="row-wrap" style="justify-content:center;"><button type="button" data-action="pick-major-courses" class="btn btn-primary">Chọn môn theo ngành</button><button type="button" data-action="manual-course" class="btn btn-glass">+ Thêm môn thủ công</button></div></div>`
          : `<div class="muted" style="text-align:center;padding:28px 10px;font-size:13.5px;">Chưa có môn học phù hợp.</div>`)
        : list.map(c => {
          const isPF = c.type === 'pf', g = !isPF ? scoreToGrade(c.final10??0) : null;
          const outsideCurriculum = !currentCatalogMatch(c);
          return `<div class="course-row" data-course-row="${esc(c.id)}" data-course-id="${esc(c.id)}">
            <div style="min-width:0;flex:1 1 250px;"><div class="semester-course-name-wrap${c.nameLocked === true ? ' is-locked' : ''}"><input type="text" class="semester-course-name" data-course-name-input="semester" data-cid="${esc(c.id)}" value="${esc(c.name)}" ${c.nameLocked === true ? 'readonly aria-readonly="true"' : ''} role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="semester-course-popover" autocomplete="off" aria-label="Tên môn học" /><span class="semester-course-name-actions${c.nameLocked === true ? ' hidden' : ''}"><button type="button" data-sem-course-clear="${esc(c.id)}" aria-label="Xóa tên môn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg></button><button type="button" data-sem-course-toggle="${esc(c.id)}" aria-label="Mở danh sách môn" aria-haspopup="listbox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></span>${c.nameLocked === true ? '<svg class="semester-course-name-lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>' : ''}</div><p class="strict-course-error" data-course-name-error="${esc(c.id)}" aria-live="polite"></p><div class="row-wrap" style="gap:6px;margin-top:3px;">${outsideCurriculum?'<span class="badge b-muted" style="font-size:10px;">Ngoài CTĐT</span>':''}${isPF?`<span class="badge b-accent" style="font-size:10px;">${esc(c.tag||'Điều kiện · Ngoài GPA')}</span>`:''}${c.isRetake?'<span class="badge b-warn" style="font-size:10px;">Học lại</span>':''}</div>
              <div class="muted tabular" style="font-size:12px;margin-top:2px;">${isPF?'· Không tính GPA / xét HB':`· ĐQT: ${c.qt!==null?fmt(c.qt,1):'—'} · CK: ${fmt(c.ck,1)} · TK: <strong>${fmt(g.score10,1)}</strong>`}</div></div>
            <div class="row" style="gap:6px;flex-wrap:wrap;">
              <div class="course-credit-stepper"><button type="button" data-credit-step="-1" data-cid="${c.id}" aria-label="Giảm tín chỉ">−</button><input type="number" min="1" max="15" step="1" value="${clamp(Number(c.credits)||1,1,15)}" data-course-credit="${c.id}" aria-label="Số tín chỉ"/><button type="button" data-credit-step="1" data-cid="${c.id}" aria-label="Tăng tín chỉ">+</button><span class="soft" style="font-size:11px;">TC</span></div>
              ${isPF?`<span class="badge ${c.passCond?'b-ok':'b-bad'}">${c.passCond?'Đạt':'K.Đạt'}</span>`:`<span class="badge" style="color:${g.color};background:${g.color}18;">${g.letter} · ${fmt(g.g4,1)}</span>`}
                             <button type="button" data-act="${c.nameLocked === true ? 'unlock-name' : 'confirm-name'}" data-cid="${esc(c.id)}" class="btn btn-sm course-name-confirm${c.nameLocked === true ? ' is-locked' : ' btn-soft'}">${c.nameLocked === true ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg> Mở khóa' : 'Xác nhận'}</button>
              <button type="button" data-act="edit" data-cid="${c.id}" class="btn btn-glass btn-sm">Sửa</button>
              <button type="button" data-act="del" data-cid="${c.id}" class="btn btn-danger btn-sm">Xóa</button></div>
          </div>`;
        }).join('');
    }
    function loadSampleData(showNotice = true) {
      const sem = getSem();
      sem.courses = createSampleCourses();
      sem.drl.directScore = 84; sem.drl.mode = 'slider';
      saveNow(); syncAllViews();
      if (showNotice) showToast('Đã tải lại 6 môn mẫu (15 TC GPA + 1 TC GDTC) & ĐRL 84đ!');
    }
    function requestSampleDataLoad(fromSettings = false) {
      const sem = getSem();
      if (!(sem.courses || []).length) {
        loadSampleData(false);
        if (fromSettings) closeModal();
        return;
      }
      openModal(`<div class="glass-modal modal-body stack-md" role="alertdialog" aria-modal="true" aria-labelledby="sample-data-confirm-title" style="max-width:480px;">
        <div class="between"><h2 id="sample-data-confirm-title" class="tight" style="font-size:21px;font-weight:800;">Tải lại 6 môn mẫu?</h2><button type="button" class="btn btn-glass btn-sm" data-sample-cancel aria-label="Đóng">✕</button></div>
        <p class="muted" style="font-size:13.5px;line-height:1.55;">Thao tác này sẽ thay thế toàn bộ môn học đã thêm trong ${esc(displaySemesterName(sem))} bằng 6 môn mẫu. Dữ liệu môn hiện tại của học kỳ này sẽ bị mất.</p>
        <div class="row-wrap" style="justify-content:flex-end;"><button type="button" class="btn btn-glass" data-sample-cancel>Hủy</button><button type="button" class="btn btn-primary" data-sample-confirm>Xác nhận</button></div>
      </div>`, root => {
        root.querySelectorAll('[data-sample-cancel]').forEach(button => button.addEventListener('click', () => {
          if (fromSettings) openSettingsModal(); else closeModal();
        }));
        root.querySelector('[data-sample-confirm]').addEventListener('click', () => {
          loadSampleData(true);
          closeModal();
        });
      });
    }

    let semesterCoursePicker = { input:null, courses:[], matches:[], active:-1, token:0, profileKey:'' };
    function semesterCoursePopover() {
      let pop = document.getElementById('semester-course-popover');
      if (!pop) {
        pop = document.createElement('ul'); pop.id = 'semester-course-popover'; pop.setAttribute('role','listbox');
        document.body.appendChild(pop);
      }
      return pop;
    }
    function positionSemesterCoursePopover(input) {
      const pop = semesterCoursePopover();
      if (!input?.isConnected || !pop.classList.contains('is-open')) return;
      const rect = input.getBoundingClientRect(), gap = 6;
      const width = Math.min(Math.max(rect.width, 280), window.innerWidth - 16);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      const roomBelow = window.innerHeight - rect.bottom - gap, roomAbove = rect.top - gap;
      const maxHeight = Math.min(520, Math.max(90, Math.max(roomBelow, roomAbove)));
      pop.style.left = `${left}px`; pop.style.width = `${width}px`; pop.style.maxHeight = `${maxHeight}px`;
      pop.style.top = roomBelow >= Math.min(maxHeight, 180) ? `${rect.bottom + gap}px` : `${Math.max(8, rect.top - maxHeight - gap)}px`;
    }
    function closeSemesterCoursePopover() {
      semesterCoursePopover().classList.remove('is-open');
      if (semesterCoursePicker.input) semesterCoursePicker.input.setAttribute('aria-expanded','false');
      semesterCoursePicker.input = null; semesterCoursePicker.active = -1;
    }
    function renderSemesterCoursePicker(input, status = '') {
      const pop = semesterCoursePopover(), profile = readStudentProfile();
      semesterCoursePicker.input = input;
             const matches = searchMajorCourses(semesterCoursePicker.courses, input.value);
       const exactIndex = matches.findIndex(item => normKey(item.course.name) === normKey(input.value) || (item.course.code && normKey(item.course.code) === normKey(input.value)));
       if (exactIndex > 0) matches.unshift(matches.splice(exactIndex, 1)[0]);
       semesterCoursePicker.matches = matches;
       semesterCoursePicker.active = input.value.trim() && exactIndex >= 0 ? 0 : -1;
      if (status) {
        pop.innerHTML = `<li class="cng-major-empty">${esc(status)}</li>`;
      } else if (!semesterCoursePicker.courses.length) {
        pop.innerHTML = `<li class="cng-major-empty">Đang tải danh sách môn...</li>`;
      } else if (!matches.length) {
        pop.innerHTML = `<li class="cng-major-empty">Không tìm thấy môn phù hợp trong CTĐT ${esc(profile?.major || '')} (${esc(profile?.cohort || '')}).</li><li><button type="button" class="btn btn-soft btn-sm" data-sem-pop-clear>Xóa để xem tất cả</button></li>`;
      } else {
                 pop.innerHTML = matches.map((item,index) => `<li role="option" aria-selected="${index === semesterCoursePicker.active ? 'true' : 'false'}"><button type="button" class="strict-course-option${index === semesterCoursePicker.active ? ' is-active' : ''}" data-sem-course-option="${index}"><span>${esc(item.course.name || '')}</span><small>${esc(formatCourseCode(item.course.code))}${item.course.code && item.course.tc ? ' · ' : ''}${item.course.tc ? `${esc(item.course.tc)} TC` : ''}</small></button></li>`).join('');
      }
      pop.classList.add('is-open'); input.setAttribute('aria-expanded','true'); positionSemesterCoursePopover(input);
    }
    async function openSemesterCoursePicker(input, force = false) {
      const profile = readStudentProfile(), token = ++semesterCoursePicker.token;
      semesterCoursePicker.input = input; semesterCoursePicker.courses = []; semesterCoursePicker.active = -1;
      semesterCoursePicker.profileKey = profile?.cohort && profile?.major ? courseProfileKey(profile) : '';
      if (!profile?.cohort || !profile?.major) {
        renderSemesterCoursePicker(input, 'Cần chọn Khóa và Ngành trước khi tải danh sách môn.');
        semesterCoursePopover().insertAdjacentHTML('beforeend', '<li><button type="button" class="btn btn-glass btn-sm" data-sem-pop-profile>Đổi Khóa &amp; Ngành</button></li>');
        return;
      }
      renderSemesterCoursePicker(input);
      const loaded = await ensureMajorCoursesLoaded(profile.cohort, profile.major, force);
      if (token !== semesterCoursePicker.token || semesterCoursePicker.input !== input || !input.isConnected) return;
      if (semesterCoursePicker.profileKey !== courseProfileKey(readStudentProfile())) { renderSemesterCoursePicker(input, 'Khóa hoặc Ngành đã thay đổi. Hãy mở lại danh sách môn.'); return; }
      if (!loaded.ok) {
        const pop = semesterCoursePopover();
        const message = loaded.reason === 'cohort-data-missing'
          ? `Chưa có dữ liệu CTĐT riêng cho ${profile.cohort}.`
          : loaded.reason === 'unopened'
            ? `Ngành ${profile.major} chưa mở trong CTĐT ${profile.cohort}.`
            : loaded.error || 'Không tải được chương trình đào tạo.';
        renderSemesterCoursePicker(input, message);
        pop.insertAdjacentHTML('beforeend', '<li><button type="button" class="btn btn-soft btn-sm" data-sem-pop-retry>Thử tải lại</button> <button type="button" class="btn btn-glass btn-sm" data-sem-pop-profile>Đổi Khóa &amp; Ngành</button></li>');
        return;
      }
      semesterCoursePicker.courses = loaded.courses;
      renderSemesterCoursePicker(input);
    }
    function commitSemesterCourse(input, course) {
      const sem = getSem(), row = sem.courses.find(item => item.id === input.dataset.cid);
      if (!row || !course) return;
      if (semesterCoursePicker.profileKey !== courseProfileKey(readStudentProfile()) || !semesterCoursePicker.courses.some(item => courseMatchesCatalog(item, course))) {
        const error = document.querySelector(`[data-course-name-error="${row.id}"]`);
        if (error) error.textContent = 'Khóa hoặc Ngành đã thay đổi. Hãy mở lại danh sách môn.';
        input.value = row.name; closeSemesterCoursePopover(); return;
      }
             const duplicate = sem.courses.find(item => item.id !== row.id && (
         formatCourseCode(course.code) && formatCourseCode(item.code).toLocaleLowerCase('vi') === formatCourseCode(course.code).toLocaleLowerCase('vi')
       ));
      if (duplicate) {
        const error = document.querySelector(`[data-course-name-error="${row.id}"]`);
        if (error) error.textContent = `Mã môn đã có ở dòng “${duplicate.name}” trong học kỳ này.`;
        input.value = row.name; closeSemesterCoursePopover(); return;
      }
      row.name = String(course.name || ''); row.code = formatCourseCode(course.code);
      row.group = String(course.group || ''); row.nonGpa = !!course.nonGpa;
      row.defaultTc = clamp(Number(course.tc) || 1, 1, 15);
      if (row.nonGpa) row.type = 'pf'; else if (row.type === 'pf') row.type = 'lt';
      if (state.draft.editingId === row.id) state.draft.name = row.name;
      closeSemesterCoursePopover(); saveNow(); syncAllViews();
    }
    function handleSemesterCourseKey(input, event) {
      const pop = semesterCoursePopover();
      if (event.key === 'Escape') {
        event.preventDefault(); input.value = getSem().courses.find(row => row.id === input.dataset.cid)?.name || '';
        const error = document.querySelector(`[data-course-name-error="${input.dataset.cid}"]`);
        if (error) error.textContent = '';
        closeSemesterCoursePopover(); return;
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const matches = semesterCoursePicker.matches;
        if (!matches.length) return;
        semesterCoursePicker.active = (semesterCoursePicker.active + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
        pop.querySelectorAll('[data-sem-course-option]').forEach((button,index) => button.classList.toggle('is-active', index === semesterCoursePicker.active));
        pop.querySelectorAll('[role="option"]').forEach((option,index) => option.setAttribute('aria-selected', index === semesterCoursePicker.active ? 'true' : 'false'));
        pop.querySelector(`[data-sem-course-option="${semesterCoursePicker.active}"]`)?.scrollIntoView({block:'nearest'});
      } else if (event.key === 'Enter' && semesterCoursePicker.active >= 0) {
        event.preventDefault(); commitSemesterCourse(input, semesterCoursePicker.matches[semesterCoursePicker.active]?.course);
      }
    }
    function finishSemesterCourseEdit(input) {
      setTimeout(() => {
                 const pop = semesterCoursePopover();
         if (document.activeElement === input || pop.contains(document.activeElement)) return;
         const row = getSem().courses.find(item => item.id === input.dataset.cid);
        if (row && input.value !== row.name) {
          input.value = row.name;
          const error = document.querySelector(`[data-course-name-error="${row.id}"]`);
          if (error) error.textContent = 'Hãy chọn môn hợp lệ trong danh sách CTĐT.';
        }
        closeSemesterCoursePopover();
      }, 0);
    }

    /* =====================================================================
       J. BUILD TAB 4 — ĐRL (QĐ 848) & SCHOLARSHIPS (QĐ 863 vs QĐ 748)
    ===================================================================== */
    function buildDrlView() {
      document.getElementById('view-drl').innerHTML = `
        <div class="stack-md">
          <div class="between" style="flex-wrap:wrap;">
            <div><h1 class="tight" style="font-size:30px;font-weight:800;">ĐRL &amp; Học bổng KKHT</h1><p class="muted" style="font-size:13.5px;">Phiếu QĐ 848/2023 &amp; So sánh QĐ 863/2025 vs QĐ 748/2018.</p></div>
            <div class="glass-nav row lg-track" style="padding:3px;">
              <button type="button" id="btn-dmode-slider" class="btn-seg is-active">Kéo nhanh giả lập</button>
              <button type="button" id="btn-dmode-form" class="btn-seg">Phiếu chấm QĐ 848</button>
            </div>
          </div>

          <div class="grid-12 perspective-stage">
            <div class="col-7 stack-md">
              <div id="d-slider-box" class="glass-card stack-sm" style="padding:20px;">
                <div class="between"><strong>Điểm rèn luyện nhanh (0–100)</strong><span id="d-quick-badge" class="badge b-accent tabular">84đ · Tốt</span></div>
                ${sliderMarkup('drl-slider', { min: 0, max: 100, step: 1, value: 84, label: 'Điểm rèn luyện' })}
              </div>

              <div id="d-form-box" class="glass-card stack-sm hidden" style="padding:20px;">
                <div class="between" style="flex-wrap:wrap;">
                  <span id="d-formula-chip" class="badge b-accent tabular">D = 65 + 0 − 0 = 65 → Khá</span>
                  <button type="button" id="btn-d-reset" class="btn btn-glass btn-sm">Đặt lại phiếu</button>
                </div>
                <label class="row" style="gap:6px;font-size:12.5px;cursor:pointer;"><input id="d-auto-gpa" type="checkbox" class="chk" checked/>Tự cộng mục B.I.1 theo điểm trung bình học tập hệ 10</label>
                <div class="glass-sub between" style="padding:10px 12px;font-size:12.5px;"><span>${DRL_AUTO_STUDY_TIER.label}</span><strong id="dv-auto-study" class="tabular" style="color:var(--ok);">+0đ</strong></div>
                <div id="d-acc-root" class="stack-xs">
                  ${[...DRL_PLUS.map(g=>({g,bag:'plus',sign:'+',clr:'var(--ok)'})), ...DRL_MINUS.map(g=>({g,bag:'minus',sign:'−',clr:'var(--bad)'}))].map(({g,bag,sign,clr}) => `
                    <div class="acc-item ${g.open?'is-open':''}" id="acc-${g.id}">
                      <button type="button" class="acc-head" data-acc="acc-${g.id}"><span style="color:${bag==='minus'?'var(--bad)':'var(--ink)'};">${g.title}</span><span class="acc-chev">▼</span></button>
                      <div class="acc-body"><div class="acc-inner stack-xs" style="padding:0 14px 12px;">
                        ${g.items.map(it=>`<div class="stack-xs" style="font-size:12.5px;padding:5px 0;"><div class="between" style="gap:8px;"><span><strong>${it.no}.</strong> ${it.label} <strong style="color:${clr};">(${sign}${it.pts})</strong></span>
                          <div class="row" style="gap:6px;flex-shrink:0;"><button type="button" data-dstep="${bag}:${it.id}:-1" class="btn btn-glass btn-sm" style="padding:2px 9px;">−</button>
                          <span id="dv-${bag}-${it.id}" class="tabular" style="min-width:16px;text-align:center;font-weight:700;">0</span>
                          <button type="button" data-dstep="${bag}:${it.id}:1" class="btn ${bag==='plus'?'btn-soft':'btn-danger'} btn-sm" style="padding:2px 9px;">+</button></div></div>
                          ${it.hasNote?`<input type="text" class="in in-sm" data-dnote="${bag}:${it.id}" placeholder="Ghi chú thành tích / vi phạm (không bắt buộc)" />`:''}</div>`).join('')}
                      </div></div>
                    </div>`).join('')}
                </div>
                <select id="d-sanction" class="in in-sm"><option value="none">Không có trường hợp đặc biệt</option><option value="khientrach">Kỷ luật khiển trách (tối đa loại Khá)</option><option value="canhcao">Kỷ luật cảnh cáo (tối đa Trung bình)</option><option value="khonghop">Không dự họp xét, không lý do (hạ một bậc)</option><option value="khongnop">Không nộp phiếu (loại Kém)</option><option value="dinhchi">Đang bị đình chỉ học tập (không đánh giá)</option></select>
                <div class="glass-sub stack-xs" style="padding:12px;font-size:11.5px;line-height:1.5;"><strong>Ghi chú đặc biệt theo phiếu ĐRL</strong>${DRL_SPECIAL_NOTES.map(n=>`<div>• ${esc(n)}</div>`).join('')}</div>
              </div>

              <div class="glass-card stack-sm" style="padding:20px;">
                <div class="between" style="flex-wrap:wrap;">
                  <strong>Điều kiện &amp; So sánh QĐ 863 vs QĐ 748</strong>
                  <label class="row" style="gap:6px;font-size:12px;cursor:pointer;"><input id="hb-final" type="checkbox" class="chk"/>Kỳ cuối (≥ 8 TC)</label>
                </div>
                <div id="hb-checks" class="stack-xs" style="font-size:12.5px;"></div>
                <div class="row-wrap" style="font-size:12.5px;">
                  <label class="row" style="gap:6px;cursor:pointer;"><input id="hb-nodisc" type="checkbox" class="chk" checked/>Không kỷ luật</label>
                  <label class="row" style="gap:6px;cursor:pointer;"><input id="hb-noretake" type="checkbox" class="chk" checked/>Không học lại/cải thiện</label>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                  <div><label class="field-label" for="hb-tuition">Học phí / 1 TC (VNĐ)</label><input id="hb-tuition" type="number" class="in in-sm tabular" value="550000" /></div>
                  <div><label class="field-label" for="hb-avgcr">TC bình quân (QĐ 748 cũ)</label><input id="hb-avgcr" type="number" class="in in-sm tabular" value="18" /></div>
                </div>
              </div>
            </div>

            <div class="col-5 sticky-col stack-md">
              <div class="glass-card tilt-card between" style="padding:20px;">
                ${waveGaugeMarkup('drl-gauge', 118)}
                <div style="text-align:right;">
                  <div class="soft" style="font-size:11.5px;text-transform:uppercase;">Điểm rèn luyện</div>
                  <div id="d-out-score" class="tight tabular" style="font-size:32px;font-weight:800;">84 / 100</div>
                  <div id="d-out-note" class="soft" style="font-size:11.5px;margin-top:3px;">Giữ ≥ 65đ để xét HB</div>
                </div>
              </div>
              <div class="glass-card tilt-card stack-sm" style="padding:20px;">
                <div class="between" style="align-items:flex-start;">
                  <div><div class="soft" style="font-size:11px;text-transform:uppercase;">QĐ 863/2025 (Hiện hành)</div><div id="hb-amt-863" class="tight tabular" style="font-size:30px;font-weight:800;">0đ</div></div>
                  <span id="hb-badge" class="badge b-bad">Chưa đạt</span>
                </div>
                <div class="glass-sub between" style="padding:10px 12px;font-size:12.5px;">
                  <span class="muted">So sánh QĐ 748/2018 (cũ):</span>
                  <strong id="hb-amt-748" class="tabular">0đ</strong>
                </div>
                <p id="hb-tip" class="muted" style="font-size:12.5px;line-height:1.45;"></p>
                <div class="bar-track"><div id="hb-bar" class="bar-fill" style="width:12%;"></div></div>
              </div>
            </div>
          </div>
        </div>`;

             document.getElementById('btn-dmode-slider').addEventListener('click', event => { getSem().drl.mode = 'slider'; saveNow(); updateDrlDynamic(); syncLiquidGlassPill(event.currentTarget.closest('.lg-track'), event.currentTarget, { animate:true }); });
       document.getElementById('btn-dmode-form').addEventListener('click', event => { getSem().drl.mode = 'form'; saveNow(); syncDrlControls(); updateDrlDynamic(); syncLiquidGlassPill(event.currentTarget.closest('.lg-track'), event.currentTarget, { animate:true }); });
      document.getElementById('d-auto-gpa').addEventListener('change', e => { getSem().drl.autoGpaSync = e.target.checked; scheduleSave(); updateDrlDynamic(); });
      document.getElementById('btn-d-reset').addEventListener('click', () => { getSem().drl = defaultDrl(); saveNow(); syncDrlControls(); updateDrlDynamic(); showToast('Đã đặt lại phiếu ĐRL.'); });
      document.getElementById('d-sanction').addEventListener('change', e => { getSem().drl.sanction = e.target.value; scheduleSave(); updateDrlDynamic(); });
      document.getElementById('d-acc-root').addEventListener('click', e => {
        const b = e.target.closest('[data-dstep]'); if (!b) return;
        const [bag, id, delta] = b.dataset.dstep.split(':'), d = getSem().drl;
        d[bag][id] = Math.max(0, (Number(d[bag][id]) || 0) + Number(delta));
        document.getElementById(`dv-${bag}-${id}`).textContent = String(d[bag][id]);
        scheduleSave(); updateDrlDynamic();
      });
      document.getElementById('d-acc-root').addEventListener('input', e => {
        const field = e.target.closest('[data-dnote]'); if (!field) return;
        const [bag, id] = field.dataset.dnote.split(':');
        const d = getSem().drl; d.notes ||= {}; d.notes[`${bag}:${id}`] = field.value;
        scheduleSave();
      });
      document.getElementById('hb-final').addEventListener('change', e => { getSem().isFinalTerm = e.target.checked; scheduleSave(); updateDrlDynamic(); });
      document.getElementById('hb-nodisc').addEventListener('change', e => { getSem().drl.noDiscipline = e.target.checked; scheduleSave(); updateDrlDynamic(); });
      document.getElementById('hb-noretake').addEventListener('change', e => { getSem().drl.noRetakeOk = e.target.checked; scheduleSave(); updateDrlDynamic(); });
      document.getElementById('hb-tuition').addEventListener('input', e => { state.settings.tuitionPerCredit = +e.target.value || 550000; scheduleSave(); queueUpdate('drl'); });
      document.getElementById('hb-avgcr').addEventListener('input', e => { state.settings.avgCredits748 = +e.target.value || 18; scheduleSave(); queueUpdate('drl'); });
      bindSlider('drl-slider', { gaugeId: 'drl-gauge', formatVal: v => `${v}đ`, onInput: v => { getSem().drl.directScore = Math.round(v); scheduleSave(); queueUpdate('drl'); } });
    }
    function syncDrlControls() {
      const sem = getSem(), d = sem.drl;
      setSliderVal('drl-slider', d.directScore, v => `${v}đ`);
      document.getElementById('d-auto-gpa').checked = d.autoGpaSync !== false;
      document.getElementById('d-sanction').value = d.sanction || 'none';
      document.getElementById('hb-final').checked = !!sem.isFinalTerm;
      document.getElementById('hb-nodisc').checked = d.noDiscipline !== false;
      document.getElementById('hb-noretake').checked = d.noRetakeOk !== false;
      document.getElementById('hb-tuition').value = String(state.settings.tuitionPerCredit || 550000);
      document.getElementById('hb-avgcr').value = String(state.settings.avgCredits748 || 18);
      DRL_PLUS.forEach(g => g.items.forEach(it => {
        const s = document.getElementById(`dv-plus-${it.id}`); if (s) s.textContent = String(d.plus?.[it.id] || 0);
      }));
      DRL_MINUS.forEach(g => g.items.forEach(it => {
        const s = document.getElementById(`dv-minus-${it.id}`); if (s) s.textContent = String(d.minus?.[it.id] || 0);
      }));
      document.querySelectorAll('[data-dnote]').forEach(field => {
        const [bag, id] = field.dataset.dnote.split(':');
        field.value = d.notes?.[`${bag}:${id}`] || '';
      });
    }
    function updateDrlDynamic() {
      const sem = getSem(), d = sem.drl, drl = computeDrl(d, sem), hb = computeScholarship(sem);
      document.getElementById('btn-dmode-slider').className = 'btn-seg ' + (d.mode==='slider'?'is-active':'');
      document.getElementById('btn-dmode-form').className = 'btn-seg ' + (d.mode==='form'?'is-active':'');
      document.getElementById('d-slider-box').classList.toggle('hidden', d.mode!=='slider');
      document.getElementById('d-form-box').classList.toggle('hidden', d.mode!=='form');
      document.getElementById('d-quick-badge').textContent = `${drl.score}đ · ${drl.label}`;
      document.getElementById('d-formula-chip').textContent = `ĐRL = ${DRL_DEFAULT_SCORE} + ${drl.plus} − ${drl.minus} = ${drl.score} → ${drl.label}`;
      const autoLine = document.getElementById('dv-auto-study');
      if (autoLine) autoLine.textContent = d.autoGpaSync ? `+${drl.autoBonus}đ${drl.autoTier ? ` · ${drl.autoTier.label}` : ' · chưa đạt ngưỡng'}` : 'Tắt tự cộng';
      setWaveGauge('drl-gauge', drl.score, drl.color, String(drl.score), drl.label);
      document.getElementById('d-out-score').textContent = `${drl.score} / 100`;
      document.getElementById('d-out-note').textContent = drl.note || 'Lưu riêng cho từng học kỳ';

      document.getElementById('hb-checks').innerHTML = hb.checks.map(c => `<div class="glass-sub row" style="padding:7px 12px;gap:8px;"><span>${c.ok?'✓':'✗'}</span><span style="color:${c.ok?'var(--ink)':'var(--bad)'};">${esc(c.txt)}</span></div>`).join('');
      const a863 = document.getElementById('hb-amt-863');
      a863.textContent = hb.allOk ? fmtVND(hb.amt863) : 'Chưa đạt';
      a863.style.color = hb.allOk ? 'var(--ok)' : 'var(--bad)';
      document.getElementById('hb-amt-748').textContent = hb.allOk ? `${fmtVND(hb.amt748)} (×${fmt(hb.c748,1)})` : '0đ';
      const bg = document.getElementById('hb-badge'); bg.textContent = hb.level; bg.className = 'badge ' + hb.cls;
      document.getElementById('hb-tip').textContent = hb.tip;
      document.getElementById('hb-bar').style.width = hb.allOk ? (hb.level==='Xuất sắc'?'100%':hb.level==='Giỏi'?'72%':'45%') : '12%';
    }

    /* =====================================================================
       K. BUILD TAB 5 — GRADUATION GOAL
    ===================================================================== */
    function buildGoalView() {
      document.getElementById('view-goal').innerHTML = `
        <div class="stack-md">
          <div><h1 class="tight" style="font-size:30px;font-weight:800;">Mục tiêu tốt nghiệp</h1><p class="muted" style="font-size:13.5px;">Dự báo CPA phần còn lại &amp; ngưỡng 5% tín chỉ học lại.</p></div>
          <div class="grid-12 perspective-stage">
            <div class="col-7 glass-card stack-md" style="padding:22px;">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <div><label class="field-label" for="g-og">CPA hệ 4 cũ (nếu có)</label><input id="g-og" type="number" step="0.01" min="0" max="4" class="in tabular" placeholder="Bỏ trống nếu năm 1" /></div>
                <div><label class="field-label" for="g-oc">TC tích lũy cũ</label><input id="g-oc" type="number" min="0" class="in tabular" placeholder="0" /></div>
              </div>
              <div class="row-wrap"><span class="field-label" style="margin:0;">Tổng TC toàn khóa:</span>
                <button type="button" data-gcr="136" class="btn btn-sm btn-glass">136 TC · Cử nhân</button>
                <button type="button" data-gcr="155" class="btn btn-sm btn-glass">155 TC · Kỹ sư</button>
                <button type="button" data-gcr="167" class="btn btn-sm btn-glass">167 TC · CNTT CL</button>
                <input id="g-tc" type="number" class="in in-sm tabular" style="width:74px;" value="136" />
              </div>
              <div class="row-wrap" id="g-tgs">${[[2.0,'TB · 2,00'],[2.5,'Khá · 2,50'],[3.2,'Giỏi · 3,20'],[3.6,'XS · 3,60']].map(([v,l])=>`<button type="button" data-gt="${v}" class="btn btn-sm btn-glass">${l}</button>`).join('')}</div>
              <div class="glass-sub stack-xs" style="padding:16px;">
                <div class="between"><strong style="font-size:13px;">Thử GPA phần còn lại</strong><span id="g-sim-out" class="badge b-accent tabular">3,40</span></div>
                ${sliderMarkup('g-slider', { min: 0, max: 4, step: 0.01, value: 3.40, label: 'Thử GPA phần còn lại' })}
              </div>
              <div class="acc-item" id="acc-gchk">
                <button type="button" class="acc-head" data-acc="acc-gchk"><span id="g-chk-title">Kiểm tra môn tính tích lũy</span><span class="acc-chev">▼</span></button>
                <div class="acc-body"><div class="acc-inner stack-xs" id="g-chk-list" style="padding:0 14px 12px;font-size:12.5px;"></div></div>
              </div>
            </div>
            <div class="col-5 sticky-col stack-md">
              <div class="glass-card tilt-card stack-sm" style="padding:22px;text-align:center;">
                <div class="soft" style="font-size:11.5px;text-transform:uppercase;">Dự báo CPA tốt nghiệp</div>
                <div style="display:flex;justify-content:center;padding:6px 0;">${waveGaugeMarkup('goal-gauge', 132)}</div>
                <div id="g-verdict" class="muted" style="font-size:13px;line-height:1.45;"></div>
              </div>
              <div class="glass-card stack-xs" style="padding:18px;">
                <div class="between"><strong style="font-size:13.5px;">Ngưỡng 5% học lại</strong><span id="g-ret-b" class="badge b-ok tabular">0,0%</span></div>
                <div class="bar-track"><div id="g-ret-bar" class="bar-fill" style="width:0%;"></div></div>
                <div class="soft" style="font-size:11.5px;">Vượt 5% tổng TC có thể bị hạ 1 bậc bằng Giỏi / Xuất sắc.</div>
              </div>
            </div>
          </div>
        </div>`;
      document.getElementById('g-og').addEventListener('input', e => { state.goal.oldGpa4 = e.target.value; scheduleSave(); queueUpdate('goal'); });
      document.getElementById('g-oc').addEventListener('input', e => { state.goal.oldCredits = e.target.value; scheduleSave(); queueUpdate('goal'); });
      document.getElementById('g-tc').addEventListener('input', e => { state.goal.totalCredits = +e.target.value || 136; scheduleSave(); queueUpdate('goal'); });
      document.querySelectorAll('[data-gcr]').forEach(b => b.addEventListener('click', () => { state.goal.totalCredits = +b.dataset.gcr; document.getElementById('g-tc').value = String(state.goal.totalCredits); scheduleSave(); updateGoalDynamic(); }));
      document.getElementById('g-tgs').addEventListener('click', e => { const b = e.target.closest('[data-gt]'); if (!b) return; state.goal.targetGpa = +b.dataset.gt; scheduleSave(); updateGoalDynamic(); });
      document.getElementById('g-chk-list').addEventListener('change', e => {
        const c = e.target.closest('[data-gc]'); if (!c) return;
        const [sid, cid] = c.dataset.gc.split(':'), sem = state.semesters.find(s => s.id === sid);
        const co = sem && sem.courses.find(x => x.id === cid); if (co) { co.includeGoal = c.checked; scheduleSave(); updateGoalDynamic(); }
      });
      bindSlider('g-slider', { gaugeId: 'goal-gauge', formatVal: v => fmt(v, 2), onInput: v => { state.goal.simFutureGpa = v; scheduleSave(); queueUpdate('goal'); } });
    }
    function renderGoalChecklist() {
      const arr = []; state.semesters.forEach(s => s.courses.forEach(c => { if (c.type !== 'pf') arr.push({ sid: s.id, sn: displaySemesterName(s), c }); }));
      document.getElementById('g-chk-title').textContent = `Kiểm tra môn tính tích lũy (${arr.filter(x=>x.c.includeGoal!==false).length}/${arr.length})`;
      document.getElementById('g-chk-list').innerHTML = !arr.length ? '<span class="soft">Chưa có môn tính GPA.</span>' : arr.map(({sid,sn,c}) =>
        `<label class="between" style="cursor:pointer;"><span class="row" style="gap:6px;"><input type="checkbox" class="chk" data-gc="${sid}:${c.id}" ${c.includeGoal!==false?'checked':''}/>${esc(c.name)} <span class="soft">(${esc(sn)})</span></span><strong class="tabular">${c.credits} TC · ${c.letter}</strong></label>`).join('');
    }
    function updateGoalDynamic() {
      const g = state.goal;
             document.querySelectorAll('[data-gt]').forEach(b => b.className = 'btn btn-sm ' + (+b.dataset.gt===+g.targetGpa?'btn-primary':'btn-glass'));

      document.getElementById('g-sim-out').textContent = fmt(g.simFutureGpa, 2);
      let sCr = 0, sSum = 0, rCr = 0;
      state.semesters.forEach(s => s.courses.forEach(c => {
        if (c.type === 'pf') return;
        const cr = +c.credits || 0, gr = scoreToGrade(c.final10 ?? 0);
        if (c.isRetake || !gr.pass) rCr += cr;
        if (c.includeGoal === false) return;
        sCr += cr; sSum += gr.g4 * cr;
      }));
      const oCr = +g.oldCredits || 0, oG = +g.oldGpa4 || 0, tot = Math.max(1, +g.totalCredits || 136);
      const curSum = oG * oCr + sSum, rem = Math.max(0, tot - oCr - sCr), target = +g.targetGpa || 3.2;
      const need = rem > 0 ? (target * tot - curSum) / rem : 0;
      const sim = (curSum + (+g.simFutureGpa || 0) * rem) / tot;
      const rk = rankFromGpa4(sim);
      setWaveGauge('goal-gauge', (sim / 4) * 100, need > 4 ? 'var(--bad)' : rk.color, fmt(sim, 2), rk.label);
      document.getElementById('g-verdict').textContent = rem > 0
        ? `Cần tối thiểu ${fmt(Math.max(0,need),2)} cho ${rem} TC còn lại để đạt ${fmt(target,2)}. ${need > 4 ? 'Ngoài khả năng (> 4,00).' : sim + 1e-9 >= target ? 'Kịch bản hiện tại ĐẠT mục tiêu!' : 'Chưa chạm mục tiêu.'}`
        : `Đã đủ ${tot} TC · CPA: ${fmt(sim,2)} (${rk.label}).`;
      const rp = (rCr / tot) * 100, rb = document.getElementById('g-ret-b');
      rb.textContent = `${fmt(rp,1)}%`; rb.className = 'badge tabular ' + (rp>5?'b-bad':rp>3?'b-warn':'b-ok');
      const rbar = document.getElementById('g-ret-bar'); rbar.style.width = `${clamp(rp*12,0,100)}%`;
      rbar.style.background = rp>5?'var(--bad)':rp>3?'var(--warn)':'var(--ok)';
    }

    /* =====================================================================
       L. MODALS (SMOOTH OPEN/CLOSE)
    ===================================================================== */
        const curriculumCache = new Map();
    let currentCurriculumCatalog = { key: '', courses: [], loaded: false, error: '' };
    const courseProfileKey = profile => `${profile?.cohort || ''}|${normKey(profile?.major || '')}`;
    function readStudentProfile() {
      try { return JSON.parse(localStorage.getItem('cng_student_profile') || 'null'); } catch { return null; }
    }
    async function loadStudentCurriculum(profile = readStudentProfile(), force = false) {
      if (!profile?.cohort || !profile?.major) return { ok:false, reason:'missing-profile', courses:[] };
      const key = courseProfileKey(profile);
      if (force) curriculumCache.delete(profile.cohort);
      const result = await getCurriculum(profile.cohort);
      const major = result.data && !result.fallback ? extractMajorEntry(result.data, profile.major) : null;
      if (result.fallback) return { ok:false, reason:'cohort-data-missing', result, courses:[] };
      if (!result.data || !major || major.missingDetails || !Array.isArray(major.courses) || !major.courses.length || major.unopened) {
        return { ok:false, reason:'curriculum-unavailable', result, major, courses:[] };
      }
      if (courseProfileKey(readStudentProfile()) === key) currentCurriculumCatalog = { key, courses:major.courses, loaded:true, error:'' };
      return { ok:true, key, profile, result, major, courses:major.courses };
    }
    function courseMatchesCatalog(saved, course) {
                const savedCode = formatCourseCode(saved?.code).toLocaleLowerCase('vi');
          const courseCode = formatCourseCode(course?.code).toLocaleLowerCase('vi');
          if (savedCode && courseCode) return savedCode === courseCode;
      return normKey(saved?.name) === normKey(course?.name);
    }
    function currentCatalogMatch(course) {
      const profile = readStudentProfile();
      if (!profile?.cohort || !profile?.major || currentCurriculumCatalog.key !== courseProfileKey(profile) || !currentCurriculumCatalog.loaded) return false;
      return currentCurriculumCatalog.courses.some(item => courseMatchesCatalog(course, item));
    }
    const normalizeSearch = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLocaleLowerCase('vi').trim().replace(/\s+/g, ' ');
    const normalizeMajorKey = value => normalizeSearch(value).replace(/[\s\-‐‑‒–—_./]+/g, '');
    async function getCurriculum(cohort) {
      if (curriculumCache.has(cohort)) return curriculumCache.get(cohort);
      const promise = (async () => {
        const load = async name => {
          const path = `./UNETI_2026_${name}.json`;
          const res = await fetch(`${path}?v=20261225`, { cache: 'no-store' });
          if (!res.ok) throw new Error(`HTTP ${res.status}: không tìm thấy ${path}`);
          const contentType = res.headers.get('content-type') || '';
          if (!/json/i.test(contentType)) throw new Error(`Phản hồi không phải JSON (${contentType || 'không có content-type'}): ${path}`);
          let data;
          try { data = await res.json(); } catch { throw new Error(`File JSON sai cú pháp: ${path}`); }
                     if (!data || typeof data !== 'object') throw new Error(`Cấu trúc CTĐT không hợp lệ: ${path} không phải object JSON`);

          return data;
        };
        try {
          if (!['K18','K19','K20'].includes(cohort)) throw new Error(`Khóa không hợp lệ: ${cohort || '(trống)'}`);
          const data = await load(cohort);
          return { data, fallback: false, note: '' };
        } catch (error) {
          if ((cohort === 'K18' || cohort === 'K19') && /^HTTP 404:/.test(error.message)) {
            try {
              const data = await load('K20');
              return { data, fallback: true, note: `Chưa có dữ liệu riêng cho ${cohort}, đang dùng khung môn K20 đối chiếu.` };
            } catch (fallbackError) { error = fallbackError; }
          }
          console.warn('Không tải được CTĐT:', error);
          return { data: null, fallback: false, note: '', error: error.message || 'Lỗi không xác định khi nạp CTĐT' };
        }
      })();
      curriculumCache.set(cohort, promise);
      return promise;
    }
         function normKey(value) {
       return String(value ?? '').normalize('NFC').toLocaleLowerCase('vi')
         .replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
         .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
     }
     function extractMajorEntry(data, selectedMajor, aliasMap = window.CNG_MAJOR_ALIAS_MAP) {
       if (!data || typeof data !== 'object') return null;
       const aliases = aliasMap instanceof Map ? [...aliasMap.entries()] : Object.entries(aliasMap || {});
       const selectedKey = normKey(selectedMajor);
       const canonical = aliases.find(([alias]) => normKey(alias) === selectedKey)?.[1]
         || aliases.find(([, full]) => normKey(full) === selectedKey)?.[1]
         || String(selectedMajor || '');
       const canonicalKey = normKey(canonical);
       const targets = new Set([selectedKey, canonicalKey]);
       aliases.forEach(([alias, full]) => {
         if (normKey(full) === canonicalKey) targets.add(normKey(alias));
       });
       const metadataRows = Array.isArray(data.tong_hop) ? data.tong_hop : [];
       const read = (obj, keys) => {
         for (const key of keys) if (obj?.[key] !== undefined && obj[key] !== null && obj[key] !== '') return obj[key];
         return '';
       };
       const identityValues = (value, key = '') => {
         if (!value || typeof value !== 'object') return [key];
         return [key, value.fullName, value.name, value['Ngành'], value['Tên sheet'], value.id,
           value['Mã ngành'], value.ma_nganh, value.maNganh, value.code];
       };
       const matches = value => identityValues(value).some(item => targets.has(normKey(item)));
       const summary = metadataRows.find(row => row && typeof row === 'object' &&
         [row['Ngành'], row['Tên sheet'], row['Mã ngành'], row.ma_nganh, row.maNganh].some(value => targets.has(normKey(value))));
       if (summary) {
         [summary['Mã ngành'], summary['Tên sheet'], summary['Ngành']].forEach(value => { if (value !== '') targets.add(normKey(value)); });
       }
       const courseLike = item => item && typeof item === 'object' && !Array.isArray(item) &&
         ['code','ma_hp','Mã học phần','Mã HP','name','ten_hp','Tên học phần','Tên môn','tc','credits','Số tín chỉ','STC']
           .some(key => item[key] !== undefined);
       const normalizeRows = rows => rows.filter(courseLike).map(course => {
                   const rawTc = read(course, ['tc','credits','Số tín chỉ','STC']);
          const tc = Number(String(rawTc).replace(',', '.')) || 0;
          const code = formatCourseCode(read(course, ['code','ma_hp','Mã học phần','Mã HP']));
         const name = read(course, ['name','ten_hp','Tên học phần','Tên môn']);
         const group = read(course, ['group','nhom','Nhóm kiến thức','Khối kiến thức']) || 'Khác';
         const req = read(course, ['req','type','Bắt buộc / Tự chọn','Loại']);
         const nonGpaText = normKey(`${name} ${group}`);
         return { ...course, code:String(code || ''), name:String(name || ''), tc, group:String(group), req:String(req || ''),
           nonGpa:Boolean(course.nonGpa) || /gdtc|gdqp|giao duc the chat|giao duc quoc phong/.test(nonGpaText) };
       }).filter(course => course.code && Number.isFinite(course.tc) && course.tc > 0);
       const rowsFrom = value => {
         if (Array.isArray(value)) {
           const rows = normalizeRows(value);
           return rows.length ? rows : null;
         }
         if (!value || typeof value !== 'object') return null;
         const namedLists = ['courses','subjects','courseList','course_list','hoc_phan','danh_sach_hoc_phan','mon_hoc','môn học','Học phần'];
         for (const key of namedLists) if (Array.isArray(value[key])) {
           const rows = normalizeRows(value[key]); if (rows.length) return rows;
         }
         for (const child of Object.values(value)) if (Array.isArray(child)) {
           const rows = normalizeRows(child); if (rows.length) return rows;
         }
         const mappedRows = Object.values(value).filter(courseLike);
         const rows = normalizeRows(mappedRows);
         return rows.length ? rows : null;
       };
       const containers = ['majors','sheets','chi_tiet','nganh','programs','data'].map(key => data[key]).filter(Boolean);
       containers.push(data);
       const candidates = [], seen = new Set();
       const addCandidate = (key, value, depth = 0) => {
         if (!value || typeof value !== 'object' || value === data.tong_hop || seen.has(value)) return;
         seen.add(value); candidates.push({ key, value });
         if (depth < 1 && !Array.isArray(value)) Object.entries(value).forEach(([childKey, child]) => {
           if (childKey !== 'tong_hop') addCandidate(childKey, child, depth + 1);
         });
       };
       containers.forEach(container => {
         if (Array.isArray(container)) container.forEach((value, index) => addCandidate(String(index), value));
         else if (container && typeof container === 'object') Object.entries(container).forEach(([key, value]) => {
           if (key !== 'tong_hop') addCandidate(key, value);
         });
       });
       for (const candidate of candidates) {
         const matched = targets.has(normKey(candidate.key)) || matches(candidate.value);
         if (!matched) continue;
         let courses = rowsFrom(candidate.value);
         if (!courses && candidate.value && !Array.isArray(candidate.value)) {
           for (const [key, child] of Object.entries(candidate.value)) {
             if (key === 'tong_hop' || !child || typeof child !== 'object') continue;
             courses = rowsFrom(child);
             if (courses) break;
           }
         }
         if (courses) {
           const code = read(candidate.value, ['Mã ngành','ma_nganh','maNganh','id']) || summary?.['Mã ngành'] || '';
           return { ...candidate.value, courses, fullName:String(read(candidate.value, ['fullName','name','Ngành','Tên sheet']) || summary?.['Ngành'] || canonical),
             maNganh:code, tcChuan:read(candidate.value, ['tcChuan','TC chuẩn (PDF)']) || summary?.['TC chuẩn (PDF)'] || '',
             soHp:read(candidate.value, ['soHp','Số HP']) || summary?.['Số HP'] || '',
             status:read(candidate.value, ['status','Trạng thái']) || summary?.['Trạng thái'] || '',
             unopened:/chua mo|chua tuyen|unopened/.test(normKey(read(candidate.value, ['status','Trạng thái']) || summary?.['Trạng thái'])) };
         }
       }
       if (summary) return { courses:[], missingDetails:true, fullName:String(summary['Ngành'] || canonical), maNganh:summary['Mã ngành'] || '',
         tcChuan:summary['TC chuẩn (PDF)'] || '', soHp:summary['Số HP'] || '', status:summary['Trạng thái'] || '',
         unopened:/chua mo|chua tuyen|unopened/.test(normKey(summary['Trạng thái'])) };
       return null;
     }
           function findCurriculumMajor(data, selectedMajor) {
        return extractMajorEntry(data, selectedMajor);
      }
      const majorCoursesCache = new Map();
      async function ensureMajorCoursesLoaded(cohort, major, force = false) {
        const cacheKey = `${String(cohort || '').trim()}__${normKey(major)}`;
        if (!cohort || !major) return { ok:false, reason:'missing-profile', courses:[], error:'Cần chọn Khóa và Ngành trước khi tải danh sách môn.' };
        if (force) { majorCoursesCache.delete(cacheKey); curriculumCache.delete(cohort); }
        if (majorCoursesCache.has(cacheKey)) return majorCoursesCache.get(cacheKey);
        const promise = (async () => {
          const result = await getCurriculum(cohort);
          if (result.fallback) return { ok:false, reason:'cohort-data-missing', result, courses:[], error:result.note };
          if (result.error || !result.data || typeof result.data !== 'object') return { ok:false, reason:'load-error', result, courses:[], error:result.error || 'Không đọc được cấu trúc CTĐT.' };
          const entry = extractMajorEntry(result.data, major);
          if (!entry || entry.missingDetails || !Array.isArray(entry.courses) || !entry.courses.length || entry.unopened) {
            return { ok:false, reason:entry?.unopened ? 'unopened' : 'curriculum-unavailable', result, major:entry, courses:[], error:entry?.unopened ? `Ngành ${major} chưa mở trong CTĐT ${cohort}.` : `Không có danh sách môn khả dụng cho ${major} (${cohort}); ngành có thể chưa mở hoặc file chưa có chi tiết.` };
          }
          const profile = readStudentProfile();
          const key = courseProfileKey({ cohort, major });
          if (profile?.cohort === cohort && normKey(profile.major) === normKey(major)) currentCurriculumCatalog = { key, courses:entry.courses, loaded:true, error:'' };
          return { ok:true, key, profile:{ cohort, major }, result, major:entry, courses:entry.courses };
        })();
        majorCoursesCache.set(cacheKey, promise);
        const loaded = await promise;
        if (!loaded.ok) majorCoursesCache.delete(cacheKey);
        return loaded;
      }
      function levenshtein(a, b) {
        if (Math.abs(a.length - b.length) > 2) return 3;
        let prev = Array.from({length:b.length + 1}, (_, i) => i);
        for (let i = 1; i <= a.length; i++) {
          const row = [i];
          for (let j = 1; j <= b.length; j++) row[j] = Math.min(row[j-1] + 1, prev[j] + 1, prev[j-1] + (a[i-1] === b[j-1] ? 0 : 1));
          if (Math.min(...row) > 2) return 3;
          prev = row;
        }
        return prev[b.length];
      }
      function searchMajorCourses(courses, query) {
        const raw = String(query ?? '').trim();
        if (!raw) return (courses || []).map((course, index) => ({ course, index, score:0 }));
        const q = normKey(raw), qCode = /^\d+$/.test(raw) ? formatCourseCode(raw) : '';
        const tokens = q.split(' ').filter(Boolean);
        return (courses || []).map((course, index) => {
          const name = normKey(course.name), code = normKey(formatCourseCode(course.code)), full = normKey(`${formatCourseCode(course.code)} ${course.name || ''}`);
          let score = 0;
          if ((qCode && formatCourseCode(course.code) === qCode) || code === q || name === q) score = 10000;
          else if (name.startsWith(q) || code.startsWith(q)) score = 8000;
          else if (name.includes(q) || code.includes(q)) score = 7000;
          else {
            const words = full.split(' ');
            if (tokens.every(token => words.some(word => word.includes(token)))) score = 6000 + tokens.length;
            else {
              const tokenScores = tokens.map(token => {
                let best = 0;
                for (const word of words) {
                  if (word.includes(token) || token.includes(word)) best = Math.max(best, 2);
                  else if (token.length >= 4 && word.length >= 4 && levenshtein(token, word) <= 2) best = Math.max(best, 1);
                }
                return best;
              });
              if (tokenScores.every(Boolean)) score = 4000 + tokenScores.reduce((sum, value) => sum + value, 0);
            }
          }
          return { course, index, score };
        }).filter(item => item.score > 0).sort((a,b) => b.score - a.score || normKey(a.course.name).localeCompare(normKey(b.course.name))).slice(0,40);
      }

          window.CNG_GET_CURRICULUM = getCurriculum;
         window.CNG_ENSURE_MAJOR_COURSES_LOADED = ensureMajorCoursesLoaded;
     window.CNG_EXTRACT_MAJOR_ENTRY = extractMajorEntry;
     window.CNG_FIND_CURRICULUM_MAJOR = findCurriculumMajor;

         function closeTransientOverlays() {
       const root = document.getElementById('overlay-root');
       if (root) {
         root.dataset.coursePickerToken = '';
         root.classList.remove('is-open', 'palette-preview');
         root.innerHTML = '';
       }
       window.dispatchEvent(new CustomEvent('cng:close-overlays'));
       document.querySelectorAll('.cng-modal-backdrop, .cng-stu-backdrop').forEach(backdrop => {
         backdrop.classList.remove('is-open', 'is-closing');
         backdrop.setAttribute('aria-hidden', 'true');
       });
       document.getElementById('cngMajorOptions')?.classList.remove('is-open');
       document.body.style.removeProperty('overflow');
     }
     async function routeToSemesterAction(action) {
       closeTransientOverlays();
       const sem = getSem();
       if (!Array.isArray(sem.courses)) sem.courses = [];
       if (!state.semesters.includes(sem)) state.semesters.push(sem);
       if (state.activeTab !== 'sem') {
         switchTab('sem');
         await new Promise(resolve => setTimeout(resolve, 210));
         await new Promise(resolve => requestAnimationFrame(resolve));
       }
               if (action === 'major') openCoursePickerOrProfile('multi');
        else if (action === 'manual') openCoursePickerOrProfile('singleToCalc');
           }
         function openCoursePickerOrProfile(mode = 'multi') {
      let profile = null;
      try { profile = JSON.parse(localStorage.getItem('cng_student_profile') || 'null'); } catch {}
              if (!profile?.cohort || !profile?.major) { window.dispatchEvent(new CustomEvent('cng:edit-student-profile')); return; }
        openCoursePicker(profile, mode);

    }
          async function openCoursePicker(profile, pickerMode = 'multi') {
        profile = readStudentProfile() || profile;
        const root = document.getElementById('overlay-root');
        const token = String(Date.now()) + Math.random();

      root.dataset.coursePickerToken = token;
             openModal(`<div class="glass-modal modal-body stack-sm course-picker-modal" style="max-width:760px;"><div class="between"><div><h2 class="tight" style="font-size:21px;font-weight:800;">${pickerMode === 'singleToCalc' ? 'Chọn môn để tính điểm' : 'Chọn môn theo ngành'}</h2><p id="course-picker-meta" class="soft course-picker-note">Đang tải chương trình đào tạo…</p></div><button type="button" id="course-picker-close" class="btn btn-glass btn-sm">Đóng</button></div><div id="course-picker-content" class="stack-sm"><div class="soft course-picker-note">Đang tải dữ liệu CTĐT…</div></div></div>`, r => r.querySelector('#course-picker-close').addEventListener('click', closeModal));

              const loaded = await ensureMajorCoursesLoaded(profile.cohort, profile.major);
        if (root.dataset.coursePickerToken !== token) return;
        const result = loaded.result || await getCurriculum(profile.cohort);
        const content = root.querySelector('#course-picker-content'), meta = root.querySelector('#course-picker-meta');
        const majorData = loaded.ok ? loaded.major : null;

       if (!result.data || !majorData || majorData.missingDetails || !Array.isArray(majorData.courses)) {
         meta.textContent = result.note || 'Không nạp được danh sách CTĐT.';
         const topKeys = Object.keys(result.data || {});
         if (result.data) console.warn('CTDT keys:', topKeys);
         const reason = result.error || (majorData?.missingDetails
           ? 'File JSON chưa chứa danh sách chi tiết môn học.'
           : `Không khớp ngành [${profile.major || 'chưa chọn'}] trong dữ liệu ${profile.cohort}.`);
                   content.innerHTML = `<div class="glass-sub stack-sm" style="padding:16px;"><p class="course-picker-error" style="line-height:1.5;">${esc(reason)}<br><span class="course-picker-note">Các nhánh trong file JSON: ${esc(topKeys.join(', ') || '(không có)')}</span></p><div class="row-wrap"><button type="button" id="course-picker-retry" class="btn btn-soft">Thử tải lại</button><button type="button" id="course-picker-profile" class="btn btn-glass">Đổi Khóa hoặc Ngành</button></div></div>`;

                 content.querySelector('#course-picker-retry').addEventListener('click', () => openCoursePicker(readStudentProfile() || profile, pickerMode));
        content.querySelector('#course-picker-profile').addEventListener('click', () => { closeModal(); window.dispatchEvent(new CustomEvent('cng:edit-student-profile')); });

        return;
      }
      const courses = Array.isArray(majorData.courses) ? majorData.courses : [];
                           if (majorData.unopened === true || courses.length === 0) {

         meta.textContent = `${profile.cohort} · ${majorData.fullName || profile.major}`;
         content.innerHTML = `<div class="glass-sub stack-sm" style="padding:16px;"><p class="muted" style="line-height:1.5;">Ngành này chưa có môn khả dụng trong CTĐT của ${esc(profile.cohort)}. Không thể thêm môn ngoài danh sách.</p><div class="row-wrap"><button type="button" id="course-picker-profile" class="btn btn-soft">Đổi Khóa hoặc Ngành</button></div></div>`;
         content.querySelector('#course-picker-profile').addEventListener('click', () => { closeModal(); window.dispatchEvent(new CustomEvent('cng:edit-student-profile')); });
         return;
       }

      const duplicateNote = String(majorData.note || '').includes('TRÙNG 100%') ? `<span class="badge b-warn">Lưu ý: ${esc(majorData.note)}</span>` : '';
             meta.innerHTML = `<span>${esc(profile.cohort)} · ${esc(majorData.fullName || profile.major)} — <span id="course-picker-added-count">${getSem().courses?.length || 0} / ${courses.length}</span> môn · Chuẩn ${esc(majorData.tcChuan ?? '—')} TC</span>${duplicateNote}${result.note ? `<span>${esc(result.note)}</span>` : ''}`;
             const selected = new Set();
       let selectedSingle = null;
       let filter = 'all', query = '';
              const baseTc = course => clamp(Number(course.tc) || 1, 1, 15);

      const getKind = course => {
        const req = normalizeSearch(course.req), group = normalizeSearch(course.group);
        if (req.includes('thay the') || req.includes('kl') || group.includes('thay the')) return 'replace';
        if (req.includes('tu chon') || req.includes('tu-chon') || req === 'tc' || req.includes('elective')) return 'elective';
        return 'required';
      };
              const isAdded = course => getSem().courses.some(existing => courseMatchesCatalog(existing, course));

                          content.innerHTML = `<div class="row-wrap"><div class="strict-course-control" style="flex:1 1 220px;"><input id="course-picker-search" class="in in-sm" style="padding-right:38px;" placeholder="Tìm theo tên hoặc mã học phần…" aria-label="Tìm môn học"><button type="button" id="course-picker-clear" class="strict-course-action hidden" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);" aria-label="Xóa từ khóa">×</button></div><div class="row-wrap" id="course-picker-filters">${[['all','Tất cả'],['required','Bắt buộc'],['elective','Tự chọn'],['replace','Thay thế KL']].map(([key,label])=>`<button type="button" class="btn btn-glass btn-sm" data-course-filter="${key}">${label}</button>`).join('')}</div></div><div id="course-picker-visible" class="soft course-picker-note"></div><div id="course-picker-list" class="course-picker-list"></div><div class="between" style="flex-wrap:wrap;"><span id="course-picker-count" class="soft course-picker-note course-picker-summary">${pickerMode === 'singleToCalc' ? 'Chưa chọn môn nào' : ''}</span><button type="button" id="course-picker-add" class="btn btn-primary">${pickerMode === 'singleToCalc' ? 'Xác nhận' : 'Thêm các môn đã chọn (0)'}</button></div>`;
             const list = content.querySelector('#course-picker-list'), addButton = content.querySelector('#course-picker-add');
       const tcDraft = new Map();
       const addedCourse = course => getSem().courses.find(existing => courseMatchesCatalog(existing, course));
       const currentTc = (course, index) => Number(tcDraft.has(index) ? tcDraft.get(index) : (addedCourse(course)?.credits ?? baseTc(course)));
                               const syncPickerSummary = () => {
           const summary = content.querySelector('#course-picker-count');
           if (pickerMode === 'singleToCalc') {
             summary.textContent = selectedSingle ? `Đã chọn: ${selectedSingle.name} (${currentTc(selectedSingle, courses.indexOf(selectedSingle))} TC)` : 'Chưa chọn môn nào';
             addButton.textContent = 'Xác nhận';
             addButton.disabled = !selectedSingle;
           } else {
             const selectedTc = [...selected].reduce((sum,index) => sum + (courses[index] ? Number(tcDraft.get(index) ?? baseTc(courses[index])) : 0), 0);
             summary.textContent = `Đã chọn ${selected.size} môn · ${selectedTc} tổng TC`;
             addButton.textContent = `Thêm các môn đã chọn (${selected.size})`;
             addButton.disabled = selected.size === 0;
           }
           const addedCount = content.querySelector('#course-picker-added-count');
           if (addedCount) addedCount.textContent = `${getSem().courses?.length || 0} / ${courses.length}`;
         };
       const draw = () => {
                  const needle = normalizeSearch(query);
         const numericNeedle = /^\d+$/.test(String(query || '').trim()) ? formatCourseCode(query) : '';
         const matches = courses.map((course, index) => ({ course, index })).filter(({course}) => {
           const code = formatCourseCode(course.code);
           const text = normalizeSearch(`${code} ${course.name || ''}`);
           return (!needle || text.includes(needle) || (numericNeedle && code === numericNeedle)) && (filter === 'all' || getKind(course) === filter);
         });
        const groups = new Map();
        matches.forEach(item => { const group = item.course.group || 'Khác'; if (!groups.has(group)) groups.set(group, []); groups.get(group).push(item); });
        list.innerHTML = matches.length ? [...groups].map(([group, items]) => `<section><h3 class="course-picker-group">${esc(group)}</h3><div class="stack-xs">${items.map(({course,index}) => {
          const kind = getKind(course), added = isAdded(course), kindLabel = kind === 'replace' ? 'Thay thế KL' : kind === 'elective' ? 'Tự chọn' : 'Bắt buộc';
          const original = baseTc(course);
                     const active = addedCourse(course), tc = currentTc(course,index), defaultTc = clamp(Number(active?.defaultTc ?? original),1,15);
            const checked = pickerMode === 'singleToCalc' ? selectedSingle === course : (added || selected.has(index));
           return `<div class="course-picker-row${pickerMode === 'singleToCalc' ? ' course-picker-single-row' : ''}" ${pickerMode === 'singleToCalc' ? `data-single-course="${index}"` : ''}><input type="${pickerMode === 'singleToCalc' ? 'radio' : 'checkbox'}" name="course-picker-single" data-course-index="${index}" aria-label="Chọn ${esc(course.name || 'môn học')}" ${checked ? 'checked' : ''} ${pickerMode === 'multi' && added ? 'disabled' : ''}><span><strong>${esc(course.name || 'Môn học')}</strong><span class="row-wrap muted" style="gap:5px;margin-top:3px;font-size:11.5px;"><span>${esc(formatCourseCode(course.code))}</span><span>${kindLabel}</span>${course.nonGpa ? '<span class="badge b-warn">Không tính GPA</span>' : ''}${pickerMode === 'singleToCalc' && added ? '<span class="badge b-ok">Đã có</span>' : pickerMode === 'multi' && added ? '<span class="badge b-ok">Đã thêm</span>' : ''}</span></span><span class="course-picker-stepper${tc !== defaultTc ? ' is-edited' : ''}"><button type="button" data-picker-step="-1" data-index="${index}" aria-label="Giảm tín chỉ">−</button><input type="number" min="1" max="15" step="1" value="${tc}" data-picker-credit="${index}" aria-label="Số tín chỉ"><button type="button" data-picker-step="1" data-index="${index}" aria-label="Tăng tín chỉ">+</button><button type="button" class="course-tc-reset" data-picker-reset="${index}" aria-label="Khôi phục tín chỉ mặc định">↺</button>${pickerMode === 'multi' && added ? `<button type="button" class="btn btn-danger btn-sm" data-picker-remove="${index}">Bỏ</button>` : ''}</span></div>`;
        }).join('')}</div></section>`).join('') : `<div class="muted" style="padding:20px;text-align:center;">Không tìm thấy môn này trong CTĐT ${esc(majorData.fullName || profile.major)} (${esc(profile.cohort)}).<br><button type="button" id="course-picker-clear-search" class="btn btn-soft btn-sm" style="margin-top:10px;">Xóa từ khóa tìm</button></div>`;
                          content.querySelector('#course-picker-visible').textContent = `Đang hiện ${matches.length} / ${courses.length} môn`;
         syncPickerSummary();
         content.querySelector('#course-picker-clear').classList.toggle('hidden', !query);
         content.querySelectorAll('[data-course-filter]').forEach(button => button.className = `btn btn-sm ${button.dataset.courseFilter === filter ? 'btn-primary' : 'btn-glass'}`);
      };
                     const searchInput = content.querySelector('#course-picker-search');
       const clearSearch = content.querySelector('#course-picker-clear');
       searchInput.addEventListener('input', event => { event.stopPropagation(); query = event.target.value; draw(); });
       searchInput.addEventListener('click', event => event.stopPropagation());
       clearSearch.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); query = ''; searchInput.value = ''; draw(); try { searchInput.focus({preventScroll:true}); } catch {} });
       content.querySelector('#course-picker-filters').addEventListener('click', event => { const button = event.target.closest('[data-course-filter]'); if (button) { event.stopPropagation(); filter = button.dataset.courseFilter; draw(); } });
       list.addEventListener('click', event => {
         const remove = event.target.closest('[data-picker-remove]');
         if (remove) {
           event.preventDefault(); event.stopPropagation();
           const course = courses[Number(remove.dataset.pickerRemove)], sem = getSem();
           if (!course || !Array.isArray(sem.courses)) return;
           sem.courses = sem.courses.filter(existing => !courseMatchesCatalog(existing, course));
           selected.delete(Number(remove.dataset.pickerRemove)); saveNow(); syncAllViews(); draw(); return;
         }
         const step = event.target.closest('[data-picker-step]');
         if (step) {
           event.preventDefault(); event.stopPropagation();
           const index = Number(step.dataset.index), course = courses[index]; if (!course) return;
           const active = addedCourse(course), value = clamp(currentTc(course,index) + Number(step.dataset.pickerStep), 1, 15);
           tcDraft.set(index, value);
           if (active) { active.credits = value; saveNow(); syncAllViews(); }
           draw(); return;
         }
         const reset = event.target.closest('[data-picker-reset]');
         if (reset) {
           event.preventDefault(); event.stopPropagation();
           const index = Number(reset.dataset.pickerReset), course = courses[index]; if (!course) return;
           const active = addedCourse(course), value = clamp(Number(active?.defaultTc ?? baseTc(course)) || 1, 1, 15);
           tcDraft.set(index, value); if (active) { active.credits = value; saveNow(); syncAllViews(); } draw();
         }
       });
       list.addEventListener('input', event => {
         const input = event.target.closest('[data-picker-credit]'); if (!input) return;
         event.stopPropagation();
         const index = Number(input.dataset.pickerCredit), course = courses[index], value = Number(input.value);
         if (!course || !Number.isInteger(value) || value < 1 || value > 15) return;
         tcDraft.set(index, value);
         const active = addedCourse(course); if (active) { active.credits = value; saveNow(); syncAllViews(); }
         syncPickerSummary(); input.closest('.course-picker-stepper')?.classList.toggle('is-edited', value !== Number(active?.defaultTc ?? baseTc(course)));
       });
       list.addEventListener('click', event => {
         if (pickerMode !== 'singleToCalc') return;
         const row = event.target.closest('[data-single-course]');
         if (!row || event.target.closest('[data-picker-credit], [data-picker-step], [data-picker-reset]')) return;
         const course = courses[Number(row.dataset.singleCourse)];
         if (!course) return;
         selectedSingle = selectedSingle === course ? null : course;
         draw();
       });
       list.addEventListener('change', event => {
         const input = event.target.closest('[data-course-index]');
         if (!input) return;
         event.stopPropagation();
         const index = Number(input.dataset.courseIndex);
         if (pickerMode === 'singleToCalc') selectedSingle = input.checked ? courses[index] : null;
         else if (input.type === 'checkbox') { if (input.checked) selected.add(index); else selected.delete(index); }
         draw();
       });

                                   const confirmSingleCourse = () => {
          if (pickerMode !== 'singleToCalc' || !selectedSingle) return;
          if (courseProfileKey(readStudentProfile()) !== loaded.key) { showToast('Khóa hoặc Ngành đã thay đổi. Hãy tải lại danh sách môn.'); return; }
          const course = selectedSingle;
          const index = courses.indexOf(course);
          const tc = clamp(currentTc(course, index) || 1, 1, 15);
          const sem = getSem();
                     const sameCourse = item => (item.code && course.code && formatCourseCode(item.code).toLocaleLowerCase('vi') === formatCourseCode(course.code).toLocaleLowerCase('vi')) || normKey(item.name) === normKey(course.name);
          const existing = sem.courses.find(sameCourse);
          calcCatalogCourses = courses; calcCatalogKey = loaded.key; calcSelectedCourse = course;
          if (existing) {
            if (tcDraft.has(index)) existing.credits = tc;
            state.draft = normalizeScoreRecord({
              ...defaultDraft(), editingId:existing.id, name:existing.name, code:formatCourseCode(existing.code || course.code), group:existing.group || course.group || '',
              nonGpa:!!(existing.nonGpa || course.nonGpa), defaultTc:existing.defaultTc || course.tc || existing.credits, credits:tc,
              type:existing.type || (course.nonGpa ? 'pf' : 'lt'), wQt:existing.wQt ?? 40, wCk:existing.wCk ?? 60, dkWeight:existing.dkWeight ?? 2,
              cc:existing.cc ?? '', ccDeduct:existing.ccDeduct ?? '10', tx:existing.tx || ['', '', '', ''], dk:existing.dk || ['', '', '', ''],
              simCk:existing.ck ?? 0, banned:!!existing.banned, isRetake:!!existing.isRetake, passCond:existing.passCond !== false
            });
          } else {
            const defaultTc = baseTc(course);
            state.draft = normalizeScoreRecord({ ...defaultDraft(), editingId:null, name:String(course.name || ''), code:formatCourseCode(course.code), group:String(course.group || ''),
              nonGpa:!!course.nonGpa, defaultTc, credits:tc, type:course.nonGpa ? 'pf' : 'lt', cc:'', tx:['','','',''], dk:['','','',''], simCk:0,
              banned:false, isRetake:false, passCond:true });
          }
          if (tcDraft.has(index)) saveNow();
          closeModal();
          switchTab('calc', true);
          syncAllViews();
          requestAnimationFrame(() => requestAnimationFrame(() => {
            syncCalcInputs(); updateCalcDynamic();
            const calcError = document.getElementById('c-name-error'); if (calcError) calcError.textContent = '';
            window.scrollTo({top:0, behavior:state.settings.reduceMotion ? 'auto' : 'smooth'});
            document.getElementById(state.draft.type === 'pf' ? 'btn-pf-pass' : 'c-cc')?.focus({preventScroll:true});
            selectedSingle = null;
          }));
        };
        content.addEventListener('keydown', event => {
          if (pickerMode !== 'singleToCalc' || event.key !== 'Enter' || !selectedSingle || !event.target.closest('[data-course-index], #course-picker-search')) return;
          event.preventDefault(); confirmSingleCourse();
        });
        addButton.addEventListener('click', () => {
          if (pickerMode === 'singleToCalc') { confirmSingleCourse(); return; }
          if (!selected.size) { showToast('Hãy chọn ít nhất một môn.'); return; }
          const sem = getSem(); if (!Array.isArray(sem.courses)) sem.courses = [];
          if (courseProfileKey(readStudentProfile()) !== loaded.key) { showToast('Khóa hoặc Ngành đã thay đổi. Hãy tải lại danh sách môn.'); return; }
          let addedCount = 0;
         [...selected].forEach(index => {
           const course = courses[index]; if (!course || isAdded(course)) return;
           const nonGpa = !!course.nonGpa, original = baseTc(course), credits = clamp(Number(tcDraft.get(index) ?? original),1,15);
           sem.courses.push({ id: uid(), code: formatCourseCode(course.code), name: String(course.name || 'Môn học'), credits, defaultTc: original, type: nonGpa ? 'pf' : 'lt', nonGpa, group: String(course.group || ''), req: course.req ?? '', cc: '', tx: ['','','',''], dk: ['','','',''], qt: null, ck: 0, final10: 0, letter: nonGpa ? 'Đạt' : 'F', g4: 0, passCond: true, isRetake: false });
           addedCount++;
         });
                   selected.clear();
          state.semFilter = 'all';
          saveNow();
          syncPickerSummary();
          closeModal();
          const root = document.getElementById('overlay-root');
          root.classList.remove('is-open', 'palette-preview');
          root.setAttribute('aria-hidden', 'true');
          root.dataset.modalOpenToken = '';
          root.innerHTML = '';
          document.getElementById('major-course-popover')?.classList.remove('is-open');
          document.getElementById('semester-course-popover')?.classList.remove('is-open');
          document.body.style.removeProperty('overflow');
          document.documentElement.style.removeProperty('overflow');
          switchTab('sem', true);
          syncAllViews();
          requestAnimationFrame(() => document.getElementById('sm-list')?.scrollIntoView({ behavior:'smooth', block:'start' }));
          showToast(`Đã thêm ${addedCount} môn vào ${displaySemesterName(sem)}.`);
       });

      draw();
    }
    function syncSemesterForCohort(profile) {
      if (!['K18','K19','K20'].includes(profile?.cohort)) return;
            const semIndex = profile.cohort === 'K20' ? 1 : profile.cohort === 'K19' ? 3 : 5;
       const yearNum = Math.floor((semIndex - 1) / 2) + 1;
       const level = yearNum === 1 ? 'y1_s1' : yearNum === 2 ? 'y2' : yearNum === 3 ? 'y3' : 'y4';
       const info = getAcademicYearInfo(profile.cohort, { semesterIndex: semIndex });
       const label = `HK${info.term} · Năm ${info.yearNum} · ${info.academicYear}`;
       const existing = state.semesters.find(sem => Number(sem.yearNum) === info.yearNum && sem.term === 'HK1');
       let target = existing;
       if (!target) {
         target = normalizeSemester({ id: uid(), name: label, academicYear: info.academicYear, yearNum: info.yearNum, yearLevel: level, term: 'HK1', termType: 'main', courses: [], drl: defaultDrl() }, info.academicYear);
         state.semesters.push(target);
       }
      state.activeSemId = target.id;
      saveNow(); syncAllViews();
    }
         function openCourseNameLockModal(courseId, mode) {
       const locking = mode === 'lock';
       openModal(`<div class="glass-modal modal-body stack-sm" style="max-width:440px;">
         <div class="between"><h2 class="tight" style="font-size:20px;font-weight:800;">${locking ? 'Xác nhận khóa tên môn học' : 'Mở khóa tên môn học'}</h2><button type="button" class="btn btn-glass btn-sm" data-name-lock-cancel>Đóng</button></div>
         <p class="muted" style="font-size:13px;line-height:1.55;">${locking ? 'Sau khi xác nhận, bạn sẽ không thể đổi tên môn học trực tiếp ở tab Học kỳ này. Nếu cần thay đổi, bạn vẫn bấm nút "Sửa" để chỉnh sửa bình thường.' : 'Mở khóa đổi tên trực tiếp cho môn này ở tab Học kỳ?'}</p>
         <div class="row-wrap" style="justify-content:flex-end;"><button type="button" class="btn btn-glass" data-name-lock-cancel>${locking ? 'Hủy' : 'Đóng'}</button><button type="button" class="btn ${locking ? 'btn-primary' : 'btn-soft'}" data-name-lock-confirm>${locking ? 'Xác nhận khóa' : 'Mở khóa'}</button></div>
       </div>`, root => {
         root.querySelectorAll('[data-name-lock-cancel]').forEach(button => button.addEventListener('click', closeModal));
         root.querySelector('[data-name-lock-confirm]').addEventListener('click', () => {
           const course = getSem().courses.find(item => item.id === courseId);
           if (!course) { closeModal(); return; }
           course.nameLocked = locking;
           saveNow(); closeModal(); renderSemView();
           showToast(locking ? 'Đã khóa tên môn tại đây. Bấm "Sửa" để chỉnh sửa bình thường.' : 'Đã mở khóa tên môn.');
         });
       });
     }

           function openModal(html, bindFn) {
        const root = document.getElementById('overlay-root');
        clearTimeout(root._cunoCloseTimer);
        const token = String(Date.now()) + Math.random();
        root.dataset.modalOpenToken = token;
        root.classList.remove('is-closing');
        root.setAttribute('aria-hidden', 'false');
        root.innerHTML = html;
        requestAnimationFrame(() => { if (root.dataset.modalOpenToken === token) root.classList.add('is-open'); });
        if (bindFn) bindFn(root);
      }

      function closeModal(afterClose) {
        previewPalette = null;
        const root = document.getElementById('overlay-root');
        document.getElementById('semester-course-popover')?.classList.remove('is-open');
        root.dataset.modalOpenToken = '';
        root.dataset.coursePickerToken = '';
        document.body.style.removeProperty('overflow');
        document.documentElement.style.removeProperty('overflow');
        if (!root.classList.contains('is-open')) { afterClose?.(); return; }
        root.classList.remove('palette-preview', 'is-open');
        root.classList.add('is-closing');
        root.setAttribute('aria-hidden', 'true');
        clearTimeout(root._cunoCloseTimer);
        root._cunoCloseTimer = setTimeout(() => {
          root.classList.remove('is-closing');
          root.innerHTML = '';
          applyAppearance();
          afterClose?.();
        }, 220);
      }

      function safeStorageGet(key) {
        try { return localStorage.getItem(key); } catch { return null; }
      }

    function downloadBackup() {
      const backup = { ...state, studentProfile: readStudentProfile() };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cunogpa-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function openDeleteConfirmModal() {
      let escHandler = null;
      const removeEscHandler = () => {
        if (escHandler) document.removeEventListener('keydown', escHandler);
        escHandler = null;
      };
      openModal(`<div class="glass-modal modal-body stack-md delete-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-confirm-title">
        <div class="stack-sm">
          <h2 id="delete-confirm-title" class="tight" style="font-size:22px;font-weight:800;color:var(--bad);">Cảnh báo xóa dữ liệu</h2>
          <div class="glass-sub delete-confirm-warning" style="padding:14px;line-height:1.55;border:1px solid rgba(var(--bad-rgb),.28);background:rgba(var(--bad-rgb),.07);">
            <p>Xác nhận xóa sẽ xóa vĩnh viễn toàn bộ dữ liệu: họ tên, MSSV, lớp, khóa/khối, ngành, học kỳ, môn học, điểm số, ĐRL và mục tiêu. Dữ liệu <strong style="color:var(--bad);">không thể khôi phục lại</strong>.</p>
            <p style="margin-top:8px;font-weight:600;">Bạn có thể sao lưu dữ liệu lên máy trước khi xóa.</p>
          </div>
        </div>
        <div class="delete-confirm-actions">
          <button type="button" id="delete-confirm-backup" class="btn btn-glass">Sao lưu về máy</button>
          <button type="button" id="delete-confirm-cancel" class="btn btn-glass">Hủy</button>
          <button type="button" id="delete-confirm-submit" class="btn btn-danger">Xóa vĩnh viễn</button>
        </div>
      </div>`, root => {
        root.querySelector('#delete-confirm-backup').addEventListener('click', () => {
          downloadBackup();
          showToast('Đã tải bản sao lưu về máy');
        });
        root.querySelector('#delete-confirm-cancel').addEventListener('click', () => {
          removeEscHandler();
          closeModal();
        });
        root.addEventListener('click', event => {
          if (event.target === root) removeEscHandler();
        });
        escHandler = event => {
          if (event.key !== 'Escape' || !root.classList.contains('is-open')) return;
          event.preventDefault();
          removeEscHandler();
          closeModal();
        };
        document.addEventListener('keydown', escHandler);
        root.querySelector('#delete-confirm-submit').addEventListener('click', event => {
          const button = event.currentTarget;
          if (button.disabled) return;
          button.disabled = true;
          isResettingAllData = true;
          clearTimeout(saveTimer);
          clearTimeout(undoTimer);
          clearTimeout(exitTimer);
          clearTimeout(fxTransitionTimer);
          exitTimer = null;
          undoSnap = null;

          const resetStorage = () => {
            const knownKeys = [
              STORAGE_KEY,
              PERF_CONFIGURED_KEY, USAGE_GUIDE_SEEN_KEY, PROFILE_PROMPTED_KEY,
              'cng_student_profile', 'cng_student_skipped',
              'cng_student_last_sent_sig', 'cng_student_last_sent_at',
              'cng_feedback_last_sent'
            ];
            try {
              knownKeys.forEach(key => { try { localStorage.removeItem(key); } catch {} });
              for (let i = localStorage.length - 1; i >= 0; i--) {
                const key = localStorage.key(i);
                if (key && /^(cunogpa|uneti)/i.test(key)) {
                  try { localStorage.removeItem(key); } catch {}
                }
              }
            } catch {}
            try { sessionStorage.clear(); } catch {}
          };

          resetStorage();
          removeEscHandler();
          clearFxTransition();
          closeTransientOverlays();
          window.dispatchEvent(new CustomEvent('cng:clear-student-profile'));
          resetStorage();
          document.body.style.removeProperty('overflow');
          document.documentElement.style.removeProperty('overflow');
          window.scrollTo(0, 0);
          try { history.replaceState(null, '', window.location.pathname); } catch {}

          const resetPath = window.location.pathname;
          let reloadRequested = false;
          try {
            window.location.replace(resetPath);
            reloadRequested = true;
          } catch {}

          const showFreshOnboarding = () => {
            isResettingAllData = false;
            state = defaultState();
            calcSelectedCourse = null;
            calcCatalogCourses = [];
            calcCatalogKey = '';
            initialPerfChoicePending = true;
            initialPerfSavedLevel = 'full';
            usageGuideOpen = false;
            firstLaunchGuide = false;
            resetStorage();
            document.dispatchEvent(new CustomEvent('cng:close-overlays'));
            window.dispatchEvent(new CustomEvent('cng:clear-student-profile'));
            resetStorage();
            closeTransientOverlays();
            document.body.style.removeProperty('overflow');
            document.documentElement.style.removeProperty('overflow');
            switchTab('home', true);
            syncAllViews();
            moveDockPill(false);
            syncLiquidGlassPills(false);
            window.scrollTo(0, 0);
            openUsageGuide(true);
          };

          if (reloadRequested) {
            setTimeout(() => {
              if (document.visibilityState !== 'hidden' && window.location.pathname === resetPath) showFreshOnboarding();
            }, 900);
          } else {
            showFreshOnboarding();
          }
        });
      });
    }

    function openSettingsModal() {
      const s = state.settings;
      openModal(`<div class="glass-modal modal-body stack-md">
        <div class="between"><h2 class="tight" style="font-size:22px;font-weight:800;">Cài đặt</h2><button type="button" id="m-x" class="btn btn-glass btn-sm">✕</button></div>
        <div><label class="field-label" for="s-nick">Biệt danh</label><input id="s-nick" class="in" value="${esc(s.nickname)}" /></div>
        <div class="stack-xs"><span class="field-label" style="margin:0;">Giao diện</span><div class="row-wrap">${[['system','Theo thiết bị'],['light','Sáng'],['dark','Tối']].map(([v,l])=>`<button type="button" data-th="${v}" class="btn btn-sm ${s.theme===v?'btn-primary':'btn-glass'}">${l}</button>`).join('')}</div></div>
                 <div class="stack-xs"><span class="field-label" style="margin:0;">Bảng màu kính (15 palettes)</span><div id="palette-options" class="row-wrap">${[['sapphire','Sapphire'],['emerald','Emerald'],['rose-quartz','Rose Quartz'],['obsidian-gold','Obsidian Gold'],['amethyst','Amethyst'],['sunset','Sunset'],['crimson','Crimson'],['arctic','Arctic'],['mint-ice','Mint Ice'],['indigo-neon','Indigo Neon'],['coral-peach','Coral Peach'],['matcha-lime','Matcha Lime'],['plum-berry','Plum Berry'],['cobalt-steel','Cobalt Steel'],['solar-amber','Solar Amber'],['monochrome','Đen · Trắng']].map(([p,l])=>`<button type="button" data-pa="${p}" class="btn btn-sm ${s.palette===p?'btn-primary':'btn-glass'}">${l}</button>`).join('')}</div></div>
        <div class="glass-sub stack-xs" style="padding:14px;"><div class="between"><strong style="font-size:12.5px;">Độ trong kính (Live preview)</strong><span id="s-cl-v" class="badge b-accent tabular">${Math.round((s.glassClarity??0.32)*100)}%</span></div>${sliderMarkup('s-cl-sl',{min:0,max:1,step:0.02,value:s.glassClarity??0.32,label:'Độ trong kính'})}</div>
                                   <div class="stack-xs"><span class="field-label" style="margin:0;">Hiệu ứng nền &amp; giao diện</span><div class="row-wrap">${[['ultra-lite','Tối giản'],['off','Cân bằng'],['lite','Pro'],['full','Ultra'],['super-ultra','Super Ultra']].map(([v,l])=>`<button type="button" data-fx="${v}" class="btn btn-sm ${(s.fxLevel||'off')===v?'btn-primary':'btn-glass'}">${l}</button>`).join('')}</div></div>

        <div class="stack-xs" style="font-size:13px;">
          <label class="between" style="cursor:pointer;"><span>Nhuộm nền theo bảng màu kính</span><input id="s-tint" type="checkbox" class="chk" ${s.fxTint?'checked':''}/></label>
          <label class="between" style="cursor:pointer;"><span>Hiệu ứng 3D &amp; nghiêng thẻ</span><input id="s-3d" type="checkbox" class="chk" ${s.enable3D!==false?'checked':''}/></label>
          <label class="between" style="cursor:pointer;"><span>Giảm chuyển động</span><input id="s-rm" type="checkbox" class="chk" ${s.reduceMotion?'checked':''}/></label>
        </div>
        <div class="row-wrap" style="padding-top:8px;border-top:1px solid rgba(255,255,255,0.22);">
          <button type="button" id="s-exp" class="btn btn-glass btn-sm">Sao lưu dữ liệu</button>
          <label class="btn btn-glass btn-sm" style="cursor:pointer;">Khôi phục dữ liệu<input id="s-imp" type="file" accept=".json" class="hidden"/></label>
          <button type="button" id="s-samp" class="btn btn-soft btn-sm">Tải lại 6 môn mẫu</button>
          <button type="button" id="s-wipe" class="btn btn-danger btn-sm">Xóa dữ liệu</button>
        </div>
      </div>`, r => {
        r.querySelector('#m-x').addEventListener('click', closeModal);
        r.querySelector('#s-nick').addEventListener('input', e => { state.settings.nickname = e.target.value; scheduleSave(); queueUpdate('home'); });
        r.querySelectorAll('[data-th]').forEach(b => b.addEventListener('click', () => { state.settings.theme = b.dataset.th; scheduleSave(); applyAppearance(); openSettingsModal(); }));
        const paletteGroup = r.querySelector('#palette-options');
        const previewPaletteFrom = (b, e) => {
          if (previewPalette === b.dataset.pa) return;
          previewPalette = b.dataset.pa;
          const root = document.getElementById('overlay-root');
          const rect = b.getBoundingClientRect();
          const x = e && Number.isFinite(e.clientX) ? e.clientX : rect.left + rect.width / 2;
          const y = e && Number.isFinite(e.clientY) ? e.clientY : rect.top + rect.height / 2;
          root.style.setProperty('--drop-x', `${x}px`);
          root.style.setProperty('--drop-y', `${y}px`);
          root.classList.remove('palette-preview');
          applyAppearance();
          requestAnimationFrame(() => {
            root.classList.remove('palette-preview');
            void root.offsetWidth;
            root.classList.add('palette-preview');
          });
        };
        paletteGroup.addEventListener('mouseenter', e => {
          const b = e.target.closest('[data-pa]'); if (b) previewPaletteFrom(b, e);
        }, true);
        paletteGroup.addEventListener('focusin', e => {
          const b = e.target.closest('[data-pa]'); if (b) previewPaletteFrom(b, e);
        });
        const restorePalette = () => {
          if (paletteGroup.matches(':hover') || paletteGroup.contains(document.activeElement)) return;
          if (previewPalette !== null) {
            previewPalette = null;
            document.getElementById('overlay-root').classList.remove('palette-preview');
            applyAppearance();
          }
        };
        paletteGroup.addEventListener('mouseleave', restorePalette);
        paletteGroup.addEventListener('focusout', e => {
          if (!paletteGroup.contains(e.relatedTarget)) restorePalette();
        });
        paletteGroup.querySelectorAll('[data-pa]').forEach(b => b.addEventListener('click', () => {
          state.settings.palette = b.dataset.pa;
          previewPalette = null;
          document.getElementById('overlay-root').classList.remove('palette-preview');
          scheduleSave(); applyAppearance(); openSettingsModal();
        }));
        r.querySelectorAll('[data-fx]').forEach(button => button.addEventListener('click', event => {
          const nextLevel = VALID_FX_LEVELS.includes(button.dataset.fx) ? button.dataset.fx : 'full';
          if (nextLevel === state.settings.fxLevel) return;
          if (nextLevel === 'super-ultra') {
            openModal(`<div class="glass-modal modal-body stack-md" role="alertdialog" aria-modal="true" aria-labelledby="super-ultra-warning-title" style="max-width:500px;">
              <div class="between"><h2 id="super-ultra-warning-title" class="tight" style="font-size:21px;font-weight:800;">Xác nhận Super Ultra</h2><button type="button" class="btn btn-glass btn-sm" data-super-cancel aria-label="Đóng">✕</button></div>
              <p class="muted" style="font-size:13.5px;line-height:1.55;">Chế độ này có thể khiến máy nóng, giật lag và hao pin, đặc biệt trên thiết bị cấu hình thấp. Nếu ưu tiên độ mượt và tiết kiệm pin, bạn nên dùng <strong>Pro</strong> hoặc <strong>Cân bằng</strong>.</p>
              <div class="row-wrap" style="justify-content:flex-end;"><button type="button" class="btn btn-glass" data-super-cancel>Hủy</button><button type="button" class="btn btn-primary" data-super-confirm>Xác nhận</button></div>
            </div>`, warningRoot => {
              warningRoot.querySelectorAll('[data-super-cancel]').forEach(cancel => cancel.addEventListener('click', openSettingsModal));
              warningRoot.querySelector('[data-super-confirm]').addEventListener('click', confirmEvent => {
                transitionToFxLevel('super-ultra', confirmEvent);
                openSettingsModal();
              });
            });
            return;
          }
          transitionToFxLevel(nextLevel, event);
        }));

        r.querySelector('#s-tint').addEventListener('change', e => { state.settings.fxTint = e.target.checked; scheduleSave(); applyAppearance(); });
        r.querySelectorAll('[data-pa]').forEach(button => button.addEventListener('click', event => pulseSuperUltraColor(event)));
        r.querySelectorAll('[data-th]').forEach(button => button.addEventListener('click', () => pulseSuperUltraColor()));
        r.querySelector('#s-3d').addEventListener('change', e => { state.settings.enable3D = e.target.checked; scheduleSave(); });
        r.querySelector('#s-rm').addEventListener('change', e => { state.settings.reduceMotion = e.target.checked; scheduleSave(); applyAppearance(); });
                 const claritySlider = r.querySelector('#s-cl-sl');
         let clarityFrame = 0;
         const syncClarityVar = value => {
           if (clarityFrame) cancelAnimationFrame(clarityFrame);
           clarityFrame = requestAnimationFrame(() => {
             clarityFrame = 0;
             document.documentElement.style.setProperty('--glass-clarity', String(clamp(Number(value), 0, 1)));
             syncUltraGlassVars();
           });
         };
         claritySlider.addEventListener('pointerdown', () => document.documentElement.classList.add('is-adjusting-glass'));
         ['pointerup','pointercancel','blur'].forEach(type => claritySlider.addEventListener(type, () => {
           document.documentElement.classList.remove('is-adjusting-glass'); syncUltraGlassVars();
         }));
         bindSlider('s-cl-sl', { formatVal: v => `${Math.round(v*100)}%`, onInput: v => { state.settings.glassClarity = v; syncClarityVar(v); r.querySelector('#s-cl-v').textContent = `${Math.round(v*100)}%`; scheduleSave(); } });
         enhanceSuperUltraSliders(r);
                 r.querySelector('#s-samp').addEventListener('click', () => requestSampleDataLoad(true));
                 r.querySelector('#s-exp').addEventListener('click', downloadBackup);
         r.querySelector('#s-imp').addEventListener('change', ev => {
           const f = ev.target.files[0]; if (!f) return; const fr = new FileReader();
           fr.onload = () => { try {
             const imported = JSON.parse(fr.result);
             const hasStudentProfile = Object.prototype.hasOwnProperty.call(imported, 'studentProfile');
             const studentProfile = imported.studentProfile;
             delete imported.studentProfile;
             state = { ...defaultState(), ...imported };
             state.draft = normalizeScoreRecord(state.draft);
             if (Array.isArray(state.semesters)) state.semesters = ensureYearOneSemesters(
               state.semesters.map(sem => normalizeSemester(sem, state.settings?.yearStart || '2026')),
               state.settings?.yearStart || '2026'
             );
             saveNow();
             if (hasStudentProfile) window.dispatchEvent(new CustomEvent('cng:restore-student-profile', { detail: studentProfile }));
             closeModal(); syncAllViews(); showToast('Đã nhập sao lưu JSON!');
           } catch { showToast('File không hợp lệ.'); } };
           fr.readAsText(f);
         });
         r.querySelector('#s-wipe').addEventListener('click', openDeleteConfirmModal);
      });
    }
    function openGuideModal() {
      openModal(`<div class="glass-modal modal-body stack-sm" style="font-size:13px;line-height:1.58;">
        <div class="between"><h2 class="tight" style="font-size:22px;font-weight:800;">Cách tính &amp; Thang điểm UNETI</h2><button type="button" id="m-x" class="btn btn-glass btn-sm">✕</button></div>
        <p><strong>Thang 9 bậc (QĐ 832):</strong> A (8,5–10 → 4,0) · B+ (7,8–8,4 → 3,5) · B (7,0–7,7 → 3,0) · C+ (6,3–6,9 → 2,5) · C (5,5–6,2 → 2,0) · D+ (4,8–5,4 → 1,5) · D (4,0–4,7 → 1,0) · F+ (3,0–3,9 → 0,0) · F (0,0–2,9 → 0,0).</p>
        <p><strong>Điểm học phần:</strong> Mặc định 40% ĐQT (CC HS = TC + tối đa 4 ô TX HS 1 + tối đa 4 ô ĐK HS 2; chỉ ô có điểm hợp lệ mới được tính) + 60% Thi cuối kỳ, làm tròn 1 chữ số thập phân trước khi quy đổi.</p>
        <p><strong>ĐRL (QĐ 848/2023):</strong> D = 65 + Cộng (B.I–B.V) − Trừ (C.I–C.V), giới hạn 0–100.</p>
        <p><strong>Học bổng KKHT (QĐ 863/2025):</strong> XS ×1,2 | Giỏi ×1,1 | Khá ×1,0 trên tổng TC tính điểm (so với QĐ 748/2018: ×1,4 | ×1,2 | ×1,0 trên TC bình quân).</p>
        <p><strong>Mẹo nhập nhanh:</strong> Gõ 2 chữ số <code>20–99</code> (ví dụ <code>89</code> → <code>8,9</code>) để tự định dạng &amp; nhảy ô tiếp theo.</p>
      </div>`, r => r.querySelector('#m-x').addEventListener('click', closeModal));
    }

    /* =====================================================================
       M. GLOBAL INTERACTIONS (3D TILT, GLARE, RIPPLES, BUBBLES, ACCORDION)
    ===================================================================== */
         function syncAllViews() {
       state.semesters = ensureYearOneSemesters(state.semesters, state.settings?.yearStart || '2026');
      if (!state.semesters.some(sem => sem.id === state.activeSemId)) state.activeSemId = state.semesters[0]?.id || null;
      applyAppearance(); updateHomeDynamic(); syncCalcInputs(); updateCalcDynamic();
      syncTargetUI('all');
      renderSemView(); syncDrlControls(); updateDrlDynamic();
      document.getElementById('g-og').value = state.goal.oldGpa4;
      document.getElementById('g-oc').value = state.goal.oldCredits;
      document.getElementById('g-tc').value = String(state.goal.totalCredits);
      setSliderVal('g-slider', state.goal.simFutureGpa, v => fmt(v, 2));
      renderGoalChecklist(); updateGoalDynamic(); moveDockPill(false);
    }
         function pulseSuperUltraColor(event) {
       if (state.settings.fxLevel !== 'super-ultra' || state.settings.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
       const layer = document.getElementById('ripple-layer');
       if (!layer) return;
       layer.querySelectorAll('.lg-color-pulse').forEach(node => node.remove());
       const pulse = document.createElement('span'); pulse.className = 'lg-color-pulse';
       const x = Number.isFinite(event?.clientX) && event.clientX ? event.clientX : window.innerWidth / 2;
       const y = Number.isFinite(event?.clientY) && event.clientY ? event.clientY : window.innerHeight / 2;
       pulse.style.setProperty('--lg-pulse-x', `${x}px`); pulse.style.setProperty('--lg-pulse-y', `${y}px`);
       layer.appendChild(pulse); setTimeout(() => pulse.remove(), 560);
     }
         function initLiquidGlassPointerEffects() {
       if (liquidGlassPointerReady || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
       liquidGlassPointerReady = true;
       let queued = false, latest = null, current = null;
       const clear = () => { if (current) current.style.removeProperty('--lg-glare'); current = null; };
       document.addEventListener('pointermove', event => {
         if (document.documentElement.dataset.fx !== 'super-ultra' || state.settings.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) { clear(); return; }
         latest = event;
         if (queued) return;
         queued = true;
         requestAnimationFrame(() => {
           queued = false;
           const e = latest;
           if (!e || document.hidden) return;
           const target = e.target.closest?.('.glass-card');
           if (current && current !== target) current.style.removeProperty('--lg-glare');
           current = target;
           if (!target) return;
           const rect = target.getBoundingClientRect();
           target.style.setProperty('--lg-mx', `${Math.max(0, Math.min(100, (e.clientX - rect.left) / Math.max(1, rect.width) * 100))}%`);
           target.style.setProperty('--lg-my', `${Math.max(0, Math.min(100, (e.clientY - rect.top) / Math.max(1, rect.height) * 100))}%`);
           target.style.setProperty('--lg-glare', '1');
         });
       }, { passive:true });
       document.addEventListener('pointerout', event => {
         if (event.relatedTarget && event.target.contains?.(event.relatedTarget)) return;
         const card = event.target.closest?.('.glass-card');
         if (card) { card.style.removeProperty('--lg-glare'); if (current === card) current = null; }
       }, { passive:true });
       document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
     }
    function initGlobalEvents() {
             document.addEventListener('focusin', event => {
         const semesterInput = event.target.closest('[data-course-name-input="semester"]');
         if (semesterInput && !semesterInput.readOnly) openSemesterCoursePicker(semesterInput);
       });
      document.addEventListener('input', event => {
        const semesterInput = event.target.closest('[data-course-name-input="semester"]');
        if (semesterInput) renderSemesterCoursePicker(semesterInput);
      });
      document.addEventListener('keydown', event => {
        const semesterInput = event.target.closest('[data-course-name-input="semester"]');
        if (semesterInput) handleSemesterCourseKey(semesterInput, event);
      });
      document.addEventListener('mousedown', event => {
                 const calcOption = event.target.closest('#major-course-popover [data-pop-index]');
         if (calcOption) {
           event.preventDefault();
           document.getElementById('c-name')?.__calcPicker?.chooseIndex(Number(calcOption.dataset.popIndex));
           return;
         }
        const semesterOption = event.target.closest('#semester-course-popover [data-sem-course-option]');
        if (semesterOption && semesterCoursePicker.input) {
          event.preventDefault();
          commitSemesterCourse(semesterCoursePicker.input, semesterCoursePicker.matches[Number(semesterOption.dataset.semCourseOption)]?.course);
        }
      });
              document.addEventListener('focusout', event => {
        const semesterInput = event.target.closest('[data-course-name-input="semester"]');
        if (semesterInput) finishSemesterCourseEdit(semesterInput);
      });
      document.addEventListener('pointerdown', event => {
        const target = event.target;
        const pop = semesterCoursePopover();
        if (target.closest('#semester-course-popover [data-sem-course-option]')) event.preventDefault();
        else if (semesterCoursePicker.input && !target.closest('#semester-course-popover') && !target.closest('[data-course-name-input="semester"], .semester-course-name-actions')) closeSemesterCoursePopover();
      });
      document.addEventListener('click', event => {
        const clickedNameInput = event.target.closest('[data-course-name-input="semester"]');
        if (clickedNameInput?.readOnly) { showToast('Tên môn đã bị khóa ở tab Học kỳ — bấm "Sửa" để chỉnh sửa.'); return; }
        else if (clickedNameInput && !semesterCoursePopover().classList.contains('is-open')) openSemesterCoursePicker(clickedNameInput);
        const pickerOption = event.target.closest('[data-sem-course-option]');
        if (pickerOption && semesterCoursePicker.input) { event.preventDefault(); commitSemesterCourse(semesterCoursePicker.input, semesterCoursePicker.matches[Number(pickerOption.dataset.semCourseOption)]?.course); return; }
        if (event.target.closest('[data-sem-pop-clear]')) {
          if (semesterCoursePicker.input) { semesterCoursePicker.input.value = ''; renderSemesterCoursePicker(semesterCoursePicker.input); }
          return;
        }
        if (event.target.closest('[data-sem-pop-retry]')) { if (semesterCoursePicker.input) openSemesterCoursePicker(semesterCoursePicker.input, true); return; }
        if (event.target.closest('[data-sem-pop-profile]')) { closeSemesterCoursePopover(); window.dispatchEvent(new CustomEvent('cng:edit-student-profile')); return; }
        const clear = event.target.closest('[data-sem-course-clear]');
        const toggle = event.target.closest('[data-sem-course-toggle]');
        const input = (clear || toggle) && document.querySelector(`[data-course-name-input="semester"][data-cid="${(clear || toggle).dataset.semCourseClear || (clear || toggle).dataset.semCourseToggle}"]`);
        if (input) {
          event.preventDefault(); event.stopPropagation();
          input.value = '';
          input.focus({ preventScroll:true });
                     openSemesterCoursePicker(input);

          return;
        }
        const action = event.target.closest('[data-action]');
        if (action?.dataset.action === 'semester-entry') { routeToSemesterAction('entry'); return; }
        if (action?.dataset.action === 'manual-course') { routeToSemesterAction('manual'); return; }
        if (action?.dataset.action === 'pick-major-courses') { routeToSemesterAction('major'); return; }
        const acc = event.target.closest('[data-acc]');
        if (acc) { document.getElementById(acc.dataset.acc)?.classList.toggle('is-open'); return; }
        const go = event.target.closest('[data-go]'); if (go) { if (go.dataset.go === 'calc') getSem(); switchTab(go.dataset.go); return; }
        const nv = event.target.closest('[data-nav], [data-mnav]'); if (nv) { switchTab(nv.dataset.nav || nv.dataset.mnav); return; }
      });
      document.getElementById('btn-theme-quick').addEventListener('click', () => {
        state.settings.theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        scheduleSave(); applyAppearance();
      });
      document.getElementById('btn-open-settings').addEventListener('click', openSettingsModal);
      document.getElementById('btn-open-guide').addEventListener('click', openGuideModal);
      document.getElementById('btn-open-usage-guide')?.addEventListener('click', () => openUsageGuide(false));
      document.getElementById('overlay-root').addEventListener('click', e => {
        if (e.target.id !== 'overlay-root') return;
        if (usageGuideOpen) { closeUsageGuide(); return; }
        if (initialPerfChoicePending) { e.preventDefault(); return; }
        closeModal();
      });
      document.addEventListener('keydown', event => {
        if (usageGuideOpen) {
          if (event.key === 'Escape') {
            event.preventDefault(); event.stopImmediatePropagation(); closeUsageGuide();
          } else if (event.key === 'ArrowRight') {
            event.preventDefault(); event.stopImmediatePropagation(); advanceUsageGuide(1);
          } else if (event.key === 'ArrowLeft') {
            event.preventDefault(); event.stopImmediatePropagation(); advanceUsageGuide(-1);
          }
          return;
        }
        if (event.key !== 'Escape' || !initialPerfChoicePending) return;
        const root = document.getElementById('overlay-root');
        if (!root?.classList.contains('is-open')) return;
        event.preventDefault(); event.stopImmediatePropagation();
      });

             document.addEventListener('cng:profile-saved', event => {
         currentCurriculumCatalog = { key:'', courses:[], loaded:false, error:'' };
         const profile = event.detail || {};
         majorCoursesCache.clear();
                   if (profile.cohort && profile.major) ensureMajorCoursesLoaded(profile.cohort, profile.major).catch(() => {});
          syncSemesterForCohort(profile);
          updateHomeDynamic();
          if (profile.cohort && profile.major) {
            // Let the existing student modal finish closing before showing the picker.
            setTimeout(() => openCoursePicker(profile), 270);
          }
       });


      // Gợn nước + giọt 3D văng ra
      document.addEventListener('pointerdown', e => {
        if (state.settings.reduceMotion) return;
        if (state.settings.fxLevel === 'ultra-lite') return;
        const t = e.target.closest('.btn, .lm-btn, .icon-btn, .nav-btn, .mnav-btn'); if (!t) return;
        const layer = document.getElementById('ripple-layer');
        const ring = document.createElement('div'); ring.className = 'ripple-ring';
        ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px';
        layer.appendChild(ring); ring.addEventListener('animationend', () => ring.remove(), { once: true });
        // Keep the lightweight CSS ripple; avoid WebGL drop bursts that can create banding.
      });

      // Live cursor specular glare + 3D tilt (listener is removed in ultra-lite mode).
      let activeTilt = null, activeTiltRect = null;
      tiltPointerHandler = e => {
                 if (isSuperUltraFx()) return;
         if (state.settings.fxLevel === 'ultra-lite' || state.settings.reduceMotion || isDraggingSlider) return;
        const activeEl = document.activeElement;
        if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'SELECT') && activeEl.closest('.hero-3d-card')) return;
        const card = e.target.closest('.glass-card');
        if (!card) {
          if (activeTilt) { activeTilt.style.transform = ''; activeTilt = null; activeTiltRect = null; }
          return;
        }
        const canTilt = state.settings.enable3D !== false && card.classList.contains('tilt-card');
        if (canTilt && activeTilt !== card) {
          if (activeTilt) activeTilt.style.transform = '';
          activeTilt = card;
          // Keep the original bounds: measuring after rotation feeds the tilt back into itself.
          activeTiltRect = card.getBoundingClientRect();
        }
        const r = canTilt && activeTilt === card && activeTiltRect ? activeTiltRect : card.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        card.style.setProperty('--mx', x + 'px'); card.style.setProperty('--my', y + 'px');
        if (canTilt) {
          const nx = (x / r.width) * 2 - 1, ny = (y / r.height) * 2 - 1;
          const max = card.classList.contains('hero-3d-card') ? 9 : 4.5;
          card.style.transform = `perspective(1000px) rotateX(${(-ny * max).toFixed(2)}deg) rotateY(${(nx * max).toFixed(2)}deg)`;
        }
      };
      tiltLeaveHandler = () => { if (activeTilt) { activeTilt.style.transform = ''; activeTilt = null; activeTiltRect = null; } };
      syncTiltHandlers();
             initLiquidGlassPointerEffects();
      let scrollFrame = 0;
      window.addEventListener('scroll', () => {
        if (scrollFrame) return;
        scrollFrame = requestAnimationFrame(() => {
          scrollFrame = 0;
          const scrolled = window.scrollY > 18;
          document.getElementById('top-header').classList.toggle('is-scrolled', scrolled);
          document.documentElement.toggleAttribute('data-scrolled', scrolled);
          document.documentElement.setAttribute('data-scrolled', scrolled ? '1' : '0');
        });
      }, { passive: true });
             setupLiquidGlassTracks();
       window.addEventListener('resize', () => {
         if (state.settings.fxLevel === 'ultra-lite') return;
         requestAnimationFrame(() => { moveDockPill(false); syncUltraGlassVars(); syncLiquidGlassPills(false); });
       });
    }

         const USAGE_GUIDE_STEPS = [
       {
         title: 'CUNOGPA — Đỡ nhẩm điểm, dễ săn học bổng',
         content: `<p>Công cụ hỗ trợ tính GPA, tự chấm ĐRL và dự phóng học bổng dành riêng cho sinh viên UNETI. Tích hợp sẵn <strong>thang 9 bậc QĐ 832</strong>, <strong>Phiếu ĐRL QĐ 848/2023</strong>, xét <strong>Học bổng KKHT QĐ 863/2025</strong> và cảnh báo <strong>TT08/2021</strong>.</p><p class="cuno-guide-note">Lướt nhanh 30 giây để nắm trọn cách dùng — tiếp theo bạn sẽ chọn cấu hình hiển thị phù hợp cho máy.</p>`,
       },
       {
         title: 'Chỉnh đúng kỳ học trước khi nhập điểm',
         content: `<ul><li>Chạm <strong>“+ Nhập họ tên · MSSV · Lớp”</strong> để cá nhân hóa bảng theo dõi.</li><li>Chọn đúng học kỳ ở nhãn <strong>“HK1 · Năm 1 · 2026–2027”</strong> để <strong>GPA học kỳ</strong> và <strong>CPA tích lũy</strong> không bị cộng nhầm kỳ.</li><li>Góc phải có nút <strong>🌙</strong> (Sáng/Tối) và tùy chọn cấu hình hiệu năng ở bước tiếp theo để web chạy mượt nhất trên máy bạn.</li></ul>`,
       },
       {
         title: 'Chưa có bảng điểm? Chơi thử trước cũng được',
         content: `<ul><li>Bấm <strong>“Tải lại 6 môn mẫu”</strong> để xem cách web tự động tính toán và nhảy số.</li><li>Khi nhập điểm thật, bấm <strong>“Nhập điểm của bạn →”</strong> hoặc chuyển sang mục <strong>“Tính điểm”</strong>.</li><li><strong>Mặc định công thức:</strong> <strong>40% ĐQT</strong> (CC HS = TC + tối đa 4 ô TX HS 1 + tối đa 4 ô ĐK HS 2; chỉ ô có điểm hợp lệ mới tính) + <strong>60% Thi cuối kỳ</strong>, làm tròn 1 chữ số thập phân trước khi quy đổi.</li><li><strong>Mẹo nhập nhanh:</strong> Gõ thẳng 2 chữ số từ <strong>20–99</strong> (ví dụ <strong>89 → 8,9</strong>), web tự định dạng và nhảy sang ô tiếp theo!</li></ul>`,
       },
       {
         title: 'Kéo mục tiêu môn — biết ngay cuối kỳ cần mấy điểm',
         content: `<ul><li>Ở khối <strong>“MỤC TIÊU MÔN HỌC”</strong>, bấm <strong>− / +</strong> hoặc chọn nhanh mức <strong>A · B+ · B · C+ · C · D</strong>. Xem kết quả ngay tại thẻ <strong>“CUỐI KỲ CẦN”</strong> (ví dụ: giữ <strong>B ≥ 7,0</strong> với ĐQT tham chiếu <strong>7,5</strong> cần <strong>≥ 6,6</strong>).</li></ul><p><strong>Ý nghĩa nhanh 5 thẻ theo dõi trên Trang chủ:</strong></p><ul><li><strong>GPA học kỳ:</strong> Điểm trung bình kỳ hiện tại (hiện <strong>—</strong> khi chưa có môn).</li><li><strong>CPA tích lũy:</strong> Điểm trung bình tích lũy qua các kỳ kèm tổng số tín chỉ tính điểm (<strong>0 TC GPA</strong> khi trống; tách riêng tín chỉ điều kiện).</li><li><strong>ĐRL dự kiến:</strong> Bắt đầu ở <strong>65đ · Khá</strong> theo công thức <strong>D = 65 + Cộng (B.I–B.V) − Trừ (C.I–C.V)</strong>, giới hạn <strong>0–100</strong>.</li><li><strong>Học bổng KKHT:</strong> Tính theo QĐ 863/2025 (<strong>XS ×1,2 | Giỏi ×1,1 | Khá ×1,0</strong> trên tổng TC tính điểm).</li><li><strong>Cảnh báo học vụ:</strong> Kiểm tra mức <strong>An toàn</strong> hay rủi ro theo <strong>TT08/2021</strong>.</li></ul>`,
       },
       {
         title: '5 mục chính để theo dõi cả học kỳ',
         content: `<ul><li><strong>Trang chủ:</strong> Tổng quan KPI, kéo thử mục tiêu điểm và vào nhanh <strong>“Quản lý học kỳ →”</strong>.</li><li><strong>Tính điểm:</strong> Nhập điểm chi tiết theo thang 9 bậc QĐ 832 (<strong>A: 8,5–10 → 4,0</strong> ... <strong>D: 4,0–4,7 → 1,0</strong>, <strong>F+/F → 0,0</strong>).</li><li><strong>Học kỳ:</strong> Gom môn theo từng kỳ để tính chuẩn <strong>CPA tích lũy</strong>.</li><li><strong>ĐRL &amp; Học bổng:</strong> Tự chấm Phiếu ĐRL QĐ 848/2023 và kiểm tra suất Học bổng KKHT QĐ 863/2025.</li><li><strong>Mục tiêu:</strong> Lập lộ trình điểm dài hạn cho học kỳ và cả khóa.</li></ul><p class="cuno-guide-note">Cần tra lại công thức? Bấm mục “Cách tính” bất cứ lúc nào. Kết quả mang tính tham khảo · Dự án độc lập với UNETI.</p>`,
       },
     ];

           function renderUsageGuide(root, index, firstLaunch) {
        root.querySelectorAll('.cuno-guide-step').forEach((step, i) => {
          step.hidden = i !== index;
          step.setAttribute('aria-hidden', String(i !== index));
          step.classList.toggle('is-entering', i === index);
        });
        root.querySelectorAll('[data-guide-dot]').forEach((dot, i) => {
          dot.classList.toggle('is-active', i === index);
          dot.setAttribute('aria-current', i === index ? 'step' : 'false');
        });
        root.querySelector('[data-guide-back]').disabled = index === 0;
        const next = root.querySelector('[data-guide-next]');
        next.textContent = index === 0 ? 'Xem hướng dẫn →' : index === 4 ? (firstLaunch ? 'Chọn cấu hình tiếp theo →' : 'Đóng hướng dẫn') : 'Tiếp theo →';
        root.querySelector('[data-guide-skip]').textContent = index === 0 ? (firstLaunch ? 'Bỏ qua & chọn cấu hình' : 'Đóng hướng dẫn') : 'Bỏ qua';
      }

      function transitionUsageGuide(root, nextIndex) {
        if (!usageGuideOpen || root._cunoGuideBusy) return;
        const steps = [...root.querySelectorAll('.cuno-guide-step')];
        const currentIndex = Number(root.dataset.cunoGuideIndex || 0);
        if (nextIndex < 0 || nextIndex >= steps.length || nextIndex === currentIndex) return;
        const current = steps[currentIndex], next = steps[nextIndex];
        const direction = nextIndex > currentIndex ? 1 : -1;
        const reduced = state.settings.reduceMotion || UFX.calm() || state.settings.fxLevel === 'off' || state.settings.fxLevel === 'ultra-lite';
        if (reduced || !current.animate || !next.animate) {
          root.dataset.cunoGuideIndex = String(nextIndex);
          renderUsageGuide(root, nextIndex, firstLaunchGuide);
          return;
        }
        root._cunoGuideBusy = true;
        root.dataset.cunoGuideIndex = String(nextIndex);
        root.querySelectorAll('[data-guide-dot]').forEach((dot, i) => {
          dot.classList.toggle('is-active', i === nextIndex);
          dot.setAttribute('aria-current', i === nextIndex ? 'step' : 'false');
        });
        root.querySelector('[data-guide-back]').disabled = nextIndex === 0;
        const nextButton = root.querySelector('[data-guide-next]');
        nextButton.textContent = nextIndex === 0 ? 'Xem hướng dẫn →' : nextIndex === 4 ? (firstLaunchGuide ? 'Chọn cấu hình tiếp theo →' : 'Đóng hướng dẫn') : 'Tiếp theo →';
        root.querySelector('[data-guide-skip]').textContent = nextIndex === 0 ? (firstLaunchGuide ? 'Bỏ qua & chọn cấu hình' : 'Đóng hướng dẫn') : 'Bỏ qua';
        next.hidden = false;
        next.setAttribute('aria-hidden', 'false');
        next.classList.add('is-entering');
        const out = current.animate([
          { transform:'translateX(0) scale(1)', opacity:1 },
          { transform:`translateX(${-direction * 24}px) scale(.985)`, opacity:0 }
        ], { duration:280, easing:'cubic-bezier(.22,1,.36,1)', fill:'forwards' });
        const inside = next.animate([
          { transform:`translateX(${direction * 24}px) scale(.985)`, opacity:0 },
          { transform:'translateX(0) scale(1)', opacity:1 }
        ], { duration:280, easing:'cubic-bezier(.22,1,.36,1)', fill:'forwards' });
        root._cunoGuideTimer = setTimeout(() => {
          out.cancel(); inside.cancel();
          current.hidden = true; current.setAttribute('aria-hidden','true');
          next.hidden = false; next.setAttribute('aria-hidden','false');
          root._cunoGuideBusy = false;
          renderUsageGuide(root, nextIndex, firstLaunchGuide);
          setTimeout(() => next.classList.remove('is-entering'), 390);
        }, 290);
      }

     function openUsageGuide(isFirstLaunch = false) {
       let seen = false;
       try { seen = localStorage.getItem(USAGE_GUIDE_SEEN_KEY) === '1'; } catch {}
               firstLaunchGuide = !!isFirstLaunch && !seen;
        usageGuideOpen = true;
       const root = document.getElementById('overlay-root');
       root.classList.remove('palette-preview');
       root.classList.add('cuno-guide-open');
       const slides = USAGE_GUIDE_STEPS.map((step, index) => `<article class="cuno-guide-step" aria-hidden="${index === 0 ? 'false' : 'true'}" ${index ? 'hidden' : ''}><p class="cuno-guide-eyebrow">HƯỚNG DẪN · ${index + 1}/5</p><h3 tabindex="-1">${step.title}</h3><div class="cuno-guide-copy">${step.content}</div></article>`).join('');
               openModal(`<section class="glass-modal modal-body cuno-guide-modal" role="dialog" aria-modal="true" aria-labelledby="cuno-guide-title">
          <header class="cuno-guide-header"><div><p class="cuno-guide-brand">CUNOGPA · BẮT ĐẦU NHANH</p><h2 id="cuno-guide-title">Hướng dẫn sử dụng</h2></div><button type="button" class="cuno-guide-close" data-guide-close aria-label="Đóng hướng dẫn">×</button></header>
          <div class="cuno-guide-progress"><div class="cuno-guide-dots" role="group" aria-label="Chọn thẻ hướng dẫn">${USAGE_GUIDE_STEPS.map((_, index) => `<button type="button" data-guide-dot="${index}" aria-label="Thẻ ${index + 1}" aria-current="${index === 0 ? 'step' : 'false'}" class="${index === 0 ? 'is-active' : ''}"></button>`).join('')}</div></div>
          <main class="cuno-guide-content" aria-live="polite">${slides}</main>
          <footer class="cuno-guide-actions"><button type="button" class="btn btn-glass cuno-guide-back" data-guide-back>Quay lại</button><button type="button" class="btn btn-glass cuno-guide-skip" data-guide-skip>Bỏ qua &amp; chọn cấu hình</button><button type="button" class="btn btn-primary cuno-guide-next" data-guide-next>Xem hướng dẫn →</button></footer>
        </section>`, modalRoot => {
          let touchStart = null;
          modalRoot.dataset.cunoGuideIndex = '0';
          renderUsageGuide(modalRoot, 0, firstLaunchGuide);
          modalRoot.querySelector('[data-guide-close]').addEventListener('click', closeUsageGuide);
          modalRoot.querySelector('[data-guide-back]').addEventListener('click', () => advanceUsageGuide(-1));
          modalRoot.querySelector('[data-guide-next]').addEventListener('click', () => advanceUsageGuide(1));
          modalRoot.querySelector('[data-guide-skip]').addEventListener('click', closeUsageGuide);
          modalRoot.querySelectorAll('[data-guide-dot]').forEach(dot => dot.addEventListener('click', () => {
            transitionUsageGuide(modalRoot, Number(dot.dataset.guideDot));
          }));
         const content = modalRoot.querySelector('.cuno-guide-content');
         content.addEventListener('pointerdown', event => { if (event.pointerType === 'touch') touchStart = [event.clientX, event.clientY]; }, { passive:true });
         content.addEventListener('pointerup', event => {
           if (!touchStart || event.pointerType !== 'touch') return;
           const dx = event.clientX - touchStart[0], dy = event.clientY - touchStart[1];
           touchStart = null;
           if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.2) advanceUsageGuide(dx < 0 ? 1 : -1);
         }, { passive:true });
         content.addEventListener('pointercancel', () => { touchStart = null; });
       });
     }

           function advanceUsageGuide(delta) {
        if (!usageGuideOpen) return;
        const root = document.getElementById('overlay-root');
        const index = Number(root.dataset.cunoGuideIndex || 0);
        const next = index + delta;
        if (next >= USAGE_GUIDE_STEPS.length) { closeUsageGuide(); return; }
        transitionUsageGuide(root, next);
      }

      function closeUsageGuide() {
        if (!usageGuideOpen) return;
        clearTimeout(document.getElementById('overlay-root')._cunoGuideTimer);
        const continueOnboarding = firstLaunchGuide;
        usageGuideOpen = false;
        firstLaunchGuide = false;
        try { localStorage.setItem(USAGE_GUIDE_SEEN_KEY, '1'); } catch (error) { console.warn('CUNOGPA: Không lưu được trạng thái hướng dẫn:', error); }
        document.getElementById('overlay-root').classList.remove('cuno-guide-open');
        closeModal(() => {
          if (!continueOnboarding) return;
          if (safeStorageGet(PERF_CONFIGURED_KEY) !== '1') openInitialPerfConfigModal();
          else window.dispatchEvent(new CustomEvent('cng:open-student-profile', { detail: { onboarding: true } }));
        });
      }

     function openInitialPerfConfigModal() {
       let selectedLevel = 'full';
      const choices = [
        ['ultra-lite', 'Tối giản', 'Tối ưu cho việc đọc và tra cứu'],
        ['off', 'Cân bằng', 'Ổn định, vừa vặn cho mọi thiết bị'],
                 ['lite', 'Pro', 'Có chiều sâu, kính dịu nhẹ'],
         ['full', 'Ultra', 'Hiển thị đầy đủ nét thiết kế gốc'],
         ['super-ultra', 'Super Ultra', 'Mở hết hiệu ứng kính và ánh sáng tương tác — thiết kế cho máy hiệu năng cao'],
      ];
             openModal(`<div class="glass-modal modal-body stack-md perf-config-modal perf-picker-modal" role="dialog" aria-modal="true" aria-labelledby="perf-config-title">
         <div class="stack-xs"><h2 id="perf-config-title" class="tight" style="font-size:22px;font-weight:800;">Vui lòng chọn cấu hình máy</h2>
           <p class="muted" style="font-size:13px;line-height:1.5;">Chọn mức hiệu ứng phù hợp với thiết bị của bạn. Bạn có thể đổi lại bất kỳ lúc nào trong Cài đặt.</p></div>
         <div class="perf-choice-grid" data-preview-level="full">${choices.map(([level, title, description]) => `<button type="button" class="btn btn-glass perf-choice-card perf-card${level === selectedLevel ? ' is-selected' : ''}" data-perf-choice="${level}" aria-pressed="${level === selectedLevel}"><span class="perf-card-fx" aria-hidden="true"></span><strong>${title}</strong><span class="perf-card-description">${description}</span><span class="perf-card-check" aria-hidden="true">✓</span></button>`).join('')}</div>
         <button type="button" id="perf-config-apply" class="btn btn-primary btn-lg">Áp dụng</button>
       </div>`, root => {
         const grid = root.querySelector('.perf-choice-grid');
         root.querySelectorAll('[data-perf-choice]').forEach(button => button.addEventListener('click', event => {
           selectedLevel = VALID_FX_LEVELS.includes(button.dataset.perfChoice) ? button.dataset.perfChoice : 'full';
           grid.dataset.previewLevel = selectedLevel;
                       const rect = button.getBoundingClientRect();
           button.style.setProperty('--tap-x', `${Math.max(0, Math.min(rect.width, (event.clientX || rect.left + rect.width / 2) - rect.left))}px`);
           button.style.setProperty('--tap-y', `${Math.max(0, Math.min(rect.height, (event.clientY || rect.top + rect.height / 2) - rect.top))}px`);
           button.classList.remove('is-previewing'); void button.offsetWidth; button.classList.add('is-previewing');
           clearTimeout(button._previewTimer); button._previewTimer = setTimeout(() => button.classList.remove('is-previewing'), 700);
                     root.querySelectorAll('[data-perf-choice]').forEach((option, index) => {
            option.style.setProperty('--perf-index', String(index));
            const active = option.dataset.perfChoice === selectedLevel;
             option.classList.toggle('is-selected', active);
             option.setAttribute('aria-pressed', String(active));
           });
         }));
                   root.querySelector('#perf-config-apply').addEventListener('click', event => transitionToFxLevel(selectedLevel, event));
          root.querySelectorAll('[data-perf-choice]').forEach((button, index) => button.style.setProperty('--perf-index', String(index)));
       });
    }

         function boot() {
       try {
         if (localStorage.getItem(PERF_CONFIGURED_KEY) !== '1') {
           initialPerfChoicePending = true;
           initialPerfSavedLevel = VALID_FX_LEVELS.includes(state.settings.fxLevel) ? state.settings.fxLevel : 'full';
           state.settings.fxLevel = 'full';
         }
       } catch {
         initialPerfChoicePending = true;
         initialPerfSavedLevel = VALID_FX_LEVELS.includes(state.settings.fxLevel) ? state.settings.fxLevel : 'full';
         state.settings.fxLevel = 'full';
       }
       try {
         const profile = JSON.parse(localStorage.getItem('cng_student_profile') || 'null');
         if (profile?.name || profile?.mssv || profile?.className) localStorage.setItem(PROFILE_PROMPTED_KEY, '1');
       } catch {}
       if (state.settings.fxLevel !== 'ultra-lite') spawnBgBubbles();
       buildHomeView(); buildCalcView(); buildSemView(); buildDrlView(); buildGoalView();
       enhanceSuperUltraSliders();
       UFX.init(state.settings); initLiquidMetal(state.settings.fxLevel === 'ultra-lite');
       initGlobalEvents(); syncAllViews(); setupLiquidGlassTracks(); switchTab(state.activeTab || 'home', true);
                               let guideSeen = false, profilePrompted = false;
         try {
           guideSeen = localStorage.getItem(USAGE_GUIDE_SEEN_KEY) === '1';
           profilePrompted = localStorage.getItem(PROFILE_PROMPTED_KEY) === '1';
         } catch {}
         const hasCompletedFirstRun = guideSeen && profilePrompted && !initialPerfChoicePending;
         const hasAnyOnboardingMarker = guideSeen || profilePrompted || safeStorageGet(PERF_CONFIGURED_KEY) === '1';
         if (!hasAnyOnboardingMarker || !guideSeen) openUsageGuide(true);
         else if (!hasCompletedFirstRun && initialPerfChoicePending) openInitialPerfConfigModal();
         else if (!profilePrompted) setTimeout(() => window.dispatchEvent(new CustomEvent('cng:open-student-profile', { detail: { onboarding: true } })), 320);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  })();
  (() => {
    'use strict';
    const RATING_LABELS = { 1: 'Rất chưa hài lòng', 2: 'Chưa hài lòng', 3: 'Bình thường', 4: 'Hài lòng', 5: 'Rất hài lòng' };
             const CONTACT_EMAIL = 'cunogpa.contact@gmail.com';
          const FEEDBACK_ENDPOINT = "https://script.google.com/macros/s/AKfycbw8xOfwRKgf3u9u0kpeimjj6xCirvQ_SjpZofRQDWJ59DGLOdJL4WlnUPIwC_LsHIJ9/exec";
     window.CNG_FEEDBACK_ENDPOINT = FEEDBACK_ENDPOINT;
     const COOLDOWN_MS = 30 * 1000;
    const LAST_SENT_KEY = 'cng_feedback_last_sent';
    const LEGAL_CONTENT = {
      guide: {
        title: 'Cách tính điểm UNETI',
        html: `
          <p>Phần dưới đây mô tả cách <strong>CUNOGPA đang tính toán trong ứng dụng</strong> để bạn đối chiếu. Đây là công cụ ước tính; đề cương học phần, quy chế và kết quả chính thức của UNETI được ưu tiên nếu có khác biệt.</p>
          <h4>1. Điểm học phần</h4>
          <div class="cng-formula-box">Lý thuyết / tích hợp: Điểm tổng kết = ĐQT × tỷ trọng ĐQT + Điểm cuối kỳ × tỷ trọng cuối kỳ.<br>Mặc định tỷ trọng là 40% / 60%, có thể điều chỉnh tại mục Tùy chỉnh.</div>
          <p>ĐQT được tính từ các điểm hợp lệ đã nhập: chuyên cần (trọng số bằng số tín chỉ môn), tối đa 4 điểm thường xuyên (mỗi điểm hệ số 1), và tối đa 4 điểm định kỳ (hệ số mặc định 2, có thể chỉnh 1–5). Ứng dụng lấy trung bình có trọng số của các mục có điểm hợp lệ. Điểm tổng kết được làm tròn 1 chữ số thập phân rồi quy đổi.</p>
          <p><strong>Thực hành:</strong> ứng dụng lấy điểm cuối kỳ giả lập làm điểm môn. <strong>Môn đạt/không đạt:</strong> được theo dõi ngoài GPA. Cấm thi/vắng thi được tính là 0 (F).</p>
          <h4>2. Quy đổi thang 10 sang điểm chữ và hệ 4</h4>
          <div class="cng-table-wrap"><table class="cng-table"><thead><tr><th>Điểm 10</th><th>Điểm chữ</th><th>Hệ 4</th><th>Kết quả</th></tr></thead><tbody>
            <tr><td>8,5–10,0</td><td>A</td><td>4,0</td><td>Đạt</td></tr><tr><td>7,8–8,4</td><td>B+</td><td>3,5</td><td>Đạt</td></tr><tr><td>7,0–7,7</td><td>B</td><td>3,0</td><td>Đạt</td></tr><tr><td>6,3–6,9</td><td>C+</td><td>2,5</td><td>Đạt</td></tr><tr><td>5,5–6,2</td><td>C</td><td>2,0</td><td>Đạt</td></tr><tr><td>4,8–5,4</td><td>D+</td><td>1,5</td><td>Đạt</td></tr><tr><td>4,0–4,7</td><td>D</td><td>1,0</td><td>Đạt</td></tr><tr><td>3,0–3,9</td><td>F+</td><td>0,0</td><td>Không đạt</td></tr><tr><td>0,0–2,9</td><td>F</td><td>0,0</td><td>Không đạt</td></tr>
          </tbody></table></div>
          <h4>3. GPA, CPA và xếp loại</h4>
          <div class="cng-formula-box">GPA / CPA hệ 4 = Tổng (điểm quy đổi hệ 4 × tín chỉ) ÷ Tổng tín chỉ được tính.</div>
          <p>GPA kỳ lấy các môn có tính GPA trong học kỳ đang chọn. CPA tổng hợp các học phần GPA đã lưu trong các học kỳ của ứng dụng. Môn đạt/không đạt không tính GPA. Xếp loại theo GPA hệ 4 trong ứng dụng: Xuất sắc từ 3,60; Giỏi từ 3,20; Khá từ 2,50; Trung bình từ 2,00; Yếu từ 1,00; thấp hơn 1,00 là Kém.</p>
          <h4>4. Điểm rèn luyện</h4>
          <p>Chế độ phiếu bắt đầu từ 65 điểm, cộng các tiêu chí được chọn, trừ các vi phạm và giới hạn kết quả trong khoảng 0–100. Chế độ kéo nhanh cho phép nhập trực tiếp điểm. Mức xếp loại đang dùng: Xuất sắc 90–100; Tốt 80–89; Khá 65–79; Trung bình 50–64; Yếu 35–49; Kém dưới 35. Các tình huống kỷ luật/không nộp phiếu có thể giới hạn hoặc điều chỉnh bậc theo lựa chọn trên phiếu.</p>
          <h4>5. Điều kiện và ước tính học bổng trong ứng dụng</h4>
          <p>Ứng dụng kiểm tra tối thiểu 15 tín chỉ GPA (8 tín chỉ nếu đánh dấu kỳ cuối), không có môn F/F+, GPA kỳ từ 2,50, ĐRL từ 65 (Khá) và các lựa chọn không kỷ luật/không học lại. Các mức hiển thị: Khá ×1,0; Giỏi ×1,1 khi GPA từ 3,20 và ĐRL từ 80; Xuất sắc ×1,2 khi GPA từ 3,60 và ĐRL từ 90.</p>
          <div class="cng-formula-box">Ước tính QĐ 863 trong ứng dụng = tín chỉ GPA kỳ × học phí/tín chỉ × hệ số bậc.<br>So sánh QĐ 748 = tín chỉ bình quân đã cài đặt × học phí/tín chỉ × hệ số (Khá ×1,0; Giỏi ×1,2; Xuất sắc ×1,4).</div>
          <p>Các điều kiện và mức tiền có thể phụ thuộc thông báo chính thức từng kỳ; số liệu trên phản ánh logic ước tính hiện có của CUNOGPA, không thay thế quyết định xét học bổng.</p>
          <p class="cng-modal-foot">Tham chiếu hiển thị trong ứng dụng: QĐ 832, QĐ 848/2023, QĐ 863/2025 và TT08/2021. Vui lòng kiểm tra quy định chính thức của trường.</p>`
      },
      terms: {
        title: "Điều khoản sử dụng",
        html: `
          <h4>1. Giới thiệu &amp; chấp nhận điều khoản</h4>
          <p><strong>CUNOGPA</strong> là công cụ web tham khảo học tập (tính GPA, CPA, điểm rèn luyện và ước tính học bổng) do <strong>Trần Biên Cương</strong> phát triển độc lập dành cho sinh viên. Khi truy cập và sử dụng <strong>xethocbong.vercel.app</strong>, bạn đồng ý tuân thủ các điều khoản dưới đây.</p>
          <p>CUNOGPA <strong>không phải hệ thống chính thức</strong>, không trực thuộc, không được tài trợ hay đại diện cho Trường Đại học Kinh tế - Kỹ thuật Công nghiệp (UNETI).</p>

          <h4>2. Tính chất tham khảo của kết quả tính toán</h4>
          <p>Mọi kết quả về GPA, CPA, phân loại học lực, điểm rèn luyện, cảnh báo học vụ và mức học bổng KKHT hiển thị trên trang đều là <strong>số liệu ước tính tham khảo</strong> dựa trên thông tin bạn tự nhập và các quy chế công khai (QĐ 832, QĐ 848/2023, QĐ 863/2025, TT08/2021).</p>
          <p>Kết quả này <strong>không có giá trị pháp lý</strong> và không thay thế bảng điểm, thông báo học bổng hay quyết định chính thức từ nhà trường. Khi có sự khác biệt, vui lòng luôn đối chiếu theo cổng thông tin và văn bản mới nhất của UNETI.</p>

          <h4>3. Trách nhiệm của người dùng</h4>
          <ul style="margin:6px 0 12px;padding-left:18px;list-style:disc;">
            <li style="margin-bottom:4px;">Tự kiểm tra độ chính xác của số tín chỉ, điểm số, học kỳ và dữ liệu bạn nhập vào công cụ.</li>
            <li style="margin-bottom:4px;">Không sử dụng tính năng <em>Feedback</em> hoặc biểu mẫu <em>Thông tin sinh viên</em> để gửi nội dung rác (spam), quấy rối, giả mạo danh tính người khác, chứa mã độc hoặc nội dung vi phạm pháp luật.</li>
            <li style="margin-bottom:4px;">Không cố tình can thiệp, phá hoại hoạt động máy chủ, API tiếp nhận dữ liệu hoặc khai thác lỗi kỹ thuật của trang web.</li>
          </ul>

          <h4>4. Giới hạn trách nhiệm &amp; gián đoạn dịch vụ</h4>
          <p>Công cụ được cung cấp miễn phí theo hiện trạng (“as-is”). Tác giả không chịu trách nhiệm đối với bất kỳ sai lệch kế hoạch học tập, quyết định đăng ký môn học, mất dữ liệu trình duyệt hay thiệt hại phát sinh trực tiếp/gián tiếp từ việc sử dụng hoặc không thể truy cập trang web.</p>

          <h4>5. Thay đổi tính năng &amp; cập nhật điều khoản</h4>
          <p>Tác giả có thể điều chỉnh công thức, giao diện, tạm ngưng bảo trì hoặc cập nhật nội dung điều khoản bất cứ lúc nào để phù hợp với quy chế mới và trải nghiệm thực tế. Phiên bản mới có hiệu lực ngay khi được đăng tải tại đây.</p>
          <p>Mọi thắc mắc về điều khoản, vui lòng liên hệ <a href="mailto:cunogpa.contact@gmail.com?subject=%5BCUNOGPA%20%C4%90i%E1%BB%81u%20kho%E1%BA%A3n%5D%20" style="color:var(--accent);font-weight:600;text-decoration:underline;">cunogpa.contact@gmail.com</a>.</p>
          <p style="font-size:12px;opacity:.72;margin-top:8px;"><em>Cập nhật gần nhất: 12/2026</em></p>
        `
      },

      privacy: {
        title: "Chính sách quyền riêng tư",
        html: `
          <h4>1. Dữ liệu học tập lưu cục bộ trên trình duyệt</h4>
          <p>Toàn bộ điểm số, tên học phần, số tín chỉ, học kỳ, điểm rèn luyện (ĐRL), chế độ sáng/tối và bảng màu bạn chọn <strong>chỉ được lưu cục bộ trên thiết bị của bạn</strong> thông qua bộ nhớ <code>localStorage</code> của trình duyệt.</p>
          <p>CUNOGPA <strong>không gửi bảng điểm hay điểm số học tập của bạn lên bất kỳ máy chủ nào</strong>. Dữ liệu này sẽ không tự đồng bộ sang máy khác và sẽ bị xóa nếu bạn xóa dữ liệu trang web hoặc đóng cửa sổ ẩn danh.</p>

          <h4>2. Thông tin sinh viên (Lưu ý)</h4>
          <p>Khi mở web, bạn có thể <strong>tự nhập</strong> Họ và tên, Mã sinh viên (MSSV) và Lớp để hiển thị trên thẻ cá nhân ở trang chủ — hoặc bấm <strong>“Để sau”</strong> để bỏ qua và vẫn dùng đầy đủ mọi tính năng.</p>
          <p>Nếu bạn chủ động bấm <strong>Lưu</strong>, thông tin này sẽ được lưu trên trình duyệt để hiển thị lại và đồng thời được chuyển qua <strong>Google Apps Script</strong> về <strong>Google Sheets</strong> (tab <code>SinhVien</code>) và hộp thư <strong>Gmail</strong> (<code>cunogpa.contact@gmail.com</code>) để tác giả ghi nhận. Nếu bạn đã nhập thông tin trước khi gửi đánh giá, các trường này cũng có thể được đính kèm theo đánh giá đó.</p>

          <h4>3. Đánh giá &amp; góp ý (Feedback)</h4>
          <p>Khi bạn chủ động gửi đánh giá qua mục <em>Feedback</em>, hệ thống sẽ ghi nhận:</p>
          <ul style="margin:6px 0 12px;padding-left:18px;list-style:disc;">
            <li style="margin-bottom:4px;">Mã phản hồi đánh số thứ tự tự động (ví dụ: <code>00001</code>, <code>00002</code>, ...) và thời điểm gửi.</li>
            <li style="margin-bottom:4px;">Số sao đánh giá (1–5), nhãn đánh giá, nội dung góp ý bạn nhập và đường dẫn trang gửi.</li>
                         <li style="margin-bottom:4px;">Họ và tên, MSSV, Lớp, Khóa, Ngành (chỉ có nếu bạn đã nhập trước đó trong biểu mẫu chào mừng).</li>
          </ul>
          <p>Dữ liệu này được gửi trực tiếp qua <strong>Google Apps Script</strong> vào <strong>Google Sheets</strong> và thông báo qua <strong>Gmail</strong> của tác giả.</p>

          <h4>4. Mục đích sử dụng &amp; cam kết không chia sẻ</h4>
          <p>Thông tin bạn gửi chỉ được sử dụng để tiếp nhận góp ý, hỗ trợ sửa lỗi, đối chiếu khi bạn yêu cầu tra cứu/xóa phản hồi và cải thiện chất lượng công cụ. CUNOGPA <strong>không bán, không cho thuê và không chia sẻ dữ liệu cá nhân của bạn cho bên thứ ba</strong> vì mục đích quảng cáo hay thương mại.</p>

          <h4>5. Dịch vụ bên thứ ba &amp; lưu trữ</h4>
          <p>Trang web được lưu trữ trên <strong>Vercel</strong>, tải phông chữ từ <strong>Google Fonts</strong> và sử dụng <strong>Google Apps Script / Google Sheets / Gmail</strong> để xử lý biểu mẫu. Các dịch vụ hạ tầng này có thể ghi nhận dữ liệu kỹ thuật cơ bản (như địa chỉ IP, loại trình duyệt) theo chính sách bảo mật riêng của từng nhà cung cấp.</p>

          <h4>6. Quyền kiểm soát &amp; yêu cầu xóa dữ liệu</h4>
          <ul style="margin:6px 0 12px;padding-left:18px;list-style:disc;">
            <li style="margin-bottom:4px;"><strong>Trên thiết bị của bạn:</strong> bạn có thể chỉnh sửa/xóa thông tin sinh viên ngay trên thẻ cá nhân ở trang chủ, hoặc xóa toàn bộ dữ liệu học tập bằng cách xóa dữ liệu trang web (<em>Clear site data</em>) trong trình duyệt.</li>
            <li style="margin-bottom:4px;"><strong>Trên Google Sheets &amp; Gmail của tác giả:</strong> để yêu cầu xem lại hoặc xóa thông tin sinh viên / phản hồi đã gửi, hãy gửi email tới <a href="mailto:cunogpa.contact@gmail.com?subject=%5BCUNOGPA%20X%C3%B3a%20d%E1%BB%AF%20li%E1%BB%87u%5D%20" style="color:var(--accent);font-weight:600;text-decoration:underline;">cunogpa.contact@gmail.com</a> kèm tiêu đề <code>[CUNOGPA Xóa dữ liệu]</code> và <strong>mã phản hồi</strong> (ví dụ <code>00001</code>) hoặc thông tin cần xóa.</li>
          </ul>

          <h4>7. Cập nhật chính sách</h4>
          <p>Chính sách này có thể được cập nhật khi công cụ bổ sung tính năng mới hoặc thay đổi cách xử lý dữ liệu. Phiên bản mới nhất luôn được công khai ngay tại mục <em>Quyền riêng tư</em>.</p>
          <p style="font-size:12px;opacity:.72;margin-top:8px;"><em>Cập nhật gần nhất: 12/2026</em></p>
        `
      },
      copyright: {
        title: "Bản quyền",
        html: `
          <h4>Sản phẩm độc lập &amp; quyền tác giả</h4>
          <p>© 2026 <strong>CUNOGPA</strong> — sản phẩm do <strong>Trần Biên Cương</strong> thực hiện và phát triển độc lập. Giao diện, bố cục, logo, biểu tượng tự thiết kế, bảng màu, nội dung diễn giải và mã nguồn ứng dụng được bảo lưu các quyền theo phạm vi pháp luật hiện hành.</p>
          <p>CUNOGPA <strong>không trực thuộc, không được tài trợ, xác nhận hay đại diện</strong> cho Trường Đại học Kinh tế - Kỹ thuật Công nghiệp (UNETI).</p>

          <h4>Thương hiệu &amp; tài nguyên bên thứ ba</h4>
          <p>Tên gọi và ký hiệu viết tắt <em>Trường Đại học Kinh tế - Kỹ thuật Công nghiệp (UNETI)</em> thuộc quyền quản lý của nhà trường, chỉ được nhắc đến nhằm xác định phạm vi công cụ tham khảo dành cho sinh viên.</p>
          <p>Các phông chữ hiển thị qua Google Fonts (Inter, Lora, Plus Jakarta Sans, Whisper) cùng những nền tảng, công cụ và dịch vụ hỗ trợ vận hành thuộc bản quyền và điều khoản giấy phép của từng nhà cung cấp tương ứng.</p>

          <h4>Văn bản quy chế trích dẫn</h4>
          <p>Các quyết định và thông tư được tham chiếu (QĐ 832, QĐ 848/2023, QĐ 863/2025, TT08/2021) thuộc quyền ban hành của nhà trường và cơ quan quản lý nhà nước có thẩm quyền. CUNOGPA chỉ tổng hợp công thức phục vụ việc ước tính tham khảo, không phân phối lại văn bản gốc và không thay thế thông báo chính thức. Khi có khác biệt hoặc điều chỉnh mới, vui lòng đối chiếu theo văn bản của UNETI.</p>

          <h4>Phạm vi sử dụng được phép</h4>
          <ul style="margin:6px 0 12px;padding-left:18px;list-style:disc;">
            <li style="margin-bottom:4px;">Sử dụng miễn phí cho mục đích cá nhân, học tập và theo dõi kế hoạch điểm số.</li>
            <li style="margin-bottom:4px;">Chụp màn hình kết quả hoặc chia sẻ đường dẫn chính thức <strong>xethocbong.vercel.app</strong> cho mục đích phi thương mại kèm ghi nguồn <em>CUNOGPA — Trần Biên Cương</em>.</li>
          </ul>

          <h4>Hành vi bị hạn chế</h4>
          <ul style="margin:6px 0 12px;padding-left:18px;list-style:disc;">
            <li style="margin-bottom:4px;">Sao chép nguyên bản giao diện, logo hoặc mã nguồn để phát hành lại hay phục vụ mục đích thương mại khi chưa có sự đồng ý bằng văn bản của tác giả.</li>
            <li style="margin-bottom:4px;">Gỡ bỏ thông tin tác giả, dòng bản quyền dự án hoặc sử dụng giao diện/nội dung nhằm mạo danh hệ thống chính thức của UNETI.</li>
          </ul>

          <h4>Bản sao bên ngoài &amp; liên hệ bản quyền</h4>
          <p>Tác giả chỉ bảo đảm tính toàn vẹn của phiên bản tại <strong>xethocbong.vercel.app</strong> và không chịu trách nhiệm đối với các bản sao, bản chỉnh sửa hoặc đường dẫn giả mạo do bên thứ ba tự ý đăng tải.</p>
          <p>Mọi yêu cầu xin phép sử dụng lại mã nguồn/giao diện, đề nghị ghi nguồn bổ sung, hiệu chỉnh hoặc gỡ bỏ nội dung liên quan đến bản quyền, vui lòng gửi về <a href="mailto:cunogpa.contact@gmail.com?subject=%5BCUNOGPA%20B%E1%BA%A3n%20quy%E1%BB%81n%5D%20" style="color:var(--accent);font-weight:600;text-decoration:underline;">cunogpa.contact@gmail.com</a> với tiêu đề <code>[CUNOGPA Bản quyền]</code>.</p>
          <p style="font-size:12px;opacity:.72;margin-top:8px;"><em>Cập nhật gần nhất: 12/2026</em></p>
        `
      },
      contact: {
        title: "Liên hệ",
        html: `
          <h4>Thông tin dự án &amp; người thực hiện</h4>
          <p><strong>CUNOGPA</strong> là công cụ tham khảo học tập do <strong>Trần Biên Cương</strong> thực hiện độc lập. Nếu bạn phát hiện sai lệch công thức, có quy chế cập nhật mới, gặp lỗi giao diện, muốn đề xuất tính năng hoặc yêu cầu xử lý dữ liệu đã gửi, hãy liên hệ qua các kênh dưới đây.</p>

          <h4>Kênh liên hệ chính thức</h4>
          <ul style="margin:6px 0 12px;padding-left:18px;list-style:disc;">
            <li style="margin-bottom:6px;"><strong>Email:</strong> <a href="mailto:cunogpa.contact@gmail.com?subject=%5BCUNOGPA%20Li%C3%AAn%20h%E1%BB%87%5D%20" style="color:var(--accent);font-weight:600;text-decoration:underline;">cunogpa.contact@gmail.com</a> — phù hợp cho góp ý chi tiết, gửi văn bản/ảnh quy chế mới, trao đổi bản quyền hoặc yêu cầu xóa dữ liệu.</li>
            <li style="margin-bottom:6px;"><strong>Zalo:</strong> <a href="https://zalo.me/0972714563" target="_blank" rel="noopener noreferrer" style="color:var(--accent);font-weight:600;text-decoration:underline;">Nhắn qua Zalo ↗</a> — trao đổi nhanh khi cần hỏi trực tiếp hoặc báo lỗi hiển thị gấp.</li>
            <li style="margin-bottom:6px;"><strong>Facebook:</strong> <a href="https://www.facebook.com/trbiencuong.0101" target="_blank" rel="noopener noreferrer" style="color:var(--accent);font-weight:600;text-decoration:underline;">Nhắn qua Facebook ↗</a> — góp ý, phản hồi trải nghiệm và nhắn tin trao đổi thông thường.</li>
            <li style="margin-bottom:6px;"><strong>GitHub Issues:</strong> <a href="https://github.com/mayoregfx/xethocbong/issues" target="_blank" rel="noopener noreferrer" style="color:var(--accent);font-weight:600;text-decoration:underline;">Báo lỗi trên GitHub ↗</a> — báo lỗi kỹ thuật, tái hiện sự cố hoặc đề xuất tính năng mới.</li>
          </ul>

          <h4>Gợi ý để được hỗ trợ nhanh hơn</h4>
          <ul style="margin:6px 0 12px;padding-left:18px;list-style:disc;">
            <li style="margin-bottom:4px;"><strong>Báo lỗi giao diện/kỹ thuật:</strong> nêu rõ thiết bị, trình duyệt đang dùng, thao tác dẫn đến lỗi và ảnh chụp minh họa (nếu có).</li>
            <li style="margin-bottom:4px;"><strong>Báo sai lệch công thức:</strong> ghi tên mục tính (GPA, CPA, ĐRL hoặc học bổng), kèm ví dụ con số giả định hoặc ảnh trích văn bản quy chế.</li>
            <li style="margin-bottom:4px;"><strong>Yêu cầu tra cứu/xóa phản hồi:</strong> gửi kèm <strong>mã phản hồi</strong> (ví dụ <code>00001</code>) để tác giả tìm đúng dòng cần xử lý.</li>
            <li style="margin-bottom:4px;"><strong>Tiêu đề email gợi ý:</strong> <code>[CUNOGPA Báo lỗi]</code>, <code>[CUNOGPA Góp ý]</code>, <code>[CUNOGPA Bản quyền]</code> hoặc <code>[CUNOGPA Xóa dữ liệu]</code>.</li>
          </ul>

          <h4>Lưu ý về quyền riêng tư &amp; thời gian phản hồi</h4>
          <p>Khi báo sai lệch công thức hoặc lỗi giao diện, bạn chỉ cần gửi ví dụ giả định hoặc ảnh công thức — <strong>không cần gửi bảng điểm gốc, mật khẩu hay thông tin nhạy cảm</strong>. Chỉ cung cấp mã phản hồi hoặc thông tin đã gửi trước đó khi bạn chủ động yêu cầu đối chiếu hoặc xóa dữ liệu.</p>
          <p style="font-size:12.5px;opacity:.78;margin-top:6px;">Vì đây là dự án cá nhân được duy trì ngoài giờ học, tin nhắn và email sẽ được xem và phản hồi sớm nhất có thể. <em>Cập nhật gần nhất: 12/2026</em></p>
        `
      }
    };

    function safeGet(key) {
      try { return localStorage.getItem(key); } catch { return null; }
    }
    function safeSet(key, value) {
      try { localStorage.setItem(key, value); } catch {}
    }
    function genFeedbackId() {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code = '';
      for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
      return 'CG-' + code;
    }

    let selectedRating = 5;
    const stars = document.querySelectorAll('.cng-star');
    const ratingLabel = document.getElementById('cngRatingLabel');
    const starGroup = document.querySelector('.cng-stars');
    function renderStars(value) {
      stars.forEach(button => {
        const rating = Number(button.dataset.value);
        button.classList.toggle('cng-is-active', rating <= value);
        button.setAttribute('aria-checked', rating === selectedRating ? 'true' : 'false');
      });
      if (ratingLabel) ratingLabel.textContent = RATING_LABELS[value] || '';
    }
    stars.forEach(button => {
      button.addEventListener('mouseenter', () => renderStars(Number(button.dataset.value)));
      button.addEventListener('click', () => { selectedRating = Number(button.dataset.value); renderStars(selectedRating); });
    });
    if (starGroup) starGroup.addEventListener('mouseleave', () => renderStars(selectedRating));

    const textarea = document.getElementById('cngFeedbackText');
    const counter = document.getElementById('cngFeedbackCount');
    if (textarea && counter) textarea.addEventListener('input', () => { counter.textContent = `${textarea.value.length}/500`; });

    const form = document.getElementById("cngFeedbackForm");
    const submitBtn = document.getElementById("cngFeedbackSubmit");
    const statusEl = document.getElementById("cngFeedbackStatus");
    const honeyInput = document.getElementById("cngFeedbackHoney");

    if (form && submitBtn && statusEl) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (honeyInput && honeyInput.value.trim() !== "") return;

        if (!FEEDBACK_ENDPOINT || FEEDBACK_ENDPOINT.includes("DAN_WEB_APP_URL")) {
          statusEl.classList.add("cng-is-error");
          statusEl.textContent = "Chưa gắn URL Google Apps Script vào FEEDBACK_ENDPOINT.";
          return;
        }

        const lastSent = Number(safeGet(LAST_SENT_KEY) || 0);
        const waitSec = Math.ceil((lastSent + COOLDOWN_MS - Date.now()) / 1000);
        if (waitSec > 0) {
          statusEl.classList.add("cng-is-error");
          statusEl.textContent = `Bạn vừa gửi đánh giá. Vui lòng thử lại sau ${waitSec} giây.`;
          return;
        }

                 const message = textarea ? textarea.value.trim() : "";
         const feedbackId = genFeedbackId();
         let studentInfo = { name: "", mssv: "", className: "" };
         try {
           const savedStudent = JSON.parse(localStorage.getItem('cng_student_profile') || 'null');
           if (savedStudent && typeof savedStudent === 'object') {
                       studentInfo = {
                name: String(savedStudent.name || ''),
                mssv: String(savedStudent.mssv || ''),
                className: String(savedStudent.className || ''),
                cohort: String(savedStudent.cohort || ''),
                major: String(savedStudent.major || '')
              };
           }
         } catch {}
         const payload = {
           honey: "",
           student: studentInfo,
           feedbackId,
          rating: selectedRating,
          ratingLabel: RATING_LABELS[selectedRating] || "",
          message,
          createdAt: new Date().toISOString(),
          page: window.location.href
        };

        submitBtn.disabled = true;
        submitBtn.textContent = "Đang gửi...";
        statusEl.classList.remove("cng-is-error");
        statusEl.textContent = "";

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        try {
          // text/plain là CORS simple request, tránh preflight OPTIONS với Apps Script.
          const res = await fetch(FEEDBACK_ENDPOINT, {
            method: "POST",
            signal: controller.signal,
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(payload)
          });

          const raw = await res.text();
          let data = {};
          try {
            data = JSON.parse(raw);
          } catch (parseErr) {
            console.error("CUNOGPA Feedback non-JSON response:", res.status, raw);
            throw new Error(`Phản hồi không hợp lệ (HTTP ${res.status})`);
          }

          if (!res.ok || data.ok !== true) {
            console.error("CUNOGPA Feedback error:", res.status, data);
            throw new Error(data.error || `HTTP ${res.status}`);
          }

          safeSet(LAST_SENT_KEY, String(Date.now()));
          statusEl.textContent = `Cảm ơn bạn đã đánh giá! Mã phản hồi: ${data.feedbackId || feedbackId}`;
          if (textarea) textarea.value = "";
          if (counter) counter.textContent = "0/500";
        } catch (err) {
          console.error("CUNOGPA Feedback exception:", err);
          const fallbackSubject = encodeURIComponent(`[CUNOGPA Feedback] ${selectedRating}/5 sao`);
          const fallbackBody = encodeURIComponent(`Đánh giá: ${selectedRating}/5 sao\nGóp ý: ${message || "(Trống)"}`);
          const reason = err.name === "AbortError" ? "Máy chủ phản hồi quá chậm" : (err.message || "Chưa gửi được tự động");
          statusEl.classList.add("cng-is-error");
          statusEl.innerHTML = `${reason}. Bạn thử lại hoặc <a href="mailto:${CONTACT_EMAIL}?subject=${fallbackSubject}&body=${fallbackBody}">gửi qua Gmail tại đây</a>.`;
        } finally {
          clearTimeout(timer);
          submitBtn.disabled = false;
          submitBtn.textContent = "Gửi đánh giá";
        }
      });
    }

    const fbBackdrop = document.getElementById('cngFeedbackModal');
    const fbOpen = document.getElementById('cngOpenFeedback');
    const fbClose = document.getElementById('cngFeedbackClose');
    const legalBackdrop = document.getElementById('cngLegalModal');
    const modalTitle = document.getElementById('cngModalTitle');
    const modalBody = document.getElementById('cngModalBody');
    const modalClose = document.getElementById('cngModalClose');

    const MODAL_EXIT_MS = 260;
    let fbCloseTimer = null;
    let legalCloseTimer = null;

    function syncBodyScroll() {
      const studentBackdrop = document.getElementById('cngStudentModal');
      const anyActive =
        (fbBackdrop && (fbBackdrop.classList.contains('is-open') || fbBackdrop.classList.contains('is-closing'))) ||
        (legalBackdrop && (legalBackdrop.classList.contains('is-open') || legalBackdrop.classList.contains('is-closing'))) ||
        (studentBackdrop && (studentBackdrop.classList.contains('is-open') || studentBackdrop.classList.contains('is-closing')));
      document.body.style.overflow = anyActive ? 'hidden' : '';
    }

    function playModalOpen(el) {
      if (!el) return;
      const dialog = el.querySelector('.cng-modal');
      if (dialog) dialog.scrollTop = 0;
      el.classList.remove('is-closing');
      void el.offsetWidth;
      el.classList.add('is-open');
      el.setAttribute('aria-hidden', 'false');
      syncBodyScroll();
    }

    function playModalClose(el, timerRefSetter) {
      if (!el || !el.classList.contains('is-open')) return;
      el.classList.remove('is-open');
      el.classList.add('is-closing');
      el.setAttribute('aria-hidden', 'true');
      const timer = setTimeout(() => {
        el.classList.remove('is-closing');
        syncBodyScroll();
      }, MODAL_EXIT_MS);
      timerRefSetter(timer);
    }

    function openFeedbackModal() {
      if (!fbBackdrop) return;
      clearTimeout(fbCloseTimer);
      closeLegalModal();
      playModalOpen(fbBackdrop);
    }

    function closeFeedbackModal() {
      if (!fbBackdrop) return;
      clearTimeout(fbCloseTimer);
      playModalClose(fbBackdrop, t => { fbCloseTimer = t; });
    }

    function openLegalModal(key) {
      const content = LEGAL_CONTENT[key];
      if (!content || !legalBackdrop || !modalTitle || !modalBody) return;
      clearTimeout(legalCloseTimer);
      closeFeedbackModal();
      modalTitle.textContent = content.title;
      modalBody.innerHTML = content.html;
      playModalOpen(legalBackdrop);
    }

    function closeLegalModal() {
      if (!legalBackdrop) return;
      clearTimeout(legalCloseTimer);
      playModalClose(legalBackdrop, t => { legalCloseTimer = t; });
    }

    const fbCard = document.querySelector('.cng-fb-card');
    if (fbCard) {
      fbCard.addEventListener('click', e => {
        if (e.target.closest('#cngOpenFeedback')) return;
        openFeedbackModal();
      });
    }
    fbOpen?.addEventListener('click', openFeedbackModal);
    window.addEventListener('cng:close-overlays', () => { closeFeedbackModal(); closeLegalModal(); });
    fbClose?.addEventListener('click', closeFeedbackModal);
    fbBackdrop?.addEventListener('click', event => { if (event.target === fbBackdrop) closeFeedbackModal(); });
    document.querySelectorAll('[data-cng-modal]').forEach(button => button.addEventListener('click', () => openLegalModal(button.dataset.cngModal)));
    modalClose?.addEventListener('click', closeLegalModal);
    legalBackdrop?.addEventListener('click', event => { if (event.target === legalBackdrop) closeLegalModal(); });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (fbBackdrop?.classList.contains('is-open')) closeFeedbackModal();
      if (legalBackdrop?.classList.contains('is-open')) closeLegalModal();
    });
  })();
  (() => {
    'use strict';
         const PROFILE_KEY = 'cng_student_profile';
     const SKIPPED_KEY = 'cng_student_skipped';
     const PROFILE_PROMPTED_KEY = 'cunogpa_profile_prompted';
    const EXIT_MS = 250;
    const safeGet = key => { try { return localStorage.getItem(key); } catch { return null; } };
    const safeSet = (key, val) => { try { localStorage.setItem(key, val); } catch {} };
    const safeRemove = key => { try { localStorage.removeItem(key); } catch {} };

         const MAJOR_OPTIONS = [
       ['Ngôn ngữ Anh','NNA'], ['Quản trị kinh doanh','QTKD'], ['Marketing','MKT'], ['Kinh doanh thương mại','KDTM'],
       ['Tài chính - Ngân hàng','TCNH'], ['Bảo hiểm'], ['Kế toán'], ['Kiểm toán'], ['Khoa học dữ liệu','KHDL'],
       ['Mạng máy tính & TTDL','MMT','MMT&TTDL'], ['CNKT Máy tính'], ['Công nghệ thông tin','CNTT'], ['CNKT Cơ khí'],
       ['CNKT Cơ điện tử','CNKT Cơ Điện tử'], ['CNKT Ô tô'], ['CNKT Điện, điện tử','CNKT Điện, Điện tử'],
       ['CNKT Điện tử - Viễn thông','DTVT','Điện tử VT','CNKT Điện Tử VT'], ['CNKT Điều khiển & TĐH','TĐH','DKTĐH'],
       ['Logistics & QL chuỗi cung ứng','Logistics'], ['Công nghệ thực phẩm','CNTP','CN Thực phẩm'],
       ['ĐBCL & An toàn thực phẩm','ĐBCL','ATTP','ĐBCL&ATTP'], ['Công nghệ vật liệu dệt, may','CN vật liệu dệt may'],
       ['Công nghệ Dệt, may','CN Dệt may'], ['Quản trị DV du lịch & Lữ hành','QTDVDL&LH','du lịch'],
       ['Quản trị khách sạn','QTKS']
     ].map(([name, ...aliases]) => ({ name, aliases }));
     const STUDENT_MAJORS = MAJOR_OPTIONS.map(item => item.name);
     const normalizeMajor = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLocaleLowerCase('vi').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
           const majorByNormalized = new Map(MAJOR_OPTIONS.flatMap(item => [item.name, ...item.aliases].map(value => [normalizeMajor(value), item.name])));
      window.CNG_MAJOR_ALIAS_MAP = Object.fromEntries(majorByNormalized);
             const cohortOptions = [{ value:'', label:'Chọn khóa' }, { value:'K18', label:'KHÓA 18' }, { value:'K19', label:'KHÓA 19' }, { value:'K20', label:'KHÓA 20' }];

    function loadProfile() {
      try {
        const raw = safeGet(PROFILE_KEY);
        if (!raw) return null;
        const obj = JSON.parse(raw);
        const profile = {
          name: String(obj.name || '').trim(), mssv: String(obj.mssv || '').trim(), className: String(obj.className || '').trim(),
          cohort: ['K18','K19','K20'].includes(obj.cohort) ? obj.cohort : '',
          major: majorByNormalized.get(normalizeMajor(obj.major)) || ''
        };
        return profile.name || profile.mssv || profile.className || profile.cohort || profile.major ? profile : null;
      } catch { return null; }
    }
         function saveProfile(profile) {
       safeSet(PROFILE_KEY, JSON.stringify(profile));
       safeRemove(SKIPPED_KEY);
     }
     const FALLBACK_ENDPOINT = "https://script.google.com/macros/s/AKfycbw8xOfwRKgf3u9u0kpeimjj6xCirvQ_SjpZofRQDWJ59DGLOdJL4WlnUPIwC_LsHIJ9/exec";
     const SENT_SIG_KEY = "cng_student_last_sent_sig";
     const SENT_AT_KEY = "cng_student_last_sent_at";
     const STU_COOLDOWN_MS = 10 * 1000;

     function sendStudentProfile(profile, isUpdate, honeyVal) {
       if (String(honeyVal || "").trim() !== "") return;
       const endpoint = window.CNG_FEEDBACK_ENDPOINT || FALLBACK_ENDPOINT;
       if (!endpoint || endpoint.indexOf("https://") !== 0) return;

       const sig = profile.name + "|" + profile.mssv + "|" + profile.className + "|" + (profile.cohort || "") + "|" + (profile.major || "");
       if (safeGet(SENT_SIG_KEY) === sig) return;
       const lastAt = Number(safeGet(SENT_AT_KEY) || 0);
       if (Date.now() - lastAt < STU_COOLDOWN_MS) return;

       const payload = {
         type: "student_profile",
         honey: "",
         action: isUpdate ? "Cập nhật" : "Mới",
                   name: profile.name,
          mssv: profile.mssv,
          className: profile.className,
          cohort: profile.cohort,
          major: profile.major,
         createdAt: new Date().toISOString(),
         page: window.location.href
       };

       // Let Apps Script follow its redirect; text/plain avoids a CORS preflight.
       fetch(endpoint, {
         method: "POST",
         headers: { "Content-Type": "text/plain;charset=utf-8" },
         body: JSON.stringify(payload)
       })
         .then(res => res.text())
         .then(raw => {
           let data = {};
           try { data = JSON.parse(raw || "{}"); } catch (e) {}
           if (data && data.ok === true) {
             safeSet(SENT_SIG_KEY, sig);
             safeSet(SENT_AT_KEY, String(Date.now()));
           } else {
             console.error("CUNOGPA student sync error:", data);
           }
         })
         .catch(err => console.error("CUNOGPA student sync failed:", err));
     }
           function otherModalActive() {
        const appModal = document.getElementById('overlay-root');
        if (appModal?.classList.contains('is-open')) return true;
        return ['cngFeedbackModal', 'cngLegalModal'].some(id => {
          const el = document.getElementById(id);
          return el && (el.classList.contains('is-open') || el.classList.contains('is-closing'));
        });
      }
    function initStudentProfile() {
      const slot = document.getElementById('cngStudentBadgeSlot');
      const backdrop = document.getElementById('cngStudentModal');
      const form = document.getElementById('cngStudentForm');
      const nameInput = document.getElementById('cngStuName');
      const idInput = document.getElementById('cngStuId');
             const classInput = document.getElementById('cngStuClass');
       const cohortInput = document.getElementById('cngStuCohort');
               const majorInput = document.getElementById('cngStuMajor');
        const majorControl = document.getElementById('cngMajorControl');
        const majorField = document.getElementById('cngMajorField');
        const majorError = document.getElementById('cngMajorError');
        const majorClear = document.getElementById('cngMajorClear');
        const majorToggle = document.getElementById('cngMajorToggle');
        const cohortControl = document.getElementById('cngCohortControl');
        const cohortToggle = document.getElementById('cngCohortToggle');
        const cohortValue = document.getElementById('cngCohortValue');
        const errorEl = document.getElementById('cngStuError');
             const closeBtn = document.getElementById('cngStuCloseBtn');
       const skipBtn = document.getElementById('cngStuSkipBtn');
       const clearBtn = document.getElementById('cngStuClearBtn');
               if (!slot || !backdrop || !form) return;
       let closeTimer = null, onboardingProfile = false;
        const optionList = document.createElement('ul');
        optionList.id = 'cngMajorOptions'; optionList.className = 'cng-major-list';
        optionList.setAttribute('role', 'listbox'); optionList.setAttribute('aria-label', 'Lựa chọn khóa và ngành');
        document.body.appendChild(optionList);
        let filteredMajors = STUDENT_MAJORS.slice(), activeOptionIndex = -1, activeMenu = null, committedMajor = '';
        let majorListVersion = 0;
        const exactMajor = value => majorByNormalized.get(normalizeMajor(value)) || '';
        const majorMatches = (major, query) => [major.name, ...major.aliases].some(value => normalizeMajor(value).includes(query));
                 const cohortLabel = value => cohortOptions.find(option => option.value === value)?.label || 'Chọn khóa';
         function positionOptionList() {
           if (!optionList.classList.contains('is-open') || !activeMenu || activeMenu === 'cohort') return;
          const anchor = activeMenu === 'major' ? majorControl : cohortControl;
          const rect = anchor.getBoundingClientRect(), gap = 6;
          const roomBelow = Math.max(0, window.innerHeight - rect.bottom - gap);
          const roomAbove = Math.max(0, rect.top - gap);
          const placeAbove = roomBelow < 180;
          const available = placeAbove ? roomAbove : roomBelow;
          const maxHeight = Math.max(72, Math.min(220, available || 72));
          let width = rect.width, left = rect.left;
          if (activeMenu === 'major') {
            const row = majorField.closest('.cng-stu-row')?.getBoundingClientRect();
            width = Math.max(rect.width, Math.min(row?.width || rect.width, window.innerWidth - 16));
            left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
          } else {
            width = Math.max(140, rect.width);
            left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
          }
          optionList.style.left = `${left}px`; optionList.style.width = `${width}px`; optionList.style.maxHeight = `${maxHeight}px`;
          optionList.style.top = placeAbove
            ? `${Math.max(8, rect.top - Math.min(optionList.scrollHeight || maxHeight, maxHeight) - gap)}px`
            : `${rect.bottom + gap}px`;
        }
                 function closeMenu(restoreDraft = false) {
           if (restoreDraft && activeMenu === 'major') majorInput.value = committedMajor;
           optionList.classList.remove('is-open', 'is-cohort-menu');
           document.body.appendChild(optionList);
           optionList.style.left = ''; optionList.style.right = ''; optionList.style.top = ''; optionList.style.width = ''; optionList.style.minWidth = ''; optionList.style.maxHeight = '';
          majorInput.setAttribute('aria-expanded', 'false'); majorToggle.setAttribute('aria-expanded', 'false');
          cohortToggle.setAttribute('aria-expanded', 'false'); majorControl.classList.remove('is-open'); cohortControl.classList.remove('is-open');
          majorInput.removeAttribute('aria-activedescendant'); activeOptionIndex = -1; activeMenu = null;
          majorClear.classList.toggle('hidden', !majorInput.value);
        }
        async function loadMajorCounts(cohort, version) {
          if (!['K18','K19','K20'].includes(cohort) || !window.CNG_GET_CURRICULUM) return;
          const result = await window.CNG_GET_CURRICULUM(cohort);
          if (version !== majorListVersion || activeMenu !== 'major' || !optionList.classList.contains('is-open')) return;
                    optionList.querySelectorAll('[data-major-name]').forEach(button => {
             const item = MAJOR_OPTIONS.find(major => major.name === button.dataset.majorName);
             const entry = item && window.CNG_EXTRACT_MAJOR_ENTRY?.(result.data, item.name, window.CNG_MAJOR_ALIAS_MAP);
             const badge = button.querySelector('.major-course-count');
             const k18Closed = cohort === 'K18' && ['ĐBCL & An toàn thực phẩm','Công nghệ vật liệu dệt, may'].includes(button.dataset.majorName);
             const count = Number(entry?.soHp || entry?.courses?.length) || 0;
             if (badge) badge.textContent = k18Closed || entry?.unopened === true ? 'Chưa mở' : count > 0 ? `${count} môn` : '';
           });

        }
                 function optionMarkup(label, value, index, selected, kind, badge = '') {
           return `<li role="option" id="cng-option-${kind}-${index}" aria-selected="${selected ? 'true' : 'false'}"><button type="button" class="cng-major-option${kind === 'cohort' ? ' cng-cohort-option' : ''}${selected ? ' is-selected' : ''}" data-option-kind="${kind}" data-option-index="${index}" data-option-value="${value}"><span class="cng-major-check" aria-hidden="true">${selected ? '✓' : ''}</span><span>${label}</span>${kind === 'major' ? `<span class="major-course-count">${badge}</span>` : '<span></span>'}</button></li>`;
         }
         function renderMajorOptions(query = null) {
           activeMenu = 'major';
           optionList.classList.remove('is-cohort-menu'); document.body.appendChild(optionList);
           optionList.style.left = ''; optionList.style.right = ''; optionList.style.top = ''; optionList.style.width = ''; optionList.style.minWidth = ''; optionList.style.maxHeight = '';
           majorControl.classList.add('is-open'); cohortControl.classList.remove('is-open'); cohortToggle.setAttribute('aria-expanded', 'false');
          const needle = query === null ? '' : normalizeMajor(query);
          filteredMajors = MAJOR_OPTIONS.filter(item => !needle || majorMatches(item, needle)).map(item => item.name);
          activeOptionIndex = -1;
          const version = ++majorListVersion;
          optionList.innerHTML = filteredMajors.length
            ? filteredMajors.map((name, index) => optionMarkup(name, name, index, name === committedMajor, 'major')).join('')
            : '<li class="cng-major-empty">Không tìm thấy ngành phù hợp</li>';
          optionList.classList.add('is-open'); majorInput.setAttribute('aria-expanded', 'true'); majorToggle.setAttribute('aria-expanded', 'true');
          majorClear.classList.toggle('hidden', !majorInput.value);
          requestAnimationFrame(() => {
            positionOptionList();
            if (query === null && committedMajor) optionList.querySelector('.is-selected')?.scrollIntoView({ block:'nearest' });
          });
          loadMajorCounts(cohortInput.value, version);
        }
                 function renderCohortOptions() {
           activeMenu = 'cohort'; cohortControl.classList.add('is-open'); majorControl.classList.remove('is-open');
           majorInput.setAttribute('aria-expanded', 'false'); majorToggle.setAttribute('aria-expanded', 'false');
           const selected = cohortInput.value;
           optionList.innerHTML = cohortOptions.map((option, index) => optionMarkup(option.value ? option.label : 'Chọn khóa', option.value, index, option.value === selected, 'cohort')).join('');
           optionList.classList.add('is-open', 'is-cohort-menu'); cohortControl.appendChild(optionList);
           optionList.style.left = '0'; optionList.style.right = 'auto'; optionList.style.top = 'calc(100% + 6px)'; optionList.style.width = '100%'; optionList.style.minWidth = 'max-content'; optionList.style.maxHeight = '';
           cohortToggle.setAttribute('aria-expanded', 'true');
           requestAnimationFrame(() => { try { optionList.querySelector('.is-selected')?.scrollIntoView({ block:'nearest' }); } catch {} });
         }
        function syncCohortDetails() {
          cohortValue.textContent = cohortLabel(cohortInput.value);
          const examples = { K18:['24103100001','DHTI18A1HN'], K19:['25103100001','DHTI19A1HN'], K20:['26103100001','DHTI20A1HN'] }[cohortInput.value];
          idInput.placeholder = `VD: ${examples?.[0] || '24103100001'}`;
          classInput.placeholder = `VD: ${examples?.[1] || 'DHTI18A1HN'}`;
          if (activeMenu === 'major') renderMajorOptions(null);
        }
        function setActiveOption(index) {
          if (!filteredMajors.length || activeMenu !== 'major') return;
          activeOptionIndex = (index + filteredMajors.length) % filteredMajors.length;
          optionList.querySelectorAll('[role="option"]').forEach((option, i) => {
            option.setAttribute('aria-selected', i === activeOptionIndex ? 'true' : 'false');
            option.querySelector('button')?.classList.toggle('is-active', i === activeOptionIndex);
          });
          const active = optionList.querySelector(`#cng-option-major-${activeOptionIndex}`);
          if (active) { majorInput.setAttribute('aria-activedescendant', active.id); active.scrollIntoView({ block:'nearest' }); }
        }
        function commitMajor(value = majorInput.value) {
          const normalized = exactMajor(value);
          if (normalized) {
            majorInput.value = normalized; committedMajor = normalized; majorInput.classList.remove('is-invalid'); majorError.textContent = '';
            majorInput.removeAttribute('aria-invalid'); majorClear.classList.remove('hidden'); closeMenu(); return normalized;
          }
          majorInput.value = committedMajor; majorInput.classList.remove('is-invalid'); majorInput.removeAttribute('aria-invalid'); majorError.textContent = '';
          closeMenu(); return committedMajor;
        }
        function chooseMajor(value) {
          majorInput.value = value; committedMajor = value; majorInput.classList.remove('is-invalid'); majorInput.removeAttribute('aria-invalid');
          majorError.textContent = ''; majorClear.classList.remove('hidden'); closeMenu();
          if (cohortInput.value && window.CNG_ENSURE_MAJOR_COURSES_LOADED) window.CNG_ENSURE_MAJOR_COURSES_LOADED(cohortInput.value, value).catch(() => {});
        }
        function chooseCohort(value) {
          cohortInput.value = value; syncCohortDetails(); closeMenu();
          if (value && committedMajor && window.CNG_ENSURE_MAJOR_COURSES_LOADED) window.CNG_ENSURE_MAJOR_COURSES_LOADED(value, committedMajor).catch(() => {});
          cohortInput.dispatchEvent(new Event('change', { bubbles:true }));
        }
        function syncMajorClear() { majorClear.classList.toggle('hidden', !majorInput.value); }
        function setProfileInputs(profile) {
          nameInput.value = profile?.name || ''; idInput.value = profile?.mssv || ''; classInput.value = profile?.className || '';
          cohortInput.value = profile?.cohort || ''; committedMajor = exactMajor(profile?.major || ''); majorInput.value = committedMajor;
          syncCohortDetails(); majorInput.classList.remove('is-invalid'); majorInput.removeAttribute('aria-invalid'); majorError.textContent = '';
          syncMajorClear(); closeMenu();
        }
        cohortInput.addEventListener('change', syncCohortDetails);
        cohortToggle.addEventListener('click', () => activeMenu === 'cohort' ? closeMenu() : renderCohortOptions());
        majorInput.addEventListener('focus', () => {
          if (committedMajor) majorInput.select();
          if (activeMenu !== 'major') renderMajorOptions(null);
        });
        majorInput.addEventListener('click', () => { if (activeMenu !== 'major') renderMajorOptions(null); });
        majorInput.addEventListener('input', () => {
          majorInput.classList.remove('is-invalid'); majorInput.removeAttribute('aria-invalid'); majorError.textContent = ''; syncMajorClear();
          renderMajorOptions(majorInput.value);
        });
        majorInput.addEventListener('blur', () => setTimeout(() => { if (!optionList.contains(document.activeElement) && activeMenu === 'major') commitMajor(); }, 0));
        majorInput.addEventListener('keydown', event => {
          if (event.key === 'ArrowDown') { event.preventDefault(); if (activeMenu !== 'major') renderMajorOptions(null); setActiveOption(activeOptionIndex + 1); }
          else if (event.key === 'ArrowUp') { event.preventDefault(); if (activeMenu !== 'major') renderMajorOptions(null); setActiveOption(activeOptionIndex < 0 ? filteredMajors.length - 1 : activeOptionIndex - 1); }
          else if (event.key === 'Enter') {
            const exact = exactMajor(majorInput.value);
            if (activeMenu === 'major' && activeOptionIndex >= 0 && filteredMajors[activeOptionIndex]) { event.preventDefault(); chooseMajor(filteredMajors[activeOptionIndex]); }
            else if (exact) { event.preventDefault(); chooseMajor(exact); }
          } else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeMenu(true); }
        });
        majorToggle.addEventListener('pointerdown', event => event.preventDefault());
        majorToggle.addEventListener('click', () => activeMenu === 'major' ? closeMenu(true) : renderMajorOptions(null));
        majorClear.addEventListener('pointerdown', event => event.preventDefault());
        majorClear.addEventListener('click', () => {
          majorInput.value = ''; committedMajor = ''; majorInput.classList.remove('is-invalid'); majorInput.removeAttribute('aria-invalid'); majorError.textContent = '';
          syncMajorClear(); majorInput.focus({ preventScroll:true }); renderMajorOptions(null);
        });
        optionList.addEventListener('pointerdown', event => { if (event.target.closest('[data-option-kind]')) event.preventDefault(); });
        optionList.addEventListener('click', event => {
          const option = event.target.closest('[data-option-kind]'); if (!option) return;
          if (option.dataset.optionKind === 'major') chooseMajor(option.dataset.optionValue);
          else chooseCohort(option.dataset.optionValue);
        });
        document.addEventListener('pointerdown', event => {
          if (!majorControl.contains(event.target) && !cohortControl.contains(event.target) && !optionList.contains(event.target)) closeMenu(true);
        });
        window.addEventListener('resize', positionOptionList);
        window.addEventListener('scroll', positionOptionList, true);
      const createSep = () => {
        const sep = document.createElement('span');
        sep.className = 'cng-stu-sep'; sep.textContent = '·'; sep.setAttribute('aria-hidden', 'true');
        return sep;
      };
      function renderBadge(animatePop) {
        const profile = loadProfile();
        slot.textContent = '';
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = profile ? 'cng-stu-pill' : 'cng-stu-pill cng-stu-pill--empty';
        if (animatePop) btn.classList.add('is-pop');
                 btn.title = profile ? 'Bấm để sửa thông tin sinh viên' : 'Nhập họ tên, MSSV, lớp, khóa và ngành';
        btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-controls', 'cngStudentModal');
        if (profile) {
          const dot = document.createElement('span'); dot.className = 'cng-stu-dot'; dot.setAttribute('aria-hidden', 'true'); btn.appendChild(dot);
          const parts = [];
                     [['name', 'cng-stu-name'], ['mssv', 'cng-stu-meta'], ['className', 'cng-stu-meta'], ['cohort', 'cng-stu-meta'], ['major', 'cng-stu-meta']].forEach(([key, cls]) => {
            if (!profile[key]) return;
            const span = document.createElement('span'); span.className = cls; span.textContent = profile[key]; parts.push(span);
          });
          parts.forEach((node, idx) => { if (idx) btn.appendChild(createSep()); btn.appendChild(node); });
          const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          icon.setAttribute('width', '13'); icon.setAttribute('height', '13'); icon.setAttribute('viewBox', '0 0 24 24');
          icon.setAttribute('fill', 'none'); icon.setAttribute('stroke', 'currentColor'); icon.setAttribute('stroke-width', '2.2');
          icon.setAttribute('stroke-linecap', 'round'); icon.setAttribute('stroke-linejoin', 'round'); icon.setAttribute('aria-hidden', 'true'); icon.classList.add('cng-stu-edit-ico');
          const line = document.createElementNS('http://www.w3.org/2000/svg', 'path'); line.setAttribute('d', 'M12 20h9');
          const pen = document.createElementNS('http://www.w3.org/2000/svg', 'path'); pen.setAttribute('d', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z');
          icon.append(line, pen); btn.appendChild(icon);
        } else {
          const label = document.createElement('span'); label.textContent = '+ Nhập họ tên · MSSV · Lớp'; btn.appendChild(label);
        }
                btn.addEventListener('click', () => openModal(false));
        slot.appendChild(btn);
      }
        function openModal(onboarding = false) {
          clearTimeout(closeTimer);
          onboardingProfile = !!onboarding;
          const profile = loadProfile();
         setProfileInputs(profile);
         errorEl.textContent = '';
         clearBtn.classList.toggle('hidden', !profile);
         backdrop.classList.remove('is-closing'); void backdrop.offsetWidth; backdrop.classList.add('is-open');
         backdrop.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden';
         if (window.matchMedia('(pointer: fine)').matches) setTimeout(() => nameInput.focus({ preventScroll: true }), 220);
       }
       function closeModal(markSkipped) {
         if (markSkipped && !loadProfile()) safeSet(SKIPPED_KEY, '1');
         if (onboardingProfile) safeSet(PROFILE_PROMPTED_KEY, '1');
         if (!backdrop.classList.contains('is-open')) return;
         clearTimeout(closeTimer); backdrop.classList.remove('is-open'); backdrop.classList.add('is-closing');
         backdrop.setAttribute('aria-hidden', 'true');
                   closeTimer = setTimeout(() => {
            backdrop.classList.remove('is-closing');
            onboardingProfile = false;
            if (!otherModalActive()) document.body.style.overflow = '';
          }, EXIT_MS);
       }
       function hasPersonalInfo(profile) {
         return !!(profile?.name || profile?.mssv || profile?.className);
       }
       window.addEventListener('cng:open-student-profile', event => {
         const onboarding = !!event.detail?.onboarding;
         if (onboarding) {
           if (safeGet(PROFILE_PROMPTED_KEY) === '1') return;
           if (hasPersonalInfo(loadProfile())) { safeSet(PROFILE_PROMPTED_KEY, '1'); return; }
         }
         openModal(onboarding);
       });
      form.addEventListener('submit', event => {
        event.preventDefault();
                 const name = nameInput.value.trim(), mssv = idInput.value.trim().toUpperCase(), className = classInput.value.trim().toUpperCase();
                   const major = exactMajor(majorInput.value);
          if (majorInput.value.trim() && !major) {
            majorError.textContent = 'Chưa đúng tên ngành, hãy chọn một ngành trong danh sách.';
            majorInput.classList.add('is-invalid'); majorInput.setAttribute('aria-invalid', 'true');
            majorInput.focus({ preventScroll:true }); renderMajorOptions(majorInput.value); return;
          }
          if (major) { majorInput.value = major; committedMajor = major; }
         if (!name && !mssv && !className && !cohortInput.value && !major) { errorEl.textContent = 'Bạn hãy nhập ít nhất 1 thông tin hoặc bấm “Để sau” nhé.'; return; }
         errorEl.textContent = '';
                  const hadProfile = Boolean(loadProfile());
          const profile = { name, mssv, className, cohort: cohortInput.value, major };
                   saveProfile(profile);
          if (onboardingProfile) safeSet(PROFILE_PROMPTED_KEY, '1');
          renderBadge(true); closeModal(false);
          document.dispatchEvent(new CustomEvent('cng:profile-saved', { detail: { ...profile, onboarding: onboardingProfile } }));
         const honeyEl = document.getElementById("cngStuHoney");
         sendStudentProfile({ name, mssv, className, cohort: profile.cohort, major: profile.major }, hadProfile, honeyEl ? honeyEl.value : "");
      });
      window.addEventListener('cng:clear-student-profile', () => {
        safeRemove(PROFILE_KEY);
        safeSet(SKIPPED_KEY, '1');
        safeRemove(SENT_SIG_KEY);
        safeRemove(SENT_AT_KEY);
        closeMenu(true);
        setProfileInputs(null);
        renderBadge(true);
        closeModal(false);
      });
      window.addEventListener('cng:restore-student-profile', event => {
        const source = event.detail;
        const profile = source && typeof source === 'object' ? {
          name: String(source.name || '').trim(),
          mssv: String(source.mssv || '').trim(),
          className: String(source.className || '').trim(),
          cohort: ['K18', 'K19', 'K20'].includes(source.cohort) ? source.cohort : '',
          major: exactMajor(source.major || '')
        } : null;
        if (profile && Object.values(profile).some(Boolean)) saveProfile(profile);
        else { safeRemove(PROFILE_KEY); safeSet(SKIPPED_KEY, '1'); }
        closeMenu(true);
        setProfileInputs(loadProfile());
        renderBadge(true);
      });
      window.addEventListener('cng:edit-student-profile', () => openModal());
      window.addEventListener('cng:close-overlays', () => { closeMenu(true); closeModal(false); });
             closeBtn.addEventListener('click', () => closeModal(true));
       skipBtn.addEventListener('click', () => closeModal(true));
      clearBtn.addEventListener('click', () => {
        safeRemove(PROFILE_KEY); safeSet(SKIPPED_KEY, '1'); renderBadge(true); closeModal(false);
      });
      backdrop.addEventListener('click', event => { if (event.target === backdrop) closeModal(true); });
      document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !backdrop.classList.contains('is-open')) return;
        if (activeMenu) { closeMenu(true); event.preventDefault(); return; }
        closeModal(true);
      });
             renderBadge(false);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initStudentProfile);
    else initStudentProfile();
  })();
  // sw.js uses network-first fetching so stale JSON responses cannot persist.
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' });
    });
  }
