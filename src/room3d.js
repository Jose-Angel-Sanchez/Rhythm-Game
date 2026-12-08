const ROOM_NEAR = -7;
const ROOM_FAR = -15;
const HALF_Y = 4;
const RADIUS = 0.6;
const GRAVITY = 9;
const MIN_HIT_RADIUS = 26;

let THREE = null;
let loading = null;
let renderer;
let scene;
let camera;
let room;
let roomMaterial;
let halfX = 4;
let size = { width: 0, height: 0 };
const balls = new Map();
let clock = 0;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const isReady = () => Boolean(renderer);

export function load() {
  loading ??= import('./vendor/three.module.min.js')
    .then((module) => {
      THREE = module;
      setup();
    })
    .catch(() => {
      loading = null;
    });
  return loading;
}

function setup() {
  const canvas = document.createElement('canvas');
  canvas.id = 'room3d';
  canvas.hidden = true;
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, 1, 0.1, 60);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 1.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(3, 6, 2);
  scene.add(sun);
  roomMaterial = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.35 });
}

function buildRoom() {
  if (room) {
    scene.remove(room);
    room.geometry.dispose();
  }
  const points = [];
  const line = (a, b) => points.push(...a, ...b);
  const floor = -HALF_Y;
  for (let x = -halfX; x <= halfX + 1e-6; x += halfX / 4) {
    line([x, floor, ROOM_NEAR], [x, floor, ROOM_FAR]);
    line([x, floor, ROOM_FAR], [x, HALF_Y, ROOM_FAR]);
    line([x, HALF_Y, ROOM_NEAR], [x, HALF_Y, ROOM_FAR]);
  }
  for (let z = ROOM_NEAR; z >= ROOM_FAR - 1e-6; z -= 1) {
    line([-halfX, floor, z], [halfX, floor, z]);
    line([-halfX, floor, z], [-halfX, HALF_Y, z]);
    line([halfX, floor, z], [halfX, HALF_Y, z]);
    line([-halfX, HALF_Y, z], [halfX, HALF_Y, z]);
  }
  for (let y = floor; y <= HALF_Y + 1e-6; y += HALF_Y / 2) {
    line([-halfX, y, ROOM_FAR], [halfX, y, ROOM_FAR]);
    line([-halfX, y, ROOM_NEAR], [-halfX, y, ROOM_FAR]);
    line([halfX, y, ROOM_NEAR], [halfX, y, ROOM_FAR]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  room = new THREE.LineSegments(geometry, roomMaterial);
  scene.add(room);
}

function resize(width, height) {
  if (width === size.width && height === size.height) return;
  size = { width, height };
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  halfX = Math.min(7, Math.max(2.2, HALF_Y * camera.aspect));
  buildRoom();
}

function spawn(note, width, height) {
  const color = new THREE.Color(`hsl(${Math.round(note.bomb ? 355 : note.hue)}, 90%, 55%)`);
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(RADIUS, 32, 16),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.1 }),
  );
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(RADIUS, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  const spanX = halfX - RADIUS;
  const body = {
    ball,
    shadow,
    x: ((note.x / width) * 2 - 1) * spanX,
    y: (1 - (note.y / height) * 2) * (HALF_Y - RADIUS),
    z: ROOM_NEAR - 1 - Math.random() * (ROOM_NEAR - ROOM_FAR - 2),
    vx: (Math.random() - 0.5) * 3,
    vy: Math.random() * 3,
    vz: (Math.random() - 0.5) * 3,
    squash: 0,
  };
  scene.add(ball, shadow);
  balls.set(note, body);
  return body;
}

function remove(note, body) {
  scene.remove(body.ball, body.shadow);
  body.ball.geometry.dispose();
  body.ball.material.dispose();
  body.shadow.geometry.dispose();
  body.shadow.material.dispose();
  balls.delete(note);
}

function bounce(body, key, speed, min, max) {
  if (body[key] < min) {
    body[key] = min;
    body[speed] = Math.abs(body[speed]);
  } else if (body[key] > max) {
    body[key] = max;
    body[speed] = -Math.abs(body[speed]);
  }
}

export function update(active, notes, dt, width, height, hue, effects = {}) {
  if (!renderer) return;
  renderer.domElement.hidden = !active;
  if (!active) {
    for (const [note, body] of balls) remove(note, body);
    return;
  }
  resize(width, height);
  roomMaterial.color.set(`hsl(${Math.round(hue)}, 80%, 60%)`);
  const { beatPulse = 0, combo = 0, shake = 0, perfectPulse = 0, reducedMotion = false } = effects;
  const live = new Set(notes);
  for (const [note, body] of balls) if (!live.has(note)) remove(note, body);
  clock += dt;
  const motion = reducedMotion ? 0 : 1;
  const shakeX = motion ? (Math.random() - 0.5) * shake * 0.12 : 0;
  const shakeY = motion ? (Math.random() - 0.5) * shake * 0.08 : 0;
  camera.position.set(Math.sin(clock * 0.16) * 1.1 * motion + shakeX, Math.sin(clock * 0.11) * 0.55 * motion + shakeY, Math.sin(clock * 0.08) * 0.55 * motion);
  camera.lookAt(0, 0, (ROOM_NEAR + ROOM_FAR) / 2);
  const rotation = clamp(Math.sin(clock * 0.12) * 0.012 * motion + Math.min(combo, 50) * 0.0007 * motion, -Math.PI / 45, Math.PI / 45);
  camera.rotateZ(rotation);
  camera.zoom = clamp(1 + beatPulse * 0.035 * motion + perfectPulse * 0.075 * motion, 0.95, 1.08);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const projected = new THREE.Vector3();
  const focal = (height * camera.zoom) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  for (const note of notes) {
    const body = balls.get(note) || spawn(note, width, height);
    if (note.heldBy === undefined) {
      body.vy -= GRAVITY * dt;
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      body.z += body.vz * dt;
      if (body.y < -HALF_Y + RADIUS) {
        body.vy = Math.max(Math.abs(body.vy), 5 + Math.random() * 3);
        body.squash = 1;
      }
      body.squash = Math.max(0, body.squash - dt * 5);
      bounce(body, 'y', 'vy', -HALF_Y + RADIUS, HALF_Y - RADIUS);
      bounce(body, 'x', 'vx', -halfX + RADIUS, halfX - RADIUS);
      bounce(body, 'z', 'vz', ROOM_FAR + RADIUS, ROOM_NEAR - RADIUS);
    }
    const q = body.squash;
    body.ball.scale.set(1 + q * 0.35, 1 - q * 0.45, 1 + q * 0.35);
    body.ball.position.set(body.x, body.y - q * RADIUS * 0.45, body.z);
    body.shadow.position.set(body.x, -HALF_Y + 0.01, body.z);
    body.shadow.scale.setScalar(Math.max(0.3, 1 - (body.y + HALF_Y) / (HALF_Y * 2)));
    projected.set(body.x, body.y, body.z).project(camera);
    note.x = ((projected.x + 1) / 2) * width;
    note.y = ((1 - projected.y) / 2) * height;
    note.r = Math.max(MIN_HIT_RADIUS, (RADIUS * focal) / camera.position.distanceTo(body.ball.position));
  }
  renderer.render(scene, camera);
}
