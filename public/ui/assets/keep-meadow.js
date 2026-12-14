"use client";let e=[];const t=e=>({current:e}),n=(t,n)=>{e.push(t)},r=1200,i=r/800,a=.72,o=.6,s=6.5,c=42e5,l={grass:`#4FC28A`,tips:`#F2D27A`,flowers:`#F07BB4`,fireflies:`#D9FF6E`,sky:`#8FB4FF`},u={blades:5,height:5,flowers:4,fireflies:5},d={glow:5,shimmer:4,stars:5},f={x:0,y:0,angle:0,tilt:0},p={animate:!0,delay:.2,duration:3},m={brush:!0,reach:5,tap:!0},h={elevation:4,lens:40,windAngle:70,gusts:5,glyphAspect:.66,seed:7,maxDpr:2},g=(e,t,n)=>e<t?t:e>n?n:e,_=(e,t)=>typeof e==`number`&&isFinite(e)?e:t,v=/* @__PURE__ */ new Map;function ee(e,t=[1,1,1]){if(!e)return t;let n=v.get(e);if(n)return n;let r=t,i=e.trim();if(i[0]===`#`){let e=i.slice(1);(e.length===3||e.length===4)&&(e=e.split(``).map(e=>e+e).join(``));let t=parseInt(e.slice(0,6),16);e.length>=6&&!isNaN(t)&&(r=[(t>>16&255)/255,(t>>8&255)/255,(t&255)/255])}else{let e=i.match(/rgba?\(([^)]+)\)/i);if(e){let t=e[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);t.length>=3&&t.slice(0,3).every(e=>!isNaN(e))&&(r=[t[0]/255,t[1]/255,t[2]/255])}}return v.set(e,r),r}function y(e){let t=e>>>0;return()=>{t=t+0x6d2b79f5>>>0;let e=t;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}}function b(e,t,n){e.width=t*22,e.height=n;let r=e.getContext(`2d`);if(!r)return;r.fillStyle=`#000`,r.fillRect(0,0,e.width,n),r.strokeStyle=`#fff`,r.fillStyle=`#fff`;let i=Math.max(1.2,t*.24);r.lineWidth=i,r.shadowColor=`rgba(255,255,255,0.5)`,r.shadowBlur=Math.max(1,t*.18),r.lineCap=`butt`;for(let e=1;e<22;e++){let a=e*t,o=e=>a+e*t,s=e=>e*n,c=(e,t,n,i)=>{r.beginPath(),r.moveTo(o(e),s(t)),r.lineTo(o(n),s(i)),r.stroke()},l=(e,t,n)=>{r.beginPath(),r.arc(o(e),s(t),n,0,Math.PI*2),r.stroke()},u=(e,t,n)=>{r.beginPath(),r.arc(o(e),s(t),n,0,Math.PI*2),r.fill()};switch(r.save(),r.beginPath(),r.rect(a,0,t,n),r.clip(),e){case 1:r.fillRect(Math.round(o(.5)-i/2),Math.round(s(.56)-i/2),i,i);break;case 2:c(.3,.55,.7,.55);break;case 3:c(.5,.1,.5,.9);break;case 4:c(.15,.9,.85,.1);break;case 5:c(.04,.52,.96,.52);break;case 6:c(.15,.1,.85,.9);break;case 7:c(.33,.1,.33,.9),c(.67,.1,.67,.9);break;case 8:c(.02,.86,.5,.14),c(.5,.86,.98,.14);break;case 9:c(.08,.4,.92,.4),c(.08,.64,.92,.64);break;case 10:c(.02,.14,.5,.86),c(.5,.14,.98,.86);break;case 11:r.beginPath(),r.moveTo(o(.1),s(.56)),r.lineTo(o(.28),s(.5)),r.lineTo(o(.46),s(.84)),r.lineTo(o(.72),s(.16)),r.lineTo(o(.94),s(.16)),r.stroke();break;case 12:c(.5,.2,.5,.9),r.beginPath(),r.moveTo(o(.16),s(.22)),r.quadraticCurveTo(o(.18),s(.62),o(.5),s(.62)),r.quadraticCurveTo(o(.82),s(.62),o(.84),s(.22)),r.stroke();break;case 13:r.beginPath(),r.moveTo(o(.5),s(.24)),r.lineTo(o(.88),s(.8)),r.lineTo(o(.12),s(.8)),r.closePath(),r.stroke();break;case 14:c(.2,.32,.8,.8),c(.8,.32,.2,.8);break;case 15:l(.29,.6,Math.max(1,t*.19)),l(.71,.6,Math.max(1,t*.19));break;case 16:for(let e=0;e<5;e++){let n=e/5*Math.PI*2-Math.PI/2;u(.5+Math.cos(n)*.26,.55+Math.sin(n)*.2,Math.max(.8,t*.13))}break;case 17:l(.5,.55,Math.max(1.2,t*.36)),u(.5,.55,Math.max(.8,t*.17));break;case 18:u(.5,.55,Math.max(1,t*.27));break;case 19:l(.5,.55,Math.max(1.2,t*.4)),l(.5,.55,Math.max(.8,t*.18));break;case 20:c(.5,.18,.5,.9),c(.18,.36,.82,.72),c(.82,.36,.18,.72);break;case 21:c(.5,.26,.5,.84),c(.2,.55,.8,.55)}r.restore()}}const x=`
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
uniform vec4 uTrail[8];
uniform vec4 uRing[4];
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
    for (int i = 0; i < 8; i++) {
        vec4 T = uTrail[i];
        if (T.z == 0.0) continue;
        vec2 d = xz - T.xy;
        float k = T.z * exp(-dot(d, d) / (uReach * uReach));
        push += d * inversesqrt(dot(d, d) + 1e-3) * k * 1.6;
        light += abs(k) * 1.5;
    }
    for (int i = 0; i < 4; i++) {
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
`,te=`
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
`,ne=`#version 300 es
precision highp float;
layout(location = 0) in vec2 aV;   // side (−1, 1), t (0 root → 1 tip)
layout(location = 1) in vec4 iA;   // x, z, height, seed
layout(location = 2) in vec4 iB;   // width, colour jitter, grow start, natural lean
${x}
${te}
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
}`,re=`#version 300 es
precision highp float;
${x}
out vec3 vW;
const vec2 Q[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));
void main() {
    vec2 q = Q[gl_VertexID] * 0.5 + 0.5;
    vW = vec3(mix(-600.0, 600.0, q.x), 0.0, mix(0.5, -600.0, q.y));
    gl_Position = proj(vW);
}`,ie=`#version 300 es
precision highp float;
${x}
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
    o0 = vec4(min(col * uGain, vec3(1.0)), 1.0);
    // Grain runs up the screen: distant grass reads as upright strokes.
    o1 = vec4(0.0, 0.5, logDepth(w), 1.0 / 8.0);
}`,S=`#version 300 es
precision highp float;
layout(location = 1) in vec4 iA;
layout(location = 2) in vec4 iB;
${x}
${te}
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
}`,ae=`#version 300 es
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
}`,oe=`#version 300 es
precision highp float;
layout(location = 1) in vec4 iS;   // seeds: x, y, z, alpha
${x}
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
        for (int i = 0; i < 8; i++) {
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
        size = 13.0;
    }
    vec4 c = proj(p);
    float rs = max(size * uF.y * uGridS.y, uMinPx * c.w);
    c.xy += q * vec2(rs / uAspect * uGridS.x / uGridS.y, rs);
    vQ = q;
    vCol = uCol * b;
    vD = logDepth(c.w) - 0.02;
    if (b <= 0.002) c = vec4(2.0, 2.0, 2.0, 1.0);
    gl_Position = c;
}`,se=`#version 300 es
void main() {
    vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;function ce(v,{colors:x,background:te=`#000000`,field:ce,glyphSize:le=5,scale:C=50,look:ue,placement:de,entrance:w,interaction:T,wind:E=5,moon:D,advanced:O,style:k}){let fe=t(null),A=t(null),j={colors:{...l,...x},field:{...u,...ce},glyphSize:_(le,11),scale:_(C,100),look:{...d,...ue},placement:{...f,...de},entrance:{...p,...w},interaction:{...m,...T},wind:_(E,5),moon:{x:.62,up:52,...D},advanced:{...h,...O}},M=t(j);M.current=j;let pe=t(()=>{});n(()=>{pe.current()}),n(()=>{let e=fe.current,t=A.current;if(!e||!t)return;let n=null,r=!1,l=null,u=null,d=null,f=null,p=null,m=null,h=null,v=null,x=null,te=null,ce=null,le=null,C=null,ue=null,de=null,w=[],T=null,E=[],D=null,O=null,k=null,j=null,N=null,P=null,F=null,me=``,he=document.createElement(`canvas`),ge=!1,_e=0,ve=(e,t,n)=>{let r=e.createShader(t);if(e.shaderSource(r,n),e.compileShader(r),!e.getShaderParameter(r,e.COMPILE_STATUS))throw Error(e.getShaderInfoLog(r)||`shader`);return r},I=(e,t,n)=>{let r=e.createProgram();if(e.attachShader(r,ve(e,e.VERTEX_SHADER,t)),e.attachShader(r,ve(e,e.FRAGMENT_SHADER,n)),e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS))throw Error(e.getProgramInfoLog(r)||`link`);let i={},a=e.getProgramParameter(r,e.ACTIVE_UNIFORMS);for(let t=0;t<a;t++){let n=e.getActiveUniform(r,t);n&&(i[n.name.replace(/\[0\]$/,``)]=e.getUniformLocation(r,n.name))}return{p:r,u:i}},ye=(e,t,r,i)=>{let a=n,o=a.createTexture();a.bindTexture(a.TEXTURE_2D,o);let s=r?a.LINEAR:a.NEAREST;return a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MIN_FILTER,s),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MAG_FILTER,s),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_S,a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_T,a.CLAMP_TO_EDGE),i?a.texImage2D(a.TEXTURE_2D,0,a.RGBA16F,e,t,0,a.RGBA,a.HALF_FLOAT,null):a.texImage2D(a.TEXTURE_2D,0,a.RGBA8,e,t,0,a.RGBA,a.UNSIGNED_BYTE,null),o},be=(e,t,r,i)=>{let a=n,o=ye(e,t,r,i),s=a.createFramebuffer();return a.bindFramebuffer(a.FRAMEBUFFER,s),a.framebufferTexture2D(a.FRAMEBUFFER,a.COLOR_ATTACHMENT0,a.TEXTURE_2D,o,0),a.clearColor(0,0,0,0),a.clear(a.COLOR_BUFFER_BIT),{tex:o,fbo:s,w:e,h:t}},xe=e=>{e&&n&&(n.deleteTexture(e.tex),n.deleteFramebuffer(e.fbo))},Se=()=>{if(n=t.getContext(`webgl2`,{antialias:!1,alpha:!0,premultipliedAlpha:!0,depth:!1,stencil:!1,powerPreference:`low-power`,preserveDrawingBuffer:!1}),!n)return!1;let e=n;try{r=!!e.getExtension(`EXT_color_buffer_float`),l=I(e,ne,`#version 300 es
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
}`),u=I(e,re,ie),d=I(e,S,ae),f=I(e,oe,ae),p=I(e,oe,`#version 300 es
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
}`),m=I(e,se,`#version 300 es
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
    } else if (sil) {
        // A blade against the sky (or the horizon line): stroke along the edge.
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
}`),h=I(e,se,`#version 300 es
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
}`),v=I(e,se,`#version 300 es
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
}`)}catch(e){return console.warn(`GlyphMeadow:`,e),n=null,!1}w.length=0;let i=[];for(let e=0;e<6;e++){let t=e/6,n=(e+1)/6;i.push(-1,t,1,t,-1,n,1,t,1,n,-1,n)}_e=i.length/2;let a=(t,n)=>{e.bindVertexArray(t),e.bindBuffer(e.ARRAY_BUFFER,n),e.enableVertexAttribArray(1),e.vertexAttribPointer(1,4,e.FLOAT,!1,32,0),e.vertexAttribDivisor(1,1),e.enableVertexAttribArray(2),e.vertexAttribPointer(2,4,e.FLOAT,!1,32,16),e.vertexAttribDivisor(2,1)};x=e.createVertexArray(),e.bindVertexArray(x);let o=e.createBuffer();return w.push(o),e.bindBuffer(e.ARRAY_BUFFER,o),e.bufferData(e.ARRAY_BUFFER,new Float32Array(i),e.STATIC_DRAW),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0),C=e.createBuffer(),w.push(C),a(x,C),te=e.createVertexArray(),ue=e.createBuffer(),w.push(ue),a(te,ue),ce=e.createVertexArray(),e.bindVertexArray(ce),de=e.createBuffer(),w.push(de),e.bindBuffer(e.ARRAY_BUFFER,de),e.bufferData(e.ARRAY_BUFFER,Y.byteLength,e.DYNAMIC_DRAW),e.enableVertexAttribArray(1),e.vertexAttribPointer(1,4,e.FLOAT,!1,16,0),e.vertexAttribDivisor(1,1),le=e.createVertexArray(),e.bindVertexArray(null),ke=``,me=``,F=null,T=null,E=[],D=null,O=k=j=N=P=null,Oe=!0,!0},L=1,Ce=1,we=1,Te=1,Ee=!1,De=-1e9,Oe=!0,R=1,z=1,B=1,V=6,H=9,U=1,W=1,ke=``,Ae=``,je=0,Me=0,G=0,Ne=0,Pe=-1,Fe=!1,Ie=!document.hidden,Le=!1,Re=0,ze=0,Be=!1,Ve=!1,He=.5,Ue=.5,We={left:0,top:0,width:1,height:1},Ge=!0,Ke=0,qe=0,Je=0,Ye=-1,K=/* @__PURE__ */ new Float32Array(32),q=[],Xe=0,Ze=0,Qe=0,$e=1e9,et=1e9,tt=-1e9,nt=/* @__PURE__ */ new Float32Array(16),J=[],Y=/* @__PURE__ */ new Float32Array(640),X=/* @__PURE__ */ new Float32Array(480),rt=(/* @__PURE__ */ new Float32Array(160)).fill(-1e9),it=0,at=0,ot=1,st=1,ct=1,lt=0,ut=1,dt=0,ft=0,pt=0,mt=i,ht=1,gt=1,Z={x:0,z:0},Q=0,_t=!1,vt=!1,yt=!1,bt=0,xt=0,St=0,Ct=/* @__PURE__ */ new Float32Array(15),wt=/* @__PURE__ */ new Float32Array(15),Tt=0,Et=0,Dt=/* @__PURE__ */ new Float32Array(9),Ot=/* @__PURE__ */ new Float32Array(9),kt=0,At=0,jt=0,Mt=0,Nt=!0,Pt=(e,t,n)=>{t.set(e);let r=t.subarray(0,n);return r.sort(),r[n>>1]},Ft=()=>{let e=n;if(!e)return;let a=M.current,o=Math.min(g(_(a.advanced.maxDpr,2),.5,2),window.devicePixelRatio||1);B=Math.max(.5,o*we*Te),L*Ce*B*B>c&&(B=Math.sqrt(c/Math.max(1,L*Ce))),R=Math.max(1,Math.round(L*B)),z=Math.max(1,Math.round(Ce*B)),t.width!==R&&(t.width=R),t.height!==z&&(t.height=z);let s=Math.min(Ce,L/i)/800,l=g(_(a.glyphSize,11),4,40);H=Math.max(4,Math.round(l*s*B)),V=Math.max(3,Math.round(l*g(_(a.advanced.glyphAspect,.66),.4,1.2)*s*B)),U=Math.ceil(R/V),W=Math.ceil(z/H),T&&e.deleteFramebuffer(T);for(let t of E)e.deleteTexture(t);D&&e.deleteRenderbuffer(D);let u=U*2,d=W*2;E=[ye(u,d,!1,!1),ye(u,d,!1,!1)],D=e.createRenderbuffer(),e.bindRenderbuffer(e.RENDERBUFFER,D),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,u,d),T=e.createFramebuffer(),e.bindFramebuffer(e.FRAMEBUFFER,T),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,E[0],0),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT1,e.TEXTURE_2D,E[1],0),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,D),xe(O),xe(k),xe(j),xe(N),xe(P),O=be(U,W,!1,!1),k=be(U,W,!0,r),j=be(U,W,!0,r);let f=Math.max(1,Math.ceil(U/2)),p=Math.max(1,Math.ceil(W/2));if(N=be(f,p,!0,r),P=be(f,p,!0,r),r&&e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE){r=!1,Ft();return}e.bindFramebuffer(e.FRAMEBUFFER,null);let m=`${V}x${H}`;m!==me&&(me=m,b(he,V,H),F||=ye(1,1,!1,!1),e.bindTexture(e.TEXTURE_2D,F),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,e.RGBA,e.UNSIGNED_BYTE,he)),Oe=!1},It=()=>{let e=M.current,t=e.advanced,n=e.placement;mt=L/Ce;let r=g(_(t.lens,40),15,80)*Math.PI/180,a=1/Math.tan(r/2)*Math.min(1,mt/i)*(g(_(e.scale,100),50,100)/100);ot=a/mt,st=a,ht=1/ot,gt=1/st;let o=g(_(t.elevation,4)+_(n.tilt,0),-10,60)*Math.PI/180;ct=Math.cos(o),lt=Math.sin(o);let s=_(n.angle,0)*Math.PI/180;return ut=Math.cos(s),dt=Math.sin(s),ft=2*_(n.x,0)/100,pt=-2*_(n.y,0)/100,o},Lt=(e,t,n)=>{let r=M.current,i=Math.min(a*.75,.24*(.25+.15*g(_(r.field.height,5),0,10))),o=2*e-1-ft,s=1-2*t-pt;o*=mt;let c=ut*o+dt*s,l=-dt*o+ut*s,u=c/mt/ot,d=l/st,f=ct*d-lt,p=-lt*d-ct;if(f>-.02)return!1;let m=(i-a)/f;return m>63?!1:(n.x=u*m,n.z=p*m,!0)},Rt=e=>{let t=M.current,r=t.field,i=t.placement,o=e+Math.atan(gt*1.25),s=Math.max(.3,Math.min(1.3,.55*a/Math.tan(Math.min(1.45,o)))),c=(Math.abs(_(i.angle,0))>.5?Math.hypot(ht,gt):ht)*(1.18+Math.abs(_(i.x,0))/25),l=.075-.0058*g(_(r.blades,5),0,10),u=g(_(r.flowers,4),0,10)/10*.12*Math.min(1,(l/.046)**2),d=Math.round(_(t.advanced.seed,7)),f=Math.max(.2,_(t.entrance.duration,3)),p=[s.toFixed(2),c.toFixed(2),l.toFixed(4),u.toFixed(3),d,f.toFixed(2)].join(`|`);if(p===ke)return;ke=p;let m=y(d*7919+13),h=[],v=[],ee=Math.log(42/s);for(let e=s;e<42&&h.length/8<6e4;e*=1+l){let t=e*c+.6,n=l*e,r=Math.ceil(2*t/n);for(let i=0;i<r;i++){let r=-t+(i+m())*n,a=e*(1+l*(m()-.5)),o=.32+.42*m()*m()+.1*m(),c=m(),d=.016+.0026*a,p=m(),g=Math.log(a/s)/ee*f*.6+m()*f*.15,_=.12+.36*m();h.push(r,-a,o,c,d,p,g,_),m()<u&&a<14&&v.push(r,-a,o*1.08,c,d,p,g,_)}}je=h.length/8,Me=v.length/8;let b=n;b&&(b.bindBuffer(b.ARRAY_BUFFER,C),b.bufferData(b.ARRAY_BUFFER,new Float32Array(h),b.STATIC_DRAW),b.bindBuffer(b.ARRAY_BUFFER,ue),b.bufferData(b.ARRAY_BUFFER,new Float32Array(v.length?v:[0,0,0,0,0,0,0,0]),b.STATIC_DRAW))},zt=new ResizeObserver(t=>{let n=t[0];if(!n)return;L=Math.max(1,n.contentRect.width),Ce=Math.max(1,n.contentRect.height);let r=e.getBoundingClientRect();we=g(r.width/L,1,2),We={left:r.left,top:r.top,width:r.width,height:r.height},Oe=!0,$()});zt.observe(e);let Bt=new IntersectionObserver(e=>{Fe=e[0]?.isIntersecting??!1,Fe&&Pe<0&&(Pe=G),Fe&&$()},{threshold:.01});Bt.observe(e);let Vt=()=>{Ie=!document.hidden,Ie&&$()};document.addEventListener(`visibilitychange`,Vt);let Ht=()=>{Ge=!0};window.addEventListener(`scroll`,Ht,!0);let Ut=window.matchMedia(`(prefers-reduced-motion: reduce)`);Le=Ut.matches;let Wt=()=>{Le=Ut.matches,$()};Ut.addEventListener?.(`change`,Wt);let Gt=e=>{Re=e.clientX,ze=e.clientY,Be=!0,Ve=!0,$()},Kt=e=>{Re=Ke=e.clientX,ze=qe=e.clientY,Je=G,Ye=e.pointerId,Be=!0,Ve=!0,$()},qt=e=>{e.pointerId===Ye&&G-Je<.5&&Math.hypot(e.clientX-Ke,e.clientY-qe)<10&&Yt(e.clientX,e.clientY),Ye=-1,e.pointerType!==`mouse`&&(Be=!1),$()},Jt=()=>{Be=!1,$()};e.addEventListener(`pointermove`,Gt),e.addEventListener(`pointerdown`,Kt),e.addEventListener(`pointerup`,qt),e.addEventListener(`pointerleave`,Jt),e.addEventListener(`pointercancel`,Jt);let Yt=(t,n)=>{let r=M.current;if(!r.interaction.tap||Le)return;let i=e.getBoundingClientRect(),a=(t-i.left)/(i.width||1),o=(n-i.top)/(i.height||1),s={x:0,z:0};if(!Lt(a,o,s))return;J.length>=4&&J.shift(),J.push({x:s.x,z:s.z,t0:G});let c=y(Math.floor(G*1e3)+17),l=_(r.advanced.windAngle,70)*Math.PI/180;for(let e=0;e<26;e++){let e=it;it=(it+1)%160;let t=c()*Math.PI*2,n=Math.sqrt(c())*1.1;Y[e*4]=s.x+Math.cos(t)*n,Y[e*4+1]=.35+c()*.35,Y[e*4+2]=s.z+Math.sin(t)*n,Y[e*4+3]=0,X[e*3]=Math.cos(t)*.5+Math.sin(l)*.4,X[e*3+1]=.7+c()*1.1,X[e*3+2]=Math.sin(t)*.5-Math.cos(l)*.4,rt[e]=G+c()*.25}$()},Xt=e=>{vt=!0,yt=!1,Q=0;let t=bt?e-bt:0;bt=e,t>0&&t<100&&(Ct[Et]=t,Et=(Et+1)%Ct.length,Tt=Math.min(Tt+1,Ct.length));let n=Tt>=5?Pt(Ct,wt,Tt):16.7,r=Math.max(1,Math.floor(16.7/n+.1));if(St++,St%r!==0&&!Nt){vt=!1,Q=requestAnimationFrame(Xt);return}let i=xt?e-xt:16.7;xt&&i<200&&(Dt[At]=i/(r*n),At=(At+1)%Dt.length,kt=Math.min(kt+1,Dt.length)),xt=e;let a=g(i/1e3,0,.05),o=$t(a);L>1&&Ce>1&&on(),Nt=!1,Zt(a),vt=!1,o||yt?Q=requestAnimationFrame(Xt):(_t=!1,bt=0,xt=0)},Zt=e=>{if(kt<Dt.length)return;let t=Pt(Dt,Ot,kt);t>1.35?(jt++,Mt=0,jt>20&&Te>.6&&(G-De<3&&(Ee=!0),Te=Math.max(.6,Te-.1),jt=0,kt=0,Oe=!0)):(jt=0,t<1.1&&(Mt+=e),Mt>4&&Te<1&&!Ee&&(Te=Math.min(1,Te+.1),De=G,Mt=0,kt=0,Oe=!0))},$=()=>{Nt=!0,vt?yt=!0:_t||ge||!n||Fe&&Ie&&(_t=!0,Q=requestAnimationFrame(Xt))};pe.current=$;let Qt=()=>{let e=M.current;return!e.entrance.animate||Le?1e4:Pe<0?-1:G-Pe-Math.max(0,_(e.entrance.delay,0))},$t=t=>{let n=M.current;G+=t;let r=!1,i=Le?0:g(n.wind,0,10)/5;if(i>0&&(Ne+=t*i,r=!0),Qt()<Math.max(.2,_(n.entrance.duration,3))+1.5&&(r=!0),Ve||Ge){let t=e.getBoundingClientRect();We={left:t.left,top:t.top,width:t.width,height:t.height},Ge=!1,He=(Re-We.left)/(We.width||1),Ue=(ze-We.top)/(We.height||1),Ve=!1}let a=n.interaction.brush&&!Le&&Be&&Lt(He,Ue,Z),o=+!!a,c=1-Math.exp(-t/.1);if(Xe+=(o-Xe)*c,a){Ze=Z.x,Qe=Z.z;let e=Math.hypot(Z.x-$e,Z.z-et);(e>.35||e>.08&&G-tt>.06)&&(q.length>=7&&q.shift(),q.push({x:Z.x,z:Z.z,t0:G}),$e=Z.x,et=Z.z,tt=G)}Math.abs(o-Xe)>.001?r=!0:Xe=o,K.fill(0),K[0]=Ze,K[1]=Qe,K[2]=Xe;for(let e=q.length-1;e>=0;e--)G-q[e].t0>2.4&&q.splice(e,1);for(let e=0;e<q.length;e++){let t=G-q[e].t0;K[(e+1)*4]=q[e].x,K[(e+1)*4+1]=q[e].z,K[(e+1)*4+2]=Math.exp(-t/.45)*Math.cos(t*5.2)*.85,r=!0}nt.fill(0);for(let e=J.length-1;e>=0;e--)G-J[e].t0>3.2&&J.splice(e,1);for(let e=0;e<J.length;e++){let t=G-J[e].t0;nt[e*4]=J[e].x,nt[e*4+1]=J[e].z,nt[e*4+2]=t*6.5,nt[e*4+3]=Math.exp(-t/1.1)*Math.min(1,t*8),r=!0}at=0;let l=_(n.advanced.windAngle,70)*Math.PI/180,u=Math.sin(l)*(.15+.12*i),d=-Math.cos(l)*(.15+.12*i);for(let e=0;e<160;e++){let n=G-rt[e];if(n>s||n<-1){Y[e*4+3]=0;continue}if(at++,n<0)continue;let r=e*4,i=e*3;X[i]+=(u-X[i])*t*.6,X[i+1]+=(.22-X[i+1])*t*.8,X[i+2]+=(d-X[i+2])*t*.6;let a=Math.sin(G*2.1+e*1.7)*.25;Y[r]+=(X[i]+a)*t,Y[r+1]+=X[i+1]*t,Y[r+2]+=(X[i+2]+Math.cos(G*1.7+e)*.15)*t,Y[r+3]=Math.min(1,n*3)*Math.min(1,(s-n)/1.5)}return at&&(r=!0),r||Nt},en=[36064,36065],tn=[36064],nn=/* @__PURE__ */ new Float32Array(4),rn=(e,t)=>{let n=M.current;e.uniform3f(t.uEye,0,a,0),e.uniform2f(t.uPitch,ct,lt),e.uniform2f(t.uF,ot,st),e.uniform2f(t.uRoll,ut,dt),e.uniform1f(t.uAspect,mt),e.uniform2f(t.uOff,ft,pt);let r=U*V,i=W*H;e.uniform2f(t.uGridS,R/r,z/i),e.uniform2f(t.uGridO,R/r-1,1-z/i),e.uniform2f(t.uDepth,900.05/899.95,-90/899.95),e.uniform2f(t.uCells,U,W),e.uniform1f(t.uTime,Ne);let s=_(n.advanced.windAngle,70)*Math.PI/180;e.uniform2f(t.uWindDir,Math.sin(s),-Math.cos(s)),e.uniform1f(t.uWindAmt,Le?0:g(n.wind,0,10)/10),e.uniform1f(t.uGustAmt,g(_(n.advanced.gusts,5),0,10)/5),e.uniform4fv(t.uTrail,K),e.uniform4fv(t.uRing,nt),e.uniform1f(t.uReach,.35+.17*g(_(n.interaction.reach,5),0,10)),e.uniform1f(t.uGain,o)},an=(e,t,r,i,a)=>{let o=n;o.bindFramebuffer(o.FRAMEBUFFER,r.fbo),o.viewport(0,0,r.w,r.h),o.bindTexture(o.TEXTURE_2D,t.tex),o.uniform2f(e.uOut,r.w,r.h),o.uniform2f(e.uStep,i,a),o.drawArrays(o.TRIANGLES,0,3)},on=()=>{let e=n;if(!e||ge)return;let t=M.current,r=`${t.glyphSize}|${t.advanced.glyphAspect}|${t.advanced.maxDpr}`;r!==Ae&&(Ae=r,Oe=!0),Oe&&Ft();let i=It();if(Rt(i),!l||!u||!d||!f||!p||!m||!h||!v||!T||!O||!k||!j||!N||!P||!F)return;let s=M.current,c=s.colors,y=Qt(),b=ee(c.grass),ne=ee(c.tips),re=y>=1e4?1:g((y-.2)/1.2,0,1),ie=1.6/Math.max(1,W);e.bindFramebuffer(e.FRAMEBUFFER,T),e.drawBuffers(en),e.viewport(0,0,U*2,W*2),e.clearBufferfv(e.COLOR,0,nn),e.clearBufferfv(e.COLOR,1,nn),e.clearDepth(1),e.clear(e.DEPTH_BUFFER_BIT),e.enable(e.DEPTH_TEST),e.depthFunc(e.LEQUAL),e.disable(e.BLEND),e.disable(e.CULL_FACE),e.useProgram(p.p),rn(e,p.u),e.uniform1i(p.u.uKind,2);let S=ee(c.sky),ae=.55+.45*re;e.uniform3f(p.u.uCol,(.55+.45*S[0])*ae*re,(.55+.45*S[1])*ae*re,(.55+.45*S[2])*ae*re),e.uniform1f(p.u.uMinPx,0),e.uniform3f(p.u.uMoon,s.moon.x*340,a+Math.tan(s.moon.up*Math.PI/180)*340,-340),e.bindVertexArray(le),re>0&&e.drawArrays(e.TRIANGLES,0,6),e.useProgram(u.p),rn(e,u.u),e.uniform3fv(u.u.uGrass,b),e.uniform3fv(u.u.uTips,ne),e.drawArrays(e.TRIANGLES,0,6);let oe=.25+.15*g(_(s.field.height,5),0,10),se=y>=1e4?1e3:y;e.useProgram(l.p),rn(e,l.u),e.uniform3fv(l.u.uGrass,b),e.uniform3fv(l.u.uTips,ne),e.uniform1f(l.u.uHeightK,oe),e.uniform1f(l.u.uEnt,se),e.uniform1f(l.u.uPart,1),e.bindVertexArray(x),je&&e.drawArraysInstanced(e.TRIANGLES,0,_e,je),Me&&s.field.flowers>0&&(e.useProgram(d.p),rn(e,d.u),e.uniform3fv(d.u.uFlower,ee(c.flowers)),e.uniform1f(d.u.uHeightK,oe),e.uniform1f(d.u.uEnt,se),e.uniform1f(d.u.uMinPx,ie),e.uniform1f(d.u.uPart,2),e.bindVertexArray(te),e.drawArraysInstanced(e.TRIANGLES,0,6,Me)),e.useProgram(f.p),rn(e,f.u),e.uniform1f(f.u.uMinPx,ie*1.2),e.uniform1f(f.u.uTanH,ht);let C=Math.round(g(_(s.field.fireflies,5),0,10)/10*60);C>0&&(e.uniform1i(f.u.uKind,0),e.uniform3fv(f.u.uCol,ee(c.fireflies)),e.uniform1f(f.u.uFlyAlpha,g((y-1)/1.5,0,1)),e.uniform1f(f.u.uPart,4),e.bindVertexArray(le),e.drawArraysInstanced(e.TRIANGLES,0,6,C)),at&&(e.uniform1i(f.u.uKind,1),e.uniform3f(f.u.uCol,.85+.15*S[0],.85+.15*S[1],.85+.15*S[2]),e.uniform1f(f.u.uPart,5),e.bindVertexArray(ce),e.bindBuffer(e.ARRAY_BUFFER,de),e.bufferSubData(e.ARRAY_BUFFER,0,Y),e.drawArraysInstanced(e.TRIANGLES,0,6,160)),e.disable(e.DEPTH_TEST),e.bindVertexArray(le);let ue=lt/ct*st;e.bindFramebuffer(e.FRAMEBUFFER,O.fbo),e.drawBuffers(tn),e.viewport(0,0,U,W),e.useProgram(m.p);let w=m.u;e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,E[0]),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,E[1]),e.activeTexture(e.TEXTURE2),e.bindTexture(e.TEXTURE_2D,j.tex),e.uniform1i(w.uS0,0),e.uniform1i(w.uS1,1),e.uniform1i(w.uHalo,2),e.uniform2i(w.uGrid,U,W),e.uniform1f(w.uTime,Ne);let D=y<1e4&&y<Math.max(.2,_(s.entrance.duration,3))+.8;e.uniform1f(w.uShim,g(_(s.look.shimmer,4),0,10)/10*3.2+(D?6:0)),e.uniform1f(w.uStars,g(_(s.look.stars,5),0,10)),e.uniform2f(w.uHzP,-dt*ue+ft*mt,ut*ue+pt),e.uniform2f(w.uHzN,-dt,ut),e.uniform2f(w.uCellNdc,2*V/R,2*H/z),e.uniform1f(w.uAspect,mt),e.uniform1f(w.uRowsPerNdc,z/(2*H)),e.uniform1f(w.uSkyIn,re),e.uniform3fv(w.uSky,S),e.uniform3fv(w.uTips,ne),e.uniform1f(w.uGain,o),e.drawArrays(e.TRIANGLES,0,3),e.useProgram(h.p);let fe=h.u;e.activeTexture(e.TEXTURE0),e.uniform1i(fe.uSrc,0),e.bindTexture(e.TEXTURE_2D,O.tex),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),an(fe,O,k,.9/U,0),an(fe,k,j,0,.9/W),an(fe,j,N,2.2/U,0),an(fe,N,P,0,2.2/W),e.bindTexture(e.TEXTURE_2D,O.tex),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,R,z),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT),e.useProgram(v.p);let A=v.u;e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,O.tex),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,F),e.activeTexture(e.TEXTURE2),e.bindTexture(e.TEXTURE_2D,j.tex),e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,P.tex),e.uniform1i(A.uCellTex,0),e.uniform1i(A.uAtlas,1),e.uniform1i(A.uG1,2),e.uniform1i(A.uG2,3),e.uniform2i(A.uGrid,U,W),e.uniform2i(A.uCell,V,H),e.uniform2f(A.uRes,R,z),e.uniform2f(A.uGridPx,U*V,W*H);let pe=g(_(s.look.glow,5),0,10)/5;e.uniform1f(A.uGlowA,.36*pe),e.uniform1f(A.uGlowB,.2*pe),e.uniform1i(A.uSplit,Math.max(1,Math.round(B*.7))),e.drawArrays(e.TRIANGLES,0,3),e.bindVertexArray(null),e.activeTexture(e.TEXTURE0)},sn=e=>{e.preventDefault(),ge=!0,_t=!1,Q&&cancelAnimationFrame(Q),Q=0},cn=()=>{ge=!1,Se()&&$()};return t.addEventListener(`webglcontextlost`,sn),t.addEventListener(`webglcontextrestored`,cn),Se()&&$(),()=>{_t=!1,Q&&cancelAnimationFrame(Q),zt.disconnect(),Bt.disconnect(),document.removeEventListener(`visibilitychange`,Vt),window.removeEventListener(`scroll`,Ht,!0),Ut.removeEventListener?.(`change`,Wt),e.removeEventListener(`pointermove`,Gt),e.removeEventListener(`pointerdown`,Kt),e.removeEventListener(`pointerup`,qt),e.removeEventListener(`pointerleave`,Jt),e.removeEventListener(`pointercancel`,Jt),t.removeEventListener(`webglcontextlost`,sn),t.removeEventListener(`webglcontextrestored`,cn),pe.current=()=>{};let r=n;if(r){for(let e of w)r.deleteBuffer(e);for(let e of[x,te,ce,le])r.deleteVertexArray(e);for(let e of[l,u,d,f,p,m,h,v])e&&r.deleteProgram(e.p);T&&r.deleteFramebuffer(T);for(let e of E)r.deleteTexture(e);D&&r.deleteRenderbuffer(D);for(let e of[O,k,j,N,P])xe(e);F&&r.deleteTexture(F)}}},[]);let N=j.interaction.brush||j.interaction.tap,P=document.createElement(`div`);Object.assign(P.style,{position:`relative`,width:`100%`,height:`100%`,aspectRatio:`${r} / 800`,overflow:`hidden`,background:te,touchAction:N?`pan-y`:`auto`,userSelect:`none`,webkitUserSelect:`none`,...k});let F=document.createElement(`canvas`);Object.assign(F.style,{position:`absolute`,inset:`0`,width:`100%`,height:`100%`,display:`block`}),P.append(F),v.append(P),fe.current=P,A.current=F;let me=e;e=[];let he=me.map(e=>e()).filter(e=>typeof e==`function`);return Object.assign(()=>{for(let e of he)e();P.remove()},{settings:j})}const le={glyphSize:8,interaction:{brush:!1,reach:5,tap:!1}};function C(e,t={}){return ce(e,{...le,...t})}export{C as default};