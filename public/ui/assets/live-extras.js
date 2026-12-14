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
	let selectedKeepForm = "";
	window.fetch = async (input, init) => {
		const url = typeof input === "string" ? input : input?.url || "";
		const pathOnly = url.split("?")[0];
		const isApiPost = init && String(init.method || "").toUpperCase() === "POST" && typeof init.body === "string" && /\/api\/(keeps|drift\/expand|drift\/stranger)$/.test(pathOnly);
		let nextInit = init;
		let parsedBody = null;
		if (isApiPost) {
			try {
				parsedBody = JSON.parse(init.body);
				if (parsedBody.node_id && !parsedBody.node_snapshot) {
					const snap = snapOf(parsedBody.node_id);
					if (snap) parsedBody.node_snapshot = snap;
				}
				if (/\/api\/keeps$/.test(pathOnly) && selectedKeepForm && !parsedBody.keep_form) {
					parsedBody.keep_form = selectedKeepForm;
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
				if (j?.keep?.keep_id) {
					selectedKeepForm = "";
					document.querySelectorAll(".keep-type-dd").forEach((dd) => {
						dd.dataset.selected = "";
						const trig = dd.querySelector(".keep-type-trigger");
						if (trig) trig.innerHTML = "<span class=\"keep-dot\"></span><span class=\"keep-lbl\">Specify?</span><svg class=\"keep-chev\" viewBox=\"0 0 10 6\" width=\"8\" height=\"5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M1 1l4 4 4-4\"/></svg>";
						dd.querySelectorAll(".keep-type-opt").forEach((o) => o.setAttribute("aria-selected", o.dataset.form === "" ? "true" : "false"));
					});
					setTimeout(() => prefetchNeighbours(j.keep.keep_id, [j.keep.keep_id]), 120);
				}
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
		const RAMP = " .·:-=+";
		const maxIdx = RAMP.length - 1;
		let mx = .5, my = .5;
		let tx = .5, ty = .5;
		let pointerActive = 0;
		let targetActive = 0;
		let cols = 0, rows = 0;
		let baseLights = null;
		let dirty = false;
		const rebuildGrid = () => {
			const w = box.offsetWidth;
			const h = box.offsetHeight;
			const nc = Math.round(w / 4.8);
			const nr = Math.round(h / 8);
			if (nc <= 0 || nr <= 0 || nc === cols && nr === rows) return;
			cols = nc;
			rows = nr;
			baseLights = new Float32Array(rows * cols);
			for (let r = 0; r < rows; r++) {
				const ny = (r + .5) / rows * 2 - 1;
				const yy = ny * ny;
				const off = r * cols;
				for (let c = 0; c < cols; c++) {
					const nx = (c + .5) / cols * 2 - 1;
					const d = Math.min(nx * nx + yy, 1);
					baseLights[off + c] = Math.exp(-2.2 * d) * (1 - d) * RAMP.length - .5;
				}
			}
		};
		const draw = () => {
			if (!baseLights || !cols || !rows) return;
			const lines = new Array(rows);
			const boost = pointerActive * 2.2;
			for (let r = 0; r < rows; r++) {
				const ry = (r + .5) / rows;
				const dy = ry - my;
				const dy2 = dy * dy;
				const off = r * cols;
				let rowStr = "";
				for (let c = 0; c < cols; c++) {
					const rx = (c + .5) / cols;
					const dx = rx - mx;
					const md2 = dx * dx + dy2;
					const reactive = boost > .02 ? Math.exp(-18 * md2) * boost : 0;
					const idx = Math.floor(baseLights[off + c] + reactive + Math.random());
					rowStr += RAMP[idx <= 0 ? 0 : idx >= maxIdx ? maxIdx : idx];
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
        .ddshadow { display: none !important; }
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
          padding: 6px 10px 10px calc(var(--tw, 96px) + 14px) !important;
          opacity: 0 !important;
          pointer-events: none !important;
          transition: opacity .28s cubic-bezier(0.22, 1, 0.36, 1), clip-path .42s cubic-bezier(0.16, 1, 0.3, 1), visibility 0s .42s !important;
        }
        .fctl .dd.shown .ddmenu {
          opacity: 1 !important;
          pointer-events: auto !important;
          transition: opacity .24s cubic-bezier(0.22, 1, 0.36, 1), clip-path .48s cubic-bezier(0.16, 1, 0.3, 1), visibility 0s !important;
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
		const sceneVideo = Object.assign(document.createElement("video"), {
			muted: true,
			loop: true,
			playsInline: true,
			preload: "none"
		});
		sceneVideo.className = "auth-scene-video";
		sceneVideo.setAttribute("aria-hidden", "true");
		bloom.before(sceneVideo);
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
				heart: [.5, .4],
				own: 1,
				alpha: 1.2,
				bounce: true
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
				if (scene.video) sceneVideo.style.filter = "url(#auth-td)";
			} else if (bloom.style.filter) {
				bloom.style.filter = "";
				sceneVideo.style.filter = "";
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
					if (!scene.video) ctx.fillText(glyph, x, y);
					if ((v & 15) >= 4 && x > 0 && x < w - cw && y > 0 && y < h - ch) lit.push(x + cw / 2, y + ch / 2);
				}
			}
		};
		const flowerFrame = (now) => {
			while (keyTimes.length && now - keyTimes[0] > 1e3) keyTimes.shift();
			if (film && scene.video) reel = sceneVideo.currentTime * film.fps;
			else if (film) reel += Math.min(100, now - (playedAt || now)) / 1e3 * film.fps * (scene.speed || 1);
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
			sceneVideo.classList.remove("on");
			sceneVideo.pause();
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
				if (next.video) {
					sceneVideo.src = `${sceneDir}${next.video}`;
					sceneVideo.currentTime = 0;
					sceneVideo.play().catch(() => {});
					sceneVideo.classList.add("on");
				}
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
			const SEGS = 40;
			for (const m of meteors) {
				const head = Math.min(1, (now - m.begun) / m.length);
				const tail = Math.max(0, Math.min(head, (now - m.begun - TAIL) / m.length));
				m.done = tail >= 1;
				if (head - tail < 1e-4) continue;
				const [e0, e1] = [m.ease(tail), m.ease(head)];
				let prev = m.at(e0);
				for (let i = 1; i <= SEGS; i++) {
					const k = i / SEGS;
					const p = m.at(e0 + (e1 - e0) * k);
					ctx.strokeStyle = k > .85 ? `rgba(255, 255, 255, ${(.9 * k).toFixed(3)})` : `rgba(${parseInt(m.tint.slice(1, 3), 16)}, ${parseInt(m.tint.slice(3, 5), 16)}, ${parseInt(m.tint.slice(5, 7), 16)}, ${(k ** 1.6 * .85).toFixed(3)})`;
					ctx.lineWidth = .4 + k * 1.1;
					ctx.beginPath();
					ctx.moveTo(prev[0], prev[1]);
					ctx.lineTo(p[0], p[1]);
					ctx.stroke();
					prev = p;
				}
			}
			for (let i = meteors.length - 1; i >= 0; i--) if (meteors[i].done) meteors.splice(i, 1);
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
			const now0 = performance.now();
			const burst = keyTimes.filter((t) => now0 - t < 700).length;
			const length = burst >= 3 ? 110 + trip * .05 : 160 + trip * .12;
			const bend = trip * any(.18, .38) * (Math.random() < .5 ? -1 : 1);
			const [cx, cy] = [x0 + dx / 2 - Math.sin(angle) * bend, y0 + dy / 2 + Math.cos(angle) * bend];
			const at = (e) => [(1 - e) ** 2 * x0 + 2 * (1 - e) * e * cx + e * e * x1, (1 - e) ** 2 * y0 + 2 * (1 - e) * e * cy + e * e * y1];
			const meteor = {
				at,
				ease: (t) => t ** 2.2,
				begun: performance.now(),
				length,
				tint: tint || "#ffffff",
				done: false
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
				if (t < 1) return requestAnimationFrame(step);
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
        #sAdd, #sAdd2, #sRename, #sView, #sSearch, .endcap, .sabout .sdesc, .sabout .ssep, .aglow, .trace .aglow, .sitem .aglow { display: none !important; opacity: 0 !important; visibility: hidden !important; }
        *, :host {
          scrollbar-width: none !important;
          -ms-overflow-style: none !important;
        }
        *::-webkit-scrollbar {
          display: none !important;
          width: 0 !important;
          height: 0 !important;
        }
        .seqwrap {
          -webkit-mask-image: none !important;
          mask-image: none !important;
        }
        .stripwrap {
          -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 72px), transparent 100%) !important;
          mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 72px), transparent 100%) !important;
        }
        .shead {
          display: flex !important;
          flex-direction: column !important;
          align-items: flex-start !important;
          justify-content: flex-start !important;
          text-align: left !important;
          gap: 6px !important;
          padding-bottom: 8px !important;
        }
        .sbtns {
          display: flex !important;
          align-items: center !important;
          width: 100% !important;
          gap: 18px !important;
          margin-top: 2px !important;
        }
        .stripwrap {
          flex: 1 1 auto !important;
          min-height: 0 !important;
          overflow-x: auto !important;
          overflow-y: auto !important;
          align-items: flex-start !important;
        }
        .strip {
          display: flex !important;
          align-items: stretch !important;
          margin: 0 !important;
          padding: 20px 28px 36px 8px !important;
          min-height: auto !important;
        }
        .ssearch-bar {
          display: flex;
          align-items: center;
          gap: 10px;
          width: min(460px, 100%);
          padding: 9px 14px;
          margin: 10px 0 12px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.045);
          border: 1px solid rgba(255, 255, 255, 0.12);
          -webkit-backdrop-filter: blur(16px);
          backdrop-filter: blur(16px);
          transition: border-color 0.18s ease, background 0.18s ease;
        }
        .ssearch-bar:focus-within {
          border-color: rgba(247, 165, 82, 0.55);
          background: rgba(255, 255, 255, 0.065);
        }
        .ssearch-bar svg {
          width: 14px;
          height: 14px;
          flex: none;
          color: rgba(226, 224, 235, 0.48);
        }
        #sQuickSearch {
          width: 100%;
          border: 0;
          background: transparent;
          color: #f5f2ec;
          font: 400 13.5px/1.2 var(--f-ui, system-ui, sans-serif);
          outline: none;
        }
        #sQuickSearch::placeholder {
          color: rgba(226, 224, 235, 0.36);
        }
        .sitem.ai-filtered-out,
        .cut.ai-filtered-out {
          display: none !important;
        }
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
          display: none !important;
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
		const retry = setInterval(() => {
			inject();
			if (document.getElementById("trails")?.shadowRoot?.getElementById("ai-hide-add-trace")) {
				clearInterval(retry);
			}
		}, 150);
	}
	function initAsciiSynthesisLoader() {
		const COLS = 20;
		const ROWS = 4;
		const DOT = 2;
		const GAP = 2;
		const CW = COLS * DOT + (COLS - 1) * GAP;
		const CH = ROWS * DOT + (ROWS - 1) * GAP;
		function makeDnaCanvas(offset = 0) {
			const cv = document.createElement("canvas");
			cv.className = "ai-dna-canvas";
			cv.width = CW * 2;
			cv.height = CH * 2;
			cv.style.width = `${CW}px`;
			cv.style.height = `${CH}px`;
			cv.dataset.offset = String(offset);
			cv.setAttribute("aria-label", "Synthesising");
			return cv;
		}
		function drawDnaCanvas(cv, phase) {
			const ctx = cv.getContext("2d");
			if (!ctx) return;
			const off = parseFloat(cv.dataset.offset) || 0;
			const p = phase + off;
			ctx.setTransform(2, 0, 0, 2, 0, 0);
			ctx.clearRect(0, 0, CW, CH);
			for (let x = 0; x < COLS; x++) {
				const ang = x * .72 - p;
				const s = Math.sin(ang);
				const c = Math.cos(ang);
				const rA = Math.max(0, Math.min(ROWS - 1, Math.round(1.5 + 1.45 * s)));
				const rB = Math.max(0, Math.min(ROWS - 1, Math.round(1.5 - 1.45 * s)));
				const px = x * (DOT + GAP);
				const opA = .55 + .45 * (.5 + .5 * c);
				const opB = .55 + .45 * (.5 - .5 * c);
				ctx.fillStyle = `rgba(245, 242, 236, ${opA.toFixed(2)})`;
				ctx.fillRect(px, rA * (DOT + GAP), DOT, DOT);
				if (rB !== rA) {
					ctx.fillStyle = `rgba(245, 242, 236, ${opB.toFixed(2)})`;
					ctx.fillRect(px, rB * (DOT + GAP), DOT, DOT);
				}
			}
		}
		let phase = 0;
		function paintDna() {
			const loadingTitles = document.querySelectorAll(".neighbour.loading .title");
			let nbIdx = 0;
			for (const el of loadingTitles) {
				let cv = el.querySelector("canvas.ai-dna-canvas");
				if (!cv) {
					el.textContent = "";
					cv = makeDnaCanvas(nbIdx * .9);
					el.appendChild(cv);
				}
				drawDnaCanvas(cv, phase);
				nbIdx++;
			}
			const stepSpans = document.querySelectorAll("#found li span, #seed-steps li span");
			let rowIdx = 0;
			for (const sp of stepSpans) {
				let cv = sp.querySelector("canvas.ai-dna-canvas");
				const txt = sp.textContent.trim();
				const isPending = !cv && (txt === "…" || txt === "..." || txt === "" || txt === "Synthesising…");
				if (isPending) {
					sp.textContent = "";
					cv = makeDnaCanvas(rowIdx * .65);
					sp.appendChild(cv);
				}
				if (cv) drawDnaCanvas(cv, phase);
				rowIdx++;
			}
		}
		const obs = new MutationObserver((muts) => {
			let needPaint = false;
			for (const m of muts) {
				const nb = m.target;
				if (!nb?.classList) continue;
				if (nb.classList.contains("loading")) {
					needPaint = true;
				} else if (!nb.classList.contains("ai-settled")) {
					nb.classList.add("ai-settled");
					setTimeout(() => nb.classList.remove("ai-settled"), 280);
				}
			}
			if (needPaint) paintDna();
		});
		document.querySelectorAll(".neighbour").forEach((nb) => {
			obs.observe(nb, {
				attributes: true,
				attributeFilter: ["class"]
			});
		});
		setInterval(() => {
			if (document.hidden) return;
			if (document.querySelector(".neighbour.loading, #found li span, #seed-steps li span, canvas.ai-dna-canvas")) {
				phase += .36;
				paintDna();
			}
		}, 65);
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
		const SIZE = 24;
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
		const TRACE_PAL = [
			[
				182,
				98,
				42,
				110
			],
			[
				226,
				142,
				68,
				210
			],
			[
				242,
				166,
				90,
				255
			],
			[
				247,
				186,
				120,
				255
			],
			[
				255,
				231,
				200,
				255
			],
			[
				255,
				246,
				234,
				255
			]
		];
		const RING_PAL = [
			[
				64,
				132,
				214,
				195
			],
			[
				90,
				166,
				242,
				225
			],
			[
				111,
				208,
				232,
				245
			],
			[
				204,
				238,
				255,
				255
			]
		];
		const GLOW_COL = [
			90,
			166,
			242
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
			t += hovered ? .085 : .045;
			data.fill(0);
			const breathe = 1 + .03 * Math.sin(t * 1.1);
			const gx = 14, gy = 14;
			const glowR = 6.2;
			const ringR = 5.18;
			const ringHalfW = .72;
			const glintAngle = t * 1.25;
			const ox = 10, oy = 10;
			const hx = 8.78 + .18 * Math.cos(t * .7);
			const hy = 8.48 + .18 * Math.sin(t * .85);
			const traceR = 7.6 * breathe;
			for (let y = 0; y < SIZE; y++) {
				const bRow = BAYER[y & 3];
				for (let x = 0; x < SIZE; x++) {
					const bVal = bRow[x & 3];
					const off = (y * SIZE + x) * 4;
					const px = x + .5;
					const py = y + .5;
					let r = 0, g = 0, b = 0, a = 0;
					const gd = Math.hypot(px - gx, py - gy);
					if (gd < glowR) {
						const gv = Math.max(0, 1 - gd / glowR) * .36;
						if (gv > bVal * .42) {
							r = GLOW_COL[0];
							g = GLOW_COL[1];
							b = GLOW_COL[2];
							a = Math.round(gv * 235);
						}
					}
					const rDist = Math.abs(gd - ringR);
					if (rDist < ringHalfW) {
						const ang = Math.atan2(py - gy, px - gx);
						const angDiff = Math.abs(Math.atan2(Math.sin(ang - glintAngle), Math.cos(ang - glintAngle)));
						const edge = 1 - rDist / ringHalfW;
						const glint = Math.max(0, 1 - angDiff / 1.1);
						const rv = Math.min(.999, edge * .62 + glint * .48);
						const rScaled = rv * RING_PAL.length;
						const rIdx = Math.floor(rScaled);
						const rPick = rIdx + (rScaled - rIdx > bVal ? 1 : 0) - 1;
						if (rPick >= 0) {
							const rc = RING_PAL[Math.min(RING_PAL.length - 1, rPick)];
							r = rc[0];
							g = rc[1];
							b = rc[2];
							a = rc[3];
						}
					}
					const od = Math.hypot(px - ox, py - oy);
					if (od < traceR) {
						const hd = Math.hypot(px - hx, py - hy);
						const circleEdge = Math.max(0, 1 - od / traceR);
						const gradNorm = Math.max(0, 1 - hd / (traceR * 1.05));
						const v = Math.max(0, Math.min(.999, Math.pow(gradNorm, .72) * Math.min(1, circleEdge * 2.1)));
						const scaled = v * TRACE_PAL.length;
						const baseIdx = Math.floor(scaled);
						const pick = baseIdx + (scaled - baseIdx > bVal ? 1 : 0) - 1;
						if (pick >= 0) {
							const tc = TRACE_PAL[Math.min(TRACE_PAL.length - 1, pick)];
							const sa = tc[3] / 255;
							const da = a / 255;
							const outA = sa + da * (1 - sa);
							if (outA > 0) {
								r = Math.round((tc[0] * sa + r * da * (1 - sa)) / outA);
								g = Math.round((tc[1] * sa + g * da * (1 - sa)) / outA);
								b = Math.round((tc[2] * sa + b * da * (1 - sa)) / outA);
								a = Math.round(outA * 255);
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
	function initShareButtons() {
		let lastNodeDetail = null;
		window.addEventListener("ai:node", (ev) => {
			if (ev.detail) lastNodeDetail = ev.detail;
		});
		const openKeepShare = () => {
			if (typeof window.__AI_OPEN_SHARE !== "function") return;
			const d = lastNodeDetail?.node || {};
			const curId = lastNodeDetail?.id || window.__AI_CUR || "";
			const tNode = curId && window.__AI?.T?.[curId] || {};
			const domTitle = document.querySelector("#drift .fovea .title")?.textContent?.trim() || "";
			const domText = document.querySelector("#drift .fovea :is(.text, blockquote, .lines)")?.textContent?.replace(/\s+/g, " ").trim() || "";
			const domSrc = document.querySelector("#drift .fovea .source")?.textContent?.trim() || "";
			const domForm = document.querySelector("#drift .fovea .form")?.textContent?.trim() || "";
			const srcStr = Array.isArray(d.source) ? d.source.filter(Boolean).join(" · ") : d.source || tNode.src?.join(" · ") || domSrc;
			window.__AI_OPEN_SHARE({
				kind: "keep",
				title: d.title || tNode.title || domTitle || "afterimage",
				text: d.text || tNode.lit || domText || "",
				source: srcStr,
				form: d.form || tNode.form || domForm || "PASSAGE",
				essence: tNode.ess || d.meta?.essence || d.title || domTitle || document.querySelector("#drift .fovea .residue")?.textContent?.trim() || ""
			});
		};
		const openTrailShare = (root) => {
			if (typeof window.__AI_OPEN_SHARE !== "function") return;
			const title = root?.querySelector(".stitle")?.textContent?.trim() || "afterimage";
			const subtitle = root?.querySelector(".sdesc")?.textContent?.trim() || "";
			const meta = root?.querySelector(".smeta")?.textContent?.trim() || "";
			const countMatch = meta.match(/(\d+)/);
			const items = root ? root.querySelectorAll(".sitem") : [];
			const cuts = root ? root.querySelectorAll(".cut .ctext, .cut .sugg").length : 0;
			const firstQuote = items[0]?.querySelector(".quote, .lit, p")?.textContent?.trim() || subtitle || title;
			window.__AI_OPEN_SHARE({
				kind: "trail",
				title,
				subtitle: subtitle || meta,
				count: countMatch ? Number(countMatch[1]) : Math.max(1, items.length),
				cuts,
				quote: firstQuote,
				flavour: subtitle || firstQuote
			});
		};
		const openContextShare = () => {
			if (typeof window.__AI_OPEN_SHARE !== "function") return;
			const view = document.body.dataset.view;
			if (view === "trails") {
				const root = document.getElementById("trails")?.shadowRoot;
				if (root && root.querySelector(".stitle")) return openTrailShare(root);
			}
			if (view === "cosmos") {
				const T = window.__AI?.T || {};
				const ids = Object.keys(T);
				const keeps = ids.filter((id) => T[id]?.mine);
				const latest = keeps.length ? T[keeps[keeps.length - 1]] : ids.length ? T[ids[0]] : null;
				return window.__AI_OPEN_SHARE({
					kind: "trail",
					title: "afterimage",
					subtitle: `${keeps.length} KEEPS · ${ids.length} STARS`,
					count: Math.max(1, keeps.length || ids.length),
					cuts: Math.min(4, Math.floor(keeps.length / 2)),
					quote: latest?.lit || latest?.title || "A constellation of kept thoughts.",
					flavour: latest?.ess || "Seen only on the coldest nights, where the whole sky burns green."
				});
			}
			openKeepShare();
		};
		const controls = document.querySelector("header .controls") || document.querySelector("header");
		if (controls && !document.getElementById("ai-top-share")) {
			const topBtn = document.createElement("button");
			topBtn.type = "button";
			topBtn.id = "ai-top-share";
			topBtn.className = "auth-btn ai-top-share";
			topBtn.textContent = "Share";
			topBtn.addEventListener("click", openContextShare);
			const authBar = document.getElementById("ai-auth-bar");
			if (authBar && authBar.parentNode === controls) {
				controls.insertBefore(topBtn, authBar);
			} else {
				controls.appendChild(topBtn);
			}
		}
		const actions = document.querySelector("#drift .fovea .actions");
		if (actions && !document.getElementById("ai-share-btn")) {
			const btn = document.createElement("button");
			btn.type = "button";
			btn.id = "ai-share-btn";
			btn.title = "Share";
			btn.className = "action";
			btn.textContent = "Share";
			btn.addEventListener("click", openKeepShare);
			actions.appendChild(btn);
		}
		const attachTrailShare = () => {
			const host = document.getElementById("trails");
			const root = host?.shadowRoot;
			if (!root) return;
			const injectBtn = () => {
				const sbtns = root.querySelector(".sbtns");
				if (!sbtns) return;
				if (!root.querySelector("#sQuickSearch")) {
					const bar = document.createElement("div");
					bar.className = "ssearch-bar";
					bar.innerHTML = "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"m20 20-3.5-3.5\"/></svg><input type=\"search\" id=\"sQuickSearch\" placeholder=\"Search this trail…\" autocomplete=\"off\" />";
					const inp = bar.querySelector("#sQuickSearch");
					inp.addEventListener("keydown", (ev) => {
						ev.stopPropagation();
						if (ev.key === "Escape") {
							inp.value = "";
							inp.dispatchEvent(new Event("input"));
							inp.blur();
						}
					});
					inp.addEventListener("input", () => {
						const q = inp.value.trim().toLowerCase();
						const items = root.querySelectorAll(".sitem");
						items.forEach((it) => {
							const hit = !q || it.textContent.toLowerCase().includes(q);
							it.classList.toggle("ai-filtered-out", !hit);
							const next = it.nextElementSibling;
							if (next && next.classList.contains("cut")) {
								next.classList.toggle("ai-filtered-out", Boolean(q));
							}
						});
					});
					sbtns.parentNode.insertBefore(bar, sbtns);
				}
				if (!sbtns.querySelector("#sShare")) {
					const btn = document.createElement("button");
					btn.type = "button";
					btn.id = "sShare";
					btn.className = "act";
					btn.textContent = "Share";
					btn.addEventListener("click", () => openTrailShare(root));
					sbtns.appendChild(btn);
				}
			};
			injectBtn();
			if (!root.__aiShareObs) {
				root.__aiShareObs = new MutationObserver(injectBtn);
				root.__aiShareObs.observe(root, {
					childList: true,
					subtree: true
				});
			}
		};
		attachTrailShare();
		const bodyObs = new MutationObserver(attachTrailShare);
		bodyObs.observe(document.body, {
			childList: true,
			attributes: true,
			attributeFilter: ["data-view"]
		});
	}
	function initDynamicAmbientBg() {
		if (document.getElementById("ai-ambient-bg")) return;
		const wrap = document.createElement("div");
		wrap.id = "ai-ambient-bg";
		wrap.setAttribute("aria-hidden", "true");
		const canvas = document.createElement("canvas");
		wrap.appendChild(canvas);
		document.body.prepend(wrap);
		const gl = canvas.getContext("webgl", {
			alpha: true,
			antialias: false,
			depth: false,
			premultipliedAlpha: true
		});
		if (!gl) return;
		const VERT_SRC = `
      precision highp float;
      attribute vec2 a_seed;
      attribute vec4 a_rnd;
      uniform vec2  uRes;
      uniform float uTime, uPx, uTumble, uSharp, uDrift, uSpread, uTilt;
      uniform vec2  uLight;
      varying float v_spec;
      void main(){
        float ar = uRes.x / max(uRes.y, 1.0);
        float par = mix(0.55, 1.35, a_rnd.z);
        vec2 q = a_seed;
        q.x = fract(q.x + uTime * uDrift * 0.010 * par);
        q.y = fract(q.y + uTime * uDrift * 0.004 * par + 0.10 * sin(uTime * 0.20 + a_rnd.x * 6.283));
        vec2 p = (q - 0.5) * 2.05 * vec2(ar, 1.0);
        float spin = uTime * uTumble * (0.50 + a_rnd.y) + a_rnd.x * 6.283;
        float amp = uTilt * a_rnd.w * a_rnd.w;
        vec3 N = normalize(vec3(amp * cos(spin), amp * sin(spin), 1.0));
        vec3 lv = vec3(uLight, uSpread) - vec3(p, 0.0);
        vec3 L = normalize(lv);
        vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
        float atten = 1.0 / (1.0 + dot(lv, lv) * 0.42);
        float spec = pow(max(dot(N, H), 0.0), uSharp) * atten;
        v_spec = spec;
        float sz = uPx * (0.55 + 0.85 * fract(a_rnd.x * 7.13)) * par * (1.0 + 1.45 * spec);
        gl_PointSize = clamp(sz, 0.0, 80.0);
        gl_Position = vec4(p / vec2(ar, 1.0), 0.0, 1.0);
      }
    `;
		const FRAG_SRC = `
      precision mediump float;
      uniform vec3 uBase, uAccent, uHigh;
      varying float v_spec;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float m = 1.0 - smoothstep(0.55, 1.0, length(q) * 2.0);
        float s = v_spec;
        vec3 col = uBase * 0.38 + mix(uAccent, uHigh, clamp(s * 0.85, 0.0, 1.0)) * s * 2.25;
        float a = m * clamp(0.035 + s * 2.0, 0.0, 0.88);
        gl_FragColor = vec4(min(col * a, vec3(1.0)), a);
      }
    `;
		function compile(type, src) {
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
		const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
		const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
		if (!vs || !fs) return;
		const prog = gl.createProgram();
		if (!prog) return;
		gl.attachShader(prog, vs);
		gl.attachShader(prog, fs);
		gl.linkProgram(prog);
		if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
		gl.useProgram(prog);
		const aSeed = gl.getAttribLocation(prog, "a_seed");
		const aRnd = gl.getAttribLocation(prog, "a_rnd");
		gl.enableVertexAttribArray(aSeed);
		gl.enableVertexAttribArray(aRnd);
		const locs = {};
		const u = (name) => name in locs ? locs[name] : locs[name] = gl.getUniformLocation(prog, name);
		function rng(seed) {
			let a = seed >>> 0;
			return () => {
				a += 0x6d2b79f5;
				let t = a;
				t = Math.imul(t ^ t >>> 15, t | 1);
				t ^= t + Math.imul(t ^ t >>> 7, t | 61);
				return ((t ^ t >>> 14) >>> 0) / 4294967296;
			};
		}
		const DENSITY = 5800;
		const R = rng(31337);
		const cols = Math.max(1, Math.round(Math.sqrt(DENSITY * 1.5)));
		const rows = Math.max(1, Math.ceil(DENSITY / cols));
		const count = cols * rows;
		const seedArr = new Float32Array(count * 2);
		const rndArr = new Float32Array(count * 4);
		let idx = 0;
		for (let gy = 0; gy < rows; gy++) {
			for (let gx = 0; gx < cols; gx++) {
				seedArr[idx * 2] = (gx + R()) / cols;
				seedArr[idx * 2 + 1] = (gy + R()) / rows;
				rndArr[idx * 4] = R();
				rndArr[idx * 4 + 1] = R();
				rndArr[idx * 4 + 2] = R();
				rndArr[idx * 4 + 3] = R();
				idx++;
			}
		}
		const bSeed = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, bSeed);
		gl.bufferData(gl.ARRAY_BUFFER, seedArr, gl.STATIC_DRAW);
		const bRnd = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, bRnd);
		gl.bufferData(gl.ARRAY_BUFFER, rndArr, gl.STATIC_DRAW);
		const DIR_C = {
			deeper: [
				247 / 255,
				165 / 255,
				82 / 255
			],
			kin: [
				111 / 255,
				208 / 255,
				232 / 255
			],
			stranger: [
				165 / 255,
				166 / 255,
				198 / 255
			],
			closer: [
				255 / 255,
				91 / 255,
				77 / 255
			],
			keep: [
				255 / 255,
				220 / 255,
				94 / 255
			]
		};
		const FORM_C = {
			passage: DIR_C.deeper,
			dialogue: DIR_C.kin,
			moment: DIR_C.closer,
			scene: DIR_C.stranger,
			concept: DIR_C.keep
		};
		const mix3 = (a, b, t) => [
			a[0] + (b[0] - a[0]) * t,
			a[1] + (b[1] - a[1]) * t,
			a[2] + (b[2] - a[2]) * t
		];
		const colState = {
			base: [
				.15,
				.16,
				.21
			],
			accent: [...DIR_C.deeper],
			high: [
				1,
				.95,
				.85
			],
			keepMix: [...DIR_C.deeper],
			hoveredDir: null
		};
		function updateKeepMix(nodeDetail) {
			const T = window.__AI?.T || {};
			const keeps = Object.values(T).filter((n) => n?.mine);
			let avg = [...DIR_C.keep];
			if (keeps.length > 0) {
				const recent = keeps.slice(-8);
				let r = 0, g = 0, b = 0;
				for (const k of recent) {
					const fc = FORM_C[String(k.form || "").toLowerCase()] || DIR_C.deeper;
					r += fc[0];
					g += fc[1];
					b += fc[2];
				}
				avg = [
					r / recent.length,
					g / recent.length,
					b / recent.length
				];
			}
			const curForm = String(nodeDetail?.node?.form || T[window.__AI_CUR]?.form || "").toLowerCase();
			const curCol = FORM_C[curForm] || DIR_C.deeper;
			colState.keepMix = mix3(avg, curCol, .55);
		}
		window.addEventListener("ai:node", (ev) => updateKeepMix(ev.detail));
		updateKeepMix(null);
		document.querySelectorAll("#drift .neighbour[data-dir]").forEach((nb) => {
			const dir = nb.dataset.dir;
			nb.addEventListener("pointerenter", () => {
				colState.hoveredDir = dir;
			});
			nb.addEventListener("pointerleave", () => {
				if (colState.hoveredDir === dir) colState.hoveredDir = null;
			});
		});
		const ptr = {
			x: .5,
			y: .5,
			tx: .5,
			ty: .5,
			on: 0,
			onTarget: 0
		};
		window.addEventListener("pointermove", (e) => {
			const w = window.innerWidth || 1;
			const h = window.innerHeight || 1;
			ptr.tx = Math.max(0, Math.min(1, e.clientX / w));
			ptr.ty = Math.max(0, Math.min(1, e.clientY / h));
			ptr.onTarget = 1;
		}, { passive: true });
		window.addEventListener("pointerleave", () => {
			ptr.onTarget = 0;
		}, { passive: true });
		window.addEventListener("blur", () => {
			ptr.onTarget = 0;
		}, { passive: true });
		const PRESET = {
			dotSize: .42,
			speed: .55,
			hover: .85,
			tumble: 1.65,
			tilt: 300 / 100 * .85,
			sharpness: 55 * (24 / 100),
			drift: 1.45,
			spread: 200 / 100
		};
		const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
		let last = performance.now();
		let clock = 0;
		function render(now) {
			requestAnimationFrame(render);
			if (document.hidden) return;
			const dt = Math.min(.05, Math.max(0, (now - last) / 1e3));
			last = now;
			if (!reduced?.matches) clock = (clock + dt * PRESET.speed) % 3600;
			const k = 1 - Math.exp(-6 * dt);
			ptr.on += (ptr.onTarget - ptr.on) * k;
			ptr.x += ((ptr.onTarget > 0 ? ptr.tx : .5) - ptr.x) * k;
			ptr.y += ((ptr.onTarget > 0 ? ptr.ty : .5) - ptr.y) * k;
			const dirCycle = Math.sin(clock * .22) * .5 + .5;
			const dirCycle2 = Math.cos(clock * .17 + 1.2) * .5 + .5;
			const fourMix = mix3(mix3(DIR_C.deeper, DIR_C.kin, dirCycle), mix3(DIR_C.stranger, DIR_C.closer, dirCycle2), .48);
			let targetAccent = mix3(colState.keepMix, fourMix, .45);
			if (colState.hoveredDir && DIR_C[colState.hoveredDir]) {
				targetAccent = mix3(targetAccent, DIR_C[colState.hoveredDir], .68);
			}
			const targetBase = mix3([
				.13,
				.14,
				.19
			], targetAccent, .28);
			const targetHigh = mix3([
				1,
				.97,
				.92
			], targetAccent, .32);
			const cEase = 1 - Math.exp(-dt * 1.6);
			colState.base = mix3(colState.base, targetBase, cEase);
			colState.accent = mix3(colState.accent, targetAccent, cEase);
			colState.high = mix3(colState.high, targetHigh, cEase);
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			const bw = Math.max(1, Math.round((window.innerWidth || 1200) * dpr));
			const bh = Math.max(1, Math.round((window.innerHeight || 800) * dpr));
			if (canvas.width !== bw || canvas.height !== bh) {
				canvas.width = bw;
				canvas.height = bh;
			}
			gl.viewport(0, 0, bw, bh);
			const ar = bw / Math.max(bh, 1);
			const shortEdge = Math.min(bw, bh);
			const hv = Math.min(1, ptr.on) * PRESET.hover;
			const dx = .62 * ar * Math.cos(clock * .3);
			const dy = .4 * Math.sin(clock * .23);
			const mx = (ptr.x - .5) * 2.05 * ar;
			const my = (1 - ptr.y - .5) * 2.05;
			const lx = dx + (mx - dx) * Math.min(1, hv);
			const ly = dy + (my - dy) * Math.min(1, hv);
			gl.clearColor(0, 0, 0, 0);
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.disable(gl.DEPTH_TEST);
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
			gl.bindBuffer(gl.ARRAY_BUFFER, bSeed);
			gl.vertexAttribPointer(aSeed, 2, gl.FLOAT, false, 0, 0);
			gl.bindBuffer(gl.ARRAY_BUFFER, bRnd);
			gl.vertexAttribPointer(aRnd, 4, gl.FLOAT, false, 0, 0);
			gl.uniform2f(u("uRes"), bw, bh);
			gl.uniform1f(u("uTime"), clock);
			gl.uniform1f(u("uPx"), Math.max(1, shortEdge / 1080 * 5 * PRESET.dotSize));
			gl.uniform1f(u("uTumble"), PRESET.tumble);
			gl.uniform1f(u("uTilt"), PRESET.tilt);
			gl.uniform1f(u("uSharp"), PRESET.sharpness);
			gl.uniform1f(u("uDrift"), PRESET.drift);
			gl.uniform1f(u("uSpread"), PRESET.spread);
			gl.uniform2f(u("uLight"), lx, ly);
			gl.uniform3f(u("uBase"), colState.base[0], colState.base[1], colState.base[2]);
			gl.uniform3f(u("uAccent"), colState.accent[0], colState.accent[1], colState.accent[2]);
			gl.uniform3f(u("uHigh"), colState.high[0], colState.high[1], colState.high[2]);
			gl.drawArrays(gl.POINTS, 0, count);
		}
		requestAnimationFrame(render);
	}
	function initTrailFoilCards() {
		function parseHexRgb(str, fb) {
			if (!str) return fb;
			const s = str.trim();
			if (s.startsWith("#")) {
				const h = s.slice(1);
				if (h.length === 3) return [
					parseInt(h[0] + h[0], 16),
					parseInt(h[1] + h[1], 16),
					parseInt(h[2] + h[2], 16)
				];
				if (h.length >= 6) return [
					parseInt(h.slice(0, 2), 16),
					parseInt(h.slice(2, 4), 16),
					parseInt(h.slice(4, 6), 16)
				];
			}
			const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
			return m ? [
				+m[1],
				+m[2],
				+m[3]
			] : fb;
		}
		function makeFlakes(seed) {
			let a = seed >>> 0;
			const rnd = () => {
				a += 0x6d2b79f5;
				let t = a;
				t = Math.imul(t ^ t >>> 15, t | 1);
				t ^= t + Math.imul(t ^ t >>> 7, t | 61);
				return ((t ^ t >>> 14) >>> 0) / 4294967296;
			};
			const cols = 18, rows = 18;
			const list = [];
			for (let gy = 0; gy < rows; gy++) {
				for (let gx = 0; gx < cols; gx++) {
					list.push({
						sx: (gx + rnd()) / cols,
						sy: (gy + rnd()) / rows,
						phase: rnd() * Math.PI * 2,
						rate: .5 + rnd(),
						depth: .55 + .8 * rnd(),
						tilt: 2.55 * Math.pow(rnd(), 2),
						sz: .55 + .85 * rnd()
					});
				}
			}
			return list;
		}
		const cards = new Map();
		let rafId = 0;
		let running = false;
		let last = performance.now();
		let clock = 0;
		function scanTrails() {
			const root = document.getElementById("trails")?.shadowRoot;
			if (!root) return;
			const items = root.querySelectorAll(".sitem");
			const live = new Set(items);
			for (const el of cards.keys()) {
				if (!live.has(el)) cards.delete(el);
			}
			items.forEach((item, idx) => {
				if (cards.has(item)) return;
				let cv = item.querySelector("canvas.trail-foil");
				if (!cv) {
					cv = document.createElement("canvas");
					cv.className = "trail-foil";
					cv.setAttribute("aria-hidden", "true");
					item.prepend(cv);
				}
				const orbEl = item.querySelector(".torb");
				const orbCol = orbEl ? orbEl.style.getPropertyValue("--orb") : "";
				const accent = parseHexRgb(orbCol, [
					247,
					165,
					82
				]);
				const high = [
					Math.min(255, Math.round(accent[0] * .4 + 255 * .6)),
					Math.min(255, Math.round(accent[1] * .4 + 246 * .6)),
					Math.min(255, Math.round(accent[2] * .4 + 232 * .6))
				];
				const st = {
					cv,
					ctx: cv.getContext("2d", { alpha: true }),
					flakes: makeFlakes(31337 + idx * 97),
					accent,
					high,
					px: .5,
					py: .5,
					tx: .5,
					ty: .5,
					on: 0,
					onTarget: 0
				};
				item.addEventListener("pointermove", (e) => {
					const r = item.getBoundingClientRect();
					if (r.width <= 0 || r.height <= 0) return;
					st.tx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
					st.ty = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
					st.onTarget = 1;
				}, { passive: true });
				item.addEventListener("pointerleave", () => {
					st.onTarget = 0;
				}, { passive: true });
				cards.set(item, st);
			});
		}
		function tick(now) {
			if (!running) {
				rafId = 0;
				return;
			}
			rafId = requestAnimationFrame(tick);
			if (document.hidden) return;
			const dt = Math.min(.05, Math.max(0, (now - last) / 1e3));
			last = now;
			clock = (clock + dt * .65) % 3600;
			scanTrails();
			const k = 1 - Math.exp(-6 * dt);
			for (const [item, st] of cards.entries()) {
				const ctx = st.ctx;
				if (!ctx) continue;
				const w = item.clientWidth || 300;
				const h = item.clientHeight || 380;
				const bw = Math.max(120, Math.round(w * .75));
				const bh = Math.max(140, Math.round(h * .75));
				if (st.cv.width !== bw || st.cv.height !== bh) {
					st.cv.width = bw;
					st.cv.height = bh;
				}
				st.on += (st.onTarget - st.on) * k;
				st.px += ((st.onTarget > 0 ? st.tx : .5) - st.px) * k;
				st.py += ((st.onTarget > 0 ? st.ty : .5) - st.py) * k;
				const ar = bw / Math.max(1, bh);
				const dx = .52 * ar * Math.cos(clock * .36);
				const dy = .36 * Math.sin(clock * .28);
				const mx = (st.px - .5) * 1.9 * ar;
				const my = (st.py - .5) * 1.9;
				const lx = dx + (mx - dx) * st.on;
				const ly = dy + (my - dy) * st.on;
				ctx.clearRect(0, 0, bw, bh);
				ctx.globalCompositeOperation = "lighter";
				const [arR, arG, arB] = st.accent;
				const [hiR, hiG, hiB] = st.high;
				for (let i = 0; i < st.flakes.length; i++) {
					const f = st.flakes[i];
					const qx = ((f.sx + clock * .014 * f.depth) % 1 + 1) % 1;
					const qy = ((f.sy + clock * .006 * f.depth + .06 * Math.sin(clock * .22 + f.phase)) % 1 + 1) % 1;
					const px = (qx - .5) * 2 * ar;
					const py = (qy - .5) * 2;
					const spin = clock * 1.8 * f.rate + f.phase;
					const nx = f.tilt * Math.cos(spin);
					const ny = f.tilt * Math.sin(spin);
					const nLen = Math.hypot(nx, ny, 1);
					const lvx = lx - px;
					const lvy = ly - py;
					const lvz = 1.65;
					const lLen = Math.hypot(lvx, lvy, lvz);
					const hx = lvx / lLen;
					const hy = lvy / lLen;
					const hz = lvz / lLen + 1;
					const hLen = Math.hypot(hx, hy, hz);
					const ndh = Math.max(0, (nx * hx + ny * hy + hz) / (nLen * hLen));
					const atten = 1 / (1 + (lvx * lvx + lvy * lvy + lvz * lvz) * .45);
					const spec = Math.pow(ndh, 13.5) * atten;
					if (spec < .012) continue;
					const rad = (.9 + 1.5 * f.sz * f.depth) * (1 + 1.3 * spec);
					const mixT = Math.min(1, spec * .9);
					const r = Math.round(arR + (hiR - arR) * mixT);
					const g = Math.round(arG + (hiG - arG) * mixT);
					const b = Math.round(arB + (hiB - arB) * mixT);
					const alpha = Math.min(.85, .06 + spec * 1.9);
					ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
					ctx.beginPath();
					ctx.arc(qx * bw, qy * bh, rad, 0, Math.PI * 2);
					ctx.fill();
				}
				ctx.globalCompositeOperation = "source-over";
			}
		}
		function sync() {
			const onTrails = document.body.dataset.view === "trails";
			if (onTrails && !running) {
				running = true;
				last = performance.now();
				scanTrails();
				rafId = requestAnimationFrame(tick);
			} else if (!onTrails && running) {
				running = false;
				cancelAnimationFrame(rafId);
				rafId = 0;
			}
		}
		sync();
		new MutationObserver(sync).observe(document.body, {
			attributes: true,
			attributeFilter: ["data-view"]
		});
	}
	function initKeepComposerUX() {
		const FORMS = [
			{
				id: "",
				label: "Auto-detect",
				hint: "let afterimage tell"
			},
			{
				id: "passage",
				label: "Passage",
				hint: "a line or excerpt"
			},
			{
				id: "scene",
				label: "Scene",
				hint: "a visual moment"
			},
			{
				id: "dialogue",
				label: "Dialogue",
				hint: "spoken words"
			},
			{
				id: "moment",
				label: "Moment",
				hint: "something lived"
			},
			{
				id: "concept",
				label: "Concept",
				hint: "an idea or principle"
			}
		];
		function enhanceTextarea(ta) {
			if (!ta || ta.dataset.aiComposer === "1") return;
			ta.dataset.aiComposer = "1";
			ta.setAttribute("rows", "1");
			const wrap = document.createElement("div");
			wrap.className = "keep-box-wrap";
			ta.parentNode.insertBefore(wrap, ta);
			wrap.appendChild(ta);
			const CHEV_SVG = "<svg class=\"keep-chev\" viewBox=\"0 0 10 6\" width=\"8\" height=\"5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M1 1l4 4 4-4\"/></svg>";
			const mirror = document.createElement("div");
			mirror.className = "keep-mirror";
			mirror.setAttribute("aria-hidden", "true");
			wrap.appendChild(mirror);
			const dd = document.createElement("div");
			dd.className = "keep-type-dd";
			dd.dataset.visible = "false";
			dd.dataset.open = "false";
			dd.innerHTML = `
        <button type="button" class="keep-type-trigger" aria-haspopup="listbox" aria-expanded="false"><span class="keep-dot"></span><span class="keep-lbl">Specify?</span>${CHEV_SVG}</button>
        <div class="keep-type-menu" role="listbox" aria-label="Specify what this is">
          ${FORMS.map((f) => `
            <button type="button" class="keep-type-opt" role="option" data-form="${f.id}" aria-selected="${f.id === "" ? "true" : "false"}">
              <span class="keep-opt-name">${f.label}</span>
              <span class="keep-opt-hint">${f.hint}</span>
            </button>
          `).join("")}
        </div>
      `;
			wrap.appendChild(dd);
			const trigger = dd.querySelector(".keep-type-trigger");
			const opts = dd.querySelectorAll(".keep-type-opt");
			let closeTimer = 0;
			const setOpen = (open) => {
				clearTimeout(closeTimer);
				dd.dataset.open = open ? "true" : "false";
				trigger.setAttribute("aria-expanded", open ? "true" : "false");
			};
			dd.addEventListener("pointerenter", () => setOpen(true));
			dd.addEventListener("pointerleave", () => {
				closeTimer = setTimeout(() => setOpen(false), 150);
			});
			trigger.addEventListener("click", (ev) => {
				ev.preventDefault();
				setOpen(dd.dataset.open !== "true");
			});
			const positionBesideText = () => {
				const val = ta.value;
				if (!val.trim()) return;
				const cs = getComputedStyle(ta);
				mirror.style.font = cs.font;
				mirror.style.letterSpacing = cs.letterSpacing;
				mirror.style.lineHeight = cs.lineHeight;
				mirror.style.padding = cs.padding;
				mirror.style.width = `${ta.clientWidth}px`;
				mirror.textContent = val;
				const marker = document.createElement("span");
				marker.textContent = "​";
				mirror.appendChild(marker);
				const trigW = dd.offsetWidth || 88;
				const trigH = dd.offsetHeight || 24;
				const padR = 16;
				const maxLeft = Math.max(22, ta.clientWidth - trigW - padR);
				let left = marker.offsetLeft + 12;
				let top = marker.offsetTop - ta.scrollTop + Math.max(0, (marker.offsetHeight - trigH) / 2);
				if (left > maxLeft) {
					left = Math.min(maxLeft, ta.clientWidth - trigW - padR);
				}
				top = Math.max(10, Math.min(ta.clientHeight - trigH - 10, top));
				dd.style.left = `${Math.round(left)}px`;
				dd.style.top = `${Math.round(top)}px`;
				dd.dataset.align = left + 236 > ta.clientWidth ? "right" : "left";
			};
			opts.forEach((opt) => {
				opt.addEventListener("click", (ev) => {
					ev.preventDefault();
					ev.stopPropagation();
					selectedKeepForm = opt.dataset.form || "";
					const match = FORMS.find((f) => f.id === selectedKeepForm);
					document.querySelectorAll(".keep-type-dd").forEach((other) => {
						other.dataset.selected = selectedKeepForm;
						const tr = other.querySelector(".keep-type-trigger");
						if (tr) {
							tr.innerHTML = `<span class="keep-dot"></span><span class="keep-lbl">${selectedKeepForm ? match.label : "Specify?"}</span>${CHEV_SVG}`;
						}
						other.querySelectorAll(".keep-type-opt").forEach((o) => {
							o.setAttribute("aria-selected", o.dataset.form === selectedKeepForm ? "true" : "false");
						});
					});
					setOpen(false);
					requestAnimationFrame(positionBesideText);
					ta.focus();
				});
			});
			const syncHeightAndPrompt = () => {
				ta.style.height = "auto";
				const nextH = Math.max(58, Math.min(320, ta.scrollHeight));
				ta.style.height = `${nextH}px`;
				ta.style.overflowY = ta.scrollHeight > 320 ? "auto" : "hidden";
				const hasText = ta.value.trim().length > 0;
				dd.dataset.visible = hasText ? "true" : "false";
				wrap.dataset.hasText = hasText ? "true" : "false";
				if (hasText) positionBesideText();
				else setOpen(false);
			};
			ta.addEventListener("keydown", (ev) => {
				if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
					ev.preventDefault();
					ev.stopPropagation();
					const form = ta.closest("form");
					if (form && ta.value.trim()) {
						if (typeof form.requestSubmit === "function") form.requestSubmit();
						else form.dispatchEvent(new Event("submit", {
							bubbles: true,
							cancelable: true
						}));
					}
				}
			});
			ta.addEventListener("input", syncHeightAndPrompt);
			ta.addEventListener("change", syncHeightAndPrompt);
			ta.addEventListener("scroll", positionBesideText, { passive: true });
			window.addEventListener("resize", positionBesideText, { passive: true });
			requestAnimationFrame(syncHeightAndPrompt);
		}
		enhanceTextarea(document.getElementById("thought"));
		enhanceTextarea(document.getElementById("seed"));
	}
	function initKeyboardAndPolish() {
		for (const id of ["keep-note", "seed-note"]) {
			const el = document.getElementById(id);
			if (!el) continue;
			const clean = () => {
				const t = el.textContent.trim();
				if (/^(synthesising|keeping|developing|reading)/i.test(t)) {
					el.textContent = "";
				}
			};
			clean();
			new MutationObserver(clean).observe(el, {
				childList: true,
				characterData: true,
				subtree: true
			});
		}
		const bindResynthesizeLabel = (btn, resultBox, defaultLabel) => {
			if (!btn || !resultBox) return;
			const sync = () => {
				if (btn.disabled) return;
				const shown = !resultBox.hidden;
				const want = shown ? "Resynthesize" : defaultLabel;
				if (btn.textContent.trim() !== want && /^(keep|keep it|resynthesize)$/i.test(btn.textContent.trim())) {
					btn.textContent = want;
				}
			};
			new MutationObserver(sync).observe(btn, {
				attributes: true,
				attributeFilter: ["disabled"],
				childList: true,
				characterData: true
			});
			new MutationObserver(sync).observe(resultBox, {
				attributes: true,
				attributeFilter: ["hidden"]
			});
			sync();
		};
		bindResynthesizeLabel(document.getElementById("keep-button"), document.getElementById("result"), "Keep");
		bindResynthesizeLabel(document.querySelector("#seed-form button[type=\"submit\"]"), document.getElementById("develop"), "Keep it");
		let toastEl = document.getElementById("ai-toast");
		if (!toastEl) {
			toastEl = document.createElement("div");
			toastEl.id = "ai-toast";
			toastEl.setAttribute("role", "status");
			toastEl.setAttribute("aria-live", "polite");
			document.body.appendChild(toastEl);
		}
		let toastTimer = 0;
		const showToast = (msg) => {
			if (!msg) return;
			clearTimeout(toastTimer);
			toastEl.textContent = msg;
			toastEl.dataset.open = "true";
			toastTimer = setTimeout(() => {
				toastEl.dataset.open = "false";
			}, 2e3);
		};
		let hasSavedTrail = false;
		const keepTrailBtn = document.getElementById("keep-trail");
		const syncTrailLabels = () => {
			const seqBtn = document.getElementById("sequence");
			const readBtn = document.getElementById("read-more");
			const refBtn = document.getElementById("refresh-all");
			const shareBtn = document.getElementById("ai-share-btn");
			if (seqBtn) seqBtn.dataset.tip = "Add to trail  [T]";
			if (readBtn) readBtn.dataset.tip = "Read more  [Q]";
			if (refBtn) refBtn.dataset.tip = "Refresh all  [R]";
			if (shareBtn) shareBtn.dataset.tip = "Share  [Z]";
			if (keepTrailBtn) {
				const cur = keepTrailBtn.textContent.trim();
				if (hasSavedTrail) {
					keepTrailBtn.dataset.tip = "Save as new trail  [⇧T]";
					if (cur === "Keep trail" || cur === "Save trail") keepTrailBtn.textContent = "Save as new trail";
				} else {
					keepTrailBtn.dataset.tip = "Save trail  [T]";
					if (cur === "Keep trail") keepTrailBtn.textContent = "Save trail";
				}
			}
		};
		if (keepTrailBtn) {
			keepTrailBtn.addEventListener("click", () => {
				const wasSaved = hasSavedTrail;
				hasSavedTrail = true;
				showToast(wasSaved ? "Saved as new trail" : "Trail saved");
				setTimeout(syncTrailLabels, 40);
			});
			new MutationObserver(syncTrailLabels).observe(keepTrailBtn, {
				childList: true,
				characterData: true,
				attributes: true,
				attributeFilter: ["hidden"]
			});
		}
		syncTrailLabels();
		window.addEventListener("ai:node", () => setTimeout(syncTrailLabels, 30));
		document.addEventListener("click", (ev) => {
			const a = ev.target?.closest?.("a[target=\"_blank\"]");
			if (a) setTimeout(() => a.blur(), 0);
		}, true);
		const isEditable = (el) => {
			if (!el) return false;
			const tag = (el.tagName || "").toUpperCase();
			if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable) return true;
			const srActive = el.shadowRoot?.activeElement;
			if (srActive && srActive !== el) return isEditable(srActive);
			return false;
		};
		const isModalOpen = () => document.querySelector(".auth-backdrop[data-open=\"true\"], .hfb-backdrop[data-open=\"true\"], .ai-fb-backdrop[data-open=\"true\"]") !== null;
		const clickDir = (dir) => {
			const btn = document.querySelector(`#drift .neighbour[data-dir="${dir}"] .go:not(:disabled)`);
			if (btn) btn.click();
		};
		const refreshDir = (dir) => {
			const btn = document.querySelector(`#drift .neighbour[data-dir="${dir}"] .again:not(:disabled)`);
			if (btn) {
				btn.click();
				showToast(`Refreshing ${dir}`);
			}
		};
		window.addEventListener("keydown", (ev) => {
			const active = document.activeElement;
			if (ev.key === "Enter" && active && active.tagName === "A" && active.target === "_blank") {
				ev.preventDefault();
				active.blur();
				return;
			}
			if (isModalOpen() || isEditable(active) || ev.isComposing) return;
			const view = document.body.dataset.view;
			const key = ev.key.toLowerCase();
			if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && key === "z") {
				const dots = document.querySelectorAll("#trail ol li button, #trail ol li a");
				if (dots.length >= 2) {
					ev.preventDefault();
					ev.stopImmediatePropagation();
					dots[dots.length - 2].click();
					return;
				}
				if (view === "drift") {
					ev.preventDefault();
					window.dispatchEvent(new KeyboardEvent("keydown", {
						key: "Backspace",
						bubbles: true,
						cancelable: true
					}));
					return;
				}
			}
			if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
			if (!ev.shiftKey) {
				if (ev.key === "1") {
					ev.preventDefault();
					ev.stopImmediatePropagation();
					document.querySelector(".dock [data-view=\"drift\"]")?.click();
					return;
				}
				if (ev.key === "2") {
					ev.preventDefault();
					ev.stopImmediatePropagation();
					document.querySelector(".dock [data-view=\"cosmos\"]")?.click();
					return;
				}
				if (ev.key === "3") {
					ev.preventDefault();
					ev.stopImmediatePropagation();
					document.querySelector(".dock [data-view=\"trails\"]")?.click();
					return;
				}
				if (ev.key === "4") {
					ev.preventDefault();
					ev.stopImmediatePropagation();
					document.querySelector(".dock .keep")?.click();
					setTimeout(() => document.getElementById("thought")?.focus(), 80);
					return;
				}
			}
			if (key === "z" && !ev.shiftKey) {
				ev.preventDefault();
				ev.stopImmediatePropagation();
				document.getElementById("ai-top-share")?.click();
				return;
			}
			if (ev.key === "/") {
				const trailSearch = document.getElementById("trails")?.shadowRoot?.querySelector("#sQuickSearch");
				if (view === "trails" && trailSearch) {
					ev.preventDefault();
					ev.stopImmediatePropagation();
					trailSearch.focus();
					return;
				}
				const cosmosSearch = document.getElementById("cosmos-head")?.shadowRoot?.querySelector("input[type=\"search\"], input[type=\"text\"]");
				if (view === "cosmos" && cosmosSearch) {
					ev.preventDefault();
					ev.stopImmediatePropagation();
					cosmosSearch.focus();
					return;
				}
			}
			if (view === "drift") {
				const dirMap = {
					w: "deeper",
					arrowup: "deeper",
					a: "kin",
					arrowleft: "kin",
					d: "stranger",
					arrowright: "stranger",
					s: "closer",
					arrowdown: "closer"
				};
				const dir = dirMap[key];
				if (dir) {
					ev.preventDefault();
					ev.stopImmediatePropagation();
					if (ev.shiftKey) refreshDir(dir);
					else clickDir(dir);
					return;
				}
				if (key === "r" && !ev.shiftKey) {
					ev.preventDefault();
					ev.stopImmediatePropagation();
					const refAll = document.getElementById("refresh-all");
					if (refAll && !refAll.hidden) {
						refAll.click();
					} else {
						document.querySelectorAll("#drift .neighbour .again:not(:disabled)").forEach((b) => b.click());
					}
					showToast("Refreshing directions");
					return;
				}
				if (key === "q" && !ev.shiftKey) {
					const rm = document.getElementById("read-more");
					if (rm && !rm.hidden && rm.href) {
						ev.preventDefault();
						ev.stopImmediatePropagation();
						window.open(rm.href, "_blank", "noopener");
					}
					return;
				}
				if (key === "t") {
					ev.preventDefault();
					ev.stopImmediatePropagation();
					if (ev.shiftKey) {
						if (keepTrailBtn && !keepTrailBtn.hidden) {
							hasSavedTrail = true;
							keepTrailBtn.click();
						} else {
							const seq = document.getElementById("sequence");
							if (seq) {
								seq.click();
								hasSavedTrail = true;
								showToast("Saved as new trail");
								syncTrailLabels();
							}
						}
					} else {
						if (!hasSavedTrail && keepTrailBtn && !keepTrailBtn.hidden) {
							keepTrailBtn.click();
						} else {
							const seq = document.getElementById("sequence");
							if (seq) {
								seq.click();
								hasSavedTrail = true;
								showToast(seq.textContent.trim() === "In trail" ? "Added to trail" : "Removed from trail");
								syncTrailLabels();
							}
						}
					}
					return;
				}
			}
		}, true);
	}
	function initKeepSky() {
		const keeping = document.getElementById("keeping");
		if (!keeping || document.querySelector(".meadow")) return;
		const box = document.createElement("div");
		box.className = "meadow";
		box.setAttribute("aria-hidden", "true");
		keeping.before(box);
		const src = new URL("assets/keep-meadow.js", document.querySelector("script[src$=\"live-extras.js\"]")?.src || location.href).href;
		const phone = matchMedia("(max-width: 640px)");
		let unmount = null;
		let loading = false;
		const sync = () => {
			const on = document.body.dataset.view === "keep";
			if (on && !unmount && !loading) {
				loading = true;
				import(src).then(({ default: mount }) => {
					loading = false;
					if (document.body.dataset.view !== "keep") return;
					unmount = mount(box, {
						background: "transparent",
						placement: { y: 41 },
						colors: { sky: "#6c7280" },
						look: { stars: 1.2 },
						wind: 2.5,
						moon: phone.matches ? {
							x: .42,
							up: 71
						} : {}
					});
				}).catch(() => {
					loading = false;
				});
			} else if (!on && unmount) {
				const gone = unmount;
				unmount = null;
				setTimeout(() => {
					if (!unmount) gone();
				}, 700);
			}
		};
		sync();
		new MutationObserver(sync).observe(document.body, {
			attributes: true,
			attributeFilter: ["data-view"]
		});
		document.addEventListener("submit", (event) => {
			if (event.target?.id !== "keep-form" || !document.getElementById("thought")?.value.trim()) return;
			setTimeout(() => {
				const look = unmount?.settings?.look;
				if (!look) return;
				const from = look.stars, to = Math.min(3.5, from + .6), began = performance.now();
				const rise = (now) => {
					const k = Math.min(1, (now - began) / 2500);
					look.stars = from + (to - from) * k * k * (3 - 2 * k);
					if (k < 1) requestAnimationFrame(rise);
				};
				requestAnimationFrame(rise);
			}, 400);
		}, true);
	}
	function initDriftIcons() {
		const row = document.querySelector(".fovea .actions");
		const seq = document.getElementById("sequence");
		if (!row) return;
		if (seq) {
			const sync = () => {
				seq.ariaPressed = String(/in trail/i.test(seq.textContent));
			};
			sync();
			new MutationObserver(sync).observe(seq, {
				childList: true,
				characterData: true,
				subtree: true
			});
		}
		const more = document.getElementById("read-more");
		if (more && !more.title) more.title = "Read more";
		const refresh = document.getElementById("refresh-all");
		refresh?.addEventListener("click", () => {
			refresh.classList.remove("spin");
			void refresh.offsetWidth;
			refresh.classList.add("spin");
		});
		const tip = document.createElement("div");
		tip.className = "px-tip";
		tip.setAttribute("role", "tooltip");
		tip.hidden = true;
		document.body.append(tip);
		let tipped = null;
		const off = () => {
			tip.hidden = true;
			if (tipped?.dataset.pxTitle) {
				tipped.title = tipped.dataset.pxTitle;
				delete tipped.dataset.pxTitle;
			}
			tipped = null;
		};
		const on = (b) => {
			if (tipped && tipped !== b) off();
			const words = (b.dataset.tip || b.title || b.ariaLabel || b.textContent).trim();
			if (!words) return;
			tipped = b;
			if (b.title) {
				b.dataset.pxTitle = b.title;
				b.removeAttribute("title");
			}
			tip.textContent = words;
			tip.hidden = false;
			const r = b.getBoundingClientRect(), w = tip.offsetWidth;
			tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
			tip.style.top = `${r.top - tip.offsetHeight - 10}px`;
		};
		row.addEventListener("pointerover", (e) => {
			const b = e.target.closest(".action");
			if (b) on(b);
		});
		row.addEventListener("pointerout", (e) => {
			if (tipped && !tipped.contains(e.relatedTarget)) off();
		});
		row.addEventListener("focusin", (e) => {
			const b = e.target.closest(".action");
			if (b) on(b);
		});
		row.addEventListener("focusout", off);
		row.addEventListener("click", () => requestAnimationFrame(() => {
			if (tipped) on(tipped);
		}));
	}
	function initNoDrawings() {
		const RULE = ".frames, .rhythm, .diagram, .drawing { display: none !important; }";
		const inject = () => {
			const root = document.getElementById("trails")?.shadowRoot;
			if (!root || root.getElementById("ai-no-drawings")) return Boolean(root);
			const st = document.createElement("style");
			st.id = "ai-no-drawings";
			st.textContent = RULE;
			root.appendChild(st);
			return true;
		};
		if (inject()) return;
		const retry = setInterval(() => {
			if (inject()) clearInterval(retry);
		}, 150);
	}
	function boot() {
		initCosmosZoom();
		initAuthUI();
		hideAddATrace();
		initAsciiSynthesisLoader();
		initCommentRefineSystem();
		initPixelDitherLogo();
		initShareButtons();
		initDynamicAmbientBg();
		initKeepComposerUX();
		initKeyboardAndPolish();
		initKeepSky();
		initDriftIcons();
		initNoDrawings();
	}
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
	else boot();
})();
