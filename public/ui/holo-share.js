(() => {
	const ADV = {
		hover: 65,
		autoPlay: false,
		cycleMs: 6500,
		holdMs: 1800,
		flipStiffness: 60,
		flipDamping: 16,
		swingStiffness: 48,
		swingDamping: 20,
		swingKick: 70,
		idleSway: 25,
		restAngle: 1,
		tiltMax: 12,
		tiltStiffness: 170,
		tiltDamping: 22,
		perspective: 1e3,
		sheenOpacity: 45,
		glare: 35,
		lineY: 16,
		lineWidth: 74,
		lineSag: 14,
		stringLength: 48,
		wireColor: "#9A9DA0",
		cardRadius: 14,
		shadowOpacity: 18,
		skyTop: "#0B1230",
		skyBottom: "#2E4A6E",
		textColor: "#1E1B22",
		mutedColor: "#6A6670",
		holoMint: "#CFF1E3",
		holoBlue: "#C6DDF6",
		holoPink: "#EFC6E9",
		holoYellow: "#F1EEC0",
		holoTint: "#D8CBF3"
	};
	const CARD_W = 300;
	let CARD_H = 430;
	const TAU = Math.PI * 2;
	const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
	const clip = (s, n) => {
		const t = String(s || "").replace(/\s+/g, " ").trim();
		return t.length > n ? `${t.slice(0, n - 1)}…` : t;
	};
	const STARS = (() => {
		let s = 7;
		const rnd = () => {
			s = s * 16807 % 0x7fffffff;
			return s / 0x7fffffff;
		};
		return Array.from({ length: 46 }, () => ({
			x: rnd() * 236,
			y: rnd() * 110,
			r: .3 + rnd() * .8,
			o: .3 + rnd() * .6
		}));
	})();
	function auroraSvg(quoteText = "") {
		const stars = STARS.map((s) => `<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${s.r.toFixed(2)}" fill="#FFFFFF" opacity="${s.o.toFixed(2)}"/>`).join("");
		return `
      <svg viewBox="0 0 236 170" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style="display:block;position:absolute;inset:0">
        <defs>
          <linearGradient id="hfbSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ADV.skyTop}"/><stop offset="1" stop-color="${ADV.skyBottom}"/></linearGradient>
          <linearGradient id="hfbAur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6FF2C2" stop-opacity="0"/><stop offset="0.25" stop-color="#6FF2C2"/><stop offset="0.6" stop-color="#5FB8FF"/><stop offset="1" stop-color="#B98CFF" stop-opacity="0"/></linearGradient>
          <radialGradient id="hfbGlow"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.22" stop-color="#D9FFF1" stop-opacity="0.9"/><stop offset="0.55" stop-color="#6FF2C2" stop-opacity="0.28"/><stop offset="1" stop-color="#6FF2C2" stop-opacity="0"/></radialGradient>
          <linearGradient id="hfbTail" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.9"/><stop offset="1" stop-color="#6FF2C2" stop-opacity="0"/></linearGradient>
          <filter id="hfbBlur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
        </defs>
        <rect width="236" height="170" fill="url(#hfbSky)"/>
        ${stars}
        <g filter="url(#hfbBlur)">
          <path d="M-10 62 C 40 18, 92 72, 140 34 S 220 26, 250 46" stroke="url(#hfbAur)" stroke-width="20" fill="none" opacity="0.6"/>
          <path d="M-10 88 C 52 52, 112 96, 172 62 S 232 66, 250 76" stroke="url(#hfbAur)" stroke-width="12" fill="none" opacity="0.4"/>
        </g>
        <path d="M0 130 L28 108 L52 122 L84 94 L112 118 L140 100 L170 124 L198 104 L236 126 L236 170 L0 170 Z" fill="#16213F"/>
        <path d="M0 146 L36 128 L66 142 L104 120 L138 140 L176 126 L210 144 L236 134 L236 170 L0 170 Z" fill="#0C1328"/>
        <path d="M152 72 C 128 86, 104 78, 74 100" stroke="url(#hfbTail)" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path d="M152 72 C 132 94, 112 92, 92 112" stroke="url(#hfbTail)" stroke-width="1.4" fill="none" stroke-linecap="round" opacity="0.7"/>
        <circle cx="152" cy="72" r="34" fill="url(#hfbGlow)"/>
        <circle cx="152" cy="72" r="4.5" fill="#FFFFFF"/>
        <path d="M184 52 l1.2 3.3 3.3 1.2 -3.3 1.2 -1.2 3.3 -1.2 -3.3 -3.3 -1.2 3.3 -1.2 Z" fill="#FFFFFF" opacity="0.85"/>
        <path d="M120 46 l0.8 2.2 2.2 0.8 -2.2 0.8 -0.8 2.2 -0.8 -2.2 -2.2 -0.8 2.2 -0.8 Z" fill="#FFFFFF" opacity="0.6"/>
      </svg>
      ${quoteText ? `<div class="hfb-art-quote">“${esc(clip(quoteText, 92))}”</div>` : ""}
    `;
	}
	function setGlyphSvg(size, color) {
		return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" style="display:block"><path d="M12 2 L22 12 L12 22 L2 12 Z" stroke="${color}" stroke-width="1.6" fill="none" stroke-linejoin="round"/><path d="M12 6.5 L13.3 10.7 L17.5 12 L13.3 13.3 L12 17.5 L10.7 13.3 L6.5 12 L10.7 10.7 Z" fill="${color}"/></svg>`;
	}
	function emblemSvg(size, color) {
		const ticks = Array.from({ length: 36 }, (_, i) => `<line x1="0" y1="${i % 3 === 0 ? -46 : -44}" x2="0" y2="-40" stroke="${color}" stroke-width="0.6" opacity="0.45" transform="rotate(${i * 10})"/>`).join("");
		return `<svg viewBox="-50 -50 100 100" width="${size}" height="${size}" style="display:block"><circle r="46" stroke="${color}" stroke-width="0.8" fill="none" opacity="0.5"/><circle r="40" stroke="${color}" stroke-width="0.6" fill="none" opacity="0.35"/>${ticks}<path d="M0 -32 L32 0 L0 32 L-32 0 Z" stroke="${color}" stroke-width="1.2" fill="none" stroke-linejoin="round"/><path d="M0 -24 L24 0 L0 24 L-24 0 Z" stroke="${color}" stroke-width="0.6" fill="none" opacity="0.5"/><path d="M0 -18 L4.2 -4.2 L18 0 L4.2 4.2 L0 18 L-4.2 4.2 L-18 0 L-4.2 -4.2 Z" fill="${color}"/></svg>`;
	}
	function buildLatticePath(w, h, step) {
		const s = Math.max(4, step) * Math.SQRT2;
		let d = "";
		for (let c = s / 2; c < w + h; c += s) {
			d += `M${c.toFixed(1)} 0 L${(c - h).toFixed(1)} ${h}`;
			d += `M${(w - c).toFixed(1)} 0 L${(w - c + h).toFixed(1)} ${h}`;
		}
		return d;
	}
	const N = String.raw`#?(\d+[a-z]?(?:[.–-]\d+)*|[ivxlc]+)`;
	const counted = (label, words) => [label, new RegExp(`^(?:${words}) ?${N}$`, "i")];
	const PLACES = [
		["DOI", /^(?:doi:? ?|(?:https?:\/\/)?(?:dx\.)?doi\.org\/)(10\.\S+)$/i],
		["arXiv", /^(?:https?:\/\/)?arxiv(?:\.org\/abs\/|:? ?)(\d{4}\.\d{4,5}(?:v\d+)?)$/i],
		["ISBN", /^isbn:? ?([\dx-]{10,17})$/i],
		["Page", /^(?:pp?\.|pages?) ?(\d.*)$/i],
		["Episode", /^(S\d+ ?[E:·] ?E?\d+|(?:season \d+,? )?(?:episode|ep\.?|eps\.) ?#?\d+|season \d+)$/i],
		["Act", /^act ([\divx]+(?:,? ?(?:sc(?:ene|\.)) ?[\divx]+)?)$/i],
		["Verse", /^((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d{1,3}:\d{1,3}(?:[–-]\d+)?)$/],
		["Timecode", /^(?:at )?(\d{1,2}:\d{2}(?::\d{2})?(?: ?[–-] ?\d{1,2}:\d{2}(?::\d{2})?)?)$/i],
		["Timecode", /^((?:\d+ ?h(?:r|ours?)? ?)?\d+ ?m(?:in)?(?: ?\d+ ?s(?:ec)?)?)$/i],
		["Length", /^(\d+ (?:minutes|mins))$/i],
		["Side", /^side ([a-d]\d?|one|two)$/i],
		counted("Scene", "scene|sc\\."),
		counted("Shot", "shot|reel|frame"),
		counted("Chapter", "chapters?|ch\\.|chap\\."),
		counted("Canto", "canto"),
		counted("Sonnet", "sonnet"),
		counted("Verse", "verses?|vv?\\.|stanza|ayah|surah|sutra|shloka|hymn|psalm"),
		counted("Line", "lines?|ll?\\."),
		counted("Track", "track"),
		counted("Movement", "movement|mvt\\."),
		counted("Bar", "bars?|measures?"),
		counted("Level", "level|mission|stage|quest|world"),
		counted("Issue", "issue|no\\.|#"),
		counted("Volume", "volume|vol\\."),
		counted("Book", "book|bk\\.|part|pt\\."),
		counted("Panel", "panel"),
		counted("Section", "section|sec\\.|§"),
		counted("Article", "article|art\\."),
		counted("Paragraph", "paragraph|para\\.?|¶"),
		counted("Figure", "figure|fig\\."),
		counted("Plate", "plate|pl\\."),
		counted("Table", "table"),
		["Equation", /^eq(?:uation|n?\.) ?\(?(\d+)\)?$/i],
		counted("Slide", "slide"),
		counted("Letter", "letter"),
		counted("Room", "room|gallery"),
		["Post", /^((?:@|r\/|u\/)[\w.]+)$/]
	];
	const YEAR = /^((?:c\. ?)?\d{3,4}s?(?: ?[–-] ?(?:\d{2,4}|present))?(?: edition)?|(?:c\. ?)?\d{1,4} ?(?:BCE?|AD|CE)|\d{1,2}(?:st|nd|rd|th) century(?: BCE?)?)$/i;
	const DAY = /^\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:,? \d{1,2}:\d{2})?$/i;
	const placeOf = (text) => {
		const hit = PLACES.find(([, pattern]) => pattern.test(text));
		return hit && [hit[0], text.match(hit[1])[1]];
	};
	function sourceParts(source) {
		const out = { name: "", year: "", when: "", place: null };
		const names = [];
		const parts = String(source).replace(/\s*\(([^()]*)\)/g, (all, inside) => YEAR.test(inside) || placeOf(inside) ? ` · ${inside} · ` : all).split(/ · | \| /).map((p) => p.replace(/^[\s,]+|\s+$/g, "")).filter(Boolean);
		if (DAY.test(parts[0])) {
			out.when = parts.shift();
			if (/^\d{1,2}:\d{2}$/.test(parts[0])) out.when += `, ${parts.shift()}`;
			out.name = parts.filter((p) => !/^(kept|concrete|abstract)$/i.test(p)).join(" · ");
			return out;
		}
		const add = (p) => {
			const place = placeOf(p);
			if (YEAR.test(p)) out.year = p;
			else if (place && !out.place) out.place = place;
			else if (place || out.place?.[0] === "Timecode" && /^\d+ s$/.test(p)) out.place[1] += ` · ${p}`;
			else return false;
			return true;
		};
		parts.forEach((p, i) => {
			if (i ? add(p) : /^(DOI|arXiv|ISBN)$/.test(placeOf(p)?.[0]) && add(p)) return;
			for (let at = p.indexOf(", "); at > 0; at = p.indexOf(", ", at + 1)) {
				if (add(p.slice(at + 2))) {
					p = p.slice(0, at);
					break;
				}
			}
			out.speaker = Boolean(out.year) && names.length > 0 && !out.speaker;
			names.push(p);
		});
		out.name = names.join(" · ");
		return out;
	}
	function speakerOf(form, from, text) {
		const at = from.name.lastIndexOf(" · ");
		const voices = new Set((text.match(/(?:^|\s)[A-Z][A-Z .’'-]{1,24}(?=: )/g) || []).map((name) => name.trim()));
		return form === "DIALOGUE" && from.speaker && at > 0 && voices.size < 2 ? from.name.slice(at + 3) : "";
	}
	function yearOf(node) {
		const { year, when, name } = sourceParts((node?.source?.length ? node.source : [node?.meta?.source || ""]).join(" · "));
		if (when) return node.created ? new Date(node.created).getFullYear() : null;
		const text = year || name;
		const old = text.match(/\b(\d{1,4}) ?(BC|AD|CE)/i);
		if (old) return /^BC/i.test(old[2]) ? -old[1] : +old[1];
		if (/century/i.test(text)) return null;
		const now = new Date().getFullYear();
		return (text.match(year ? /\d{3,4}/g : /\b[12]\d{3}(?=s?\b)/g) || []).map(Number).filter((y) => y <= now && (year || y >= 1400)).at(year ? 0 : -1) ?? null;
	}
	function spanStat(path) {
		const nodes = [...new Set(path)].map((id) => window.__AI_GET_NODE?.(id)).filter(Boolean);
		const years = nodes.map(yearOf).filter((y) => y !== null);
		const span = years.length > 1 ? Math.max(...years) - Math.min(...years) : 0;
		if (span) return { label: "Span", value: Math.min(100, span / 2), text: `${span} YR${span > 1 ? "S" : ""}`, about: `How much time this trail crosses: ${span} year${span > 1 ? "s" : ""} between its oldest and newest thought. 200 years scores 100.` };
		const kinds = new Set(nodes.map((n) => n.form)).size || 1;
		return { label: "Range", value: kinds * 20, text: `${kinds}/5`, about: `How many kinds of thought this trail gathers: ${kinds} of 5. All five scores 100.` };
	}
	function pathStats(ways, path = []) {
		const count = {};
		for (const way of ways) if (way) count[way] = (count[way] || 0) + 1;
		const [top, times] = Object.entries(count).sort((a, b) => b[1] - a[1])[0] || ["", 0];
		return [
			{ label: "Depth", value: Math.min(100, ways.length * 5), text: String(ways.length), about: `How far this trail has wandered from its first thought: ${ways.length} swipe${ways.length === 1 ? "" : "s"}. 20 swipes scores 100.` },
			{ label: top ? `Drawn to ${top}` : "Direction", value: top ? Math.round(times / ways.length * 100) : 0, text: top ? `${times}/${ways.length}` : "–", about: top ? `Where this trail keeps leaning. ${ways.length === 1 ? "Its only swipe" : `${times} of its ${ways.length} swipes`} went ${top}, so it scores ${Math.round(times / ways.length * 100)}.` : "Where this trail leans most. It has no swipes yet, so nothing is pulling it." },
			spanStat(path)
		];
	}
	function trailSummary(ways = [], path = [], about = "") {
		const nodes = path.map((id) => window.__AI_GET_NODE?.(id));
		const notes = nodes.map((n) => String(n?.residue || "").trim().match(/^.*?[.!?](?=\s|$)|^.*/)[0].replace(/\.$/, "")).filter(Boolean);
		const gist = about.trim() || [...new Set(notes)].join(" → ");
		const names = nodes.map((n) => clip(n?.title || n?.text || "Untitled", 100));
		if (!names.length) return null;
		const count = {};
		for (const way of ways) if (way) count[way] = (count[way] || 0) + 1;
		const taken = Object.entries(count).sort((a, b) => b[1] - a[1]);
		const top = taken.filter(([, n]) => n === taken[0][1]).map(([way]) => way);
		const most = [top.slice(0, -1).join(", "), top.at(-1)].filter(Boolean).join(" and ");
		const lean = !most ? "" : `, ${taken[0][1] === ways.length ? "all" : top.length > 1 && top.length === taken.length ? "split between" : "mostly"} ${most}`;
		const span = spanStat(path);
		const across = span.label === "Span" ? `, across ${span.text.toLowerCase().replace("yr", "year")}` : "";
		return {
			text: names.length === 1 ? `One thought so far: ${names[0]}.` : `${names.length} thoughts${lean}${across}.${gist ? `\n${gist}` : ` From “${names[0]}” to “${names.at(-1)}”.`}`,
			rows: taken.length ? [["Directions", taken.map(([way, n]) => `${way} ${n}`).join(" · ")]] : []
		};
	}
	function waveLine(ctx, i, w, at) {
		const trace = (size) => {
			ctx.beginPath();
			for (let px = 0; px <= w; px++) px ? ctx.lineTo(px, -at(px) * size) : ctx.moveTo(0, -at(0) * size);
		};
		if (i === 2) {
			for (let px = 1.5; px < w; px += 4) {
				ctx.beginPath();
				ctx.arc(px, -at(px), .65, 0, Math.PI * 2);
				ctx.fill();
			}
			return;
		}
		ctx.lineWidth = i ? .45 : 1.1;
		trace(1);
		ctx.stroke();
		if (i) {
			trace(.72);
			ctx.stroke();
		}
	}
	function drawWaves(ctx, stats, count, x, y, w, h, t, shown) {
		ctx.save();
		ctx.translate(x, y + h / 2);
		stats.forEach((s, i) => {
			const tall = (h / 2 - 5) * s.value / 100 * shown;
			const at = (px) => Math.sin(px / w * count * Math.PI * 2 - i * Math.PI * 2 / 3 - t * .9) * tall * (1 - (2 * px / w - 1) ** 4);
			if (!i && tall) {
				const light = ctx.createLinearGradient(0, -tall, 0, tall);
				const tint = ctx.strokeStyle === DAY_INK ? DAY_INK : "#ffffff";
				light.addColorStop(0, `${tint}4d`);
				light.addColorStop(.5, `${tint}00`);
				light.addColorStop(1, `${tint}4d`);
				ctx.save();
				ctx.shadowBlur = 0;
				ctx.fillStyle = light;
				ctx.beginPath();
				ctx.moveTo(0, 0);
				for (let px = 0; px <= w; px++) ctx.lineTo(px, -at(px));
				ctx.fill();
				ctx.restore();
			}
			waveLine(ctx, i, w, at);
		});
		ctx.restore();
	}
	function tallBar(ctx, s, x, y, w, shown, label, score) {
		const blocks = 26, step = w / blocks, top = y + 5.5, h = 10;
		const full = Math.round(s.value / 100 * blocks * shown);
		ctx.fillText(label, x, y);
		ctx.textAlign = "right";
		ctx.fillText(score, x + w, y);
		ctx.textAlign = "left";
		for (let i = 0; i < full; i++) ctx.fillRect(x + i * step, top, step - .7, h);
		ctx.save();
		ctx.shadowBlur = 0;
		ctx.beginPath();
		for (let row = 0; row < 5; row++) for (let px = full * step + (row % 2 ? 1.4 : .2); px < w - .9; px += 2.4) ctx.rect(x + px, top + .5 + row * 2, .9, 1.1);
		ctx.fill();
		ctx.restore();
	}
	function buildShareData(opts = {}) {
		const nowStr = new Date().toLocaleDateString("en-GB", {
			day: "numeric",
			month: "short",
			year: "numeric"
		}).toLowerCase();
		const user = window.__AI?.user?.username || "a guest";
		if (opts.kind === "trail") {
			const count = Math.max(1, Number(opts.count || 3));
			const cuts = Math.max(0, Number(opts.cuts || 0));
			const whole = trailSummary(opts.ways, opts.path, opts.about);
			return {
				cardName: whole ? "afterimage" : clip(opts.title || "afterimage", 22),
				trail: opts.title || "",
				date: nowStr,
				rows: [
					...(whole?.rows || opts.rows || [["Kind", "Trail"], ["Traces", count]]),
					...(cuts && !whole && !opts.rows ? [["Cuts", cuts]] : []),
					["Shared by", user]
				],
				summary: Boolean(whole),
				waves: Math.min(5, Math.max(1, opts.ways?.length || 0)),
				quote: whole?.text || opts.quote || opts.subtitle || "A connected trail of afterimages.",
				start: opts.start || "",
				flavour: clip(opts.flavour || opts.subtitle || "Seen only on the coldest nights, where the whole sky burns green.", 110),
				stats: [
					...(opts.ways ? pathStats(opts.ways, opts.path) : [
						{ label: "Traces", value: Math.min(100, 35 + count * 12) },
						{ label: "Depth", value: Math.min(100, 58 + cuts * 14) },
						{ label: "Resonance", value: 91 }
					])
				],
				shareText: `✦ afterimage · ${opts.title || "Trail"}\n${whole?.text || opts.subtitle || `${count} connected traces`}\n${window.location.href}`
			};
		}
		const title = opts.title || "afterimage";
		const form = String(opts.form || "PASSAGE").toUpperCase();
		const source = opts.source || "";
		const from = sourceParts(source);
		const text = opts.text || "";
		const speaker = speakerOf(form, from, text);
		const essence = opts.essence || "Seen only on the coldest nights, where the whole sky burns green.";
		return {
			cardName: "afterimage",
			date: nowStr,
			rows: [
				["Kind", form],
				["When", from.when],
				["From", clip(speaker ? from.name.slice(0, -speaker.length - 3) : from.name, 80)],
				["Year", from.year],
				from.place || [],
				["Said by", speaker],
				["Shared by", user]
			].filter(([, value]) => value),
			quote: text || title,
			start: opts.start || "",
			flavour: clip(essence || title, 110),
			stats: [],
			shareText: `✦ afterimage · "${clip(text || title, 120)}"${source ? ` — ${source}` : ""}\n${window.location.href}`
		};
	}
	const INK = "#f7f5f0", DAY_INK = "#1f1f23", GLOW = "rgba(255, 255, 255, 0.85)", DIM = "rgba(236, 231, 223, 0.6)", FAINT = "rgba(255, 255, 255, 0.12)";
	const MONO = "ui-monospace, \"SF Mono\", Menlo, Consolas, monospace";
	const RAMP = " .·:-=+";
	function svgImage(svg, w, h) {
		const src = svg.trim().replace("<svg ", "<svg xmlns=\"http://www.w3.org/2000/svg\" ").replace("width=\"100%\" height=\"100%\"", `width="${w}" height="${h}"`);
		return new Promise((resolve) => {
			const img = new Image();
			img.onload = () => resolve(img);
			img.onerror = () => resolve(null);
			img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`;
		});
	}
	function asciiPanel(ctx, img, x, y, w, h, cell, cover, drift = 0, bright = 1) {
		const cw = cell * .62;
		const cols = Math.floor(w / cw), rows = Math.floor(h / cell);
		const off = document.createElement("canvas");
		off.width = cols;
		off.height = rows;
		const o = off.getContext("2d", { willReadFrequently: true });
		o.fillStyle = "#000";
		o.fillRect(0, 0, cols, rows);
		if (img) {
			const iw = img.videoWidth || img.width, ih = img.videoHeight || img.height;
			const k = cover ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih);
			const dw = iw * k / cw, dh = ih * k / cell;
			const dx = (cols - dw) / 2 - drift * 1.2 % dw, dy = (rows - dh) / 2;
			o.drawImage(img, dx, dy, dw, dh);
			if (drift) o.drawImage(img, dx + dw, dy, dw, dh);
		}
		const px = o.getImageData(0, 0, cols, rows).data;
		ctx.font = `400 ${cell}px ${MONO}`;
		ctx.textBaseline = "top";
		ctx.textAlign = "left";
		for (let r = 0; r < rows; r++) {
			for (let c = 0; c < cols; c++) {
				const i = (r * cols + c) * 4;
				const lum = Math.min(1, Math.max(0, ((.3 * px[i] + .59 * px[i + 1] + .11 * px[i + 2]) / 255 - .14) / .86) ** .7 * 1.2);
				const k = Math.round(lum * (RAMP.length - 1));
				if (!k) continue;
				ctx.globalAlpha = (.3 + .7 * lum) * bright;
				ctx.fillText(RAMP[k], x + c * cw, y + r * cell);
			}
		}
		ctx.globalAlpha = 1;
	}
	const STAR = [
		[0, -18],
		[4.2, -4.2],
		[18, 0],
		[4.2, 4.2],
		[0, 18],
		[-4.2, 4.2],
		[-18, 0],
		[-4.2, -4.2]
	];
	function inStar(x, y) {
		let inside = false;
		for (let i = 0, j = STAR.length - 1; i < STAR.length; j = i++) {
			const [xi, yi] = STAR[i], [xj, yj] = STAR[j];
			if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
		}
		return inside;
	}
	const along = (tx, ty) => Math.abs(ty) < .4 * Math.abs(tx) ? "-" : Math.abs(tx) < .4 * Math.abs(ty) ? "|" : tx * ty > 0 ? "\\" : "/";
	function emblemAscii(ctx, x, y, w, h, cell, bright) {
		const cw = cell * .62;
		const cols = Math.floor(w / cw), rows = Math.floor(h / cell);
		const S = Math.min(cols * cw, rows * cell) * .8;
		const ux = cw * 100 / S, uy = cell * 100 / S;
		const on = (f, nx, ny) => Math.abs(f) < .42 * (Math.abs(nx) * ux + Math.abs(ny) * uy);
		ctx.font = `400 ${cell}px ${MONO}`;
		ctx.textBaseline = "top";
		ctx.textAlign = "left";
		const ox = x + (w - cols * cw) / 2, oy = y + (h - rows * cell) / 2;
		for (let r = 0; r < rows; r++) {
			for (let c = 0; c < cols; c++) {
				const ex = ((c + .5) * cw - cols * cw / 2) * (100 / S);
				const ey = ((r + .5) * cell - rows * cell / 2) * (100 / S);
				const d = Math.hypot(ex, ey) || 1e-6;
				const rx = ex / d, ry = ey / d;
				let ch = "", a = 0;
				if (inStar(ex, ey)) {
					ch = "#";
					a = 1;
				} else if (on((Math.abs(ex) + Math.abs(ey) - 32) / Math.SQRT2, Math.SQRT1_2, Math.SQRT1_2)) {
					ch = Math.sign(ex) === Math.sign(ey) ? "/" : "\\";
					a = 1;
				} else if (on((Math.abs(ex) + Math.abs(ey) - 24) / Math.SQRT2, Math.SQRT1_2, Math.SQRT1_2)) {
					ch = Math.sign(ex) === Math.sign(ey) ? "/" : "\\";
					a = .55;
				} else {
					const k = Math.round(Math.atan2(ey, ex) / (Math.PI / 18));
					const ta = k * (Math.PI / 18);
					const off = d * Math.sin(Math.atan2(ey, ex) - ta);
					const inner = 40, outer = (k % 3 + 3) % 3 === 0 ? 46 : 44;
					if (d > inner - .5 && d < outer + .5 && on(off, -Math.sin(ta), Math.cos(ta))) {
						ch = along(Math.cos(ta), Math.sin(ta));
						a = .6;
					} else if (on(d - 46, rx, ry)) {
						ch = along(-ry, rx);
						a = .75;
					} else if (on(d - 40, rx, ry)) {
						ch = along(-ry, rx);
						a = .45;
					}
				}
				if (!ch) continue;
				ctx.globalAlpha = a * bright;
				ctx.fillText(ch, ox + c * cw, oy + r * cell);
			}
		}
		ctx.globalAlpha = 1;
	}
	function wrapLines(ctx, text, width, most) {
		const words = String(text || "").replace(/\s+/g, " ").trim().split(" ");
		const lines = [];
		let line = "";
		let used = 0;
		for (const word of words) {
			const next = line ? `${line} ${word}` : word;
			if (line && ctx.measureText(next).width > width) {
				lines.push(line);
				if (lines.length === most) break;
				line = word;
			} else line = next;
			used++;
		}
		if (lines.length < most && line) {
			lines.push(line);
			line = "";
		}
		if (used < words.length || line) {
			let last = lines[lines.length - 1];
			while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
			lines[lines.length - 1] = `${last}…`;
		}
		return lines;
	}
	function quoteLines(ctx, text, width, most) {
		const parts = String(text || "").split(/\n+|\s+(?=[A-Z][A-Z .'’-]{1,24}:\s)/).map((p) => p.trim()).filter(Boolean);
		if (!parts.length) return [];
		parts[0] = `“${parts[0]}`;
		parts[parts.length - 1] = `${parts[parts.length - 1]}”`;
		const out = [];
		for (let i = 0; i < parts.length && out.length < most; i++) {
			const room = most - out.length;
			const lines = wrapLines(ctx, parts[i], width, room);
			out.push(...lines);
			if (out.length >= most && i < parts.length - 1 && !out[out.length - 1].endsWith("…")) {
				let last = out[out.length - 1];
				while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
				out[out.length - 1] = `${last}…`;
			}
		}
		return out;
	}
	function fit(ctx, text, width) {
		let t = String(text || "");
		if (ctx.measureText(t).width <= width) return t;
		while (t && ctx.measureText(`${t}…`).width > width) t = t.slice(0, -1);
		return `${t}…`;
	}
	function filmOf(name) {
		const src = new URL(`scenes/${name}`, document.querySelector("script[src$=\"holo-share.js\"]")?.src || location.href).href;
		return new Promise((resolve) => {
			const v = Object.assign(document.createElement("video"), {
				src,
				muted: true,
				loop: true,
				playsInline: true,
				preload: "auto"
			});
			v.addEventListener("loadeddata", () => resolve(v), { once: true });
			v.addEventListener("error", () => resolve(null), { once: true });
			v.load();
		});
	}
	let artLoad = null;
	const loadArt = () => artLoad ??= Promise.all([
		filmOf("trees.mp4"),
		svgImage(auroraSvg(""), 236, 170),
		svgImage(emblemSvg(200, "#ffffff"), 200, 200)
	]).then(([film, sky, mark]) => ({
		film,
		sky: film || sky,
		mark
	}));
	const facePtr = { x: 0, y: 0 }, faceBox = { fx: .8, fy: .22 };
	addEventListener("pointermove", (e) => {
		const d = document.querySelector("#hfb-dossier");
		if (!d) return;
		const r = d.getBoundingClientRect(), reach = Math.max(r.width, 420);
		facePtr.x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width * faceBox.fx) / reach));
		facePtr.y = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height * faceBox.fy) / reach));
	}, { passive: true });
	const faces = new Map();
	function faceOf() {
		const AV = window.AfterimageAvatar, PX = window.Pixel;
		const code = AV?.getStoredCode?.(), st = code && AV.decode?.(code);
		if (!st || !PX?.Renderer) return ledStill();
		if (faces.has(code)) return Promise.resolve(faces.get(code));
		const cv = document.createElement("canvas");
		cv.width = cv.height = 512;
		let R;
		try { R = new PX.Renderer(cv); } catch { return ledStill(); }
		const pal = PX.palette(st, "led"), light = PX.lightOf(st);
		let sx = 0, sy = 0, vx = 0, vy = 0, key = "";
		const face = {
			colour: st.colour,
			frame(px, py, dt = 1 / 60) {
				if (px == null) sx = sy = vx = vy = 0;
				else {
					dt = Math.min(dt, .05);
					vx += (120 * (px - sx) - 14 * vx) * dt; sx += vx * dt;
					vy += (120 * (py - sy) - 14 * vy) * dt; sy += vy * dt;
				}
				const k = sx.toFixed(2) + sy.toFixed(2);
				if (k !== key) { R.drawScene(st, { t: 0, open: 1, lookX: sx, lookY: sy }); key = k; }
				R.render({ cells: st.cells || 64, rot: [sy * .3, sx * .46, 0], pos: [0, -.04, 0], scale: [1, 1], card: .84, look: "led", pal, outline: false, parts: [],
					shadow: [0, -.585, .36, .06], light, reveal: 1, groundCode: 1, bg: [0, 0, 0], dim: [1, 1, 1], dimA: 0 }, 512, 512);
				return cv;
			}
		};
		faces.set(code, face);
		return Promise.resolve(face);
	}
	function ledStill() {
		const AV = window.AfterimageAvatar;
		if (!AV?.renderSVG) return Promise.resolve(null);
		const svg = AV.renderSVG(AV.getStoredCode(), 200);
		const n = +(svg.match(/viewBox="0 0 (\d+)/) || [])[1];
		if (!n) return Promise.resolve(null);
		return new Promise((resolve) => {
			const img = new Image();
			img.onerror = () => resolve(null);
			img.onload = () => {
				const g = document.createElement("canvas");
				g.width = g.height = n;
				const gc = g.getContext("2d", { willReadFrequently: true });
				gc.imageSmoothingEnabled = false;
				gc.drawImage(img, 0, 0, n, n);
				const px = gc.getImageData(0, 0, n, n).data;
				const u = 12, led = document.createElement("canvas");
				led.width = led.height = n * u;
				const c = led.getContext("2d");
				const dots = (lit, r) => {
					for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
						const i = (y * n + x) * 4;
						if ((px[i + 3] > 128) !== lit) continue;
						if (lit) c.fillStyle = `rgb(${px[i]},${px[i + 1]},${px[i + 2]})`;
						else c.globalAlpha = .55 * Math.max(0, 1 - Math.hypot((x + .5) / n * 2 - 1, (y + .5) / n * 2 - 1) ** 2);
						c.beginPath();
						c.arc((x + .5) * u, (y + .5) * u, r * u, 0, Math.PI * 2);
						c.fill();
					}
					c.globalAlpha = 1;
				};
				c.filter = "blur(5px)";
				c.globalCompositeOperation = "lighter";
				dots(true, .5);
				c.filter = "none";
				c.globalCompositeOperation = "source-over";
				dots(true, .4);
				resolve(led);
			};
			img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
		});
	}
	const barY = (i, trail) => 248 + (trail ? 15 : 0) + i * 22;
	function drawDossier(canvas, data, scale, { sky, mark, face }, t = 99, live = false) {
		const W = CARD_W, H = CARD_H;
		if (canvas.width !== W * scale) {
			canvas.width = W * scale;
			canvas.height = H * scale;
		}
		const typed = (text, from, rate = 70) => String(text).slice(0, Math.max(0, Math.floor((t - from) * rate)));
		const grow = (from, span) => Math.min(1, Math.max(0, (t - from) / span)) ** .5;
		const ctx = canvas.getContext("2d");
		ctx.setTransform(scale, 0, 0, scale, 0, 0);
		ctx.clearRect(0, 0, W, H);
		if ("letterSpacing" in ctx) ctx.letterSpacing = "0.6px";
		const L = 10, R = W - 10, T = 10, B = H - 10;
		const yTop = T + 26, ySplit = L + 168, yQuote = yTop + 128, rowH = data.summary ? 14 : 17, rowPx = data.summary ? 7 : 8.5;
		const rows = data.rows;
		const rowsH = rowH * rows.length;
		const yStart = data.start ? B - 53 : B;
		const yStats = data.summary ? yQuote : data.stats.length ? yStart - 37 : yStart;
		const named = data.summary && data.trail ? 15 : 0;
		const yBox = data.summary ? yQuote + 152 + named : yQuote;
		const yRows = (data.summary ? yStart : yStats) - rowsH, box = yRows - yBox;
		ctx.save();
		const day = canvas.isConnected && document.body.classList.contains("daylight");
		ctx.shadowColor = day ? "transparent" : GLOW;
		ctx.shadowBlur = 5;
		ctx.strokeStyle = ctx.fillStyle = day ? DAY_INK : INK;
		ctx.lineWidth = 1;
		const line = (x0, y0, x1, y1) => {
			ctx.beginPath();
			ctx.moveTo(x0 + .5, y0 + .5);
			ctx.lineTo(x1 + .5, y1 + .5);
			ctx.stroke();
		};
		const node = (x, y) => ctx.fillRect(x - 1, y - 1, 3, 3);
		ctx.strokeRect(L + .5, T + .5, R - L, B - T);
		for (const y of new Set([
			yTop,
			yQuote,
			yBox,
			yRows,
			yStats,
			yStart
		])) {
			line(L, y, R, y);
			node(L, y);
			node(R, y);
		}
		line(ySplit, yTop, ySplit, yQuote);
		node(ySplit, yTop);
		node(ySplit, yQuote);
		for (const [x, y] of [
			[L, T],
			[R, T],
			[L, B],
			[R, B]
		]) node(x, y);
		ctx.globalAlpha = .45;
		for (let i = 1; i < rows.length; i++) line(L + 6, yRows + i * rowH, R - 6, yRows + i * rowH);
		ctx.globalAlpha = 1;
		ctx.textBaseline = "middle";
		ctx.font = `700 12px ${MONO}`;
		const head = fit(ctx, String(data.cardName).toUpperCase(), R - L - 92);
		ctx.fillText(typed(head, 0, 30), L + 8, T + 13.5);
		if (Math.floor(t * 1.6) % 2 === 0) ctx.fillRect(L + 10 + ctx.measureText(typed(head, 0, 30)).width, T + 8, 6, 11);
		ctx.font = `700 8.5px ${MONO}`;
		ctx.textAlign = "right";
		ctx.fillText(typed(data.date.toUpperCase(), .4, 30), R - 8, T + 13.5);
		ctx.textAlign = "left";
		ctx.strokeRect(L + 6.5, yTop + 6.5, ySplit - L - 13, yQuote - yTop - 13);
		asciiPanel(ctx, sky, L + 9, yTop + 9, ySplit - L - 18, yQuote - yTop - 18, 3.6, true, live && !sky?.videoWidth ? t : 0, grow(.1, .8));
		ctx.strokeRect(ySplit + 6.5, yTop + 6.5, R - ySplit - 13, yQuote - yTop - 13);
		const glow = grow(.3, .8) * (live ? .85 + .15 * Math.sin(t * 2.2) : 1);
		if (face) {
			const bw = R - ySplit - 18, bh = yQuote - yTop - 18, sz = Math.min(bw, bh) * 1.15;
			faceBox.fx = (ySplit + 9 + bw / 2) / W;
			faceBox.fy = (yTop + 9 + bh / 2) / H;
			const fx = ySplit + 9 + (bw - sz) / 2, fy = yTop + 9 + (bh - sz) / 2, on = grow(.3, .8);
			faceBox.x = fx / W; faceBox.y = fy / H; faceBox.w = sz / W; faceBox.h = sz / H;
			if (!canvas.isConnected) {
				ctx.globalAlpha = on;
				ctx.filter = `saturate(1.6) brightness(.82)${face.colour ? ` drop-shadow(0 0 ${sz * .045}px ${face.colour}66)` : ""}`;
				ctx.drawImage(face.frame ? face.frame(null, null) : face, fx, fy, sz, sz);
				ctx.filter = "none";
				ctx.globalAlpha = 1;
			}
		}
		else emblemAscii(ctx, ySplit + 9, yTop + 9, R - ySplit - 18, yQuote - yTop - 18, 3, glow);
		ctx.textBaseline = "top";
		const wrap = !data.summary ? quoteLines : (c, text, width, most) => text.split("\n").reduce((lines, part) => lines.length < most ? [...lines, ...wrapLines(c, part, width, most - lines.length)] : lines, []);
		const least = data.summary ? 7.5 : 8.5;
		let px = data.stats.length ? least : 12, words;
		for (;; px -= .5) {
			ctx.font = `600 ${px}px ${MONO}`;
			const most = Math.floor((box - 10) / (px * 1.41));
			words = wrap(ctx, data.quote, R - L - 16, most + 1);
			if (words.length <= most) break;
			if (px > least) continue;
			words = wrap(ctx, data.quote, R - L - 16, most);
			break;
		}
		words.forEach((line, i) => ctx.fillText(typed(line, .4 + i * .7), L + 8, yBox + 7 + i * px * 1.41));
		ctx.textBaseline = "middle";
		rows.forEach(([label, value], i) => {
			const y = yRows + i * rowH + rowH / 2 + .5;
			ctx.font = `700 ${rowPx}px ${MONO}`;
			ctx.textAlign = "left";
			const lw = ctx.measureText(label.toUpperCase()).width;
			ctx.fillText(typed(label.toUpperCase(), .8 + i * .12, 40), L + 8, y);
			ctx.textAlign = "right";
			const text = String(value).toUpperCase(), room = R - L - 26 - lw;
			if (label === "From" || label === "Directions") for (let px = rowPx - .25; px >= 6 && ctx.measureText(text).width > room; px -= .25) ctx.font = `700 ${px}px ${MONO}`;
			ctx.fillText(typed(fit(ctx, text, room), 1 + i * .12, 50), R - 8, y);
		});
		ctx.textAlign = "left";
		if (data.stats.length) {
			const whole = data.summary, cell = whole ? 8 : 9;
			const gx = L + 8, gy = yStats + (whole ? 8 + named : 6), gw = whole ? R - L - 16 : 84, gh = whole ? 64 : yStart - yStats - 12;
			if (named) {
				const name = data.trail.toUpperCase();
				ctx.textBaseline = "middle";
				for (let px = 9; px >= 7; px -= .25) {
					ctx.font = `700 ${px}px ${MONO}`;
					if (ctx.measureText(name).width <= gw) break;
				}
				ctx.fillText(typed(fit(ctx, name, gw), .4, 40), gx, yStats + 12.5);
			}
			ctx.save();
			ctx.shadowBlur = 0;
			ctx.strokeStyle = day ? `${DAY_INK}1f` : FAINT;
			for (let x = gx; x <= gx + gw; x += cell) line(x, gy, x, gy + gh);
			for (let y = gy; y <= gy + gh; y += cell) line(gx, y, gx + gw, y);
			ctx.restore();
			ctx.strokeRect(gx + .5, gy + .5, gw, gh);
			if (whole) drawWaves(ctx, data.stats, data.waves, gx, gy, gw, gh, live ? t : 0, grow(1.4, .6));
			else data.stats.forEach((s, i) => {
				ctx.globalAlpha = 1 - i * .28;
				ctx.beginPath();
				for (let x = 0; x <= gw; x++) {
					const y = gy + gh / 2 + Math.sin(x / gw * Math.PI * (2 + i * 1.5) + i * 1.3 - (live ? t * (1.4 + i * .5) : 0)) * (gh / 2 - 3) * Math.max(.3, s.value / 100) * grow(1.4, .6);
					x ? ctx.lineTo(gx + x, y) : ctx.moveTo(gx + x, y);
				}
				ctx.stroke();
			});
			ctx.globalAlpha = 1;
			ctx.textBaseline = "middle";
			ctx.font = `700 ${whole ? 8 : 6.5}px ${MONO}`;
			const statLabel = Math.max(...data.stats.map((s) => ctx.measureText(String(s.label).toUpperCase()).width)) + 6;
			const statValue = Math.max(...data.stats.map((s) => ctx.measureText(s.text || String(s.value)).width)) + 14;
			data.stats.forEach((s, i) => {
				if (whole) return tallBar(ctx, s, gx, barY(i, named), gw, grow(1.5 + i * .15, .8), typed(String(s.label).toUpperCase(), 1.4 + i * .15, 30), typed(Math.round(s.value), 1.7 + i * .15, 20));
				const y = gy + (i + .5) * gh / 3 + .5;
				const lx = gx + gw + 10, sx = lx + statLabel;
				ctx.fillText(String(s.label).toUpperCase(), lx, y);
				const n = Math.floor((R - statValue - sx) / ctx.measureText("█").width);
				const full = Math.round(s.value / 100 * n * grow(1.5 + i * .15, .8));
				ctx.fillText(`${"█".repeat(full)}${"░".repeat(n - full)}`, sx, y);
				ctx.textAlign = "right";
				ctx.fillText(s.text ? typed(s.text, 1.7 + i * .15, 20) : String(Math.round(s.value * grow(1.5 + i * .15, .8))), R - 8, y);
				ctx.textAlign = "left";
			});
		}
		if (data.start) {
			ctx.font = `italic 500 7px ${MONO}`;
			wrapLines(ctx, data.start, R - L - 16, Math.floor((B - yStart - 10) / 10)).forEach((text, i) => ctx.fillText(typed(text, 1.8 + i * .5), L + 8, yStart + 12 + i * 10));
		}
		ctx.restore();
		if (canvas.isConnected) return;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		const bloom = document.createElement("canvas");
		bloom.width = canvas.width;
		bloom.height = canvas.height;
		bloom.getContext("2d").drawImage(canvas, 0, 0);
		ctx.save();
		ctx.globalCompositeOperation = "lighter";
		ctx.globalAlpha = .5;
		ctx.filter = `blur(${3 * scale}px)`;
		ctx.drawImage(bloom, 0, 0);
		ctx.restore();
		ctx.setTransform(scale, 0, 0, scale, 0, 0);
	}
	async function renderCardPng(data) {
		const cv = document.createElement("canvas");
		drawDossier(cv, data, 4, { ...(await loadArt()), face: await faceOf() });
		const out = document.createElement("canvas");
		out.width = cv.width;
		out.height = cv.height;
		const oc = out.getContext("2d");
		oc.fillStyle = "#060608";
		oc.fillRect(0, 0, out.width, out.height);
		oc.drawImage(cv, 0, 0);
		const a = document.createElement("a");
		a.download = `afterimage-${Date.now()}.png`;
		a.href = out.toDataURL("image/png");
		a.click();
	}
	let modal = null;
	let rafId = 0;
	let cleanupFns = [];
	function closeShareModal() {
		if (!modal) return;
		modal.dataset.open = "false";
		modal.setAttribute("aria-hidden", "true");
		cancelAnimationFrame(rafId);
		rafId = 0;
		cleanupFns.forEach((fn) => fn());
		cleanupFns = [];
	}
	function openHoloShare(opts = {}) {
		closeShareModal();
		const data = buildShareData(opts);
		CARD_H = (data.summary ? 410 + 14 * data.rows.length + (data.trail ? 15 : 0) : 413) + (data.start ? 53 : 0);
		if (!modal) {
			modal = document.createElement("div");
			modal.id = "ai-holo-share";
			modal.className = "hfb-backdrop";
			modal.setAttribute("aria-hidden", "true");
			document.body.appendChild(modal);
		}
		const holoGrad = `linear-gradient(125deg, ${ADV.holoPink} 0%, ${ADV.holoBlue} 18%, ${ADV.holoMint} 34%, #FFFFFF 48%, ${ADV.holoYellow} 60%, ${ADV.holoTint} 78%, ${ADV.holoPink} 100%)`;
		const glareGrad = `linear-gradient(115deg, rgba(255,255,255,0) 38%, rgba(255,255,255,0.8) 50%, rgba(255,255,255,0) 62%)`;
		const statsHtml = data.stats.map((s, i) => `
      <div class="hfb-stat-row" style="top:${258 + i * 20}px">
        <span class="hfb-stat-lab">${esc(s.label)}</span>
        <span class="hfb-stat-track"><span class="hfb-stat-fill" data-fill style="width:${s.value}%"></span></span>
        <span class="hfb-stat-val">${s.value}</span>
      </div>
    `).join("");
		const lattice = buildLatticePath(CARD_W - 12, CARD_H - 12, 12);
		modal.innerHTML = `
      <div class="hfb-stage" id="hfb-stage">
        <button type="button" class="hfb-close" id="hfb-close" aria-label="Close">×</button>
        <svg class="hfb-wire-svg" id="hfb-wire-svg" aria-hidden="true"></svg>
        <div class="hfb-swing" id="hfb-swing">
          <div class="hfb-string" id="hfb-string"></div>
          <div class="hfb-persp" id="hfb-persp">
            <div class="hfb-card" id="hfb-card">
              <canvas class="hfb-dossier" id="hfb-dossier" role="img" aria-label="${esc(`${data.trail || data.cardName}: “${data.quote}”${data.start ? `. Started with: “${data.start}”` : ""}`)}"></canvas>
              ${data.summary ? data.stats.map((s, i) => `<button type="button" class="hfb-why" style="top:${barY(i, data.trail) - 6}px" aria-label="${esc(`${s.label}, ${Math.round(s.value)} out of 100. ${s.about}`)}"><span class="hfb-tip">${esc(s.about)}</span></button>`).join("") : ""}
              <div hidden><div id="hfb-sheen"></div><div id="hfb-glare-f"></div><div id="hfb-holo"></div><div id="hfb-glare-b"></div><div id="hfb-stats"></div></div>
            </div>
          </div>
        </div>
        <div class="hfb-actions">
          <button type="button" class="hfb-act" id="hfb-copy" title="Copy share link">Copy share link</button>
          <button type="button" class="hfb-act" id="hfb-png" title="Download card">Download card</button>
        </div>
      </div>
    `;
		const dossier = modal.querySelector("#hfb-dossier");
		const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
		Promise.all([loadArt(), faceOf()]).then(([base, face]) => {
			const art = { ...base, face };
			const res = Math.min(4, (devicePixelRatio || 1) * (layout.scale || 1));
			const born = performance.now();
			let lastDraw = 0, lastFace = born;
			art.film?.play().catch(() => {});
			const led = face && document.createElement("canvas");
			if (led) {
				led.className = "hfb-led";
				led.setAttribute("aria-hidden", "true");
				Object.assign(led.style, { position: "absolute", pointerEvents: "none", filter: `saturate(1.6) brightness(.82) drop-shadow(0 0 7px ${face.colour ? face.colour + "66" : "transparent"})`, opacity: "0", transition: "opacity .8s ease .3s" });
				dossier.after(led);
			}
			const play = (now) => {
				if (modal.dataset.open !== "true" || !dossier.isConnected) {
					art.film?.pause();
					return;
				}
				if (now - lastDraw > 70) {
					lastDraw = now;
					drawDossier(dossier, data, res, art, calm ? 99 : (now - born) / 1e3, !calm);
				}
				if (led && faceBox.w) {
					Object.assign(led.style, { left: faceBox.x * 100 + "%", top: faceBox.y * 100 + "%", width: faceBox.w * 100 + "%", height: faceBox.h * 100 + "%", opacity: "1" });
					const px = Math.round(led.clientWidth * Math.min(2, devicePixelRatio || 1));
					if (px && led.width !== px) led.width = led.height = px;
					const lc = led.getContext("2d");
					lc.clearRect(0, 0, led.width, led.height);
					lc.drawImage(face.frame ? face.frame(calm ? null : facePtr.x, calm ? null : facePtr.y, (now - lastFace) / 1e3) : face, 0, 0, led.width, led.height);
					lastFace = now;
				}
				if (!calm) requestAnimationFrame(play);
			};
			requestAnimationFrame(play);
		});
		modal.dataset.open = "true";
		modal.setAttribute("aria-hidden", "false");
		const stage = modal.querySelector("#hfb-stage");
		const wireSvg = modal.querySelector("#hfb-wire-svg");
		const swingEl = modal.querySelector("#hfb-swing");
		modal.querySelector("#hfb-card").style.height = `${CARD_H}px`;
		const stringEl = modal.querySelector("#hfb-string");
		const perspEl = modal.querySelector("#hfb-persp");
		const cardEl = modal.querySelector("#hfb-card");
		const sheenEl = modal.querySelector("#hfb-sheen");
		const glareF = modal.querySelector("#hfb-glare-f");
		const holoEl = modal.querySelector("#hfb-holo");
		const glareB = modal.querySelector("#hfb-glare-b");
		const statsEl = modal.querySelector("#hfb-stats");
		const closeBtn = modal.querySelector("#hfb-close");
		const copyBtn = modal.querySelector("#hfb-copy");
		const pngBtn = modal.querySelector("#hfb-png");
		let layout = {
			cx: 0,
			beadY: 0,
			cardOffset: 54,
			left: 0,
			top: 0,
			w: CARD_W,
			h: CARD_H
		};
		function updateLayout() {
			const w = stage.clientWidth || window.innerWidth;
			const h = stage.clientHeight || window.innerHeight;
			const cx = w / 2;
			const lineY = Math.max(54, Math.min(110, h * .14));
			const sag = ADV.lineSag;
			const beadY = lineY + sag;
			const lineHalf = w * ADV.lineWidth / 200;
			const x0 = cx - lineHalf;
			const x1 = cx + lineHalf;
			const scale = Math.min(1.7, Math.max(.72, Math.min((h - 150) / CARD_H, w * .9 / CARD_W)));
			const cardOffset = Math.max(24, (h - 110 - CARD_H * scale) / 2) - beadY;
			layout = {
				cx,
				beadY,
				cardOffset,
				scale,
				left: cx - CARD_W * scale / 2,
				top: beadY + cardOffset,
				w: CARD_W * scale,
				h: CARD_H * scale
			};
			wireSvg.setAttribute("viewBox", `0 0 ${w} ${h}`);
			wireSvg.innerHTML = "";
			swingEl.style.left = `${cx}px`;
			swingEl.style.top = `${beadY}px`;
			stringEl.style.height = `${cardOffset + 24}px`;
			perspEl.style.setProperty("--scale", scale);
			perspEl.style.top = `${cardOffset}px`;
			perspEl.style.transform = `translateX(-50%) scale(${scale})`;
		}
		updateLayout();
		const st = {
			flip: 0,
			flipV: 0,
			flipT: 0,
			sw: ADV.restAngle,
			swV: 0,
			tx: 0,
			txV: 0,
			ty: 0,
			tyV: 0,
			over: 0,
			autoT: 0,
			idleT: 0,
			wasAuto: false,
			wasOver: false,
			front: true,
			last: -1
		};
		const ptr = {
			x: -9999,
			y: -9999,
			vx: 0,
			inside: false,
			down: false,
			lastMove: -1e9
		};
		const inCard = (x, y, pad = 0) => x >= layout.left - pad && x <= layout.left + layout.w + pad && y >= layout.top - pad && y <= layout.top + layout.h + pad;
		const showingBack = () => Math.round(st.flipT / 180) % 2 !== 0;
		function replayStats() {
			statsEl.querySelectorAll("[data-fill]").forEach((f, i) => {
				f.style.transition = "none";
				f.style.transform = "scaleX(0)";
				void f.offsetWidth;
				f.style.transition = `transform 900ms cubic-bezier(0.2, 0.8, 0.2, 1) ${120 + i * 90}ms`;
				f.style.transform = "scaleX(1)";
			});
		}
		setTimeout(replayStats, 60);
		const moveTip = (e) => {
			const why = e.target.closest?.(".hfb-why");
			if (!why) return;
			const tip = why.firstElementChild, r = why.getBoundingClientRect(), half = tip.offsetWidth * layout.scale / 2 + 8;
			const x = Math.max(half, Math.min(innerWidth - half, e.clientX));
			tip.style.left = `${(x - r.left) / layout.scale}px`;
			tip.style.bottom = `${(r.bottom - e.clientY + 12) / layout.scale}px`;
		};
		const onMove = (e) => {
			moveTip(e);
			const r = stage.getBoundingClientRect();
			const nx = e.clientX - r.left;
			const ny = e.clientY - r.top;
			ptr.vx = nx - ptr.x;
			ptr.x = nx;
			ptr.y = ny;
			ptr.inside = true;
			ptr.lastMove = performance.now();
		};
		const onDown = (e) => {
			moveTip(e);
			if (e.target.closest("button")) return;
			onMove(e);
			ptr.down = true;
			if (!inCard(ptr.x, ptr.y)) {
				closeShareModal();
			}
		};
		const onUp = () => {
			ptr.down = false;
		};
		const onLeave = () => {
			ptr.inside = false;
			ptr.down = false;
		};
		const onKey = (e) => {
			if (e.key === "Escape") closeShareModal();
		};
		stage.addEventListener("pointermove", onMove);
		stage.addEventListener("pointerdown", onDown);
		stage.addEventListener("pointerleave", onLeave);
		window.addEventListener("pointerup", onUp);
		window.addEventListener("resize", updateLayout);
		window.addEventListener("keydown", onKey);
		closeBtn.addEventListener("click", closeShareModal);
		pngBtn.addEventListener("click", () => renderCardPng(data));
		copyBtn.addEventListener("click", async () => {
			try {
				await navigator.clipboard.writeText(data.shareText);
				copyBtn.textContent = copyBtn.title = "Copied ✓";
				copyBtn.classList.add("done");
				setTimeout(() => {
					copyBtn.textContent = copyBtn.title = "Copy share link";
					copyBtn.classList.remove("done");
				}, 1800);
			} catch {
				copyBtn.textContent = copyBtn.title = "Copy failed";
				setTimeout(() => {
					copyBtn.textContent = copyBtn.title = "Copy share link";
				}, 1800);
			}
		});
		cleanupFns.push(() => {
			stage.removeEventListener("pointermove", onMove);
			stage.removeEventListener("pointerdown", onDown);
			stage.removeEventListener("pointerleave", onLeave);
			window.removeEventListener("pointerup", onUp);
			window.removeEventListener("resize", updateLayout);
			window.removeEventListener("keydown", onKey);
		});
		function tick(now) {
			rafId = requestAnimationFrame(tick);
			let dt = st.last < 0 ? 0 : (now - st.last) / 1e3;
			st.last = now;
			dt = Math.min(Math.max(dt, 0), 1 / 20);
			const hov = ADV.hover / 50;
			const ccx = layout.left + layout.w / 2;
			const ccy = layout.top + layout.h / 2;
			st.idleT += dt;
			const overCard = ptr.inside && inCard(ptr.x, ptr.y, layout.w * .05);
			const userActive = ptr.inside && (now - ptr.lastMove < 2500 || overCard || ptr.down);
			const auto = !userActive && ADV.autoPlay;
			let overT = 0, u = 0, v = 0;
			if (auto) {
				if (!st.wasAuto) st.autoT = 0;
				const hold = ADV.holdMs / 1e3;
				const e1 = 1.4;
				const e2 = e1 + .7 + hold;
				const T = Math.max(ADV.cycleMs / 1e3, e2 + 1.4);
				let prev = st.autoT;
				st.autoT += dt;
				if (st.autoT >= T) {
					st.autoT -= T;
					prev -= T;
				}
				const cross = (tm) => prev < tm && st.autoT >= tm;
				if (cross(e1) && !showingBack()) {
					st.swV += ADV.swingKick;
					st.flipT += 180;
				}
				if (cross(e2) && showingBack()) {
					st.swV -= ADV.swingKick;
					st.flipT -= 180;
				}
				const s0 = e1 + .45, s1 = e2 - .05;
				if (st.autoT > s0 && st.autoT < s1) {
					const f = (st.autoT - s0) / (s1 - s0);
					overT = Math.sin(Math.PI * f);
					u = -.7 + 1.4 * f;
					v = -.3 + .4 * Math.sin(Math.PI * f);
				}
			} else if (userActive && overCard) {
				overT = 1;
				u = Math.max(-1, Math.min(1, (ptr.x - ccx) / (layout.w / 2)));
				v = Math.max(-1, Math.min(1, (ptr.y - ccy) / (layout.h / 2)));
				if (!st.wasOver) {
					const sign = ptr.vx !== 0 ? Math.sign(ptr.vx) : Math.sign(u) || 1;
					st.swV += ADV.swingKick * .4 * hov * sign;
				}
			}
			st.wasAuto = auto;
			st.wasOver = overT > .5;
			overT *= Math.min(1, hov);
			const idle = ADV.idleSway / 10;
			const t = st.idleT;
			const swayT = ADV.restAngle + idle * (.65 * Math.sin(t * TAU / 3.3) + .35 * Math.sin(t * TAU / 5.1 + 1.3));
			const yawI = idle * 1.6 * Math.sin(t * TAU / 4.3 + .7);
			const pitchI = idle * .5 * Math.sin(t * TAU / 3.7 + 2.1);
			const tyT = yawI + u * ADV.tiltMax * hov * overT;
			const txT = pitchI - v * ADV.tiltMax * hov * overT;
			const wrap = Math.round(st.flipT / 360) * 360;
			if (wrap !== 0) {
				st.flipT -= wrap;
				st.flip -= wrap;
			}
			const n = Math.max(1, Math.ceil(dt / (1 / 240)));
			const h = dt / n;
			for (let i = 0; i < n; i++) {
				st.flipV += (-ADV.flipStiffness * (st.flip - st.flipT) - ADV.flipDamping * st.flipV) * h;
				st.flip += st.flipV * h;
				st.swV += (-ADV.swingStiffness * (st.sw - swayT) - ADV.swingDamping / 10 * st.swV) * h;
				st.sw += st.swV * h;
				st.txV += (-ADV.tiltStiffness * (st.tx - txT) - ADV.tiltDamping * st.txV) * h;
				st.tx += st.txV * h;
				st.tyV += (-ADV.tiltStiffness * (st.ty - tyT) - ADV.tiltDamping * st.tyV) * h;
				st.ty += st.tyV * h;
			}
			st.over += (overT - st.over) * (1 - Math.exp(-dt * 8));
			const front = Math.cos((st.flip + st.ty) * Math.PI / 180) > 0;
			if (front && !st.front) replayStats();
			st.front = front;
			swingEl.style.transform = "none";
			cardEl.style.transform = "none";
			const nu = st.ty / ADV.tiltMax;
			const nv = st.tx / ADV.tiltMax;
			const fs = Math.sin(st.flip * Math.PI / 180);
			const drift = 10 * Math.sin(t * .9) + 6 * Math.sin(t * .53 + 1.1);
			const pos = Math.max(0, Math.min(100, 50 + nu * 35 + fs * 30 + drift));
			const posY = Math.max(0, Math.min(100, 50 - nv * 25 + drift * .5));
			const gpos = Math.max(0, Math.min(100, 50 + nu * 45 + fs * 40));
			sheenEl.style.opacity = String(st.over * ADV.sheenOpacity / 100);
			sheenEl.style.backgroundPosition = `${pos}% ${posY}%`;
			glareF.style.opacity = String(st.over * ADV.glare / 100);
			glareF.style.backgroundPosition = `${gpos}% ${posY}%`;
			holoEl.style.backgroundPosition = `${pos}% ${posY}%`;
			glareB.style.opacity = String((.35 + .65 * st.over) * ADV.glare / 100);
			glareB.style.backgroundPosition = `${100 - gpos}% ${posY}%`;
		}
		rafId = requestAnimationFrame(tick);
	}
	window.__AI_OPEN_SHARE = openHoloShare;
})();
