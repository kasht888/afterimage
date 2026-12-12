(() => {
	const nodeCache = new Map();
	const prefetched = new Set();
	const rememberNodes = (map) => {
		if (!map || typeof map !== "object") return;
		for (const [id, raw] of Object.entries(map)) {
			if (raw && typeof raw === "object") nodeCache.set(id, raw);
		}
	};
	if (window.__AI?.T) rememberNodes(window.__AI.T);
	const snapOf = (id) => {
		const raw = nodeCache.get(id);
		if (!raw) return null;
		return {
			title: raw.title || "",
			lit: raw.lit || raw.body || raw.say || "",
			src: Array.isArray(raw.src) ? raw.src : [raw.film || raw.slug || ""].filter(Boolean),
			form: raw.form || "passage",
			meta: raw.meta || {}
		};
	};
	const origFetch = window.fetch.bind(window);
	function prefetchNeighbours(parentId, trail = [parentId]) {
		const parent = nodeCache.get(parentId);
		if (!parent?.n) return;
		const far = Number(document.querySelector("[name=far]:checked")?.value || 4);
		for (const dir of [
			"deeper",
			"closer",
			"kin",
			"stranger"
		]) {
			const nid = parent.n[dir];
			if (!nid || prefetched.has(nid)) continue;
			const nb = nodeCache.get(nid);
			if (!nb || !nb.x_open) continue;
			prefetched.add(nid);
			origFetch("/api/drift/expand", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					node_id: nid,
					node_snapshot: snapOf(nid),
					trail: [...trail, nid],
					far,
					convert: true,
					force: false,
					prefetch: true
				})
			}).then((r) => r.ok ? r.json() : null).then((j) => {
				if (j?.nodes) rememberNodes(j.nodes);
				if (j?.node && nodeCache.has(nid)) {
					Object.assign(nodeCache.get(nid), {
						n: j.node.n,
						r: j.node.r,
						x_open: false
					});
				}
			}).catch(() => {});
		}
	}
	window.fetch = async (input, init) => {
		const url = typeof input === "string" ? input : input?.url || "";
		const isApiPost = init && String(init.method || "").toUpperCase() === "POST" && typeof init.body === "string" && /\/api\/(keeps|drift\/expand|drift\/stranger)$/.test(url.split("?")[0]);
		let nextInit = init;
		let parsedBody = null;
		if (isApiPost) {
			try {
				parsedBody = JSON.parse(init.body);
				if (parsedBody.node_id && !parsedBody.node_snapshot) {
					const snap = snapOf(parsedBody.node_id);
					if (snap) parsedBody.node_snapshot = snap;
				}
				nextInit = {
					...init,
					body: JSON.stringify(parsedBody)
				};
			} catch {}
		}
		const res = await origFetch(input, nextInit);
		if (isApiPost && res.ok) {
			res.clone().json().then((j) => {
				if (j?.ui?.T) rememberNodes(j.ui.T);
				if (j?.nodes) rememberNodes(j.nodes);
				if (j?.stranger_id && j?.node) nodeCache.set(j.stranger_id, j.node);
				if (j?.keep?.keep_id) setTimeout(() => prefetchNeighbours(j.keep.keep_id, [j.keep.keep_id]), 120);
				if (j?.id && j?.node && !parsedBody?.prefetch) {
					if (nodeCache.has(j.id)) Object.assign(nodeCache.get(j.id), {
						n: j.node.n,
						r: j.node.r,
						x_open: false
					});
					setTimeout(() => prefetchNeighbours(j.id, Array.isArray(parsedBody?.trail) ? parsedBody.trail : [j.id]), 120);
				}
			}).catch(() => {});
		}
		return res;
	};
	document.addEventListener("click", (ev) => {
		const nb = ev.target?.closest?.(".neighbour[data-dir]");
		if (!nb || ev.target?.closest?.("button.again, .redo")) return;
		const dir = nb.getAttribute("data-dir");
		if (![
			"deeper",
			"closer",
			"kin",
			"stranger"
		].includes(dir)) return;
		const fromTitle = document.querySelector("#trace blockquote, #trace .said, #trace")?.textContent?.trim().slice(0, 80) || "";
		const toTitle = nb.querySelector(".title")?.textContent?.trim().slice(0, 100) || "";
		const far = Number(document.querySelector("[name=far]:checked")?.value || 4);
		origFetch("/api/event", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			keepalive: true,
			body: JSON.stringify({
				type: "direction",
				dir,
				from_title: fromTitle,
				to_title: toTitle,
				far
			})
		}).catch(() => {});
	}, true);
	function initReactiveAscii() {
		const box = document.querySelector(".glow .ascii");
		if (!box) return;
		box.dataset.reactive = "1";
		const RAMP = " .·:-=+";
		const maxIdx = RAMP.length - 1;
		let mx = .5, my = .5;
		let tx = .5, ty = .5;
		let pointerActive = 0;
		let targetActive = 0;
		let cols = 0, rows = 0;
		let baseLights = null;
		let dirty = false;
		let widths = null;
		const measure = () => {
			const probe = Object.assign(document.createElement("span"), { className: "ascii" });
			probe.style.cssText = "position: absolute; visibility: hidden; white-space: pre";
			document.body.append(probe);
			if (getComputedStyle(probe).fontSize !== "8px") {
				probe.remove();
				return null;
			}
			const out = {};
			for (const ch of RAMP) {
				probe.textContent = ch.repeat(50);
				out[ch] = probe.getBoundingClientRect().width / 50 || 4.8;
			}
			probe.remove();
			return out;
		};
		let size = "";
		const rebuildGrid = () => {
			const w = box.offsetWidth;
			const h = box.offsetHeight;
			if (!widths) {
				widths = measure();
				dirty = true;
			}
			const now = `${w}x${h}`;
			if (!w || !h || !widths || now === size) return;
			size = now;
			cols = w;
			rows = Math.round(h / 8);
			baseLights = true;
			dirty = true;
		};
		if (document.fonts?.addEventListener) document.fonts.addEventListener("loadingdone", () => {
			widths = null;
			size = "";
		});
		const draw = () => {
			if (!baseLights || !cols || !rows || !widths) return;
			const W = cols;
			const lines = new Array(rows);
			const boost = pointerActive * 2.2;
			const N = RAMP.length;
			for (let r = 0; r < rows; r++) {
				const ry = (r + .5) / rows;
				const ny = ry * 2 - 1;
				const yy = ny * ny;
				const dy2 = (ry - my) * (ry - my);
				let rowStr = "";
				let x = 0;
				while (true) {
					const rx = Math.min((x + 2.4) / W, 1);
					const nx = rx * 2 - 1;
					const d = Math.min(nx * nx + yy, 1);
					const base = Math.exp(-2.2 * d) * (1 - d) * N - .5;
					const dx = rx - mx;
					const reactive = boost > .02 ? Math.exp(-18 * (dx * dx + dy2)) * boost : 0;
					const idx = Math.floor(base + reactive + Math.random());
					const ch = RAMP[idx <= 0 ? 0 : idx >= maxIdx ? maxIdx : idx];
					if (x + widths[ch] > W + .5) break;
					rowStr += ch;
					x += widths[ch];
				}
				lines[r] = rowStr;
			}
			box.textContent = lines.join("\n");
		};
		let idleTimer = null;
		addEventListener("pointermove", (e) => {
			const rect = box.getBoundingClientRect();
			if (!rect.width || !rect.height) return;
			tx = (e.clientX - rect.left) / rect.width;
			ty = (e.clientY - rect.top) / rect.height;
			targetActive = 1;
			dirty = true;
			clearTimeout(idleTimer);
			idleTimer = setTimeout(() => {
				targetActive = 0;
			}, 1200);
		}, { passive: true });
		addEventListener("resize", () => {
			rebuildGrid();
		});
		let lastTick = 0;
		function tick(now) {
			requestAnimationFrame(tick);
			if (document.hidden || document.body.dataset.view === "cosmos") return;
			if (now - lastTick < 55) return;
			lastTick = now;
			rebuildGrid();
			const dx = tx - mx, dy = ty - my, da = targetActive - pointerActive;
			if (Math.abs(dx) > .002 || Math.abs(dy) > .002 || Math.abs(da) > .005) {
				mx += dx * .2;
				my += dy * .2;
				pointerActive += da * .14;
				dirty = true;
			}
			if (dirty) {
				draw();
				dirty = false;
			}
		}
		rebuildGrid();
		requestAnimationFrame(tick);
	}
	function initCosmosZoom() {
		function enhanceCosmosHead() {
			const head = document.getElementById("cosmos-head");
			const root = head?.shadowRoot;
			if (!root || root.getElementById("cz-glass-style")) return;
			const style = document.createElement("style");
			style.id = "cz-glass-style";
			style.textContent = `
        .fctl {
          gap: 14px 22px !important;
        }
        .fctl .dd.shown {
          z-index: 20 !important;
        }
        .fctl .ddmenu {
          -webkit-backdrop-filter: none !important;
          backdrop-filter: none !important;
          box-shadow: none !important;
          filter: none !important;
          padding: 0 10px 10px calc(var(--tw, 96px) + 14px) !important; 
          pointer-events: none !important;
        }
        .fctl .dd.shown .ddmenu {
          pointer-events: auto !important;
        }
        .fctl .ddmenu button {
          padding: 7px 14px !important;
        }
        .seg {
          -webkit-backdrop-filter: none !important;
          backdrop-filter: none !important;
          box-shadow: none !important;
          filter: none !important;
        }
        button, button:hover, button:focus-visible {
          box-shadow: none !important;
        }
        .seg button:hover { background: transparent !important; color: #f4f1ea !important; }
      `;
			root.appendChild(style);
		}
		const obs = new MutationObserver(() => {
			if (document.body.dataset.view === "cosmos") enhanceCosmosHead();
		});
		obs.observe(document.body, {
			attributes: true,
			attributeFilter: ["data-view"]
		});
		enhanceCosmosHead();
	}
	function initAuthUI() {
		const controls = document.querySelector("header .controls") || document.querySelector("header");
		if (!controls || document.getElementById("ai-auth-bar")) return;
		const bar = document.createElement("div");
		bar.id = "ai-auth-bar";
		bar.className = "auth-bar";
		controls.appendChild(bar);
		const backdrop = document.createElement("div");
		backdrop.id = "ai-auth-modal";
		backdrop.className = "auth-backdrop";
		backdrop.setAttribute("aria-hidden", "true");
		backdrop.innerHTML = `
      <div class="auth-card" role="dialog" aria-modal="true" aria-labelledby="ai-auth-title">
        <div class="auth-head">
          <div class="auth-tabs" role="tablist">
            <button type="button" class="auth-tab" data-mode="login" role="tab" aria-selected="true" id="ai-auth-title">Log in</button>
            <button type="button" class="auth-tab" data-mode="signup" role="tab" aria-selected="false">Sign up</button>
          </div>
        </div>
        <p class="auth-sub" id="ai-auth-sub">Sign in to load your saved keeps, drifts, and cosmos.</p>
        <form id="ai-auth-form" novalidate>
          <div class="auth-field">
            <label for="ai-auth-user">Username</label>
            <input id="ai-auth-user" class="auth-input" name="username" type="text" autocomplete="username" placeholder="yourname" maxlength="52" required />
          </div>
          <div class="auth-field signup-only">
            <label for="ai-auth-email">Email</label>
            <input id="ai-auth-email" class="auth-input" name="email" type="email" autocomplete="email" placeholder="you@example.com" required disabled />
          </div>
          <div class="auth-field">
            <label for="ai-auth-pass">Password</label>
            <input id="ai-auth-pass" class="auth-input" name="password" type="password" autocomplete="current-password" placeholder="••••••" required />
          </div>
          <div class="auth-field signup-only">
            <label for="ai-auth-confirm">Confirm password</label>
            <input id="ai-auth-confirm" class="auth-input" name="confirm" type="password" autocomplete="new-password" placeholder="••••••" required disabled />
          </div>
          <div class="auth-err" id="ai-auth-err" role="alert"></div>
          <div class="auth-row"><button type="submit" class="auth-submit" id="ai-auth-submit">Log in</button><button type="button" class="auth-close">Back</button></div>
        </form>
      </div>
    `;
		document.body.appendChild(backdrop);
		const field = document.createElement("div");
		field.className = "auth-stars";
		field.setAttribute("aria-hidden", "true");
		const any = (lo, hi) => lo + Math.random() * (hi - lo);
		const TINTS = [
			"#ffffff",
			"#ffffff",
			"#e4ecff",
			"#cddcff",
			"#b4cbff",
			"#fff3dc",
			"#ffe0b5"
		];
		const makeStar = () => {
			const star = document.createElement("i");
			const bright = Math.random() ** 4;
			const size = .7 + bright * 3.3;
			for (const [name, value] of Object.entries({
				left: `${any(0, 100)}%`,
				top: `${any(0, 100)}%`,
				"--size": `${size.toFixed(2)}px`,
				"--dx": `${(any(-1, 1) * size * 9).toFixed(0)}px`,
				"--dy": `${(any(-1, 1) * size * 7).toFixed(0)}px`,
				"--glow": (.45 + bright * .55).toFixed(2),
				"--float": `${any(24, 44).toFixed(1)}s`,
				"--twinkle": `${any(1.6, 4.2).toFixed(1)}s`,
				"--at": `-${any(0, 40).toFixed(1)}s`,
				"--depth": (size / 4).toFixed(2),
				"--tint": TINTS[Math.floor(Math.random() * TINTS.length)]
			})) star.style.setProperty(name, value);
			field.append(star);
			return star;
		};
		for (let i = 0; i < 52; i++) makeStar();
		backdrop.prepend(field);
		const bloom = document.createElement("canvas");
		bloom.className = "auth-flower";
		bloom.setAttribute("aria-hidden", "true");
		backdrop.prepend(bloom);
		const lens = document.createElementNS("http://www.w3.org/2000/svg", "svg");
		lens.setAttribute("aria-hidden", "true");
		lens.setAttribute("class", "auth-lens");
		lens.innerHTML = `<filter id="auth-td" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
      <feColorMatrix in="SourceGraphic" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
      <feOffset in="r" dx="0" dy="0" result="ro" />
      <feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
      <feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
      <feOffset in="b" dx="0" dy="0" result="bo" />
      <feBlend in="ro" in2="g" mode="screen" result="rg" />
      <feBlend in="rg" in2="bo" mode="screen" result="split" />
      <feGaussianBlur in="split" stdDeviation="2" result="soft" />
      <feColorMatrix in="soft" values="0.35 0 0 0 0.05  0 0.4 0 0 0.08  0 0 1 0 0.25  0 0 0 1 0" result="bloom" />
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="1" seed="1" result="noise" />
      <feColorMatrix in="noise" values="1.6 0 0 0 -0.2  0 1.6 0 0 -0.2  0 0 1.6 0 -0.2  0 0 0 7 -5.1" result="specks" />
      <feMorphology in="SourceAlpha" operator="dilate" radius="4" result="near" />
      <feComposite in="specks" in2="near" operator="in" result="grain" />
      <feMerge><feMergeNode in="bloom" /><feMergeNode in="split" /><feMergeNode in="grain" /></feMerge>
    </filter>`;
		backdrop.append(lens);
		const [redShift, blueShift] = lens.querySelectorAll("feOffset");
		const [haze] = lens.querySelectorAll("feGaussianBlur");
		const [crackle] = lens.querySelectorAll("feTurbulence");
		const FLOWER_RAMP = " .:-=+*#%@";
		const SCENES = [
			{
				name: "flower",
				height: .78,
				heart: [.4, .42],
				at: [.84, .548],
				own: .45,
				alpha: 1,
				bounce: true
			},
			{
				name: "tiger",
				height: 1.02,
				heart: [0, .5],
				at: [-.24, .5],
				own: .85,
				alpha: 1.5,
				bounce: false
			},
			{
				name: "clouds",
				align: [.5, .5],
				heart: [.5, .5],
				own: .8,
				alpha: 1.25,
				bounce: true,
				ramp: " .·:*oO0@@"
			},
			{
				name: "koi",
				align: [.5, .5],
				heart: [.5, .5],
				own: 1,
				alpha: 1.15,
				bounce: false,
				speed: .55
			}
		];
		const reels = {};
		let scene = null;
		let film = null;
		const sceneDir = new URL("scenes/", document.querySelector("script[src$=\"live-extras.js\"]")?.src || location.href).href;
		const loadFilm = (name) => reels[name] || (reels[name] = fetch(`${sceneDir}${name}.json`).then((r) => r.ok ? r.json() : Promise.reject(r.status)).then((text) => Uint8Array.from(atob(text.trim()), (c) => c.charCodeAt(0))).then((bytes) => new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()).then((buf) => {
			const head = new DataView(buf);
			const [cols, rows, fps, n] = [
				head.getUint16(0, true),
				head.getUint16(2, true),
				head.getUint8(4),
				head.getUint8(5)
			];
			const palette = Array.from({ length: n }, (_, i) => [
				0,
				1,
				2
			].map((j) => head.getUint8(6 + i * 3 + j)));
			const cells = new Uint8Array(buf, 6 + n * 3);
			return {
				cols,
				rows,
				fps,
				frames: Math.floor(cells.length / (cols * rows)),
				cells,
				palette
			};
		}).catch(() => {
			delete reels[name];
			return null;
		}));
		let blooming = 0;
		let bloomedAt = 0;
		let playedAt = 0;
		let reel = 0;
		let flowerAt = null;
		const holes = [];
		let glowAt = -1e9;
		const keyTimes = [];
		let pace = 1;
		const HOLE = 1100;
		const lit = [];
		const drawFlower = () => {
			if (!film) return;
			const ratio = devicePixelRatio || 1;
			const [w, h] = [innerWidth, innerHeight];
			if (bloom.width !== Math.round(w * ratio) || bloom.height !== Math.round(h * ratio)) {
				bloom.width = Math.round(w * ratio);
				bloom.height = Math.round(h * ratio);
			}
			const ctx = bloom.getContext("2d");
			ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
			ctx.clearRect(0, 0, w, h);
			const ch = scene.at ? h * scene.height / film.rows : Math.max(h / film.rows, w / (film.cols * .6));
			const cw = ch * .6;
			const [gw, gh] = [film.cols * cw, film.rows * ch];
			const [gx, gy] = scene.at ? [w * scene.at[0] - gw * scene.heart[0], h * scene.at[1] - gh * scene.heart[1]] : [(w - gw) * scene.align[0], (h - gh) * scene.align[1]];
			flowerAt = {
				x: gx + gw * scene.heart[0],
				y: gy + gh * scene.heart[1],
				r: gh * .12
			};
			ctx.font = `${ch.toFixed(2)}px ui-monospace, Menlo, monospace`;
			ctx.textBaseline = "top";
			const loop = scene.bounce ? film.frames * 2 - 2 : film.frames;
			const at = Math.floor(reel) % loop;
			const frame = at < film.frames ? at : loop - at;
			const cells = film.cells.subarray(frame * film.cols * film.rows, (frame + 1) * film.cols * film.rows);
			const now = performance.now();
			while (holes.length && now - holes[0].at > HOLE) holes.shift();
			const pulse = Math.max(0, 1 - (now - glowAt) / 1100) ** 1.4;
			lit.length = 0;
			const blue = pulse * .8;
			if (pulse > .01) {
				const split = pulse * 3.2 + Math.random() * pulse * 1.5;
				redShift.setAttribute("dx", (-split).toFixed(2));
				blueShift.setAttribute("dx", split.toFixed(2));
				redShift.setAttribute("dy", ((Math.random() - .5) * pulse * 1.2).toFixed(2));
				haze.setAttribute("stdDeviation", (2 + pulse * 7).toFixed(1));
				crackle.setAttribute("seed", String(Math.floor(Math.random() * 1e3)));
				bloom.style.filter = "url(#auth-td)";
				bloom.style.translate = `${((Math.random() - .5) * pulse * 3).toFixed(1)}px 0`;
			} else if (bloom.style.filter) {
				bloom.style.filter = "";
				bloom.style.translate = "";
			}
			for (let r = 0; r < film.rows; r++) {
				for (let c = 0; c < film.cols; c++) {
					const v = cells[r * film.cols + c];
					if (!v) continue;
					const [x, y] = [gx + c * cw, gy + r * ch];
					if (x > w || x < -cw) continue;
					if (holes.length && holes.some((o) => Math.hypot(x - o.x, y - o.y) < o.r * (1 - (now - o.at) / HOLE))) continue;
					const light = ((v & 15) + .5) / 10 * (.85 + Math.random() * .3);
					const ramp = scene.ramp || FLOWER_RAMP;
					const glyph = ramp[Math.min(ramp.length - 1, Math.max(1, Math.floor(light * ramp.length)))];
					const [R, G, B] = (film.palette[v >> 4] || [
						236,
						234,
						240
					]).map((n) => n * scene.own + 236 * (1 - scene.own));
					const tone = (n, e) => Math.round(n * (1 - blue) + e * blue);
					ctx.fillStyle = `rgba(${tone(R, 200)}, ${tone(G, 192)}, ${tone(B, 255)}, ${((.12 + light * (.6 + pulse * .3)) * scene.alpha).toFixed(3)})`;
					ctx.fillText(glyph, x, y);
					if ((v & 15) >= 4 && x > 0 && x < w - cw && y > 0 && y < h - ch) lit.push(x + cw / 2, y + ch / 2);
				}
			}
		};
		const flowerFrame = (now) => {
			while (keyTimes.length && now - keyTimes[0] > 1e3) keyTimes.shift();
			const hurry = 1 + Math.min(2.5, Math.max(0, keyTimes.length - 2) * .4);
			pace += (hurry - pace) * .06;
			if (film) reel += Math.min(100, now - (playedAt || now)) / 1e3 * film.fps * pace * (scene.speed || 1);
			playedAt = now;
			if (now - bloomedAt > 50) {
				bloomedAt = now;
				drawFlower();
			}
			blooming = requestAnimationFrame(flowerFrame);
		};
		new MutationObserver(() => {
			cancelAnimationFrame(blooming);
			playedAt = 0;
			if (backdrop.dataset.open !== "true") return;
			const others = SCENES.filter((v) => v !== scene);
			const next = others[Math.floor(Math.random() * others.length)];
			film = null;
			reel = 0;
			bloom.getContext("2d").clearRect(0, 0, bloom.width, bloom.height);
			Promise.resolve(loadFilm(next.name)).then((loaded) => {
				if (backdrop.dataset.open !== "true" || !loaded) return;
				[scene, film] = [next, loaded];
				bloom.dataset.scene = next.name;
				bloom.animate([{ opacity: 0 }, { opacity: 1 }], {
					duration: 900,
					easing: "ease-out"
				});
				if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
					reel = 48;
					drawFlower();
					return;
				}
				blooming = requestAnimationFrame(flowerFrame);
			});
		}).observe(backdrop, {
			attributes: true,
			attributeFilter: ["data-open"]
		});
		const aim = {
			x: 0,
			y: 0
		};
		const lean = {
			x: 0,
			y: 0
		};
		let leaning = 0;
		let leanedAt = 0;
		backdrop.addEventListener("pointermove", (event) => {
			if (event.pointerType === "touch") return;
			aim.x = event.clientX / innerWidth - .5;
			aim.y = event.clientY / innerHeight - .5;
		});
		const glide = (now) => {
			const dt = Math.min(.05, (now - (leanedAt || now)) / 1e3);
			leanedAt = now;
			const k = 1 - Math.exp(-dt * 3.5);
			lean.x += (aim.x - lean.x) * k;
			lean.y += (aim.y - lean.y) * k;
			field.style.setProperty("--px", `${(-lean.x * 48).toFixed(2)}px`);
			field.style.setProperty("--py", `${(-lean.y * 36).toFixed(2)}px`);
			leaning = requestAnimationFrame(glide);
		};
		new MutationObserver(() => {
			cancelAnimationFrame(leaning);
			leanedAt = 0;
			if (backdrop.dataset.open === "true" && !matchMedia("(prefers-reduced-motion: reduce)").matches) leaning = requestAnimationFrame(glide);
		}).observe(backdrop, {
			attributes: true,
			attributeFilter: ["data-open"]
		});
		let mode = "login";
		const tabs = backdrop.querySelectorAll(".auth-tab");
		const subEl = backdrop.querySelector("#ai-auth-sub");
		const form = backdrop.querySelector("#ai-auth-form");
		const userInput = backdrop.querySelector("#ai-auth-user");
		const passInput = backdrop.querySelector("#ai-auth-pass");
		const errEl = backdrop.querySelector("#ai-auth-err");
		const submitBtn = backdrop.querySelector("#ai-auth-submit");
		const closeBtn = backdrop.querySelector(".auth-close");
		const setMode = (next) => {
			mode = next;
			tabs.forEach((t) => t.setAttribute("aria-selected", t.dataset.mode === mode ? "true" : "false"));
			subEl.textContent = mode === "login" ? "Sign in to load your saved keeps, drifts, and cosmos." : "Create an account to keep your thoughts across devices.";
			passInput.setAttribute("autocomplete", mode === "login" ? "current-password" : "new-password");
			backdrop.querySelector(".auth-card").dataset.mode = mode;
			for (const extra of backdrop.querySelectorAll(".signup-only input")) extra.disabled = mode !== "signup";
			submitBtn.textContent = mode === "login" ? "Log in" : "Create account";
			errEl.textContent = "";
		};
		const openModal = (initialMode = "login") => {
			setMode(initialMode);
			backdrop.dataset.open = "true";
			backdrop.setAttribute("aria-hidden", "false");
			setTimeout(() => userInput.focus(), 40);
		};
		const closeModal = () => {
			backdrop.dataset.open = "false";
			backdrop.setAttribute("aria-hidden", "true");
			errEl.textContent = "";
		};
		const STARS = 52;
		const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
		const typed = [
			"#ai-auth-user",
			"#ai-auth-pass",
			"#ai-auth-confirm"
		].map((id) => backdrop.querySelector(id)).map((input) => {
			const copy = document.createElement("div");
			copy.className = "auth-type" + (input.type === "password" ? " secret" : "");
			copy.setAttribute("aria-hidden", "true");
			const row = document.createElement("span");
			copy.append(row);
			input.after(copy);
			return {
				input,
				copy,
				row,
				text: "",
				ember: input.type === "password"
			};
		});
		const letters = () => typed.reduce((n, t) => n + (t.ember ? 0 : t.row.children.length), 0);
		const place = (t) => {
			const c = getComputedStyle(t.input);
			Object.assign(t.copy.style, {
				left: `${t.input.offsetLeft}px`,
				top: `${t.input.offsetTop}px`,
				width: `${t.input.offsetWidth}px`,
				height: `${t.input.offsetHeight}px`,
				font: c.font,
				letterSpacing: c.letterSpacing,
				padding: c.padding,
				borderWidth: c.borderWidth
			});
			t.row.style.translate = `${-t.input.scrollLeft}px 0`;
		};
		const glyph = (t, ch) => {
			const span = document.createElement("span");
			span.textContent = ch;
			return span;
		};
		const centre = (el) => {
			const r = el.getBoundingClientRect();
			return [r.left + r.width / 2, r.top + r.height / 2];
		};
		const refill = (fade) => {
			if (field.children.length + letters() >= STARS) return;
			const star = makeStar();
			if (fade && !still()) star.animate([{
				"--glow": 0,
				filter: "blur(1.5px)",
				scale: .6
			}, {
				"--glow": star.style.getPropertyValue("--glow"),
				filter: "blur(0px)",
				scale: 1
			}], {
				duration: any(5e3, 8e3),
				easing: "cubic-bezier(.45, 0, .25, 1)"
			});
		};
		const arrive = (span, tint = "#ffffff") => {
			span.style.opacity = "";
			if (still()) return;
			span.animate([{
				textShadow: `0 0 8px #fff, 0 0 18px ${tint}, 0 0 34px ${tint}`,
				color: "#fff"
			}, {}], {
				duration: 650,
				easing: "ease-out"
			});
		};
		const BOOM = " .·:-=+*#@";
		const boom = (x, y, tint) => {
			const pre = document.createElement("pre");
			pre.className = "auth-boom";
			pre.setAttribute("aria-hidden", "true");
			pre.style.setProperty("--tint", tint);
			backdrop.append(pre);
			const [cols, rows, cw, ch] = [
				11,
				7,
				3.6,
				6
			];
			Object.assign(pre.style, {
				left: `${x - cols * cw / 2}px`,
				top: `${y - rows * ch / 2}px`
			});
			const begun = performance.now();
			const LAST = 520;
			let drawn = 0;
			requestAnimationFrame(function burst(now) {
				const t = (now - begun) / LAST;
				if (t >= 1) {
					pre.remove();
					return;
				}
				if (now - drawn > 40) {
					drawn = now;
					const reach = 1 - (1 - t) ** 3;
					let text = "";
					for (let r = 0; r < rows; r++) {
						for (let c = 0; c < cols; c++) {
							const d = Math.hypot((c - (cols - 1) / 2) / ((cols - 1) / 2), (r - (rows - 1) / 2) / ((rows - 1) / 2));
							const front = Math.exp(-(((d - reach) / .22) ** 2));
							const core = Math.max(0, 1 - d / .35) * (1 - t) ** 2;
							const light = (front * 1.1 + core) * (1 - t) * (.7 + Math.random() * .6);
							text += d > 1.05 ? " " : BOOM[Math.min(BOOM.length - 1, Math.floor(light * BOOM.length))];
						}
						text += "\n";
					}
					pre.textContent = text;
				}
				requestAnimationFrame(burst);
			});
		};
		const impact = (span, x, y, tint, angle) => {
			const t = typed.find((v) => v.row.contains(span));
			arrive(span, tint);
			if (still() || !t) return;
			boom(x, y, tint);
			t.copy.parentElement.animate([
				{ translate: "0 0" },
				{
					translate: `${Math.cos(angle) * 4}px ${Math.sin(angle) * 4}px`,
					offset: .18
				},
				{
					translate: `${-Math.cos(angle)}px ${-Math.sin(angle)}px`,
					offset: .55
				},
				{ translate: "0 0" }
			], {
				duration: 380,
				easing: "ease-out"
			});
			const line = document.createElement("i");
			line.className = "auth-glint";
			line.style.setProperty("--x", `${x - t.input.getBoundingClientRect().left}px`);
			line.style.setProperty("--tint", tint);
			Object.assign(line.style, {
				left: `${t.input.offsetLeft}px`,
				width: `${t.input.offsetWidth}px`,
				top: `${t.input.offsetTop + t.input.offsetHeight - 1}px`
			});
			t.copy.parentElement.append(line);
			line.animate([{
				opacity: 1,
				scale: "0.02 1"
			}, {
				opacity: 0,
				scale: "1 1"
			}], {
				duration: 700,
				easing: "cubic-bezier(.16, 1, .3, 1)",
				fill: "forwards"
			}).finished.then(() => line.remove());
			if (flowerAt) {
				bloom.style.transformOrigin = `${flowerAt.x}px ${flowerAt.y}px`;
				glowAt = performance.now();
				bloom.animate([
					{ scale: 1 },
					{
						scale: 1.045,
						offset: .22
					},
					{ scale: 1 }
				], {
					duration: 1100,
					easing: "cubic-bezier(.2, .8, .3, 1)"
				});
			}
		};
		const sky = document.createElement("canvas");
		sky.className = "auth-trails";
		sky.setAttribute("aria-hidden", "true");
		backdrop.append(sky);
		const meteors = [];
		const TAIL = 170;
		let streaking = 0;
		const streak = (now) => {
			const ratio = devicePixelRatio || 1;
			if (sky.width !== Math.round(innerWidth * ratio) || sky.height !== Math.round(innerHeight * ratio)) {
				sky.width = Math.round(innerWidth * ratio);
				sky.height = Math.round(innerHeight * ratio);
			}
			const ctx = sky.getContext("2d");
			ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
			ctx.clearRect(0, 0, innerWidth, innerHeight);
			ctx.lineCap = "round";
			for (const m of meteors) {
				while (m.pts.length && now - m.pts[0].at > TAIL) m.pts.shift();
				for (let i = 1; i < m.pts.length; i++) {
					const k = i / (m.pts.length - 1 || 1);
					ctx.strokeStyle = k > .85 ? `rgba(255, 255, 255, ${(.9 * k).toFixed(3)})` : `rgba(${parseInt(m.tint.slice(1, 3), 16)}, ${parseInt(m.tint.slice(3, 5), 16)}, ${parseInt(m.tint.slice(5, 7), 16)}, ${(k ** 1.6 * .85).toFixed(3)})`;
					ctx.lineWidth = .4 + k * 1.1;
					ctx.beginPath();
					ctx.moveTo(m.pts[i - 1].x, m.pts[i - 1].y);
					ctx.lineTo(m.pts[i].x, m.pts[i].y);
					ctx.stroke();
				}
			}
			for (let i = meteors.length - 1; i >= 0; i--) if (!meteors[i].live && meteors[i].pts.length < 2) meteors.splice(i, 1);
			streaking = meteors.length ? requestAnimationFrame(streak) : 0;
		};
		const shed = (x, y) => {
			holes.push({
				x,
				y,
				r: 16,
				at: performance.now()
			});
			for (let k = 0; k < 6; k++) {
				const bit = document.createElement("span");
				bit.className = "auth-shed";
				bit.textContent = ".:*+'`"[Math.floor(Math.random() * 6)];
				if (Math.random() < .35) bit.style.color = "rgb(236 214 140)";
				backdrop.append(bit);
				const [ax, ay] = [x + any(-10, 10), y + any(-8, 8)];
				bit.animate([{
					translate: `${ax}px ${ay}px`,
					opacity: .9
				}, {
					translate: `${ax + any(-26, 26)}px ${ay + any(30, 80)}px`,
					opacity: 0,
					rotate: `${any(-90, 90)}deg`
				}], {
					duration: any(900, 1500),
					easing: "cubic-bezier(.3, .1, .6, 1)",
					fill: "forwards"
				}).finished.then(() => bit.remove());
			}
		};
		const flyIn = (span) => {
			if (still()) {
				arrive(span);
				return;
			}
			let x0, y0;
			if (lit.length) {
				const k = Math.floor(Math.random() * (lit.length / 2)) * 2;
				[x0, y0] = [lit[k], lit[k + 1]];
			} else {
				const from = flowerAt || {
					x: innerWidth * .84,
					y: innerHeight * .42,
					r: 30
				};
				[x0, y0] = [from.x, from.y];
			}
			const [size, tint] = [`${any(1.6, 3).toFixed(2)}px`, TINTS[Math.floor(Math.random() * TINTS.length)]];
			span.style.opacity = "0";
			const flyer = document.createElement("i");
			flyer.className = "auth-flyer";
			flyer.style.setProperty("--size", size);
			flyer.style.setProperty("--tint", tint);
			backdrop.append(flyer);
			shed(x0, y0);
			keyTimes.push(performance.now());
			const [x1, y1] = centre(span);
			const [dx, dy] = [x1 - x0, y1 - y0];
			const trip = Math.hypot(dx, dy);
			const angle = Math.atan2(dy, dx);
			const length = 220 + trip * .2;
			const bend = trip * any(.18, .38) * (Math.random() < .5 ? -1 : 1);
			const [cx, cy] = [x0 + dx / 2 - Math.sin(angle) * bend, y0 + dy / 2 + Math.cos(angle) * bend];
			const at = (e) => [(1 - e) ** 2 * x0 + 2 * (1 - e) * e * cx + e * e * x1, (1 - e) ** 2 * y0 + 2 * (1 - e) * e * cy + e * e * y1];
			const meteor = {
				pts: [],
				tint: tint || "#ffffff",
				live: true
			};
			meteors.push(meteor);
			if (!streaking) streaking = requestAnimationFrame(streak);
			const begun = performance.now();
			requestAnimationFrame(function step(now) {
				const t = Math.min(1, (now - begun) / length);
				const e = t ** 2.2;
				const [x, y] = at(e);
				flyer.style.translate = `${x}px ${y}px`;
				flyer.style.scale = 1 + e * .35;
				meteor.pts.push({
					x,
					y,
					at: now
				});
				if (t < 1) return requestAnimationFrame(step);
				meteor.live = false;
				flyer.remove();
				const [ex, ey] = at(.97);
				if (span.isConnected) impact(span, x1, y1, tint || "#ffffff", Math.atan2(y1 - ey, x1 - ex));
			});
		};
		const flyOut = (t, span) => {
			if (!still()) {
				const r = span.getBoundingClientRect();
				const c = getComputedStyle(t.copy);
				const ghost = (cls) => {
					const g = document.createElement("span");
					g.className = `auth-ghost ${cls}${t.input.type === "password" ? " secret" : ""}`;
					g.textContent = span.textContent;
					Object.assign(g.style, {
						left: `${r.left}px`,
						top: `${r.top}px`,
						font: c.font,
						letterSpacing: c.letterSpacing
					});
					backdrop.append(g);
					return g;
				};
				const gone = (g, frames, options) => g.animate(frames, {
					fill: "forwards",
					...options
				}).finished.then(() => g.remove());
				gone(ghost("moving"), [{ opacity: 1 }, {
					opacity: 0,
					translate: "0 -70px",
					filter: "blur(2px)"
				}], {
					duration: 650,
					easing: "cubic-bezier(.16, 1, .3, 1)"
				});
				gone(ghost("burn"), [
					{ opacity: .45 },
					{
						opacity: .45,
						offset: .3,
						easing: "ease-out"
					},
					{ opacity: 0 }
				], { duration: 650 });
			}
			span.remove();
			setTimeout(() => refill(true), still() ? 0 : any(2500, 14e3));
		};
		const ignite = (span) => {
			if (still()) return;
			span.animate([
				{
					color: "#fff",
					textShadow: "0 0 6px #fff, 0 0 14px #9cc8ff, 0 0 26px #6fa8ff"
				},
				{
					color: "#d9e8ff",
					textShadow: "0 0 4px #9cc8ff",
					offset: .35
				},
				{}
			], {
				duration: 900,
				easing: "ease-out"
			});
			const t = typed.find((v) => v.row.contains(span));
			const [x] = centre(span);
			const line = document.createElement("i");
			line.className = "auth-glint ember";
			line.style.setProperty("--x", `${x - t.input.getBoundingClientRect().left}px`);
			Object.assign(line.style, {
				left: `${t.input.offsetLeft}px`,
				width: `${t.input.offsetWidth}px`,
				top: `${t.input.offsetTop + t.input.offsetHeight - 1}px`
			});
			t.copy.parentElement.append(line);
			line.animate([{
				opacity: .9,
				scale: "0.04 1"
			}, {
				opacity: 0,
				scale: "0.35 1"
			}], {
				duration: 600,
				easing: "cubic-bezier(.16, 1, .3, 1)",
				fill: "forwards"
			}).finished.then(() => line.remove());
		};
		const cool = (t, span) => {
			if (!still()) {
				const r = span.getBoundingClientRect();
				const c = getComputedStyle(t.copy);
				const g = document.createElement("span");
				g.className = "auth-ghost burn secret ember";
				g.textContent = span.textContent;
				Object.assign(g.style, {
					left: `${r.left}px`,
					top: `${r.top}px`,
					font: c.font,
					letterSpacing: c.letterSpacing
				});
				backdrop.append(g);
				g.animate([{ opacity: .5 }, {
					opacity: 0,
					scale: 1.6
				}], {
					duration: 450,
					easing: "ease-out",
					fill: "forwards"
				}).finished.then(() => g.remove());
			}
			span.remove();
		};
		const edit = (t) => {
			const [was, now] = [t.text, t.input.value];
			let a = 0;
			while (a < was.length && a < now.length && was[a] === now[a]) a++;
			let b = 0;
			while (b < was.length - a && b < now.length - a && was[was.length - 1 - b] === now[now.length - 1 - b]) b++;
			const out = [...t.row.children].slice(a, was.length - b);
			if (t.ember) out.forEach((span) => cool(t, span));
			else out.forEach((span, i) => i < 12 ? flyOut(t, span) : (span.remove(), refill(false)));
			const at = t.row.children[a] || null;
			const added = [...now.slice(a, now.length - b)].map((ch) => t.row.insertBefore(glyph(t, ch), at));
			t.text = now;
			place(t);
			if (t.ember) added.forEach(ignite);
			else added.forEach((span, i) => i < 12 ? flyIn(span) : (field.lastElementChild?.remove(), arrive(span)));
		};
		let refusing = null;
		typed[0].input.addEventListener("beforeinput", (event) => {
			const input = typed[0].input;
			if (!event.inputType.startsWith("insert") || input.value.length < input.maxLength || input.selectionStart !== input.selectionEnd || still() || refusing) return;
			const field = input.parentElement;
			refusing = field.animate([
				{ translate: "0 0" },
				{ translate: "-6px 0" },
				{ translate: "5px 0" },
				{ translate: "-3px 0" },
				{ translate: "2px 0" },
				{ translate: "0 0" }
			], {
				duration: 380,
				easing: "ease-out"
			});
			refusing.finished.then(() => {
				refusing = null;
			});
			const line = document.createElement("i");
			line.className = "auth-glint full";
			Object.assign(line.style, {
				left: `${input.offsetLeft}px`,
				width: `${input.offsetWidth}px`,
				top: `${input.offsetTop + input.offsetHeight - 1}px`
			});
			field.append(line);
			line.animate([
				{ opacity: 0 },
				{
					opacity: 1,
					offset: .2
				},
				{ opacity: 0 }
			], {
				duration: 700,
				easing: "ease-out",
				fill: "forwards"
			}).finished.then(() => line.remove());
			const last = typed[0].row.lastElementChild;
			if (last) {
				const [x, y] = centre(last);
				boom(x, y, "#ffb37a");
				arrive(last, "#ffb37a");
			}
		});
		for (const t of typed) {
			t.input.addEventListener("input", () => edit(t));
			for (const type of [
				"scroll",
				"keyup",
				"click",
				"select",
				"focus"
			]) t.input.addEventListener(type, () => place(t));
		}
		new MutationObserver(() => {
			if (backdrop.dataset.open !== "true") return;
			requestAnimationFrame(() => {
				for (const t of typed) {
					t.row.replaceChildren(...[...t.input.value].map((ch) => glyph(t, ch)));
					t.text = t.input.value;
					place(t);
				}
				while (field.children.length && field.children.length + letters() > STARS) field.lastElementChild.remove();
				while (field.children.length + letters() < STARS) makeStar();
			});
		}).observe(backdrop, {
			attributes: true,
			attributeFilter: ["data-open"]
		});
		addEventListener("resize", () => typed.forEach(place));
		tabs.forEach((t) => t.addEventListener("click", () => {
			setMode(t.dataset.mode);
			requestAnimationFrame(() => typed.forEach(place));
		}));
		closeBtn.addEventListener("click", closeModal);
		document.addEventListener("click", (e) => {
			if (backdrop.dataset.open === "true" && e.target.closest?.(".dock [data-view], .brand")) closeModal();
		}, true);
		addEventListener("keydown", (e) => {
			if (e.key === "Escape" && backdrop.dataset.open === "true") closeModal();
		});
		const renderBar = (user) => {
			bar.innerHTML = "";
			if (user && user.username) {
				const nameEl = document.createElement("span");
				nameEl.className = "auth-user";
				nameEl.textContent = "@" + user.username;
				const sep = document.createElement("span");
				sep.className = "auth-sep";
				sep.textContent = "·";
				const outBtn = document.createElement("button");
				outBtn.type = "button";
				outBtn.className = "auth-btn";
				outBtn.textContent = "Log out";
				outBtn.addEventListener("click", async () => {
					outBtn.disabled = true;
					outBtn.textContent = "…";
					try {
						await origFetch("/api/auth/logout", { method: "POST" });
					} catch {}
					window.location.reload();
				});
				bar.append(nameEl, sep, outBtn);
			} else {
				const inBtn = document.createElement("button");
				inBtn.type = "button";
				inBtn.className = "auth-btn";
				inBtn.textContent = "Log in";
				inBtn.addEventListener("click", () => openModal("login"));
				bar.append(inBtn);
			}
		};
		form.addEventListener("submit", async (e) => {
			e.preventDefault();
			errEl.textContent = "";
			const username = userInput.value.trim();
			const password = passInput.value;
			if (!username || !password) {
				errEl.textContent = "Enter both a username and password.";
				return;
			}
			const emailInput = backdrop.querySelector("#ai-auth-email");
			const email = emailInput.value.trim();
			if (mode === "signup") {
				if (!email || !emailInput.validity.valid) {
					errEl.textContent = "Enter a valid email.";
					return;
				}
				if (password !== backdrop.querySelector("#ai-auth-confirm").value) {
					errEl.textContent = "The passwords don’t match.";
					return;
				}
			}
			submitBtn.disabled = true;
			submitBtn.textContent = mode === "login" ? "Signing in…" : "Creating account…";
			try {
				const res = await origFetch(mode === "login" ? "/api/auth/login" : "/api/auth/signup", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(mode === "signup" ? {
						username,
						email,
						password
					} : {
						username,
						password
					})
				});
				const data = await res.json().catch(() => ({}));
				if (!res.ok) {
					errEl.textContent = data.error || "Could not sign in.";
					submitBtn.disabled = false;
					submitBtn.textContent = mode === "login" ? "Log in" : "Create account";
					return;
				}
				window.location.reload();
			} catch {
				errEl.textContent = "Network error. Try again.";
				submitBtn.disabled = false;
				submitBtn.textContent = mode === "login" ? "Log in" : "Create account";
			}
		});
		if (window.__AI && "user" in window.__AI) {
			renderBar(window.__AI.user);
		} else {
			renderBar(null);
			origFetch("/api/auth/me").then((r) => r.ok ? r.json() : null).then((d) => {
				if (d && "user" in d) renderBar(d.user);
			}).catch(() => {});
		}
	}
	function hideAddATrace() {
		const inject = () => {
			const trails = document.getElementById("trails");
			const root = trails?.shadowRoot;
			if (!root || root.getElementById("ai-hide-add-trace")) return;
			const st = document.createElement("style");
			st.id = "ai-hide-add-trace";
			st.textContent = `
        #sAdd, #sAdd2, .endcap { display: none !important; }
        .stitle, .ph h2 { cursor: text; }
        .stitle:hover, .ph h2:hover { opacity: 0.85; }
        #sTitleIn {
          font: inherit;
          color: inherit;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(242, 166, 90, 0.55);
          border-radius: 10px;
          padding: 4px 10px;
          width: min(420px, 72vw);
          outline: none;
          -webkit-backdrop-filter: blur(14px);
          backdrop-filter: blur(14px);
        }
        .sabout {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          margin: 6px 0 6px;
          font-family: var(--f-read, Georgia, serif);
          font-size: 14px;
          line-height: 1.4;
          color: rgba(235, 232, 242, 0.72);
        }
        .sspheres {
          display: inline-flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
          font-family: var(--f-ui, system-ui, sans-serif);
          font-size: 12px;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          color: rgba(245, 242, 236, 0.84);
        }
        .ssphere {
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .sorb, .torb {
          display: inline-block;
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background: radial-gradient(circle at 35% 35%, #fff 0%, var(--orb, #f2a65a) 55%, transparent 100%);
          box-shadow: 0 0 10px var(--orb, #f2a65a);
          flex: none;
        }
        .ssep {
          opacity: 0.35;
        }
        .sdesc {
          cursor: text;
          color: rgba(226, 223, 235, 0.68);
        }
        .sdesc:hover {
          color: rgba(246, 243, 238, 0.92);
        }
        #sDescIn {
          font: inherit;
          color: #f6f3ee;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(242, 166, 90, 0.5);
          border-radius: 8px;
          padding: 2px 8px;
          width: min(380px, 68vw);
          outline: none;
        }
        .strip {
          gap: 0 !important;
          padding: 14px 24px 36px 8px !important;
          align-items: stretch !important;
        }
        .sitem {
          width: min(316px, 78vw) !important;
          min-height: 288px !important;
          padding: 18px 20px 14px !important;
          border-radius: 16px;
          background: linear-gradient(160deg, rgba(255, 255, 255, 0.045), rgba(10, 10, 18, 0.45));
          border: 1px solid rgba(255, 255, 255, 0.1);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 12px 28px rgba(0, 0, 0, 0.36);
          display: flex !important;
          flex-direction: column !important;
          justify-content: space-between !important;
          gap: 14px !important;
          overflow: hidden !important;
          position: relative;
        }
        .sitem .trace.mini {
          flex: 1 1 auto !important;
          display: flex !important;
          flex-direction: column !important;
          gap: 10px !important;
          padding: 2px 0 !important;
          margin: 0 !important;
          position: relative;
          z-index: 1;
        }
        .sitem .trace .aglow {
          inset: -12% -10% !important;
          opacity: 0.72;
          -webkit-mask-image: radial-gradient(ellipse 85% 80% at 50% 48%, #000 32%, transparent 95%);
          mask-image: radial-gradient(ellipse 85% 80% at 50% 48%, #000 32%, transparent 95%);
        }
        .sitem .ctrl {
          margin-top: auto !important;
          padding-top: 8px;
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          position: relative;
          z-index: 2;
        }
        .tnode {
          display: flex;
          align-items: center;
          gap: 8px;
          padding-bottom: 10px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.07);
          font-family: var(--f-ui, system-ui, sans-serif);
          font-size: 11px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: rgba(235, 232, 242, 0.68);
          position: relative;
          z-index: 2;
        }
        .cut {
          width: 148px !important;
          padding: 0 10px !important;
          position: relative;
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          justify-content: center !important;
        }
        .cut.empty {
          width: 46px !important;
          padding: 0 !important;
        }
        .cut::before {
          left: 0 !important;
          right: 0 !important;
          top: 50% !important;
          bottom: auto !important;
          width: auto !important;
          height: 1px !important;
          transform: none !important;
          background: linear-gradient(90deg, rgba(255,255,255,0.28), rgba(242,166,90,0.42), rgba(255,255,255,0.28)) !important;
          box-shadow: 0 0 8px rgba(242, 166, 90, 0.25) !important;
        }
        .cut .add {
          position: relative !important;
          top: auto !important;
          bottom: auto !important;
          z-index: 2;
          background: rgba(12, 12, 22, 0.9) !important;
          border: 1px solid rgba(255, 255, 255, 0.16) !important;
          border-radius: 50% !important;
          width: 26px !important;
          height: 26px !important;
          min-width: 26px !important;
          min-height: 26px !important;
          padding: 0 !important;
          margin: 0 !important;
          align-self: center !important;
          flex: none !important;
          font-size: 0 !important;
          color: transparent !important;
          line-height: 0 !important;
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
        }
        .cut .add::before,
        .cut .add::after {
          content: "";
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          background: rgba(235, 232, 242, 0.78);
          border-radius: 1px;
          pointer-events: none;
        }
        .cut .add::before { width: 10px; height: 1.5px; }
        .cut .add::after { width: 1.5px; height: 10px; }
        .cut .add:hover::before,
        .cut .add:hover::after { background: #f6f3ee; }
        .cut .note {
          position: relative;
          z-index: 2;
          background: rgba(12, 12, 22, 0.85);
          padding: 6px 10px;
          border-radius: 10px;
          border: 1px solid rgba(255, 255, 255, 0.1);
        }
        .sitem[draggable="true"] {
          cursor: grab;
          position: relative;
          transition: transform .26s cubic-bezier(0.22, 1, 0.36, 1), opacity .18s ease, border-color .18s ease;
          will-change: transform;
        }
        .sitem[draggable="true"]:active {
          cursor: grabbing;
        }
        .sitem.dragging {
          opacity: 0.22;
          border-style: dashed !important;
          border-color: rgba(247, 165, 82, 0.55) !important;
        }
        .cut {
          transition: transform .26s cubic-bezier(0.22, 1, 0.36, 1);
          will-change: transform;
        }
        .sitem.drop-before::before,
        .sitem.drop-after::after {
          content: "";
          position: absolute;
          top: 8px;
          bottom: 8px;
          width: 2px;
          border-radius: 2px;
          background: rgba(242, 166, 90, 0.9);
          box-shadow: 0 0 12px rgba(242, 166, 90, 0.55);
          pointer-events: none;
        }
        .sitem.drop-before::before { left: -10px; }
        .sitem.drop-after::after { right: -10px; }
      `;
			root.appendChild(st);
		};
		inject();
		const obs = new MutationObserver(inject);
		obs.observe(document.body, {
			childList: true,
			subtree: false,
			attributes: true,
			attributeFilter: ["data-view"]
		});
	}
	function initAsciiSynthesisLoader() {
		const TARGET = "synthesising";
		const BARS = [
			" ",
			"·",
			"╵",
			"│",
			"┃",
			"│",
			"╵"
		];
		const SCRAMBLE = "aceilnorstuv│┆╵";
		let phase = 0;
		function buildWave(tick) {
			const len = TARGET.length;
			const head = tick % (len + 6);
			let out = "";
			for (let i = 0; i < len; i++) {
				const d = head - i;
				if (d === 0) {
					out += "┃";
				} else if (d === 1 || d === -1) {
					out += "│";
				} else if (d > 1 && d <= 4) {
					out += TARGET[i];
				} else if (d > 4) {
					out += BARS[1];
				} else {
					out += SCRAMBLE[(tick * 3 + i * 7) % SCRAMBLE.length];
				}
			}
			return out;
		}
		function step() {
			const wave = buildWave(phase++);
			const loadingTitles = document.querySelectorAll(".neighbour.loading .title");
			for (const el of loadingTitles) {
				let w = el.querySelector(".ai-ascii-wave");
				if (!w) {
					el.textContent = "";
					w = document.createElement("span");
					w.className = "ai-ascii-wave";
					el.appendChild(w);
				}
				w.textContent = wave;
			}
			const stepSpans = document.querySelectorAll("#found li span, #seed-steps li span");
			for (const sp of stepSpans) {
				const txt = sp.textContent.trim();
				if (txt === "Synthesising…" || sp.dataset.aiWave === "1") {
					if (txt && txt !== "Synthesising…" && sp.dataset.aiLast !== txt) {
						delete sp.dataset.aiWave;
						delete sp.dataset.aiLast;
						sp.classList.remove("ai-ascii-wave");
						continue;
					}
					sp.dataset.aiWave = "1";
					sp.dataset.aiLast = wave;
					sp.classList.add("ai-ascii-wave");
					sp.textContent = wave;
				}
			}
		}
		setInterval(() => {
			if (document.hidden) return;
			if (document.querySelector(".neighbour.loading, #found li span, #seed-steps li span")) {
				step();
			}
		}, 80);
	}
	function initCommentRefineSystem() {
		const actions = document.querySelector("#drift .fovea .actions");
		if (!actions || document.getElementById("ai-fb-trigger")) return;
		const FILTERS = [
			{
				id: "not_relevant",
				label: "Not relevant"
			},
			{
				id: "too_surface",
				label: "Too surface"
			},
			{
				id: "wrong_angle",
				label: "Wrong angle"
			},
			{
				id: "go_deeper",
				label: "Go deeper"
			},
			{
				id: "note",
				label: "Note"
			}
		];
		const trigger = document.createElement("button");
		trigger.type = "button";
		trigger.id = "ai-fb-trigger";
		trigger.className = "action";
		trigger.textContent = "Comment";
		actions.appendChild(trigger);
		const backdrop = document.createElement("div");
		backdrop.id = "ai-comment-box";
		backdrop.className = "ai-fb-backdrop";
		backdrop.setAttribute("aria-hidden", "true");
		backdrop.innerHTML = `
      <section class="ai-fb-wrap" role="dialog" aria-modal="true" aria-label="Comment and refine">
        <div class="ai-fb-head">
          <h3 class="ai-fb-title">Comment &amp; refine</h3>
          <button type="button" class="ai-fb-close" aria-label="Close">×</button>
        </div>
        <div class="ai-fb-filters" role="group" aria-label="Feedback filter">
          ${FILTERS.map((f, idx) => `<button type="button" class="ai-fb-chip" data-filter="${f.id}" aria-pressed="${idx === 0 ? "true" : "false"}">${f.label}</button>`).join("")}
        </div>
        <form class="ai-fb-form" id="ai-fb-form">
          <textarea class="ai-fb-input" id="ai-fb-input" rows="2" maxlength="600" placeholder="Why wasn’t this relevant to what you meant?"></textarea>
          <div class="ai-fb-row">
            <button type="submit" class="ai-fb-submit" id="ai-fb-submit">Synthesise feedback</button>
            <span class="ai-fb-status" id="ai-fb-status" role="status"></span>
          </div>
        </form>
        <ul class="ai-fb-list" id="ai-fb-list"></ul>
      </section>
    `;
		document.body.appendChild(backdrop);
		backdrop.addEventListener("wheel", (ev) => ev.stopPropagation(), { passive: true });
		let activeFilter = "not_relevant";
		let currentCtx = {
			id: window.__AI_CUR || "",
			node: null,
			trail: [],
			trailTitles: []
		};
		const closeBtn = backdrop.querySelector(".ai-fb-close");
		const chips = backdrop.querySelectorAll(".ai-fb-chip");
		const form = backdrop.querySelector("#ai-fb-form");
		const input = backdrop.querySelector("#ai-fb-input");
		const submitBtn = backdrop.querySelector("#ai-fb-submit");
		const statusEl = backdrop.querySelector("#ai-fb-status");
		const listEl = backdrop.querySelector("#ai-fb-list");
		const setOpen = (open) => {
			backdrop.dataset.open = open ? "true" : "false";
			backdrop.setAttribute("aria-hidden", open ? "false" : "true");
			if (open) setTimeout(() => input.focus(), 40);
		};
		trigger.addEventListener("click", () => setOpen(true));
		closeBtn.addEventListener("click", () => setOpen(false));
		backdrop.addEventListener("click", (ev) => {
			if (ev.target === backdrop) setOpen(false);
		});
		addEventListener("keydown", (ev) => {
			if (ev.key === "Escape" && backdrop.dataset.open === "true") setOpen(false);
		});
		chips.forEach((ch) => {
			ch.addEventListener("click", () => {
				activeFilter = ch.dataset.filter;
				chips.forEach((c) => c.setAttribute("aria-pressed", c === ch ? "true" : "false"));
				const placeholders = {
					not_relevant: "Why wasn’t this relevant to what you meant?",
					too_surface: "What deeper layer or tension is it missing?",
					wrong_angle: "What angle, tone, or medium fits better?",
					go_deeper: "Which thread should it push further into?",
					note: "Add a note to sharpen this keep and its directions…"
				};
				input.placeholder = placeholders[activeFilter] || placeholders.note;
			});
		});
		function renderComments(comments = []) {
			trigger.textContent = comments.length ? `Comment (${comments.length})` : "Comment";
			listEl.innerHTML = "";
			for (const c of comments) {
				const li = document.createElement("li");
				li.className = "ai-fb-item";
				const meta = document.createElement("div");
				meta.className = "ai-fb-item-meta";
				meta.textContent = c.filter_label || c.filter || "Note";
				li.appendChild(meta);
				if (c.comment) {
					const txt = document.createElement("div");
					txt.className = "ai-fb-item-text";
					txt.textContent = c.comment;
					li.appendChild(txt);
				}
				if (c.refined_summary) {
					const ref = document.createElement("div");
					ref.className = "ai-fb-item-refined";
					ref.textContent = `↳ Refined: ${c.refined_summary}`;
					li.appendChild(ref);
				}
				listEl.appendChild(li);
			}
		}
		async function loadComments(nodeId) {
			if (!nodeId) {
				renderComments([]);
				return;
			}
			try {
				const res = await origFetch(`/api/feedback?node_id=${encodeURIComponent(nodeId)}`);
				if (!res.ok) return;
				const data = await res.json();
				if (currentCtx.id === nodeId) renderComments(data.comments || []);
			} catch {}
		}
		input.addEventListener("keydown", (ev) => {
			ev.stopPropagation();
			if ((ev.metaKey || ev.ctrlKey) && ev.key === "Enter") {
				ev.preventDefault();
				form.requestSubmit();
			}
		});
		form.addEventListener("submit", async (ev) => {
			ev.preventDefault();
			const nodeId = currentCtx.id || window.__AI_CUR;
			if (!nodeId) return;
			const comment = input.value.trim();
			if (!comment && activeFilter === "note") {
				statusEl.textContent = "Write a short note or pick a filter.";
				return;
			}
			submitBtn.disabled = true;
			statusEl.classList.add("ai-ascii-wave");
			let tick = 0;
			const anim = setInterval(() => {
				const s = "synthesising";
				const h = tick++ % (s.length + 4);
				let w = "";
				for (let i = 0; i < s.length; i++) {
					const d = h - i;
					w += d === 0 ? "┃" : d === 1 || d === -1 ? "│" : d > 1 && d <= 4 ? s[i] : "·";
				}
				statusEl.textContent = w;
			}, 75);
			try {
				const far = Number(document.querySelector("[name=far]:checked")?.value || 4);
				const snap = snapOf(nodeId) || (currentCtx.node ? {
					title: currentCtx.node.title || "",
					lit: currentCtx.node.text || "",
					src: currentCtx.node.source || [],
					form: (currentCtx.node.form || "passage").toLowerCase(),
					meta: currentCtx.node.meta || {}
				} : null);
				const res = await origFetch("/api/feedback", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						node_id: nodeId,
						node_title: snap?.title || "",
						node_text: snap?.lit || "",
						node_snapshot: snap,
						filter: activeFilter,
						comment,
						trail: currentCtx.trail || [nodeId],
						trail_titles: currentCtx.trailTitles || [],
						far
					})
				});
				const data = await res.json().catch(() => ({}));
				clearInterval(anim);
				statusEl.classList.remove("ai-ascii-wave");
				if (!res.ok) {
					statusEl.textContent = data.error || "Could not synthesise feedback.";
					submitBtn.disabled = false;
					return;
				}
				input.value = "";
				renderComments(data.comments || []);
				if (data.nodes) rememberNodes(data.nodes);
				if (data.node && nodeCache.has(nodeId)) {
					Object.assign(nodeCache.get(nodeId), {
						n: data.node.n,
						r: data.node.r,
						res: data.node.res || nodeCache.get(nodeId).res,
						x_open: false
					});
				}
				if (typeof window.__AI_APPLY_FEEDBACK === "function" && (data.node || data.nodes)) {
					window.__AI_APPLY_FEEDBACK(nodeId, data.node, data.nodes);
				}
				statusEl.textContent = data.refined_summary ? "Keep & directions refined." : "Feedback saved.";
			} catch {
				clearInterval(anim);
				statusEl.classList.remove("ai-ascii-wave");
				statusEl.textContent = "Network error. Try again.";
			} finally {
				submitBtn.disabled = false;
			}
		});
		window.addEventListener("ai:node", (ev) => {
			const d = ev.detail || {};
			if (!d.id) return;
			currentCtx = d;
			statusEl.textContent = "";
			loadComments(d.id);
		});
		if (window.__AI_CUR) {
			currentCtx.id = window.__AI_CUR;
			loadComments(window.__AI_CUR);
		}
	}
	function initPixelDitherLogo() {
		const keepBtn = document.querySelector(".dock .keep");
		if (!keepBtn || keepBtn.querySelector(".keep-px-canvas")) return;
		const SIZE = 28;
		const canvas = document.createElement("canvas");
		canvas.width = SIZE;
		canvas.height = SIZE;
		canvas.className = "keep-px-canvas";
		canvas.setAttribute("aria-hidden", "true");
		const ctx = canvas.getContext("2d", { alpha: true });
		if (!ctx) return;
		keepBtn.innerHTML = "";
		keepBtn.appendChild(canvas);
		const BAYER = [
			[
				0 / 16,
				8 / 16,
				2 / 16,
				10 / 16
			],
			[
				12 / 16,
				4 / 16,
				14 / 16,
				6 / 16
			],
			[
				3 / 16,
				11 / 16,
				1 / 16,
				9 / 16
			],
			[
				15 / 16,
				7 / 16,
				13 / 16,
				5 / 16
			]
		];
		const ORB_PAL = [
			[
				148,
				66,
				24,
				155
			],
			[
				212,
				118,
				44,
				225
			],
			[
				247,
				165,
				82,
				255
			],
			[
				255,
				212,
				152,
				255
			],
			[
				255,
				246,
				230,
				255
			]
		];
		const RING_PAL = [
			[
				38,
				96,
				178,
				200
			],
			[
				78,
				156,
				242,
				255
			],
			[
				148,
				204,
				255,
				255
			],
			[
				230,
				245,
				255,
				255
			]
		];
		const img = ctx.createImageData(SIZE, SIZE);
		const data = img.data;
		let t = 0;
		let hovered = false;
		keepBtn.addEventListener("pointerenter", () => {
			hovered = true;
		});
		keepBtn.addEventListener("pointerleave", () => {
			hovered = false;
		});
		function draw() {
			t += hovered ? .095 : .055;
			data.fill(0);
			const breathe = 1 + .045 * Math.sin(t * 1.15);
			const ox = 10.6 + .25 * Math.cos(t * .7);
			const oy = 10.4 + .25 * Math.sin(t * .85);
			const orbRadius = 8.4 * breathe;
			const rx = 17.6;
			const ry = 17.8;
			const ringR = 6.7;
			const ringHalfW = 1.08;
			const glintAngle = t * 1.4;
			for (let y = 0; y < SIZE; y++) {
				const bRow = BAYER[y & 3];
				for (let x = 0; x < SIZE; x++) {
					const bVal = bRow[x & 3];
					const off = (y * SIZE + x) * 4;
					const od = Math.hypot(x - ox, y - oy);
					let r = 0, g = 0, b = 0, a = 0;
					if (od < orbRadius) {
						const norm = 1 - od / orbRadius;
						const ripple = .035 * Math.sin(od * 1.1 - t * 2.2);
						const v = Math.max(0, Math.min(.999, Math.pow(Math.max(0, norm + ripple), .78)));
						const scaled = v * ORB_PAL.length;
						const baseIdx = Math.floor(scaled);
						const frac = scaled - baseIdx;
						const pick = baseIdx + (frac > bVal ? 1 : 0) - 1;
						if (pick >= 0) {
							const col = ORB_PAL[Math.min(ORB_PAL.length - 1, pick)];
							r = col[0];
							g = col[1];
							b = col[2];
							a = col[3];
						}
					}
					const rdx = x - rx;
					const rdy = y - ry;
					const rd = Math.hypot(rdx, rdy);
					const ringDist = Math.abs(rd - ringR);
					if (ringDist < ringHalfW) {
						const ang = Math.atan2(rdy, rdx);
						const angDiff = Math.abs(Math.atan2(Math.sin(ang - glintAngle), Math.cos(ang - glintAngle)));
						const edgeFade = 1 - ringDist / ringHalfW;
						const glint = Math.max(0, 1 - angDiff / 1.15);
						const ringVal = Math.min(.999, edgeFade * .58 + glint * .55);
						const rScaled = ringVal * RING_PAL.length;
						const rIdx = Math.floor(rScaled);
						const rPick = rIdx + (rScaled - rIdx > bVal ? 1 : 0) - 1;
						if (rPick >= 0) {
							const rc = RING_PAL[Math.min(RING_PAL.length - 1, rPick)];
							if (a > 0 && y < 15 && x < 16) {
								r = Math.round(r * .35 + rc[0] * .65);
								g = Math.round(g * .35 + rc[1] * .65);
								b = Math.round(b * .35 + rc[2] * .65);
								a = Math.max(a, rc[3]);
							} else {
								r = rc[0];
								g = rc[1];
								b = rc[2];
								a = rc[3];
							}
						}
					}
					if (a > 0) {
						data[off] = r;
						data[off + 1] = g;
						data[off + 2] = b;
						data[off + 3] = a;
					}
				}
			}
			ctx.putImageData(img, 0, 0);
		}
		draw();
		let last = 0;
		function loop(now) {
			requestAnimationFrame(loop);
			if (document.hidden) return;
			if (now - last < 55) return;
			last = now;
			draw();
		}
		requestAnimationFrame(loop);
	}
	function boot() {
		initReactiveAscii();
		initCosmosZoom();
		initAuthUI();
		hideAddATrace();
		initAsciiSynthesisLoader();
		initCommentRefineSystem();
		initPixelDitherLogo();
	}
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
	else boot();
})();
