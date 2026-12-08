// The starfield. From inside (Drift) it is an endless volume of stars; from outside (Cosmos) it is one cluster,
// with one bright star for every thought.
import * as THREE from 'three';

const COUNT = 18000;
const RESERVED = 300; // shortcut: thoughts past this many get no star, raise it if anyone keeps that many
const HALF = 100; // stars repeat in a cube this far each side of the camera, fading out before its walls
const DAMPING = 1; // how quickly movement builds up and dies away, per second: lower is slower
const EXPOSURE = 0.1; // seconds of movement each star's trail shows
// Star colours by temperature, cool to hot, kept pale. Repeats make a colour more common.
const COLORS = ['#ffd3b8', '#ffe0c2', '#ffeeda', '#fff8ef', '#ffffff', '#ffffff', '#eef2ff', '#dbe5ff', '#c6d6ff']
  .map((value) => new THREE.Color().setStyle(value, THREE.LinearSRGBColorSpace)); // the shader writes colours straight to the screen
const CLUSTER_DENSITY = 0.35; // how many of the stars show in Cosmos; the middle is thinned further
const VIEW_DISTANCE = 205; // how far out Cosmos used to look back from; thoughts are drawn to suit it
const RUSH = { seconds: 2, speed: 420, widen: 28 }; // top speed in units per second, and how many degrees wider the view gets at it
const FOV = 60;
const still = matchMedia('(prefers-reduced-motion: reduce)');

const vertexShader = /* glsl */ `
  attribute vec3 star, velocity, tint;
  attribute vec3 gathered, thoughtTint; // place and colour in the cluster, as seen from outside
  attribute float beacon; // 1 for a thought, -1 for a star that isn't in the cluster
  attribute vec2 look; // x: how much light it gives off (for a thought, 1, or less when Show passes it over), y: random 0–1
  uniform vec3 uLoose, uFromLoose, uFromCluster, uCameraVelocity, uCameraSpin;
  uniform mat3 uPose;
  uniform vec2 uResolution;
  uniform float uTime, uExposure, uCalm, uPixelRatio, uGather, uFast;
  varying vec2 vPoint, vTail;
  varying vec3 vTint;
  varying float vRadius, vAlpha, vGlow, vStretch, vShine, vLess;

  void main() {
    // Every star has two places: loose around the reader (Drift) and fixed in the cluster (Cosmos).
    // It never travels between them. It dims out of one and lights up in the other, each at its own moment.
    float swap = smoothstep(look.y * 0.6, look.y * 0.6 + 0.4, uGather);
    float placed = step(0.5, swap);
    vec3 loose = mod(star + velocity * uTime - uLoose + ${HALF}.0, ${HALF * 2}.0) - ${HALF}.0;
    vec3 p = placed > 0.5 ? uPose * gathered - uFromCluster : loose - uFromLoose;
    vec3 head = mat3(viewMatrix) * p;
    // Where the star was a moment ago: the line between the two is its streak.
    vec3 tail = head - mat3(viewMatrix) * (velocity * (1.0 - placed) - uCameraVelocity) * uExposure
      + cross(uCameraSpin, head) * uExposure;
    float near = -0.5;
    if (head.z > near || placed * beacon < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    if (tail.z > near) tail = mix(head, tail, (near - head.z) / (tail.z - head.z));

    vec2 toPixels = vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * uResolution * 0.5;
    vec2 a = head.xy / -head.z * toPixels;
    vec2 b = tail.xy / -tail.z * toPixels;
    // Stars are too far away to be discs: more light makes a brighter point, barely a bigger one.
    float depth = length(p);
    vShine = beacon * placed; // 0 for ordinary stars, up to 1 for the brightest thoughts
    float light = look.x * 2400.0 / (depth * depth) * mix(1.0, 10.0, placed * smoothstep(40.0, 180.0, length(uFromCluster))) + vShine * 12.0;
    vRadius = clamp(0.8 * pow(light, 0.25), 0.65, 1.8) * uPixelRatio;
    // Thoughts are bigger, and shrink with distance so their glows don't run together.
    vRadius *= mix(1.0, 2.6 * clamp(${VIEW_DISTANCE}.0 / depth, 0.4, 1.4), vShine);
    vLess = (1.0 - look.x) * vShine; // a thought Show passes over: still a star, smaller, with less glow
    vRadius *= 1.0 - vLess;
    vGlow = smoothstep(1.0, 12.0, light);

    vec2 along = b - a;
    float len = length(along);
    along = len > 0.01 ? along / len : vec2(1.0, 0.0);
    // A moving star becomes a teardrop: a slightly fuller head, and a tail the fragment shader tapers.
    vStretch = smoothstep(1.0, 8.0, len / vRadius);
    vRadius *= 1.0 + 0.5 * vStretch;
    vRadius *= 1.0 + 0.9 * uFast * (1.0 - smoothstep(8.0, 70.0, depth)); // in a rush, the ones going by loom
    float pad = vRadius * mix(3.0, 10.0 + 14.0 * vShine, vGlow) + 1.0;
    vec2 corner = mix(a, b, position.x * 0.5 + 0.5) + along * position.x * pad + vec2(-along.y, along.x) * position.y * pad;

    vAlpha = mix(1.0 - smoothstep(${HALF}.0 * 0.6, ${HALF}.0, length(loose)), 1.0, placed) * smoothstep(2.0, 8.0, depth) * abs(swap * 2.0 - 1.0);
    vAlpha *= clamp(sqrt(light) * 1.2, 0.15, 1.0) * mix(1.0, 0.5, smoothstep(0.0, 150.0 * uPixelRatio, len));
    vAlpha *= 1.0 - uFast * smoothstep(0.2, 0.4, look.y); // streaks fill far more of the sky than points, so a rush shows under a third of them
    vAlpha *= mix(0.7, 1.0, vShine); // everything but the thoughts steps back
    vAlpha *= 0.88 + 0.12 * sin(uTime * (0.6 + look.y) + look.y * 40.0);
    // Dim what passes behind the text, so it can be read.
    vec2 fovea = a / (vec2(400.0, 320.0) * uPixelRatio);
    vAlpha *= 1.0 - 0.65 * uCalm * (1.0 - smoothstep(0.5, 1.2, length(fovea)));

    vPoint = corner - a;
    vTail = b - a;
    vTint = mix(tint, thoughtTint, placed);
    gl_Position = vec4(corner / (uResolution * 0.5), 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  varying vec2 vPoint, vTail;
  varying vec3 vTint;
  varying float vRadius, vAlpha, vGlow, vStretch, vShine, vLess;

  void main() {
    float t = clamp(dot(vPoint, vTail) / max(dot(vTail, vTail), 0.0001), 0.0, 1.0);
    float taper = 1.0 - t * vStretch; // 1 at the head, 0 at the tip of the tail
    float d = length(vPoint - vTail * t) / (vRadius * max(taper, 0.2));
    float core = exp(-d * d) * taper * taper;
    float h = length(vPoint) / vRadius; // only the head glows
    float halo = vGlow * 0.3 * exp(-h * 0.55) * (1.0 - smoothstep(5.0, 10.0, h));
    // A thought is a real bright star: its light falls off with the square of the distance, a tight bloom with a long,
    // faint tail.
    float bloom = 1.0 / (1.0 + 0.8 * h * h);
    float haze = 0.3 * exp(-h * 0.2) * (1.0 - smoothstep(12.0, 24.0, h));
    halo = mix(halo, bloom + haze, vShine);
    halo *= 1.0 - vLess;
    // White-hot in the middle; the colour shows in the light around it.
    vec3 light = mix(uColor, vec3(1.0), vShine) * mix(vTint, vec3(1.0), clamp(core * mix(0.35, 0.8, vShine) + 0.15 * bloom * vShine, 0.0, 1.0));
    gl_FragColor = vec4(light, min(max(core, halo), 1.0) * vAlpha);
  }
`;

/** Where every other star goes in the cluster, all white. The first RESERVED are left for the thoughts. */
function gather() {
  const { randFloatSpread } = THREE.MathUtils;
  const gathered = new Float32Array(COUNT * 3);
  const beacon = new Float32Array(COUNT).fill(-1, 0, RESERVED);
  const clouds = []; // stars that keep a thought company: where each sits beside it
  const place = new THREE.Vector3();
  const roll = () => randFloatSpread(2) + randFloatSpread(2) + randFloatSpread(2);
  const scatter = (spread) => place.set(roll(), roll(), roll()).multiplyScalar(spread);

  for (let i = RESERVED; i < COUNT; i++) {
    if (i % 50 === 0) {
      clouds.push({ i, beside: scatter(8).clone() });
      continue;
    }
    scatter(i % 12 < 8 ? 56 : 92); // a heart and loose outskirts, spread out to the corners
    place.y *= 0.8;
    if (Math.random() > CLUSTER_DENSITY * THREE.MathUtils.clamp(place.length() / 88, 0.15, 1)) beacon[i] = -1;
    place.toArray(gathered, i * 3);
  }
  return { gathered, beacon, clouds };
}

export function createSpace(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, HALF * 2);

  const star = new Float32Array(COUNT * 3).map(() => Math.random() * HALF * 2);
  const velocity = new Float32Array(COUNT * 3);
  const tint = new Float32Array(COUNT * 3);
  const look = new Float32Array(COUNT * 2);
  for (let i = 0; i < COUNT; i++) {
    look[i * 2] = 0.15 + 8 * Math.random() ** 10; // mostly faint, a few bright
    look[i * 2 + 1] = Math.random();
    COLORS[Math.floor(Math.random() * COLORS.length)].toArray(tint, i * 3);
    // A few are shooting stars, like the two dashes in the design.
    if (i % 500 === 0) for (let k = 0; k < 3; k++) velocity[i * 3 + k] = (Math.random() - 0.5) * 14;
  }
  const { gathered, beacon, clouds } = gather();
  const thoughtTint = new Float32Array(COUNT * 3).fill(1);
  let places = []; // of the thoughts
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(2, 2);
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.attributes.position);
  geometry.setAttribute('star', new THREE.InstancedBufferAttribute(star, 3));
  geometry.setAttribute('velocity', new THREE.InstancedBufferAttribute(velocity, 3));
  geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3));
  geometry.setAttribute('gathered', new THREE.InstancedBufferAttribute(gathered, 3));
  geometry.setAttribute('thoughtTint', new THREE.InstancedBufferAttribute(thoughtTint, 3));
  geometry.setAttribute('beacon', new THREE.InstancedBufferAttribute(beacon, 1));
  geometry.setAttribute('look', new THREE.InstancedBufferAttribute(look, 2));

  function setThoughts(list) {
    places = list.map(({ at }) => new THREE.Vector3(...at));
    beacon.fill(-1, 0, RESERVED);
    list.slice(0, RESERVED).forEach(({ at, color, dim, light = 1 }, i) => {
      gathered.set(at, i * 3);
      new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace).toArray(thoughtTint, i * 3);
      beacon[i] = 0.45 + 0.55 * light; // light: how vivid, 0 to 1; a fading thought is a smaller, dimmer star
      look.set([dim ? 0.6 : 1, i % 7 * 0.03], i * 2); // dim: not one Show is showing. Thoughts light up first, and twinkle out of step
    });
    if (places.length) clouds.forEach(({ i, beside }, n) => beside.clone().add(places[n % places.length]).toArray(gathered, i * 3)); // none before the first keep, with the server
    for (const name of ['gathered', 'thoughtTint', 'beacon', 'look']) geometry.getAttribute(name).needsUpdate = true;
  }

  const uniforms = {
    uLoose: { value: new THREE.Vector3() },
    uFromLoose: { value: new THREE.Vector3() },
    uFromCluster: { value: new THREE.Vector3() },
    uPose: { value: new THREE.Matrix3() },
    uGather: { value: 0 },
    uFast: { value: 0 },
    uCameraVelocity: { value: new THREE.Vector3() },
    uCameraSpin: { value: new THREE.Vector3() },
    uResolution: { value: new THREE.Vector2() },
    uPixelRatio: { value: 1 },
    uTime: { value: 0 },
    uExposure: { value: 0 },
    uCalm: { value: 1 },
    uColor: { value: new THREE.Color() },
  };
  const stars = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  }));
  stars.frustumCulled = false; // they surround the camera wherever it goes
  scene.add(stars);

  const speed = new THREE.Vector3(); // world units per second
  const swing = new THREE.Vector2(); // from a drift, radians per second
  // Glides start gently: what is still to come waits here and feeds into speed and swing.
  const speedToCome = new THREE.Vector3();
  const swingToCome = new THREE.Vector2();
  const pointer = new THREE.Vector2(); // where the mouse is, -1 to 1 from the middle of the window
  const lean = new THREE.Vector2(); // the same, eased
  const aim = new THREE.Vector2(); // the same again, for looking around Cosmos close up; kept even when motion is reduced
  const gaze = new THREE.Vector2(); // that, eased
  const step = new THREE.Vector3();
  let calm = 1;

  // Inside, the loose stars surround the camera wherever it goes. Outside, everything stays put.
  let inside = true;
  let flight = null;
  let rush = null; // how far through a rush, 0 to 1
  let labels = [];
  const loose = new THREE.Vector3(); // the middle of the loose stars
  const cluster = new THREE.Vector3(); // the middle of the cluster
  const pose = new THREE.Quaternion(); // which way round the cluster is
  const lastPosition = new THREE.Vector3();
  const lastTurn = new THREE.Quaternion();
  const turned = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  const along = (x, y, z, turn = camera.quaternion) => new THREE.Vector3(x, y, z).applyQuaternion(turn);
  const placeOf = (i) => places[i].clone().applyQuaternion(pose).add(cluster);
  let near = 1; // Cosmos's Distance: how much nearer than the whole cluster needs
  let zoomed = 1; // the wheel's or a pinch's zoom, on top of Distance; Distance and leaving put it back to 1
  let zoomedNow = 1; // that, eased, so zooming glides
  const ZOOM_MOST = 5; // nearer than the whole cluster, at most
  // Cosmos fits the whole cluster, corner names and room around them (110 up and down, 102 across), into the screen left between `room`:
  // what Cosmos's head takes at the top and its hint at the bottom, in pixels. Looking off the middle sets it in that gap.
  let room = [0, 0];
  const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const cosmosDistance = (z = zoomed) => Math.max(110 / (TAN * Math.max(0.2, 1 - (room[0] + room[1]) / height)), 102 / (TAN * camera.aspect)) / (near * z); // across: thoughts spread to ±90
  // In Drift a thought is inside a small star of the cluster, picked at random: Cosmos zooms out of it, and the way back
  // dives into it again. A new thought gets a new one.
  let small = -1;
  let smallFor = -1;
  function smallOf(i) {
    if (i !== smallFor) {
      smallFor = i;
      do small = RESERVED + Math.floor(Math.random() * (COUNT - RESERVED)); while (beacon[small] !== 0 || small % 50 === 0); // in the cluster, and not one keeping a thought company
    }
    return new THREE.Vector3().fromArray(gathered, small * 3);
  }
  let diveTo = null; // where the last dive in was headed
  const cosmosPivot = (z = zoomed) => cluster.clone().add(along(0, (room[0] - room[1]) / height * cosmosDistance(z) * TAN, 0, pose));
  const facing = (target) => new THREE.Quaternion().setFromRotationMatrix(matrix.lookAt(camera.position, target, along(0, 1, 0)));

  /** One movement: turn to `turnTo` while backing off to `distance` from `pivot`, which ends up dead ahead. */
  function fly(pivot, distance, turnTo, options) {
    const from = camera.position.clone().sub(pivot);
    const back = along(0, 0, 1);
    const distanceFrom = from.dot(back);
    flight = {
      t: 0, pivot, distance, distanceFrom, turnTo, turnFrom: camera.quaternion.clone(),
      aside: from.addScaledVector(back, -distanceFrom), // how far off centre it starts
      gatherFrom: uniforms.uGather.value, turning: 1, ...options,
    };
  }

  function stop() {
    speed.set(0, 0, 0);
    speedToCome.set(0, 0, 0);
    swing.set(0, 0);
    swingToCome.set(0, 0);
  }

  function stepFlight(dt) {
    const { smootherstep, lerp } = THREE.MathUtils;
    const t = flight.t = still.matches ? 1 : Math.min(flight.t + dt / flight.seconds, 1);
    const e = smootherstep(t ** flight.rush, 0, 1);
    // Turning can finish early, leaving a straight run in: then everything streams out from the one point ahead.
    const aimed = flight.turning < 1 ? smootherstep(Math.min(t / flight.turning, 1), 0, 1) : e;
    camera.quaternion.slerpQuaternions(flight.turnFrom, flight.turnTo, aimed);
    camera.position.copy(flight.pivot)
      .add(along(0, 0, lerp(flight.distanceFrom, flight.distance, e)))
      .addScaledVector(flight.aside, 1 - aimed);
    uniforms.uGather.value = lerp(flight.gatherFrom, flight.gatherTo, smootherstep(t, ...flight.gathering));
    stop();
    if (t < 1) return;
    inside = flight.gatherTo === 0;
    flight = null;
  }

  /** Rush straight ahead. Returns how fast, 0 to 1. */
  function stepRush(dt) {
    const { smootherstep } = THREE.MathUtils;
    rush += dt / RUSH.seconds;
    const fast = smootherstep(rush, 0, 0.35) * (1 - smootherstep(rush, 0.4, 1));
    camera.position.addScaledVector(camera.getWorldDirection(step), fast * RUSH.speed * dt);
    if (rush >= 1) rush = null;
    return fast;
  }

  /** Keep each thought's button over its star. */
  function placeLabels() {
    camera.updateMatrixWorld();
    labels.forEach((label, i) => {
      const at = placeOf(i).applyMatrix4(camera.matrixWorldInverse);
      label.hidden = at.z > -1; // behind the camera
      at.applyMatrix4(camera.projectionMatrix);
      const x = (at.x + 1) / 2 * width;
      label.style.transform = `translate(${x}px, ${(1 - at.y) / 2 * height}px)`;
      const edge = Math.min(140, width * 0.32); // slide the title in from the sides of the screen
      label.style.setProperty('--nudge', `${THREE.MathUtils.clamp(x, edge, width - edge) - x}px`);
      label.classList.toggle('flip', x > width - 290); // a hover card there opens to the left
    });
  }

  let width = 0;
  let height = 0;
  let stale = true; // resizing wipes the canvas, so the next frame can't be skipped

  function resize() {
    // The canvas, not the window: on phones the window changes height whenever the address bar slides away.
    if (canvas.clientWidth === width && canvas.clientHeight === height && Math.min(devicePixelRatio, 2) === uniforms.uPixelRatio.value) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    stale = true;
    const ratio = Math.min(devicePixelRatio, 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(uniforms.uResolution.value);
    uniforms.uPixelRatio.value = ratio;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    refit();
  }

  /** In Cosmos, stand where the whole cluster fits, at once. */
  function refit() {
    if (inside || flight) return;
    camera.quaternion.copy(pose);
    camera.position.copy(cosmosPivot(zoomedNow)).add(along(0, 0, cosmosDistance(zoomedNow), pose));
    lastPosition.copy(camera.position);
  }
  addEventListener('resize', resize);
  resize();

  let last = performance.now();
  let awake = true; // false while the stars can't be seen, so nothing is drawn
  renderer.setAnimationLoop((now) => {
    if (!awake) return;
    // When nothing but the slow drift is left, fewer frames look the same and spare the battery.
    const quiet = !flight && rush === null && speed.length() + speedToCome.length() < 0.1 && swing.length() + swingToCome.length() < 0.003
      && lean.distanceTo(pointer) < 0.01 && gaze.distanceTo(aim) < 0.01 && Math.abs(zoomedNow - zoomed) < 1e-4;
    if (quiet && !stale && now - last < 30) return;
    stale = false;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    if (flight) stepFlight(dt);
    // Zooming in Cosmos: glide nearer or further along the same line, the cluster still head-on.
    if (!inside && !flight && Math.abs(zoomedNow - zoomed) >= 1e-4) {
      zoomedNow += (zoomed - zoomedNow) * (still.matches ? 1 : 1 - Math.exp(-8 * dt));
      camera.position.copy(cosmosPivot(zoomedNow)).add(along(0, 0, cosmosDistance(zoomedNow), pose));
    }
    const fast = uniforms.uFast.value = rush === null ? 0 : stepRush(dt);
    camera.fov += (FOV + RUSH.widen * fast - camera.fov) * (1 - Math.exp(-8 * dt));
    camera.updateProjectionMatrix();
    const decay = Math.exp(-DAMPING * dt);
    speed.addScaledVector(speedToCome, 1 - decay);
    speedToCome.multiplyScalar(decay);
    swing.addScaledVector(swingToCome, 1 - decay);
    swingToCome.multiplyScalar(decay);
    camera.position.addScaledVector(speed, (1 - decay) / DAMPING);
    speed.multiplyScalar(decay);
    camera.rotateY(swing.x * (1 - decay) / DAMPING);
    camera.rotateX(swing.y * (1 - decay) / DAMPING);
    swing.multiplyScalar(decay);

    // The mouse only leans the view. It is undone after drawing, so it never adds up.
    const { x, y } = lean.lerp(pointer, 1 - Math.exp(-2.5 * dt));
    const basePosition = camera.position.clone();
    const baseTurn = camera.quaternion.clone();
    const out = uniforms.uGather.value;
    // Among the stars, look towards the mouse. Outside, step that way around the cluster, still facing it.
    const tilt = (up, left) => turned.setFromAxisAngle(along(0, 1, 0, baseTurn), left).multiply(new THREE.Quaternion().setFromAxisAngle(along(1, 0, 0, baseTurn), up));
    camera.quaternion.premultiply(tilt(y * 0.02 * (1 - out), -x * 0.03 * (1 - out)));
    tilt(-y * 0.12 * out, x * 0.16 * out);
    camera.quaternion.premultiply(turned);
    camera.position.sub(cluster).applyQuaternion(turned).add(cluster);
    // Close up, Cosmos looks around too: the view slides towards the mouse, until the edge of the cluster and its names shows.
    gaze.lerp(aim, still.matches ? 1 : 1 - Math.exp(-2 * dt));
    const half = basePosition.distanceTo(cluster) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); // of the height in view
    const edge = 120; // past the corner names, which sit 84 out, so they clear the header and dock too
    camera.position.add(along(gaze.x * Math.max(0, edge - half * camera.aspect) * out, gaze.y * Math.max(0, edge - half) * out, 0));

    // Trails come from how the camera really moved. Capped, so a burst of scrolling doesn't smear the whole sky.
    if (dt > 0) {
      uniforms.uCameraVelocity.value.copy(camera.position).sub(lastPosition).divideScalar(dt).clampLength(0, flight ? 60 : 25 + RUSH.speed * fast);
      turned.copy(lastTurn).invert().multiply(camera.quaternion);
      uniforms.uCameraSpin.value.set(turned.x, turned.y, turned.z).multiplyScalar(2 * Math.sign(turned.w) / dt).clampLength(0, 0.6);
    }
    // No trails in Cosmos, or on any flight outwards (to Cosmos, or from it out to Trails, where the stars just fade).
    // Diving back in, they come once the turn is done and the run is straight.
    const diving = flight?.gatherTo === 0;
    const trails = diving ? THREE.MathUtils.smoothstep(flight.t, flight.turning, flight.turning + 0.2) : flight ? 0 : uniforms.uCalm.value;
    uniforms.uExposure.value = still.matches ? 0 : EXPOSURE * trails;

    if (!still.matches) {
      if (inside) { // never quite at rest
        step.copy(along(0, 0, -0.1 * dt, baseTurn));
        camera.position.add(step);
        basePosition.add(step);
      }
      uniforms.uTime.value += dt;
    }
    lastPosition.copy(camera.position);
    lastTurn.copy(camera.quaternion);

    if (inside) loose.copy(camera.position);
    else placeLabels();
    const wrap = (v) => THREE.MathUtils.euclideanModulo(v, HALF * 2); // keeps the shader precise far from home
    uniforms.uLoose.value.set(wrap(loose.x), wrap(loose.y), wrap(loose.z));
    uniforms.uFromLoose.value.copy(camera.position).sub(loose);
    uniforms.uFromCluster.value.copy(camera.position).sub(cluster);
    uniforms.uCalm.value += ((diving ? 0 : calm) - uniforms.uCalm.value) * (1 - Math.exp(-5 * dt)); // nothing dimmed where we're headed
    renderer.render(scene, camera);
    camera.position.copy(basePosition);
    camera.quaternion.copy(baseTurn);
  });

  return {
    camera,
    /** Nudge the camera at once; it coasts `distance` units along (x, y, z), in its own directions. */
    push(x, y, z, distance) {
      if (inside) speed.add(step.set(x, y, z).normalize().multiplyScalar(distance * DAMPING).applyQuaternion(camera.quaternion));
    },
    /** Ease slowly forward (or back, if negative), whichever way the camera faces. */
    glide(distance) {
      if (inside) speedToCome.addScaledVector(camera.getWorldDirection(step), distance * DAMPING);
    },
    /** Turn slowly on the spot, by degrees to the left and degrees up. */
    rotate(left, up) {
      if (!inside) return; // Drift's moves never reach Cosmos, whose view stays head-on
      swingToCome.x += THREE.MathUtils.degToRad(left) * DAMPING;
      swingToCome.y += THREE.MathUtils.degToRad(up) * DAMPING;
    },
    /** Rush ahead at high speed, then slow down again. */
    rush() { if (inside) rush = 0; },
    /** Where the mouse is, from -1 to 1 across and up the window. */
    setPointer(x, y) {
      if (!still.matches) pointer.set(x, y);
      if (near * zoomed > 1) aim.set(x, y);
    },
    /** Pull back from thought `i` until the whole cluster is in view. */
    leave(i) {
      rush = null;
      const from = inside; // out of a thought; otherwise already out, like coming back from Trails, which is quicker
      let turnTo = camera.quaternion.clone();
      if (inside) {
        // Curve a little to the side and above on the way out.
        turnTo.premultiply(turned.setFromAxisAngle(along(1, 0, 0), -0.22)).premultiply(turned.setFromAxisAngle(along(0, 1, 0), 0.6));
        pose.copy(turnTo);
        uniforms.uPose.value.setFromMatrix4(matrix.makeRotationFromQuaternion(pose));
        cluster.copy(camera.position).sub(smallOf(i).applyQuaternion(pose)); // so thought i's small star is right here
      } else turnTo = pose.clone(); // from anywhere else (a flight cut short), still end up facing the cluster head-on, never from its side
      inside = false;
      zoomed = zoomedNow = 1; // Cosmos opens at its Distance
      fly(cosmosPivot(), cosmosDistance(), turnTo, from ? { seconds: 4.4, rush: 0.75, gathering: [0.04, 0.5], gatherTo: 1 } : { seconds: 1.5, rush: 1, gathering: [0, 1], gatherTo: 1 });
    },
    /** The pixels at the top and bottom of the screen that Cosmos's cluster keeps clear of. */
    setRoom(top, bottom) {
      room = [top, bottom];
      refit();
    },
    /** Cosmos's Distance: `n` times nearer than the whole cluster needs. */
    setNear(n) {
      near = n;
      zoomed = zoomedNow = 1; // a Distance chosen: its own, unzoomed
      if (n === 1) aim.set(0, 0); // so the view eases back to the middle on the way out
      if (!inside && flight?.gatherTo !== 0) fly(cosmosPivot(), cosmosDistance(), pose.clone(), { seconds: 1.2, rush: 1, gathering: [0, 1], gatherTo: 1 });
    },
    /** Zoom Cosmos in (`factor` over 1) or out, from its Distance to ZOOM_MOST nearer than the whole cluster. */
    zoom(factor) {
      if (inside || flight?.gatherTo === 0) return; // only in Cosmos, and not on the way into a thought
      zoomed = THREE.MathUtils.clamp(zoomed * factor, 1, Math.max(1, ZOOM_MOST / near));
      if (near * zoomed <= 1.001) aim.set(0, 0); // all the way out: back to the middle
    },
    /** From Cosmos, fly far back, quickly. */
    away() {
      if (!inside) fly(cosmosPivot(), cosmosDistance() * 5, pose.clone(), { seconds: 1.5, rush: 1, gathering: [0, 1], gatherTo: 1 });
    },
    /** Fly into thought `i`. */
    /** Fly into thought `i`'s small star; with `star`, into the thought's own star instead, as when it was clicked. */
    enter(i, star = false) {
      if (inside) return;
      const target = diveTo = star ? placeOf(i) : smallOf(i).applyQuaternion(pose).add(cluster);
      if (uniforms.uGather.value === 1) loose.copy(target); // none of the loose stars are showing, so they can move
      fly(target, 0, facing(target), { seconds: 3, rush: 1, gathering: [0.45, 0.95], gatherTo: 0, turning: 0.4 });
    },
    /** Where on screen the star being dived into is, or null once it is behind the camera. */
    spot() {
      if (!diveTo) return null;
      const at = diveTo.clone().applyMatrix4(camera.matrixWorldInverse);
      if (at.z > -1) return null;
      at.applyMatrix4(camera.projectionMatrix);
      return { x: (at.x + 1) / 2 * width, y: (1 - at.y) / 2 * height };
    },
    /** The thoughts, each { at, color, dim, light }, and the buttons to keep over them in the same order; then names, each { at, element }, kept at places of their own. */
    setThoughts(list, elements, names = []) {
      setThoughts(list);
      places.push(...names.map(({ at }) => new THREE.Vector3(...at)));
      labels = [...elements, ...names.map(({ element }) => element)];
    },
    home() {
      camera.position.set(0, 0, 0);
      camera.quaternion.identity();
      lastPosition.copy(camera.position);
      lastTurn.copy(camera.quaternion);
      stop();
      flight = rush = null;
      inside = true;
      uniforms.uGather.value = 0;
    },
    setCalm: (on) => { calm = on ? 1 : 0; },
    /** Stop drawing while hidden. Moves asked for meanwhile are dropped, so waking doesn't set off a pile of them. */
    setAwake(on) {
      if (on && !awake) { stop(); rush = null; stale = true; }
      if (!on && flight) { flight.t = 1; stepFlight(0); } // land a flight now, or it waits half-done and the next one starts from there
      awake = on;
    },
    setColor: (value) => uniforms.uColor.value.setStyle(value, THREE.LinearSRGBColorSpace),
  };
}
