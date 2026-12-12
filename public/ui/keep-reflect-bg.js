// Reflect Shader Background — Strictly for the "Keep something." slide (body[data-view="keep"])
// Pure WebGL diagonal prism-split chromatic light streaks radiating from the cursor,
// with soft darkroom dispersion and reduced non-distracting opacity.
(() => {
  const VERT = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG = `
    precision highp float;
    varying vec2 vUv;

    uniform vec2 uRes;
    uniform vec2 uMouse;
    uniform float uTime;

    float hash(float n) {
      return fract(sin(n) * 43758.5453123);
    }

    float noise1d(float x) {
      float i = floor(x);
      float f = fract(x);
      float u = f * f * (3.0 - 2.0 * f);
      return mix(hash(i), hash(i + 1.0), u);
    }

    // Evaluates multi-band diagonal light streaks radiating from cursor origin
    float streakField(vec2 p, vec2 origin, float t, float dispersion) {
      vec2 d = p - origin;
      // Rotate into diagonal prism coordinates (~36 deg)
      float ca = 0.8090, sa = 0.5878;
      vec2 r = vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca);

      // Slight dispersion shift along the cross-axis for RGB prism fringes
      float across = r.y + dispersion * (0.045 + 0.14 * abs(r.x));
      float along = r.x;

      // Fluted chromatic banding: combination of sharp ribs + broad ribbons
      float b1 = pow(0.5 + 0.5 * sin(across * 22.0 + t * 0.55 + noise1d(across * 4.0 + t * 0.18) * 2.2), 3.4);
      float b2 = pow(0.5 + 0.5 * sin(across * 54.0 - t * 0.38 + 1.7), 5.0);
      float b3 = pow(0.5 + 0.5 * sin(across * 10.5 + t * 0.24 - 0.8), 2.2);

      // Longitudinal shaft envelope (strongest near cursor, stretching diagonally across screen)
      float crossEnv = exp(-across * across * 3.4);
      float alongEnv = exp(-along * along * 0.42);
      float coreBeam = exp(-across * across * 16.0) * exp(-along * along * 0.85);

      float streaks = (b1 * 0.52 + b2 * 0.30 + b3 * 0.34) * crossEnv * alongEnv;
      // Secondary counter-diagonal whisper reflection
      float counter = exp(-(r.x * r.x) * 8.5) * exp(-(r.y * r.y) * 1.1) *
                      pow(0.5 + 0.5 * sin(r.x * 28.0 - t * 0.42 + dispersion * 3.2), 4.0) * 0.28;

      return streaks + coreBeam * 0.42 + counter;
    }

    void main() {
      float ar = uRes.x / max(uRes.y, 1.0);
      vec2 p = (vUv - 0.5) * vec2(ar, 1.0) * 2.0;
      vec2 m = (uMouse - 0.5) * vec2(ar, 1.0) * 2.0;

      // Chromatic prism split: R, G, B sampled at slightly offset dispersion angles
      float rVal = streakField(p, m, uTime, -0.34);
      float gVal = streakField(p, m, uTime,  0.00);
      float bVal = streakField(p, m, uTime,  0.38);

      // Subtle warm/cool spectral weighting matching darkroom optics
      vec3 col = vec3(
        rVal * 1.05 + gVal * 0.10,
        gVal * 0.96 + rVal * 0.06 + bVal * 0.06,
        bVal * 1.12 + gVal * 0.08
      );

      // Soft expanding concentric circle ripples radiating outward from cursor origin
      float dist = length(p - m);
      float ringPhase = fract(dist * 0.72 - uTime * 0.24);
      float ring1 = exp(-pow((ringPhase - 0.5) * 9.0, 2.0)) * exp(-dist * 0.65);
      float ring2 = exp(-pow((fract(dist * 0.72 - uTime * 0.24 + 0.5) - 0.5) * 11.0, 2.0)) * exp(-dist * 0.85);
      // Chromatic fringe on the expanding circle edge
      float ringR = exp(-pow((fract((dist - 0.025) * 0.72 - uTime * 0.24) - 0.5) * 9.0, 2.0)) * exp(-dist * 0.65);
      float ringB = exp(-pow((fract((dist + 0.025) * 0.72 - uTime * 0.24) - 0.5) * 9.0, 2.0)) * exp(-dist * 0.65);
      col += vec3(ringR * 0.42, (ring1 + ring2 * 0.5) * 0.36, ringB * 0.46);

      // Soft radial bloom around cursor origin
      float bloom = exp(-dist * dist * 2.2) * 0.18;
      col += vec3(0.95, 0.86, 0.78) * bloom;

      // Gentle vignette so edges settle cleanly into the darkroom ground
      float vig = 1.0 - smoothstep(0.55, 1.65, length(vUv - 0.5) * 1.45);
      col *= (0.45 + 0.55 * vig);

      // Tone-map softly so peaks stay luminous without harsh clipping
      col = 1.0 - exp(-col * 1.15);
      float alpha = clamp(max(col.r, max(col.g, col.b)) * 0.95, 0.0, 1.0);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function boot() {
    if (document.getElementById('ai-keep-reflect')) return;
    const wrap = document.createElement('div');
    wrap.id = 'ai-keep-reflect';
    wrap.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    wrap.appendChild(canvas);
    document.body.prepend(wrap);

    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false });
    if (!gl) return;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, 'uRes');
    const uMouse = gl.getUniformLocation(prog, 'uMouse');
    const uTime = gl.getUniformLocation(prog, 'uTime');

    const ptr = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, active: 0, target: 0 };
    window.addEventListener('pointermove', (e) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      ptr.tx = Math.max(0, Math.min(1, e.clientX / w));
      ptr.ty = Math.max(0, Math.min(1, 1 - e.clientY / h));
      ptr.target = 1;
    }, { passive: true });
    window.addEventListener('pointerleave', () => { ptr.target = 0; }, { passive: true });
    window.addEventListener('blur', () => { ptr.target = 0; }, { passive: true });

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId = 0;
    let running = false;
    let last = performance.now();
    let clock = 0;

    function render(now) {
      if (!running) { rafId = 0; return; }
      rafId = requestAnimationFrame(render);
      if (document.hidden) return;

      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (!reduced?.matches) clock = (clock + dt) % 3600;

      const ease = 1 - Math.exp(-dt * 4.5);
      ptr.active += (ptr.target - ptr.active) * ease;
      // Gentle resting orbit when cursor isn't moving
      const restX = 0.52 + 0.16 * Math.cos(clock * 0.28);
      const restY = 0.48 + 0.12 * Math.sin(clock * 0.22);
      const goalX = restX + (ptr.tx - restX) * ptr.active;
      const goalY = restY + (ptr.ty - restY) * ptr.active;
      ptr.x += (goalX - ptr.x) * ease;
      ptr.y += (goalY - ptr.y) * ease;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const bw = Math.max(1, Math.round((window.innerWidth || 1200) * dpr));
      const bh = Math.max(1, Math.round((window.innerHeight || 800) * dpr));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      gl.viewport(0, 0, bw, bh);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, bw, bh);
      gl.uniform2f(uMouse, ptr.x, ptr.y);
      gl.uniform1f(uTime, clock);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    function sync() {
      const onKeep = document.body.dataset.view === 'keep';
      wrap.dataset.active = onKeep ? 'true' : 'false';
      if (onKeep && !running) {
        running = true;
        last = performance.now();
        rafId = requestAnimationFrame(render);
      } else if (!onKeep && running) {
        running = false;
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
