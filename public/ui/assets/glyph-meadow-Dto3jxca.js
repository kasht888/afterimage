var e=[],t=e=>({current:e}),n=(t,n)=>{e.push(t)},r=1200,i=800,a=r/i,o=.72,s=42,c=600,l=.6,u=8,d=4,f=6.5,p=3.2,m=160,h=26,g=6.5,ee=60,te=6e4,ne=340,_=13,v=52,y=22,re=42e5,b={grass:`#4FC28A`,tips:`#F2D27A`,flowers:`#F07BB4`,fireflies:`#D9FF6E`,sky:`#8FB4FF`},ie={blades:5,height:5,flowers:4,fireflies:5},ae=11,oe=100,se={glow:5,shimmer:4,stars:5},ce={x:0,y:0,angle:0,tilt:0},le={animate:!0,delay:.2,duration:3},ue={brush:!0,reach:5,tap:!0},de=5,fe={elevation:4,lens:40,windAngle:70,gusts:5,glyphAspect:.66,seed:7,maxDpr:2},x=(e,t,n)=>e<t?t:e>n?n:e,S=(e,t)=>typeof e==`number`&&isFinite(e)?e:t,C=new Map;function pe(e,t=[1,1,1]){if(!e)return t;let n=C.get(e);if(n)return n;let r=t,i=e.trim();if(i[0]===`#`){let e=i.slice(1);(e.length===3||e.length===4)&&(e=e.split(``).map(e=>e+e).join(``));let t=parseInt(e.slice(0,6),16);e.length>=6&&!isNaN(t)&&(r=[(t>>16&255)/255,(t>>8&255)/255,(t&255)/255])}else{let e=i.match(/rgba?\(([^)]+)\)/i);if(e){let t=e[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);t.length>=3&&t.slice(0,3).every(e=>!isNaN(e))&&(r=[t[0]/255,t[1]/255,t[2]/255])}}return C.set(e,r),r}function w(e){let t=e>>>0;return()=>{t=t+0x6d2b79f5>>>0;let e=t;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}}function me(e,t,n){e.width=t*y,e.height=n;let r=e.getContext(`2d`);if(!r)return;r.fillStyle=`#000`,r.fillRect(0,0,e.width,n),r.strokeStyle=`#fff`,r.fillStyle=`#fff`;let i=Math.max(1.2,t*.24);r.lineWidth=i,r.shadowColor=`rgba(255,255,255,0.5)`,r.shadowBlur=Math.max(1,t*.18),r.lineCap=`butt`;for(let e=1;e<y;e++){let a=e*t,o=e=>a+e*t,s=e=>e*n,c=(e,t,n,i)=>{r.beginPath(),r.moveTo(o(e),s(t)),r.lineTo(o(n),s(i)),r.stroke()},l=(e,t,n)=>{r.beginPath(),r.arc(o(e),s(t),n,0,Math.PI*2),r.stroke()},u=(e,t,n)=>{r.beginPath(),r.arc(o(e),s(t),n,0,Math.PI*2),r.fill()};switch(r.save(),r.beginPath(),r.rect(a,0,t,n),r.clip(),e){case 1:r.fillRect(Math.round(o(.5)-i/2),Math.round(s(.56)-i/2),i,i);break;case 2:c(.3,.55,.7,.55);break;case 3:c(.5,.1,.5,.9);break;case 4:c(.15,.9,.85,.1);break;case 5:c(.04,.52,.96,.52);break;case 6:c(.15,.1,.85,.9);break;case 7:c(.33,.1,.33,.9),c(.67,.1,.67,.9);break;case 8:c(.02,.86,.5,.14),c(.5,.86,.98,.14);break;case 9:c(.08,.4,.92,.4),c(.08,.64,.92,.64);break;case 10:c(.02,.14,.5,.86),c(.5,.14,.98,.86);break;case 11:r.beginPath(),r.moveTo(o(.1),s(.56)),r.lineTo(o(.28),s(.5)),r.lineTo(o(.46),s(.84)),r.lineTo(o(.72),s(.16)),r.lineTo(o(.94),s(.16)),r.stroke();break;case 12:c(.5,.2,.5,.9),r.beginPath(),r.moveTo(o(.16),s(.22)),r.quadraticCurveTo(o(.18),s(.62),o(.5),s(.62)),r.quadraticCurveTo(o(.82),s(.62),o(.84),s(.22)),r.stroke();break;case 13:r.beginPath(),r.moveTo(o(.5),s(.24)),r.lineTo(o(.88),s(.8)),r.lineTo(o(.12),s(.8)),r.closePath(),r.stroke();break;case 14:c(.2,.32,.8,.8),c(.8,.32,.2,.8);break;case 15:l(.29,.6,Math.max(1,t*.19)),l(.71,.6,Math.max(1,t*.19));break;case 16:for(let e=0;e<5;e++){let n=e/5*Math.PI*2-Math.PI/2;u(.5+Math.cos(n)*.26,.55+Math.sin(n)*.2,Math.max(.8,t*.13))}break;case 17:l(.5,.55,Math.max(1.2,t*.36)),u(.5,.55,Math.max(.8,t*.17));break;case 18:u(.5,.55,Math.max(1,t*.27));break;case 19:l(.5,.55,Math.max(1.2,t*.4)),l(.5,.55,Math.max(.8,t*.18));break;case 20:c(.5,.18,.5,.9),c(.18,.36,.82,.72),c(.82,.36,.18,.72);break;case 21:c(.5,.26,.5,.84),c(.2,.55,.8,.55)}r.restore()}}var T=`
uniform vec3 uEye;
uniform vec2 uPitch;  // cos, sin
uniform vec2 uF;
uniform vec2 uRoll;
uniform float uAspect;
uniform vec2 uOff;
uniform vec2 uGridS;
uniform vec2 uGridO;
uniform vec2 uDepth;
uniform vec2 uCells;
uniform float uTime;
uniform vec2 uWindDir;
uniform float uWindAmt;
uniform float uGustAmt;
uniform vec4 uTrail[${u}];
uniform vec4 uRing[${d}];
uniform float uReach;

// World → clip: pitch the view down, perspective, roll about the frame centre
// in square pixels, the Placement offsets, then the mapping onto the glyph
// grid (which hangs from the top of the frame and may run past its edges).
vec4 proj(vec3 w) {
    vec3 p = w - uEye;
    vec3 v = vec3(p.x, uPitch.x * p.y - uPitch.y * p.z, uPitch.y * p.y + uPitch.x * p.z);
    float cw = -v.z;
    vec2 xy = vec2(v.x * uF.x, v.y * uF.y);
    xy.x *= uAspect;
    xy = vec2(uRoll.x * xy.x - uRoll.y * xy.y, uRoll.y * xy.x + uRoll.x * xy.y);
    xy.x /= uAspect;
    xy += uOff * cw;
    xy = xy * uGridS + uGridO * cw;
    return vec4(xy, uDepth.x * cw + uDepth.y, cw);
}
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
// Gust field: two octaves of noise blowing downwind, stretched across it.
float gust(vec2 xz) {
    vec2 a = vec2(uWindDir.y, -uWindDir.x);
    vec2 q = vec2(dot(xz, uWindDir) * 0.16, dot(xz, a) * 0.07) - vec2(uTime * 0.55, 0.0);
    float n = vnoise(q) * 0.65 + vnoise(q * 2.3 + 7.1) * 0.35;
    return smoothstep(0.25, 0.85, n);
}
// Horizontal push on a blade rooted at xz (lean, in blade lengths) and the
// extra light that wind and touch put on it.
vec3 forces(vec2 xz) {
    float g = gust(xz);
    vec2 push = uWindDir * uWindAmt * (0.06 + g * uGustAmt * 0.9);
    float light = g * g * min(uWindAmt * 2.0, 1.0);
    for (int i = 0; i < ${u}; i++) {
        vec4 T = uTrail[i];
        if (T.z == 0.0) continue;
        vec2 d = xz - T.xy;
        float k = T.z * exp(-dot(d, d) / (uReach * uReach));
        push += d * inversesqrt(dot(d, d) + 1e-3) * k * 1.6;
        light += abs(k) * 1.5;
    }
    for (int i = 0; i < ${d}; i++) {
        vec4 R = uRing[i];
        if (R.w <= 0.0) continue;
        vec2 d = xz - R.xy;
        float r = length(d);
        float b = (r - R.z) / 1.2;
        float band = exp(-b * b);
        push += d / max(r, 1e-3) * band * R.w * 1.6;
        light += band * R.w * 2.0;
    }
    return vec3(push, light);
}
float logDepth(float w) { return clamp(log2(max(w, 1.0)) / 9.5, 0.0, 1.0); }
`,E=`
uniform float uHeightK;
uniform float uEnt;
float growOf(float start) {
    if (uEnt >= 1e3) return 1.0;
    float t = clamp((uEnt - start) / 0.9, 0.0, 1.0) - 1.0;
    return 1.0 + t * t * (2.2 * t + 1.2);
}
// A blade bends from its root; the tip falls as it leans so its length holds.
vec3 bladeAt(float t, vec2 base, float H, vec2 lean) {
    float L2 = dot(lean, lean);
    vec2 off = lean * H * pow(t, 1.7);
    float y = H * t * inversesqrt(1.0 + 0.55 * L2 * t);
    return vec3(base.x + off.x, y, base.y + off.y);
}
vec2 leanOf(vec3 F, vec4 iA, vec4 iB) {
    float a = iA.w * 6.2832;
    vec2 lean = F.xy + vec2(cos(a), sin(a)) * iB.w;
    float l = length(lean);
    return l > 1.5 ? lean * (1.5 / l) : lean;
}
`,D=`#version 300 es
precision highp float;
layout(location = 0) in vec2 aV;   // side (−1, 1), t (0 root → 1 tip)
layout(location = 1) in vec4 iA;   // x, z, height, seed
layout(location = 2) in vec4 iB;   // width, colour jitter, grow start, natural lean
${T}
${E}
uniform vec3 uGrass;
uniform vec3 uTips;
out vec3 vCol;
out vec2 vG;
out float vD;
void main() {
    vec2 base = iA.xy;
    float H = iA.z * uHeightK * growOf(iB.z);
    vec3 F = forces(base);
    vec2 lean = leanOf(F, iA, iB);
    float t = aV.y;
    vec3 c0 = bladeAt(t, base, H, lean);
    vec3 c1 = bladeAt(min(t + 0.1, 1.0), base, H, lean);
    vec3 c2 = bladeAt(max(t - 0.1, 0.0), base, H, lean);
    vec3 toC = uEye - c0;
    vec3 side = normalize(vec3(-toC.z, 0.0, toC.x));
    float w = iB.x * pow(1.0 - t, 0.7);
    vec4 c = proj(c0 + side * aV.x * w * 0.5);
    vec4 pa = proj(c1);
    vec4 pb = proj(c2);
    vec2 d = (pa.xy / pa.w - pb.xy / pb.w) * uCells;
    float an = atan(d.y, d.x + 1e-9);
    vG = vec2(cos(2.0 * an), sin(2.0 * an));
    // Dark at the root, the field colour up the blade, warm light on the tips;
    // gusts and touch brighten it, distance fades it into the dusk.
    vec3 col = mix(uGrass * 0.22, uGrass, smoothstep(0.0, 0.75, t));
    col = mix(col, uTips, smoothstep(0.6, 1.0, t) * (0.25 + 0.6 * clamp(F.z, 0.0, 1.0)));
    // Most blades sit in shade; a few catch the light, and gusts light whole bands.
    col *= (0.16 + 1.1 * F.z) * (0.2 + 1.25 * iB.y * iB.y);
    // Fade into the dusk with distance, and darken the grass right under the lens.
    float fade = (0.15 + 0.85 * exp(-c.w / 16.0)) * (0.45 + 0.55 * smoothstep(0.4, 2.2, c.w));
    vCol = col * fade;
    vD = logDepth(c.w);
    gl_Position = c;
}`,he=`#version 300 es
precision highp float;
uniform float uGain;
uniform float uPart;
in vec3 vCol;
in vec2 vG;
in float vD;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
void main() {
    o0 = vec4(min(vCol * uGain, vec3(1.0)), 1.0);
    o1 = vec4(vG * 0.5 + 0.5, vD, uPart / 8.0);
}`,ge=`#version 300 es
precision highp float;
${T}
out vec3 vW;
const vec2 Q[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));
void main() {
    vec2 q = Q[gl_VertexID] * 0.5 + 0.5;
    vW = vec3(mix(-${c}.0, ${c}.0, q.x), 0.0, mix(0.5, -${c}.0, q.y));
    gl_Position = proj(vW);
}`,_e=`#version 300 es
precision highp float;
${T}
uniform vec3 uGrass;
uniform vec3 uTips;
uniform float uGain;
in vec3 vW;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
void main() {
    vec3 F = forces(vW.xz);
    float w = length(vW - uEye);
    vec3 col = uGrass * (0.07 + 0.16 * F.z) + uTips * 0.05 * F.z;
    // The far field fades out before the horizon, where the dusk band takes over.
    col *= exp(-w / 70.0) * (0.75 + 0.5 * vnoise(vW.xz * 1.7));
    if (max(col.r, max(col.g, col.b)) < 0.014) discard;
    o0 = vec4(min(col * uGain, vec3(1.0)), 1.0);
    // Grain runs up the screen: distant grass reads as upright strokes (part 0 = ground, never silhouette-edged).
    o1 = vec4(0.0, 0.5, logDepth(w), 0.0);
}`,ve=`#version 300 es
precision highp float;
layout(location = 1) in vec4 iA;
layout(location = 2) in vec4 iB;
${T}
${E}
uniform vec3 uFlower;
uniform float uMinPx;
out vec3 vCol;
out vec2 vQ;
out float vD;
const vec2 Q[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));
void main() {
    vec2 q = Q[gl_VertexID];
    vec2 base = iA.xy;
    float g = growOf(iB.z + 0.25);
    float H = iA.z * uHeightK * growOf(iB.z);
    vec3 F = forces(base);
    vec3 tip = bladeAt(1.0, base, H, leanOf(F, iA, iB));
    vec4 c = proj(tip);
    // Radius in clip units (world size, or a floor of a few scene pixels),
    // made round in pixels on the glyph grid.
    float rs = clamp(0.024 * g * uF.y * uGridS.y, uMinPx * c.w, uMinPx * 2.4 * c.w) * step(0.05, g);
    c.xy += q * vec2(rs / uAspect * uGridS.x / uGridS.y, rs);
    vQ = q;
    float fade = 0.25 + 0.75 * exp(-c.w / 20.0);
    vCol = uFlower * (0.7 + 0.6 * iB.y) * (0.75 + 0.5 * F.z) * fade;
    vD = logDepth(c.w) - 0.01;
    gl_Position = c;
}`,ye=`#version 300 es
precision highp float;
uniform float uGain;
uniform float uPart;
in vec3 vCol;
in vec2 vQ;
in float vD;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
void main() {
    float r = length(vQ);
    if (r > 1.0) discard;
    o0 = vec4(min(vCol * (1.15 - 0.5 * r) * uGain, vec3(1.0)), 1.0);
    o1 = vec4(0.5, 0.5, vD, uPart / 8.0);
}`,be=`#version 300 es
precision highp float;
layout(location = 1) in vec4 iS;   // seeds: x, y, z, alpha
${T}
uniform int uKind;
uniform vec3 uCol;
uniform float uMinPx;
uniform float uTanH;
uniform float uFlyAlpha;
uniform vec3 uMoon;
out vec3 vCol;
out vec2 vQ;
out float vD;
const vec2 Q[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));
void main() {
    vec2 q = Q[gl_VertexID];
    vec3 p;
    float size;
    float b = 1.0;
    if (uKind == 0) {
        float s = float(gl_InstanceID);
        float h1 = h21(vec2(s, 1.7)), h2 = h21(vec2(s, 9.1)), h3 = h21(vec2(s, 4.3));
        float z = 2.6 + h2 * h2 * 13.0;
        p = vec3((h1 - 0.5) * 2.0 * z * uTanH * 0.9, 0.12 + h3 * h3 * 0.75, -z);
        float t = uTime * (0.35 + 0.3 * h3) + h1 * 40.0;
        p += vec3(sin(t * 1.3) * 0.5 + sin(t * 0.47) * 0.3, sin(t * 0.9 + 1.0) * 0.18, cos(t * 1.1) * 0.4);
        // Fireflies drift away from the brush.
        for (int i = 0; i < ${u}; i++) {
            vec4 T = uTrail[i];
            if (T.z == 0.0) continue;
            vec2 d = p.xz - T.xy;
            p.xz += d * inversesqrt(dot(d, d) + 1e-3) * abs(T.z) * 0.7 * exp(-dot(d, d) / (uReach * uReach * 1.6));
        }
        b = smoothstep(0.15, 0.9, 0.5 + 0.5 * sin(uTime * (1.1 + h2) * 1.6 + h3 * 30.0)) * uFlyAlpha;
        size = 0.016;
    } else if (uKind == 1) {
        p = iS.xyz;
        b = iS.w;
        size = 0.022;
    } else {
        p = uMoon;
        size = ${_}.0;
    }
    vec4 c = proj(p);
    float rs = max(size * uF.y * uGridS.y, uMinPx * c.w);
    c.xy += q * vec2(rs / uAspect * uGridS.x / uGridS.y, rs);
    vQ = q;
    vCol = uCol * b;
    vD = logDepth(c.w) - 0.02;
    if (b <= 0.002) c = vec4(2.0, 2.0, 2.0, 1.0);
    gl_Position = c;
}`,xe=`#version 300 es
precision highp float;
uniform float uGain;
uniform float uTime;
in vec3 vCol;
in vec2 vQ;
in float vD;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
void main() {
    float r = length(vQ);
    if (r > 1.0) discard;
    // Limb darkening and maria, so the disc reads as a glyph moon, not a dot.
    float limb = sqrt(1.0 - r * r);
    float maria = smoothstep(0.45, 0.75, vnoise(vQ * 2.6 + 3.0)) * 0.45 + smoothstep(0.6, 0.85, vnoise(vQ * 6.0)) * 0.2;
    float l = (0.35 + 0.65 * limb) * (1.0 - maria);
    o0 = vec4(min(vCol * l * 1.25 * uGain, vec3(1.0)), 1.0);
    o1 = vec4(0.5, 0.5, 1.0, 3.0 / 8.0);
}`,Se=`#version 300 es
void main() {
    vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`,Ce=`#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uS0;
uniform sampler2D uS1;
uniform sampler2D uHalo;
uniform ivec2 uGrid;
uniform float uTime;
uniform float uShim;
uniform float uStars;
uniform vec2 uHzP;      // a point on the horizon, in square screen units
uniform vec2 uHzN;      // the horizon's upward normal (follows Angle)
uniform vec2 uCellNdc;  // cell size in NDC
uniform float uAspect;
uniform float uRowsPerNdc;
uniform float uSkyIn;
uniform vec3 uSky;
uniform vec3 uTips;
uniform float uGain;
out vec4 o;
const float PI = 3.14159265;
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
int lineG(float a, bool dbl) {
    a = mod(a, PI);
    int k = int(floor(a / (PI * 0.25) + 0.5)) % 4;
    if (dbl) return k == 0 ? 9 : k == 1 ? 8 : k == 2 ? 7 : 10;
    return k == 0 ? 5 : k == 1 ? 4 : k == 2 ? 3 : 6;
}
void main() {
    ivec2 c = ivec2(gl_FragCoord.xy);
    ivec2 b = c * 2;
    ivec2 hi = uGrid * 2 - 1;
    float cv[16];
    for (int j = 0; j < 4; j++)
        for (int i = 0; i < 4; i++)
            cv[j * 4 + i] = texelFetch(uS0, clamp(b + ivec2(i - 1, j - 1), ivec2(0), hi), 0).a;
    float gx = 0.0, gy = 0.0;
    for (int k = 0; k < 4; k++) {
        float w = (k == 1 || k == 2) ? 2.0 : 1.0;
        gx += w * (cv[k * 4 + 2] + cv[k * 4 + 3] - cv[k * 4] - cv[k * 4 + 1]);
        gy += w * (cv[8 + k] + cv[12 + k] - cv[k] - cv[4 + k]);
    }
    float inner = (cv[5] + cv[6] + cv[9] + cv[10]) * 0.25;
    vec3 col = vec3(0.0);
    vec2 gr = vec2(0.0);
    float dmin = 1.0, dmax = 0.0, part = 0.0, ws = 0.0;
    vec3 top = vec3(0.0);
    for (int k = 0; k < 4; k++) {
        ivec2 p = b + ivec2(k & 1, k >> 1);
        vec4 a = texelFetch(uS0, p, 0);
        vec4 s = texelFetch(uS1, p, 0);
        if (a.a > 0.5) {
            float pt = floor(s.w * 8.0 + 0.5);
            col += a.rgb;
            gr += s.xy * 2.0 - 1.0;
            dmin = min(dmin, s.z);
            dmax = max(dmax, s.z);
            if (pt > part) { part = pt; top = a.rgb; }
            ws += 1.0;
        }
    }
    vec2 cf = vec2(c);
    float seed = h12(cf * 1.7 + 3.1);
    float tick = floor(uTime * uShim + seed * 13.0);
    float hs = h12(cf + tick * vec2(17.31, 9.13));
    float h2 = h12(cf * 1.31 + tick * vec2(5.17, 13.7) + 41.0);
    int g = 0;
    vec3 tint = vec3(0.0);
    if (ws < 0.5 || inner < 0.12) {
        // Sky: twinkling stars, a dusk band of dashes over the horizon, and
        // drifting dust in the glow around the moon and fireflies.
        // Height above the horizon in cell rows, measured across the rolled line.
        vec2 sp = vec2((cf.x + 0.5) * uCellNdc.x - 1.0, 1.0 - (float(uGrid.y) - cf.y - 0.5) * uCellNdc.y);
        sp.x *= uAspect;
        float up = dot(sp - uHzP, uHzN) * uRowsPerNdc;
        vec3 halo = texelFetch(uHalo, c, 0).rgb;
        float hl = max(halo.r, max(halo.g, halo.b));
        float band = exp(-max(up, 0.0) / 3.2) * step(-0.5, up);
        float hb = h12(cf * 0.91 + floor(uTime * 0.4 + seed * 5.0) * 3.7);
        if (band > 0.08 && hb < band * 0.55) {
            g = hb < band * 0.18 ? 5 : 2;
            tint = mix(uSky, uTips, 0.55) * (0.1 + 0.32 * band) * uSkyIn;
        } else if (up > 1.5) {
            float hst = h12(cf * 0.37 + 11.0);
            float pr = uStars * 0.007 * smoothstep(1.5, 9.0, up);
            if (hst < pr) {
                float tw = 0.45 + 0.55 * sin(uTime * (0.8 + seed * 2.0) + seed * 40.0);
                g = hst < pr * 0.1 ? 21 : (hst < pr * 0.16 ? 14 : 1);
                tint = uSky * (0.25 + 0.5 * tw) * (g == 1 ? 0.8 : 1.2) * uSkyIn;
            } else if (hl > 0.015) {
                float col0 = h12(vec2(cf.x, 7.0));
                vec2 q = vec2(cf.x, cf.y - floor(uTime * (1.2 + col0 * 1.4) + col0 * 9.0));
                float hq = h12(q * 1.13 + 0.5);
                if (hq < 0.05 * smoothstep(0.015, 0.2, hl)) {
                    g = hq < 0.008 ? 17 : 1;
                    tint = halo / max(hl, 1e-4) * (0.45 + 0.4 * h12(q + 9.0));
                }
            }
        }
        o = vec4(tint, float(g) / 255.0);
        return;
    }
    col /= ws * uGain;
    gr /= ws;
    float ga = 0.5 * atan(gr.y, gr.x + 1e-9);
    float mx = max(col.r, max(col.g, col.b));
    float L = 0.6 * mx + 0.4 * dot(col, vec3(0.3, 0.5, 0.2));
    vec3 hue = col / max(mx, 1e-3);
    float glen = length(vec2(gx, gy)) / 12.0;
    bool sil = inner < 0.9 && glen > 0.22;
    bool dedge = (dmax - dmin) > 0.07;
    float br = L;
    if (part > 4.5) {
        // seed
        hue = top / max(max(top.r, max(top.g, top.b)), 1e-3);
        g = h2 < 0.75 ? 20 : 14;
        br = L * 1.4 + 0.25;
    } else if (part > 3.5) {
        // firefly
        hue = top / max(max(top.r, max(top.g, top.b)), 1e-3);
        g = L > 0.35 ? 18 : 17;
        br = L * 1.6 + 0.3;
    } else if (part > 2.5) {
        // moon: a dense ramp, edged with rings
        float r = L * 1.35 + (hs - 0.5) * 0.25;
        if (sil) g = h2 < 0.5 ? 19 : 15;
        else if (r < 0.2) g = h2 < 0.5 ? 1 : 2;
        else if (r < 0.38) g = h2 < 0.5 ? 9 : 15;
        else if (r < 0.6) g = h2 < 0.5 ? 15 : 17;
        else g = h2 < 0.6 ? 18 : 17;
    } else if (part > 1.5) {
        // flower heads
        hue = top / max(max(top.r, max(top.g, top.b)), 1e-3);
        float r = L * 1.3 + (hs - 0.5) * 0.3;
        g = r < 0.3 ? 15 : (h2 < 0.45 ? 16 : (h2 < 0.75 ? 17 : 19));
        br = L * 1.1 + 0.08;
    } else if (sil && part > 0.5 && L > 0.03) {
        // A blade against the sky: stroke along the edge (never the flat ground horizon).
        g = lineG(atan(gy, gx) + PI * 0.5, inner > 0.6);
        br = L * 0.95 + 0.06;
    } else {
        // Grass: strokes along each blade's lean; denser where it is lit.
        float r = L * 1.35 + (hs - 0.5) * 0.4;
        if (r < 0.07) g = h2 < 0.3 ? 1 : 0;
        else if (r < 0.16) g = h2 < 0.45 ? 1 : lineG(ga, false);
        else if (r < 0.42) g = h2 < 0.06 ? 12 : lineG(ga, false);
        else if (r < 0.7) g = h2 < 0.08 ? 11 : lineG(ga, dedge || h2 < 0.5);
        else g = h2 < 0.15 ? 12 : lineG(ga, true);
    }
    // Neighbouring glyphs differ in brightness, so a lit field sparkles.
    br *= 0.55 + 0.9 * h12(cf * 2.11 + tick * 0.53 + 17.0);
    tint = mix(hue, vec3(1.0), smoothstep(0.85, 1.6, br) * 0.3) * (0.12 + 0.62 * br);
    o = vec4(tint, float(g) / 255.0);
}`,we=`#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uOut;
uniform vec2 uStep;
out vec4 o;
void main() {
    vec2 uv = gl_FragCoord.xy / uOut;
    vec3 s = texture(uSrc, uv).rgb * 0.2042;
    s += (texture(uSrc, uv + uStep).rgb + texture(uSrc, uv - uStep).rgb) * 0.1802;
    s += (texture(uSrc, uv + uStep * 2.0).rgb + texture(uSrc, uv - uStep * 2.0).rgb) * 0.1238;
    s += (texture(uSrc, uv + uStep * 3.0).rgb + texture(uSrc, uv - uStep * 3.0).rgb) * 0.0663;
    s += (texture(uSrc, uv + uStep * 4.0).rgb + texture(uSrc, uv - uStep * 4.0).rgb) * 0.0276;
    o = vec4(s, 1.0);
}`,Te=`#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uCellTex;
uniform sampler2D uAtlas;
uniform sampler2D uG1;
uniform sampler2D uG2;
uniform ivec2 uGrid;
uniform ivec2 uCell;
uniform vec2 uRes;
uniform vec2 uGridPx;
uniform float uGlowA;
uniform float uGlowB;
uniform int uSplit;
out vec4 o;
void main() {
    vec2 dp = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    ivec2 ct = ivec2(dp) / uCell;
    ivec2 cc = ivec2(ct.x, uGrid.y - 1 - ct.y);
    vec4 B = texelFetch(uCellTex, cc, 0);
    int gi = int(B.a * 255.0 + 0.5);
    ivec2 lp = ivec2(dp) - ct * uCell;
    vec3 ink = vec3(0.0);
    if (gi > 0) {
        int x0 = gi * uCell.x;
        // A one-pixel colour split across each glyph, as through a cheap lens.
        ink.r = texelFetch(uAtlas, ivec2(x0 + clamp(lp.x - uSplit, 0, uCell.x - 1), lp.y), 0).r;
        ink.g = texelFetch(uAtlas, ivec2(x0 + lp.x, lp.y), 0).r;
        ink.b = texelFetch(uAtlas, ivec2(x0 + clamp(lp.x + uSplit, 0, uCell.x - 1), lp.y), 0).r;
    }
    vec2 tuv = vec2(dp.x, uGridPx.y - dp.y) / uGridPx;
    vec3 glow = texture(uG1, tuv).rgb * uGlowA + texture(uG2, tuv).rgb * uGlowB;
    float gy = dot(glow, vec3(0.3, 0.5, 0.2));
    glow = max(mix(vec3(gy), glow, 1.5), 0.0);
    // Stroke centres run hot toward white; the halo keeps the cell's colour.
    float lum = max(B.r, max(B.g, B.b));
    float core = ink.g * ink.g * ink.g;
    vec3 col = B.rgb * ink * 1.15 + vec3(lum) * core * 0.45 + glow;
    col = 1.0 - exp(-col * 1.15);
    float a = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0);
    o = vec4(col, a);
}`;function O(u,{colors:_,background:y=`#000000`,field:C,glyphSize:T=5,scale:E=50,look:O,placement:k,entrance:A,interaction:j,wind:M=5,moon:N,advanced:Ee,style:De}){let Oe=t(null),ke=t(null),P={colors:{...b,..._},field:{...ie,...C},glyphSize:S(T,ae),scale:S(E,oe),look:{...se,...O},placement:{...ce,...k},entrance:{...le,...A},interaction:{...ue,...j},wind:S(M,de),moon:{x:.62,up:v,...N},advanced:{...fe,...Ee}},F=t(P);F.current=P;let Ae=t(()=>{});n(()=>{Ae.current()}),n(()=>{let e=Oe.current,t=ke.current;if(!e||!t)return;let n=null,r=!1,u=null,_=null,v=null,y=null,b=null,ie=null,oe=null,se=null,ce=null,le=null,ue=null,de=null,fe=null,C=null,T=null,E=[],O=null,k=[],A=null,j=null,M=null,N=null,Ee=null,De=null,P=null,je=``,Me=document.createElement(`canvas`),Ne=!1,Pe=0,Fe=(e,t,n)=>{let r=e.createShader(t);if(e.shaderSource(r,n),e.compileShader(r),!e.getShaderParameter(r,e.COMPILE_STATUS))throw Error(e.getShaderInfoLog(r)||`shader`);return r},I=(e,t,n)=>{let r=e.createProgram();if(e.attachShader(r,Fe(e,e.VERTEX_SHADER,t)),e.attachShader(r,Fe(e,e.FRAGMENT_SHADER,n)),e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS))throw Error(e.getProgramInfoLog(r)||`link`);let i={},a=e.getProgramParameter(r,e.ACTIVE_UNIFORMS);for(let t=0;t<a;t++){let n=e.getActiveUniform(r,t);n&&(i[n.name.replace(/\[0\]$/,``)]=e.getUniformLocation(r,n.name))}return{p:r,u:i}},Ie=(e,t,r,i)=>{let a=n,o=a.createTexture();a.bindTexture(a.TEXTURE_2D,o);let s=r?a.LINEAR:a.NEAREST;return a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MIN_FILTER,s),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MAG_FILTER,s),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_S,a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_T,a.CLAMP_TO_EDGE),i?a.texImage2D(a.TEXTURE_2D,0,a.RGBA16F,e,t,0,a.RGBA,a.HALF_FLOAT,null):a.texImage2D(a.TEXTURE_2D,0,a.RGBA8,e,t,0,a.RGBA,a.UNSIGNED_BYTE,null),o},Le=(e,t,r,i)=>{let a=n,o=Ie(e,t,r,i),s=a.createFramebuffer();return a.bindFramebuffer(a.FRAMEBUFFER,s),a.framebufferTexture2D(a.FRAMEBUFFER,a.COLOR_ATTACHMENT0,a.TEXTURE_2D,o,0),a.clearColor(0,0,0,0),a.clear(a.COLOR_BUFFER_BIT),{tex:o,fbo:s,w:e,h:t}},Re=e=>{e&&n&&(n.deleteTexture(e.tex),n.deleteFramebuffer(e.fbo))},ze=()=>{if(n=t.getContext(`webgl2`,{antialias:!1,alpha:!0,premultipliedAlpha:!0,depth:!1,stencil:!1,powerPreference:`low-power`,preserveDrawingBuffer:!1}),!n)return!1;let e=n;try{r=!!e.getExtension(`EXT_color_buffer_float`),u=I(e,D,he),_=I(e,ge,_e),v=I(e,ve,ye),y=I(e,be,ye),b=I(e,be,xe),ie=I(e,Se,Ce),oe=I(e,Se,we),se=I(e,Se,Te)}catch(e){return console.warn(`GlyphMeadow:`,e),n=null,!1}E.length=0;let i=[];for(let e=0;e<6;e++){let t=e/6,n=(e+1)/6;i.push(-1,t,1,t,-1,n,1,t,1,n,-1,n)}Pe=i.length/2;let a=(t,n)=>{e.bindVertexArray(t),e.bindBuffer(e.ARRAY_BUFFER,n),e.enableVertexAttribArray(1),e.vertexAttribPointer(1,4,e.FLOAT,!1,32,0),e.vertexAttribDivisor(1,1),e.enableVertexAttribArray(2),e.vertexAttribPointer(2,4,e.FLOAT,!1,32,16),e.vertexAttribDivisor(2,1)};ce=e.createVertexArray(),e.bindVertexArray(ce);let o=e.createBuffer();return E.push(o),e.bindBuffer(e.ARRAY_BUFFER,o),e.bufferData(e.ARRAY_BUFFER,new Float32Array(i),e.STATIC_DRAW),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0),fe=e.createBuffer(),E.push(fe),a(ce,fe),le=e.createVertexArray(),C=e.createBuffer(),E.push(C),a(le,C),ue=e.createVertexArray(),e.bindVertexArray(ue),T=e.createBuffer(),E.push(T),e.bindBuffer(e.ARRAY_BUFFER,T),e.bufferData(e.ARRAY_BUFFER,Y.byteLength,e.DYNAMIC_DRAW),e.enableVertexAttribArray(1),e.vertexAttribPointer(1,4,e.FLOAT,!1,16,0),e.vertexAttribDivisor(1,1),de=e.createVertexArray(),e.bindVertexArray(null),Ke=``,je=``,P=null,O=null,k=[],A=null,j=M=N=Ee=De=null,Ge=!0,!0},L=1,Be=1,Ve=1,He=1,Ue=!1,We=-1e9,Ge=!0,R=1,z=1,B=1,V=6,H=9,U=1,W=1,Ke=``,qe=``,Je=0,Ye=0,G=0,Xe=0,Ze=-1,Qe=!1,$e=!document.hidden,et=!1,tt=0,nt=0,rt=!1,it=!1,at=.5,ot=.5,st={left:0,top:0,width:1,height:1},ct=!0,lt=0,ut=0,dt=0,ft=-1,K=new Float32Array(32),q=[],pt=0,mt=0,ht=0,gt=1e9,_t=1e9,vt=-1e9,yt=new Float32Array(16),J=[],Y=new Float32Array(640),X=new Float32Array(480),bt=new Float32Array(m).fill(-1e9),xt=0,St=0,Ct=1,wt=1,Tt=1,Et=0,Dt=1,Ot=0,kt=0,At=0,jt=a,Mt=1,Nt=1,Z={x:0,z:0},Q=0,Pt=!1,Ft=!1,It=!1,Lt=0,Rt=0,zt=0,Bt=new Float32Array(15),Vt=new Float32Array(15),Ht=0,Ut=0,Wt=new Float32Array(9),Gt=new Float32Array(9),Kt=0,qt=0,Jt=0,Yt=0,Xt=!0,Zt=(e,t,n)=>{t.set(e);let r=t.subarray(0,n);return r.sort(),r[n>>1]},Qt=()=>{let e=n;if(!e)return;let o=F.current,s=Math.min(x(S(o.advanced.maxDpr,2),.5,2),window.devicePixelRatio||1);B=Math.max(.5,s*Ve*He),L*Be*B*B>re&&(B=Math.sqrt(re/Math.max(1,L*Be))),R=Math.max(1,Math.round(L*B)),z=Math.max(1,Math.round(Be*B)),t.width!==R&&(t.width=R),t.height!==z&&(t.height=z);let c=Math.min(Be,L/a)/i,l=x(S(o.glyphSize,ae),4,40);H=Math.max(4,Math.round(l*c*B)),V=Math.max(3,Math.round(l*x(S(o.advanced.glyphAspect,.66),.4,1.2)*c*B)),U=Math.ceil(R/V),W=Math.ceil(z/H),O&&e.deleteFramebuffer(O);for(let t of k)e.deleteTexture(t);A&&e.deleteRenderbuffer(A);let u=U*2,d=W*2;k=[Ie(u,d,!1,!1),Ie(u,d,!1,!1)],A=e.createRenderbuffer(),e.bindRenderbuffer(e.RENDERBUFFER,A),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,u,d),O=e.createFramebuffer(),e.bindFramebuffer(e.FRAMEBUFFER,O),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,k[0],0),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT1,e.TEXTURE_2D,k[1],0),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,A),Re(j),Re(M),Re(N),Re(Ee),Re(De),j=Le(U,W,!1,!1),M=Le(U,W,!0,r),N=Le(U,W,!0,r);let f=Math.max(1,Math.ceil(U/2)),p=Math.max(1,Math.ceil(W/2));if(Ee=Le(f,p,!0,r),De=Le(f,p,!0,r),r&&e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE){r=!1,Qt();return}e.bindFramebuffer(e.FRAMEBUFFER,null);let m=`${V}x${H}`;m!==je&&(je=m,me(Me,V,H),P||=Ie(1,1,!1,!1),e.bindTexture(e.TEXTURE_2D,P),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,e.RGBA,e.UNSIGNED_BYTE,Me)),Ge=!1},$t=()=>{let e=F.current,t=e.advanced,n=e.placement;jt=L/Be;let r=x(S(t.lens,40),15,80)*Math.PI/180,i=1/Math.tan(r/2)*Math.min(1,jt/a)*(x(S(e.scale,100),50,100)/100);Ct=i/jt,wt=i,Mt=1/Ct,Nt=1/wt;let o=x(S(t.elevation,4)+S(n.tilt,0),-10,60)*Math.PI/180;Tt=Math.cos(o),Et=Math.sin(o);let s=S(n.angle,0)*Math.PI/180;return Dt=Math.cos(s),Ot=Math.sin(s),kt=2*S(n.x,0)/100,At=-2*S(n.y,0)/100,o},en=(e,t,n)=>{let r=F.current,i=Math.min(o*.75,.24*(.25+.15*x(S(r.field.height,5),0,10))),a=2*e-1-kt,c=1-2*t-At;a*=jt;let l=Dt*a+Ot*c,u=-Ot*a+Dt*c,d=l/jt/Ct,f=u/wt,p=Tt*f-Et,m=-Et*f-Tt;if(p>-.02)return!1;let h=(i-o)/p;return h>s*1.5?!1:(n.x=d*h,n.z=m*h,!0)},tn=e=>{let t=F.current,r=t.field,i=t.placement,a=e+Math.atan(Nt*1.25),c=Math.max(.3,Math.min(1.3,.55*o/Math.tan(Math.min(1.45,a)))),l=(Math.abs(S(i.angle,0))>.5?Math.hypot(Mt,Nt):Mt)*(1.18+Math.abs(S(i.x,0))/25),u=.075-.0058*x(S(r.blades,5),0,10),d=x(S(r.flowers,4),0,10)/10*.12*Math.min(1,(u/.046)**2),f=Math.round(S(t.advanced.seed,7)),p=Math.max(.2,S(t.entrance.duration,3)),m=[c.toFixed(2),l.toFixed(2),u.toFixed(4),d.toFixed(3),f,p.toFixed(2)].join(`|`);if(m===Ke)return;Ke=m;let h=w(f*7919+13),g=[],ee=[],ne=Math.log(s/c);for(let e=c;e<s&&g.length/8<te;e*=1+u){let t=e*l+.6,n=u*e,r=Math.ceil(2*t/n);for(let i=0;i<r;i++){let r=-t+(i+h())*n,a=e*(1+u*(h()-.5)),o=.32+.42*h()*h()+.1*h(),s=h(),l=.016+.0026*a,f=h(),m=Math.log(a/c)/ne*p*.6+h()*p*.15,te=.12+.36*h();g.push(r,-a,o,s,l,f,m,te),h()<d&&a<14&&ee.push(r,-a,o*1.08,s,l,f,m,te)}}Je=g.length/8,Ye=ee.length/8;let _=n;_&&(_.bindBuffer(_.ARRAY_BUFFER,fe),_.bufferData(_.ARRAY_BUFFER,new Float32Array(g),_.STATIC_DRAW),_.bindBuffer(_.ARRAY_BUFFER,C),_.bufferData(_.ARRAY_BUFFER,new Float32Array(ee.length?ee:[0,0,0,0,0,0,0,0]),_.STATIC_DRAW))},nn=new ResizeObserver(t=>{let n=t[0];if(!n)return;L=Math.max(1,n.contentRect.width),Be=Math.max(1,n.contentRect.height);let r=e.getBoundingClientRect();Ve=x(r.width/L,1,2),st={left:r.left,top:r.top,width:r.width,height:r.height},Ge=!0,$()});nn.observe(e);let rn=new IntersectionObserver(e=>{Qe=e[0]?.isIntersecting??!1,Qe&&Ze<0&&(Ze=G),Qe&&$()},{threshold:.01});rn.observe(e);let an=()=>{$e=!document.hidden,$e&&$()};document.addEventListener(`visibilitychange`,an);let on=()=>{ct=!0};window.addEventListener(`scroll`,on,!0);let sn=window.matchMedia(`(prefers-reduced-motion: reduce)`);et=sn.matches;let cn=()=>{et=sn.matches,$()};sn.addEventListener?.(`change`,cn);let ln=e=>{tt=e.clientX,nt=e.clientY,rt=!0,it=!0,$()},un=e=>{tt=lt=e.clientX,nt=ut=e.clientY,dt=G,ft=e.pointerId,rt=!0,it=!0,$()},dn=e=>{e.pointerId===ft&&G-dt<.5&&Math.hypot(e.clientX-lt,e.clientY-ut)<10&&pn(e.clientX,e.clientY),ft=-1,e.pointerType!==`mouse`&&(rt=!1),$()},fn=()=>{rt=!1,$()};e.addEventListener(`pointermove`,ln),e.addEventListener(`pointerdown`,un),e.addEventListener(`pointerup`,dn),e.addEventListener(`pointerleave`,fn),e.addEventListener(`pointercancel`,fn);let pn=(t,n)=>{let r=F.current;if(!r.interaction.tap||et)return;let i=e.getBoundingClientRect(),a=(t-i.left)/(i.width||1),o=(n-i.top)/(i.height||1),s={x:0,z:0};if(!en(a,o,s))return;J.length>=d&&J.shift(),J.push({x:s.x,z:s.z,t0:G});let c=w(Math.floor(G*1e3)+17),l=S(r.advanced.windAngle,70)*Math.PI/180;for(let e=0;e<h;e++){let e=xt;xt=(xt+1)%m;let t=c()*Math.PI*2,n=Math.sqrt(c())*1.1;Y[e*4]=s.x+Math.cos(t)*n,Y[e*4+1]=.35+c()*.35,Y[e*4+2]=s.z+Math.sin(t)*n,Y[e*4+3]=0,X[e*3]=Math.cos(t)*.5+Math.sin(l)*.4,X[e*3+1]=.7+c()*1.1,X[e*3+2]=Math.sin(t)*.5-Math.cos(l)*.4,bt[e]=G+c()*.25}$()},mn=e=>{Ft=!0,It=!1,Q=0;let t=Lt?e-Lt:0;Lt=e,t>0&&t<100&&(Bt[Ut]=t,Ut=(Ut+1)%Bt.length,Ht=Math.min(Ht+1,Bt.length));let n=Ht>=5?Zt(Bt,Vt,Ht):16.7,r=Math.max(1,Math.floor(16.7/n+.1));if(zt++,zt%r!==0&&!Xt){Ft=!1,Q=requestAnimationFrame(mn);return}let i=Rt?e-Rt:16.7;Rt&&i<200&&(Wt[qt]=i/(r*n),qt=(qt+1)%Wt.length,Kt=Math.min(Kt+1,Wt.length)),Rt=e;let a=x(i/1e3,0,.05),o=_n(a);L>1&&Be>1&&Cn(),Xt=!1,hn(a),Ft=!1,o||It?Q=requestAnimationFrame(mn):(Pt=!1,Lt=0,Rt=0)},hn=e=>{if(Kt<Wt.length)return;let t=Zt(Wt,Gt,Kt);t>1.35?(Jt++,Yt=0,Jt>20&&He>.6&&(G-We<3&&(Ue=!0),He=Math.max(.6,He-.1),Jt=0,Kt=0,Ge=!0)):(Jt=0,t<1.1&&(Yt+=e),Yt>4&&He<1&&!Ue&&(He=Math.min(1,He+.1),We=G,Yt=0,Kt=0,Ge=!0))},$=()=>{Xt=!0,Ft?It=!0:Pt||Ne||!n||Qe&&$e&&(Pt=!0,Q=requestAnimationFrame(mn))};Ae.current=$;let gn=()=>{let e=F.current;return!e.entrance.animate||et?1e4:Ze<0?-1:G-Ze-Math.max(0,S(e.entrance.delay,0))},_n=t=>{let n=F.current;G+=t;let r=!1,i=et?0:x(n.wind,0,10)/5;if(i>0&&(Xe+=t*i,r=!0),gn()<Math.max(.2,S(n.entrance.duration,3))+1.5&&(r=!0),it||ct){let t=e.getBoundingClientRect();st={left:t.left,top:t.top,width:t.width,height:t.height},ct=!1,at=(tt-st.left)/(st.width||1),ot=(nt-st.top)/(st.height||1),it=!1}let a=n.interaction.brush&&!et&&rt&&en(at,ot,Z),o=+!!a,s=1-Math.exp(-t/.1);if(pt+=(o-pt)*s,a){mt=Z.x,ht=Z.z;let e=Math.hypot(Z.x-gt,Z.z-_t);(e>.35||e>.08&&G-vt>.06)&&(q.length>=7&&q.shift(),q.push({x:Z.x,z:Z.z,t0:G}),gt=Z.x,_t=Z.z,vt=G)}Math.abs(o-pt)>.001?r=!0:pt=o,K.fill(0),K[0]=mt,K[1]=ht,K[2]=pt;for(let e=q.length-1;e>=0;e--)G-q[e].t0>2.4&&q.splice(e,1);for(let e=0;e<q.length;e++){let t=G-q[e].t0;K[(e+1)*4]=q[e].x,K[(e+1)*4+1]=q[e].z,K[(e+1)*4+2]=Math.exp(-t/.45)*Math.cos(t*5.2)*.85,r=!0}yt.fill(0);for(let e=J.length-1;e>=0;e--)G-J[e].t0>p&&J.splice(e,1);for(let e=0;e<J.length;e++){let t=G-J[e].t0;yt[e*4]=J[e].x,yt[e*4+1]=J[e].z,yt[e*4+2]=t*f,yt[e*4+3]=Math.exp(-t/1.1)*Math.min(1,t*8),r=!0}St=0;let c=S(n.advanced.windAngle,70)*Math.PI/180,l=Math.sin(c)*(.15+.12*i),u=-Math.cos(c)*(.15+.12*i);for(let e=0;e<m;e++){let n=G-bt[e];if(n>g||n<-1){Y[e*4+3]=0;continue}if(St++,n<0)continue;let r=e*4,i=e*3;X[i]+=(l-X[i])*t*.6,X[i+1]+=(.22-X[i+1])*t*.8,X[i+2]+=(u-X[i+2])*t*.6;let a=Math.sin(G*2.1+e*1.7)*.25;Y[r]+=(X[i]+a)*t,Y[r+1]+=X[i+1]*t,Y[r+2]+=(X[i+2]+Math.cos(G*1.7+e)*.15)*t,Y[r+3]=Math.min(1,n*3)*Math.min(1,(g-n)/1.5)}return St&&(r=!0),r||Xt},vn=[36064,36065],yn=[36064],bn=new Float32Array(4),xn=(e,t)=>{let n=F.current;e.uniform3f(t.uEye,0,o,0),e.uniform2f(t.uPitch,Tt,Et),e.uniform2f(t.uF,Ct,wt),e.uniform2f(t.uRoll,Dt,Ot),e.uniform1f(t.uAspect,jt),e.uniform2f(t.uOff,kt,At);let r=U*V,i=W*H;e.uniform2f(t.uGridS,R/r,z/i),e.uniform2f(t.uGridO,R/r-1,1-z/i);let a=c*1.5;e.uniform2f(t.uDepth,900.05/899.95,-2*a*.05/899.95),e.uniform2f(t.uCells,U,W),e.uniform1f(t.uTime,Xe);let s=S(n.advanced.windAngle,70)*Math.PI/180;e.uniform2f(t.uWindDir,Math.sin(s),-Math.cos(s)),e.uniform1f(t.uWindAmt,et?0:x(n.wind,0,10)/10),e.uniform1f(t.uGustAmt,x(S(n.advanced.gusts,5),0,10)/5),e.uniform4fv(t.uTrail,K),e.uniform4fv(t.uRing,yt),e.uniform1f(t.uReach,.35+.17*x(S(n.interaction.reach,5),0,10)),e.uniform1f(t.uGain,l)},Sn=(e,t,r,i,a)=>{let o=n;o.bindFramebuffer(o.FRAMEBUFFER,r.fbo),o.viewport(0,0,r.w,r.h),o.bindTexture(o.TEXTURE_2D,t.tex),o.uniform2f(e.uOut,r.w,r.h),o.uniform2f(e.uStep,i,a),o.drawArrays(o.TRIANGLES,0,3)},Cn=()=>{let e=n;if(!e||Ne)return;let t=F.current,r=`${t.glyphSize}|${t.advanced.glyphAspect}|${t.advanced.maxDpr}`;r!==qe&&(qe=r,Ge=!0),Ge&&Qt();let i=$t();if(tn(i),!u||!_||!v||!y||!b||!ie||!oe||!se||!O||!j||!M||!N||!Ee||!De||!P)return;let a=F.current,s=a.colors,c=gn(),d=pe(s.grass),f=pe(s.tips),p=c>=1e4?1:x((c-.2)/1.2,0,1),h=1.6/Math.max(1,W);e.bindFramebuffer(e.FRAMEBUFFER,O),e.drawBuffers(vn),e.viewport(0,0,U*2,W*2),e.clearBufferfv(e.COLOR,0,bn),e.clearBufferfv(e.COLOR,1,bn),e.clearDepth(1),e.clear(e.DEPTH_BUFFER_BIT),e.enable(e.DEPTH_TEST),e.depthFunc(e.LEQUAL),e.disable(e.BLEND),e.disable(e.CULL_FACE),e.useProgram(b.p),xn(e,b.u),e.uniform1i(b.u.uKind,2);let g=pe(s.sky),te=.55+.45*p;e.uniform3f(b.u.uCol,(.55+.45*g[0])*te*p,(.55+.45*g[1])*te*p,(.55+.45*g[2])*te*p),e.uniform1f(b.u.uMinPx,0),e.uniform3f(b.u.uMoon,a.moon.x*ne,o+Math.tan(a.moon.up*Math.PI/180)*ne,-340),e.bindVertexArray(de),p>0&&e.drawArrays(e.TRIANGLES,0,6),e.useProgram(_.p),xn(e,_.u),e.uniform3fv(_.u.uGrass,d),e.uniform3fv(_.u.uTips,f),e.drawArrays(e.TRIANGLES,0,6);let re=.25+.15*x(S(a.field.height,5),0,10),ae=c>=1e4?1e3:c;e.useProgram(u.p),xn(e,u.u),e.uniform3fv(u.u.uGrass,d),e.uniform3fv(u.u.uTips,f),e.uniform1f(u.u.uHeightK,re),e.uniform1f(u.u.uEnt,ae),e.uniform1f(u.u.uPart,1),e.bindVertexArray(ce),Je&&e.drawArraysInstanced(e.TRIANGLES,0,Pe,Je),Ye&&a.field.flowers>0&&(e.useProgram(v.p),xn(e,v.u),e.uniform3fv(v.u.uFlower,pe(s.flowers)),e.uniform1f(v.u.uHeightK,re),e.uniform1f(v.u.uEnt,ae),e.uniform1f(v.u.uMinPx,h),e.uniform1f(v.u.uPart,2),e.bindVertexArray(le),e.drawArraysInstanced(e.TRIANGLES,0,6,Ye)),e.useProgram(y.p),xn(e,y.u),e.uniform1f(y.u.uMinPx,h*1.2),e.uniform1f(y.u.uTanH,Mt);let fe=Math.round(x(S(a.field.fireflies,5),0,10)/10*ee);fe>0&&(e.uniform1i(y.u.uKind,0),e.uniform3fv(y.u.uCol,pe(s.fireflies)),e.uniform1f(y.u.uFlyAlpha,x((c-1)/1.5,0,1)),e.uniform1f(y.u.uPart,4),e.bindVertexArray(de),e.drawArraysInstanced(e.TRIANGLES,0,6,fe)),St&&(e.uniform1i(y.u.uKind,1),e.uniform3f(y.u.uCol,.85+.15*g[0],.85+.15*g[1],.85+.15*g[2]),e.uniform1f(y.u.uPart,5),e.bindVertexArray(ue),e.bindBuffer(e.ARRAY_BUFFER,T),e.bufferSubData(e.ARRAY_BUFFER,0,Y),e.drawArraysInstanced(e.TRIANGLES,0,6,m)),e.disable(e.DEPTH_TEST),e.bindVertexArray(de);let C=Et/Tt*wt;e.bindFramebuffer(e.FRAMEBUFFER,j.fbo),e.drawBuffers(yn),e.viewport(0,0,U,W),e.useProgram(ie.p);let w=ie.u;e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,k[0]),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,k[1]),e.activeTexture(e.TEXTURE2),e.bindTexture(e.TEXTURE_2D,N.tex),e.uniform1i(w.uS0,0),e.uniform1i(w.uS1,1),e.uniform1i(w.uHalo,2),e.uniform2i(w.uGrid,U,W),e.uniform1f(w.uTime,Xe);let me=c<1e4&&c<Math.max(.2,S(a.entrance.duration,3))+.8;e.uniform1f(w.uShim,x(S(a.look.shimmer,4),0,10)/10*3.2+(me?6:0)),e.uniform1f(w.uStars,x(S(a.look.stars,5),0,10)),e.uniform2f(w.uHzP,-Ot*C+kt*jt,Dt*C+At),e.uniform2f(w.uHzN,-Ot,Dt),e.uniform2f(w.uCellNdc,2*V/R,2*H/z),e.uniform1f(w.uAspect,jt),e.uniform1f(w.uRowsPerNdc,z/(2*H)),e.uniform1f(w.uSkyIn,p),e.uniform3fv(w.uSky,g),e.uniform3fv(w.uTips,f),e.uniform1f(w.uGain,l),e.drawArrays(e.TRIANGLES,0,3),e.useProgram(oe.p);let E=oe.u;e.activeTexture(e.TEXTURE0),e.uniform1i(E.uSrc,0),e.bindTexture(e.TEXTURE_2D,j.tex),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),Sn(E,j,M,.9/U,0),Sn(E,M,N,0,.9/W),Sn(E,N,Ee,2.2/U,0),Sn(E,Ee,De,0,2.2/W),e.bindTexture(e.TEXTURE_2D,j.tex),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,R,z),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT),e.useProgram(se.p);let D=se.u;e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,j.tex),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,P),e.activeTexture(e.TEXTURE2),e.bindTexture(e.TEXTURE_2D,N.tex),e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,De.tex),e.uniform1i(D.uCellTex,0),e.uniform1i(D.uAtlas,1),e.uniform1i(D.uG1,2),e.uniform1i(D.uG2,3),e.uniform2i(D.uGrid,U,W),e.uniform2i(D.uCell,V,H),e.uniform2f(D.uRes,R,z),e.uniform2f(D.uGridPx,U*V,W*H);let he=x(S(a.look.glow,5),0,10)/5;e.uniform1f(D.uGlowA,.36*he),e.uniform1f(D.uGlowB,.2*he),e.uniform1i(D.uSplit,Math.max(1,Math.round(B*.7))),e.drawArrays(e.TRIANGLES,0,3),e.bindVertexArray(null),e.activeTexture(e.TEXTURE0)},wn=e=>{e.preventDefault(),Ne=!0,Pt=!1,Q&&cancelAnimationFrame(Q),Q=0},Tn=()=>{Ne=!1,ze()&&$()};return t.addEventListener(`webglcontextlost`,wn),t.addEventListener(`webglcontextrestored`,Tn),ze()&&$(),()=>{Pt=!1,Q&&cancelAnimationFrame(Q),nn.disconnect(),rn.disconnect(),document.removeEventListener(`visibilitychange`,an),window.removeEventListener(`scroll`,on,!0),sn.removeEventListener?.(`change`,cn),e.removeEventListener(`pointermove`,ln),e.removeEventListener(`pointerdown`,un),e.removeEventListener(`pointerup`,dn),e.removeEventListener(`pointerleave`,fn),e.removeEventListener(`pointercancel`,fn),t.removeEventListener(`webglcontextlost`,wn),t.removeEventListener(`webglcontextrestored`,Tn),Ae.current=()=>{};let r=n;if(r){for(let e of E)r.deleteBuffer(e);for(let e of[ce,le,ue,de])r.deleteVertexArray(e);for(let e of[u,_,v,y,b,ie,oe,se])e&&r.deleteProgram(e.p);O&&r.deleteFramebuffer(O);for(let e of k)r.deleteTexture(e);A&&r.deleteRenderbuffer(A);for(let e of[j,M,N,Ee,De])Re(e);P&&r.deleteTexture(P)}}},[]);let je=P.interaction.brush||P.interaction.tap,Me=document.createElement(`div`);Object.assign(Me.style,{position:`relative`,width:`100%`,height:`100%`,aspectRatio:`${r} / ${i}`,overflow:`hidden`,background:y,touchAction:je?`pan-y`:`auto`,userSelect:`none`,webkitUserSelect:`none`,...De});let Ne=document.createElement(`canvas`);Object.assign(Ne.style,{position:`absolute`,inset:`0`,width:`100%`,height:`100%`,display:`block`}),Me.append(Ne),u.append(Me),Oe.current=Me,ke.current=Ne;let Pe=e;e=[];let Fe=Pe.map(e=>e()).filter(e=>typeof e==`function`);return Object.assign(()=>{for(let e of Fe)e();Me.remove()},{settings:P})}var k={glyphSize:8,interaction:{brush:!0,reach:7,tap:!0}};function A(e,t={}){return O(e,{...k,...t})}export{A as default};