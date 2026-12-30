'use strict';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = 800;
const H = 600;

// ── Input ─────────────────────────────────────────────────────────────────────
const keys = {};
const justPressed = {};
const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];

window.addEventListener('keydown', e => {
  if (GAME_KEYS.includes(e.code)) e.preventDefault();  // evita el scroll de la página
  if (!keys[e.code]) justPressed[e.code] = true;       // ignora la autorrepetición
  keys[e.code] = true;
});

window.addEventListener('keyup', e => {
  keys[e.code] = false;
});

function pressed(code) {
  const val = justPressed[code];
  justPressed[code] = false;
  return val;
}

// ── Utils ─────────────────────────────────────────────────────────────────────
const wrap  = (v, max) => ((v % max) + max) % max;
const dist  = (a, b)   => Math.hypot(a.x - b.x, a.y - b.y);
const rand  = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));

// ── Bullet ────────────────────────────────────────────────────────────────────
class Bullet {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    const SPEED = 520;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
    this.ttl  = 1.1;
    this.radius = 2;
    this.dead = false;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Asteroid ──────────────────────────────────────────────────────────────────
const RADII  = [0, 16, 30, 50];   // por tamaño 1, 2, 3
const SPEEDS = [0, 85, 55, 32];   // velocidad base por tamaño
const POINTS = [0, 100, 50, 20];  // puntos por tamaño

// Siluetas fijas para asteroides grandes: vértices normalizados (radio 1)
const LARGE_SHAPES = [
  [
    [-0.05, -0.98], [ 0.50, -0.81], [ 0.39, -0.20], [ 0.97, -0.02], [ 0.80,  0.60],
    [ 0.30,  0.58], [ 0.05,  0.98], [-0.64,  0.63], [-0.97,  0.04], [-0.81, -0.58],
  ],
];
const LARGE_SHAPE_CHANCE = 0.35;  // probabilidad de que uno grande use silueta fija

class Asteroid {
  constructor(x, y, size = 3) {
    this.x    = x;
    this.y    = y;
    this.size = size;
    this.radius = RADII[size];
    this.dead = false;

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    if (size === 3 && Math.random() < LARGE_SHAPE_CHANCE) {
      const shape = LARGE_SHAPES[randInt(0, LARGE_SHAPES.length - 1)];
      this.verts = shape.map(([vx, vy]) => [vx * this.radius, vy * this.radius]);
      return;
    }

    // Polígono irregular
    const n = randInt(8, 13);
    this.verts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt) {
    this.x   = wrap(this.x + this.vx * dt, W);
    this.y   = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split() {
    if (this.size <= 1) return [];
    return [
      new Asteroid(this.x, this.y, this.size - 1),
      new Asteroid(this.x, this.y, this.size - 1),
    ];
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';
    ctx.beginPath();
    ctx.moveTo(this.verts[0][0], this.verts[0][1]);
    for (let i = 1; i < this.verts.length; i++)
      ctx.lineTo(this.verts[i][0], this.verts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

// ── Power-ups ─────────────────────────────────────────────────────────────────
const TRIPLE_SHOT_CHANCE   = 0.1;  // probabilidad de aparecer por asteroide destruido
const TRIPLE_SHOT_DURATION = 10;   // segundos
const TRIPLE_SHOT_SPREAD   = 0.2;  // radianes entre balas del abanico
const TRIPLE_SHOT_COLOR    = '#4df3ff';

const SHIELD_DURATION   = 5;   // segundos
const SHIELD_RADIUS     = 25;  // rodea la nave completa (la nariz está a 20 px)
const SHIELD_HIT_GRACE  = 1;   // segundos de invencibilidad tras absorber un golpe
const SHIELD_COLOR      = '#7dff8a';

const SLOW_MOTION_DURATION = 6;    // segundos
const SLOW_MOTION_FACTOR   = 0.5;  // fracción de la velocidad normal de los asteroides
const SLOW_MOTION_COLOR    = '#c58bff';

const NOVA_CHANCE         = 0.02;  // probabilidad de aparecer por asteroide destruido
const NOVA_BLAST_DURATION = 0.6;   // segundos que dura la onda expansiva
const NOVA_COLOR          = '#ffb347';

const HYPER_CHANCE   = 0.25;   // probabilidad de aparecer por asteroide grande destruido
const HYPER_DURATION = 8;      // segundos
const HYPER_THRUST   = 1170;   // px/s² (4,5 veces la aceleración normal)
const HYPER_DRAG     = 0.972;  // frena más que el normal para poder maniobrar; velocidad máxima ≈ el doble
const HYPER_COLOR    = '#ff5fa2';

const POWER_UP_COLORS = {
  triple: TRIPLE_SHOT_COLOR,
  shield: SHIELD_COLOR,
  slow:   SLOW_MOTION_COLOR,
  nova:   NOVA_COLOR,
  hyper:  HYPER_COLOR,
};

class PowerUp {
  constructor(x, y, type) {
    this.x = x;
    this.y = y;
    this.type = type;  // 'triple' | 'shield' | 'slow' | 'nova' | 'hyper'
    const angle = rand(0, Math.PI * 2);
    const SPEED = 25;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
    this.ttl    = 10;
    this.radius = 12;
    this.dead   = false;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    // Parpadeo cuando está por desaparecer
    if (this.ttl < 3 && Math.floor(this.ttl * 8) % 2 === 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.strokeStyle = POWER_UP_COLORS[this.type];
    ctx.lineWidth   = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    if (this.type === 'shield') {
      // Emblema de escudo
      ctx.moveTo(-5, -5);
      ctx.lineTo( 5, -5);
      ctx.lineTo( 5,  1);
      ctx.lineTo( 0,  7);
      ctx.lineTo(-5,  1);
      ctx.closePath();
    } else if (this.type === 'slow') {
      // Manecillas de reloj; el círculo exterior hace de esfera
      ctx.moveTo(0, -8);
      ctx.lineTo(0,  0);
      ctx.lineTo(5,  3);
    } else if (this.type === 'nova') {
      // Estallido: ocho rayos, alternando largos y cortos
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        const r = i % 2 === 0 ? 9 : 6;
        ctx.moveTo(Math.cos(a) * 2, Math.sin(a) * 2);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
    } else if (this.type === 'hyper') {
      // Doble galón hacia arriba
      for (const y of [-1, 6]) {
        ctx.moveTo(-5, y);
        ctx.lineTo( 0, y - 6);
        ctx.lineTo( 5, y);
      }
    } else {
      // Tres líneas en abanico hacia arriba
      for (const offset of [-0.5, 0, 0.5]) {
        const a = -Math.PI / 2 + offset;
        ctx.moveTo(0, 6);
        ctx.lineTo(Math.cos(a) * 13, 6 + Math.sin(a) * 13);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
}

// ── Ship ──────────────────────────────────────────────────────────────────────
class Ship {
  constructor() {
    // Segundos restantes; fuera de reset() para conservarlos entre niveles
    this.tripleShot = 0;
    this.shield     = 0;
    this.slowMotion = 0;
    this.hyper      = 0;
    this.nova       = false;  // bomba guardada; se conserva también al perder una vida
    this.reset();
  }

  reset() {
    this.x      = W / 2;
    this.y      = H / 2;
    this.angle  = -Math.PI / 2;
    this.vx     = 0;
    this.vy     = 0;
    this.radius = 12;
    this.thrusting     = false;
    this.invincible    = 3;
    this.shootCooldown = 0;
    this.dead          = false;
  }

  update(dt) {
    if (this.dead) return;
    if (this.invincible    > 0) this.invincible    -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.tripleShot    > 0) this.tripleShot    -= dt;
    if (this.shield        > 0) this.shield        -= dt;
    if (this.slowMotion    > 0) this.slowMotion    -= dt;
    if (this.hyper         > 0) this.hyper         -= dt;

    const ROT   = 3.5;   // rad/s
    const THRUST = this.hyper > 0 ? HYPER_THRUST : 260;  // px/s²
    const DRAG   = this.hyper > 0 ? HYPER_DRAG   : 0.987;

    if (keys['ArrowLeft'])  this.angle -= ROT * dt;
    if (keys['ArrowRight']) this.angle += ROT * dt;

    this.thrusting = !!keys['ArrowUp'];
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    this.vx *= DRAG;
    this.vy *= DRAG;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot() {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21;
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    const offsets = this.tripleShot > 0 ? [-TRIPLE_SHOT_SPREAD, 0, TRIPLE_SHOT_SPREAD] : [0];
    return offsets.map(offset => new Bullet(ox, oy, this.angle + offset));
  }

  drawShield() {
    // Parpadeo cuando está por agotarse
    if (this.shield < 1.5 && Math.floor(this.shield * 8) % 2 === 0) return;

    ctx.save();
    ctx.beginPath();
    ctx.arc(this.x, this.y, SHIELD_RADIUS, 0, Math.PI * 2);
    ctx.globalAlpha = 0.12;
    ctx.fillStyle   = SHIELD_COLOR;
    ctx.fill();
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(this.shield * 10);  // pulso de energía
    ctx.strokeStyle = SHIELD_COLOR;
    ctx.lineWidth   = 2;
    ctx.stroke();
    ctx.restore();
  }

  draw() {
    if (this.dead) return;
    if (this.shield > 0) this.drawShield();
    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';

    // Silueta clásica: triángulo con muesca trasera
    ctx.beginPath();
    ctx.moveTo( 20,  0);   // nariz
    ctx.lineTo(-12, -9);   // ala izquierda
    ctx.lineTo( -7,  0);   // muesca trasera
    ctx.lineTo(-12,  9);   // ala derecha
    ctx.closePath();
    ctx.stroke();

    // Llama del propulsor
    if (this.thrusting && Math.random() > 0.35) {
      const hyper = this.hyper > 0;
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8 - (hyper ? rand(18, 32) : rand(6, 14)), 0);
      ctx.lineTo(-8,  4);
      ctx.strokeStyle = hyper ? HYPER_COLOR : 'rgba(255, 130, 0, 0.85)';
      ctx.stroke();
    }

    ctx.restore();
  }
}

// ── Partículas (explosión) ────────────────────────────────────────────────────
class Particle {
  constructor(x, y) {
    this.x  = x;
    this.y  = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx   = Math.cos(angle) * speed;
    this.vy   = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl  = this.life;
    this.dead = false;
  }

  update(dt) {
    this.x  += this.vx * dt;
    this.y  += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    const alpha = this.ttl / this.life;
    ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}

// ── Estado del juego ──────────────────────────────────────────────────────────
let ship, bullets, asteroids, particles, powerUps;
let powerUpSpawned;  // el disparo triple aparece como máximo una vez por partida
let shieldDropIn;    // asteroides por destruir hasta que aparezca el escudo del nivel
let slowDropIn;      // asteroides grandes por destruir hasta que aparezca el slow motion del nivel
let novaBlast;       // onda expansiva en curso ({ x, y, ttl }) o null
let score, lives, level;
let state;      // 'playing' | 'dead' | 'gameover'
let deadTimer;

function spawnAsteroids(count) {
  const SAFE_DIST = 130;
  for (let i = 0; i < count; i++) {
    let x, y;
    do {
      x = rand(0, W);
      y = rand(0, H);
    } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
    asteroids.push(new Asteroid(x, y, 3));
  }
  // Un escudo por nivel, en una destrucción al azar. Cada asteroide grande equivale a
  // 7 destrucciones (1 + 2 + 4); se excluye la última porque termina el nivel.
  shieldDropIn = randInt(1, count * 7 - 1);
  // Un slow motion por nivel, al destruir uno de los asteroides grandes al azar
  slowDropIn = randInt(1, count);
}

function initGame() {
  ship          = new Ship();
  bullets   = [];
  asteroids = [];
  particles = [];
  powerUps  = [];
  powerUpSpawned = false;
  novaBlast = null;
  score  = 0;
  lives  = 3;
  level  = 1;
  state  = 'playing';
  spawnAsteroids(4);
}

// Los power-ups sin recoger se conservan hasta que caduquen, y novaBlast hasta terminar
// su animación (la bomba completa el nivel en el mismo fotograma en que detona)
function nextLevel() {
  level++;
  bullets   = [];
  particles = [];
  ship.reset();
  spawnAsteroids(3 + level);
}

function explode(x, y, count = 8) {
  for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
}

// Marca el asteroide como destruido y devuelve sus fragmentos
function destroyAsteroid(a) {
  a.dead = true;
  score += POINTS[a.size];
  explode(a.x, a.y, a.size * 5);
  if (!powerUpSpawned && Math.random() < TRIPLE_SHOT_CHANCE) {
    powerUpSpawned = true;
    powerUps.push(new PowerUp(a.x, a.y, 'triple'));
  }
  if (--shieldDropIn === 0) powerUps.push(new PowerUp(a.x, a.y, 'shield'));
  if (a.size === 3 && --slowDropIn === 0) powerUps.push(new PowerUp(a.x, a.y, 'slow'));
  // Como máximo una hiperpropulsión en pantalla
  if (a.size === 3 && !powerUps.some(p => p.type === 'hyper') && Math.random() < HYPER_CHANCE)
    powerUps.push(new PowerUp(a.x, a.y, 'hyper'));
  // Solo una bomba a la vez, guardada o en pantalla
  if (!ship.nova && !powerUps.some(p => p.type === 'nova') && Math.random() < NOVA_CHANCE)
    powerUps.push(new PowerUp(a.x, a.y, 'nova'));
  return a.split();
}

// Destruye todos los asteroides sin dejar fragmentos
function detonateNova() {
  const last = asteroids[asteroids.length - 1];
  asteroids.forEach(a => destroyAsteroid(a));
  asteroids = [];
  // Los fragmentos que no llegan a existir no cuentan: si el escudo del nivel seguía
  // pendiente, se suelta ahora
  if (shieldDropIn > 0) {
    shieldDropIn = 0;
    powerUps.push(new PowerUp(last.x, last.y, 'shield'));
  }
  ship.nova = false;  // después de destruirlos, para que una bomba no suelte otra
  novaBlast = { x: ship.x, y: ship.y, ttl: NOVA_BLAST_DURATION };
}

function killShip() {
  explode(ship.x, ship.y, 14);
  ship.dead = true;
  ship.tripleShot = 0;
  ship.slowMotion = 0;
  ship.hyper      = 0;
  lives--;
  if (lives <= 0) {
    state = 'gameover';
  } else {
    state     = 'dead';
    deadTimer = 2;
  }
}

// ── Update ────────────────────────────────────────────────────────────────────
function update(dt) {
  if (state === 'gameover') {
    if (pressed('Space')) initGame();
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    return;
  }

  if (state === 'dead') {
    deadTimer -= dt;
    pressed('KeyB');  // descarta la pulsación para que no detone al reaparecer
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    asteroids.forEach(a => a.update(dt));
    powerUps.forEach(p => p.update(dt));
    powerUps = powerUps.filter(p => !p.dead);
    if (deadTimer <= 0) { state = 'playing'; ship.reset(); }
    return;
  }

  // Disparar
  if (pressed('Space')) {
    bullets.push(...ship.tryShoot());
  }

  if (novaBlast) {
    novaBlast.ttl -= dt;
    if (novaBlast.ttl <= 0) novaBlast = null;
  }

  // Bomba Nova
  if (pressed('KeyB') && ship.nova) detonateNova();

  ship.update(dt);
  bullets.forEach(b => b.update(dt));
  // El slow motion solo frena a los asteroides
  const asteroidDt = ship.slowMotion > 0 ? dt * SLOW_MOTION_FACTOR : dt;
  asteroids.forEach(a => a.update(asteroidDt));
  particles.forEach(p => p.update(dt));
  powerUps.forEach(p => p.update(dt));

  bullets   = bullets.filter(b => !b.dead);
  particles = particles.filter(p => !p.dead);

  // Bala vs asteroide
  const newAsteroids = [];
  for (const b of bullets) {
    for (const a of asteroids) {
      if (!a.dead && !b.dead && dist(b, a) < a.radius) {
        b.dead = true;
        newAsteroids.push(...destroyAsteroid(a));
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead).concat(newAsteroids);
  bullets   = bullets.filter(b => !b.dead);

  // Nave vs power-up
  for (const p of powerUps) {
    if (!p.dead && dist(ship, p) < ship.radius + p.radius) {
      p.dead = true;
      if (p.type === 'shield') ship.shield = SHIELD_DURATION;
      else if (p.type === 'slow') ship.slowMotion = SLOW_MOTION_DURATION;
      else if (p.type === 'nova') ship.nova = true;
      else if (p.type === 'hyper') ship.hyper = HYPER_DURATION;
      else ship.tripleShot = TRIPLE_SHOT_DURATION;
    }
  }
  powerUps = powerUps.filter(p => !p.dead);

  // Nave vs asteroide
  if (ship.invincible <= 0) {
    const shielded  = ship.shield > 0;
    const hitRadius = shielded ? SHIELD_RADIUS : ship.radius;
    const hit = asteroids.find(a => dist(ship, a) < hitRadius + a.radius * 0.82);
    if (hit && shielded) {
      // El escudo absorbe el golpe y se rompe; el asteroide se parte
      ship.shield     = 0;
      ship.invincible = SHIELD_HIT_GRACE;
      const fragments = destroyAsteroid(hit);
      asteroids = asteroids.filter(a => !a.dead).concat(fragments);
    } else if (hit) {
      killShip();
    }
  }

  // Nivel completado
  if (asteroids.length === 0) nextLevel();
}

// ── Draw ──────────────────────────────────────────────────────────────────────
function drawLifeIcon(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth   = 1.2;
  ctx.lineJoin    = 'round';
  ctx.beginPath();
  ctx.moveTo( 9,  0);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-3,  0);
  ctx.lineTo(-6,  5);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawHUD() {
  ctx.fillStyle = '#fff';
  ctx.font = '15px monospace';

  ctx.textAlign = 'left';
  ctx.fillText(`SCORE  ${score}`, 14, 26);

  ctx.textAlign = 'center';
  ctx.fillText(`NIVEL ${level}`, W / 2, 26);

  for (let i = 0; i < lives; i++)
    drawLifeIcon(W - 16 - i * 22, 18);

  ctx.textAlign = 'left';
  if (ship.tripleShot > 0) {
    ctx.fillStyle = TRIPLE_SHOT_COLOR;
    ctx.fillText(`TRIPLE ${Math.ceil(ship.tripleShot)}s`, 14, 48);
  }
  if (ship.shield > 0) {
    ctx.fillStyle = SHIELD_COLOR;
    ctx.fillText(`ESCUDO ${Math.ceil(ship.shield)}s`, 14, 70);
  }
  if (ship.slowMotion > 0) {
    ctx.fillStyle = SLOW_MOTION_COLOR;
    ctx.fillText(`LENTO ${Math.ceil(ship.slowMotion)}s`, 14, 92);
  }
  if (ship.nova) {
    ctx.fillStyle = NOVA_COLOR;
    ctx.fillText('NOVA [B]', 14, 114);
  }
  if (ship.hyper > 0) {
    ctx.fillStyle = HYPER_COLOR;
    ctx.fillText(`HIPER ${Math.ceil(ship.hyper)}s`, 14, 136);
  }
}

function drawNovaBlast() {
  const fade = novaBlast.ttl / NOVA_BLAST_DURATION;  // de 1 a 0
  ctx.save();
  ctx.fillStyle   = NOVA_COLOR;
  ctx.globalAlpha = 0.35 * fade;
  ctx.fillRect(0, 0, W, H);
  // El anillo llega a cubrir la pantalla desde cualquier posición
  ctx.globalAlpha = fade;
  ctx.strokeStyle = NOVA_COLOR;
  ctx.lineWidth   = 4;
  ctx.beginPath();
  ctx.arc(novaBlast.x, novaBlast.y, (1 - fade) * Math.hypot(W, H), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawOverlay(title, sub) {
  ctx.textAlign   = 'center';
  ctx.fillStyle   = '#fff';
  ctx.font        = 'bold 46px monospace';
  ctx.fillText(title, W / 2, H / 2 - 18);
  ctx.font        = '18px monospace';
  ctx.fillStyle   = 'rgba(255,255,255,0.65)';
  ctx.fillText(sub, W / 2, H / 2 + 22);
}

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  particles.forEach(p => p.draw());
  asteroids.forEach(a => a.draw());
  powerUps.forEach(p => p.draw());
  bullets.forEach(b => b.draw());
  ship.draw();
  if (novaBlast) drawNovaBlast();

  drawHUD();

  if (state === 'gameover')
    drawOverlay('GAME OVER', `PUNTAJE: ${score}   —   ESPACIO PARA REINICIAR`);
}

// ── Loop principal ────────────────────────────────────────────────────────────
let lastTime = null;

function loop(ts) {
  const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

initGame();
requestAnimationFrame(loop);
