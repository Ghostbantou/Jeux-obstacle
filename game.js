const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreElement = document.getElementById("score");
const levelElement = document.getElementById("level");
const highScoreElement = document.getElementById("high-score");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayText = document.getElementById("overlay-text");
const startButton = document.getElementById("start-button");
const levelBanner = document.getElementById("level-banner");
const soundButton = document.getElementById("sound-button");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const GROUND_HEIGHT = 54;
const PLAYER_RADIUS = 40;
const POINTS_PER_LEVEL = 100;
const STORAGE_KEY = "petite-fille-obstacles-record";

const keys = new Set();
const obstacles = [];
const colors = ["#ef476f", "#f78c6b", "#ffd166", "#06d6a0", "#118ab2"];
const levelThemes = [
  { name: "Ciel bleu", sky: ["#bfe3ff", "#e8f7d4"], ground: "#8ed081", groundTop: "#6db55f", decoration: "clouds" },
  { name: "Coucher de soleil", sky: ["#ffd6a5", "#fff1e6"], ground: "#f4a261", groundTop: "#e76f51", decoration: "sun" },
  { name: "Forêt enchantée", sky: ["#d0f0c0", "#f0fff4"], ground: "#6db55f", groundTop: "#4f9d69", decoration: "clouds" },
  { name: "Nuit rose", sky: ["#ffc6ff", "#fff0f6"], ground: "#c77dff", groundTop: "#9d4edd", decoration: "stars" },
  { name: "Nuit étoilée", sky: ["#364f9b", "#6a4c93"], ground: "#3d5a80", groundTop: "#2c3e50", decoration: "stars" },
];
const melodies = [
  [261.63, 329.63, 392.0, 329.63],
  [293.66, 349.23, 440.0, 349.23],
  [329.63, 392.0, 493.88, 392.0],
  [261.63, 392.0, 523.25, 392.0],
];
const bassLine = [130.81, 174.61, 196.0, 130.81];

let state = "idle";
let score = 0;
let level = 1;
let highScore = Number(localStorage.getItem(STORAGE_KEY)) || 0;
let lastTime = 0;
let spawnTimer = 0;
let spawnDelay = 0.9;
let pointerX = null;
let levelBannerTimeout;
let audioContext = null;
let soundEnabled = true;
let musicTimer = null;
let musicStep = 0;

const player = {
  x: WIDTH / 2,
  y: HEIGHT - GROUND_HEIGHT - PLAYER_RADIUS - 8,
  speed: 430,
};

const girlImage = new Image();
girlImage.src = "assets/girl.jpg";

highScoreElement.textContent = highScore;

function getLevelTheme() {
  return levelThemes[(level - 1) % levelThemes.length];
}

function getSpawnDelay() {
  return Math.max(0.32, 0.9 - (level - 1) * 0.08);
}

function getObstacleSpeed() {
  return Math.min(220 + (level - 1) * 35, 520) + Math.random() * 20;
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    audioContext = new AudioContextClass();
  }
  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function playTone(frequency, duration = 0.2, volume = 0.03, type = "sine", delay = 0) {
  if (!soundEnabled || !audioContext) return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const start = audioContext.currentTime + delay;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.03);
}

function startMusic() {
  clearInterval(musicTimer);
  musicStep = 0;
  musicTimer = setInterval(() => {
    if (state !== "running" || !soundEnabled || !audioContext) return;
    const melody = melodies[(level - 1) % melodies.length];
    const note = melody[musicStep % melody.length];
    playTone(note, 0.24, 0.025, "triangle");
    if (musicStep % 4 === 0) {
      const bass = bassLine[Math.floor(musicStep / 4) % bassLine.length];
      playTone(bass, 0.45, 0.018, "sine");
    }
    musicStep += 1;
  }, 350);
}

function stopMusic() {
  clearInterval(musicTimer);
  musicTimer = null;
}

function playLevelJingle() {
  [523.25, 659.25, 783.99].forEach((note, index) => {
    playTone(note, 0.18, 0.035, "triangle", index * 0.12);
  });
}

function playGameOverSound() {
  [392.0, 329.63, 261.63].forEach((note, index) => {
    playTone(note, 0.25, 0.035, "sine", index * 0.16);
  });
}

function showLevelBanner() {
  const theme = getLevelTheme();
  levelBanner.textContent = `Niveau ${level} · ${theme.name}`;
  levelBanner.hidden = false;
  clearTimeout(levelBannerTimeout);
  levelBannerTimeout = setTimeout(() => {
    levelBanner.hidden = true;
  }, 1400);
  playLevelJingle();
}

function resetGame() {
  score = 0;
  level = 1;
  obstacles.length = 0;
  spawnTimer = 0;
  spawnDelay = getSpawnDelay();
  pointerX = null;
  player.x = WIDTH / 2;
  scoreElement.textContent = "0";
  levelElement.textContent = "1";
  levelBanner.hidden = true;
  clearTimeout(levelBannerTimeout);
  stopMusic();
}

function startGame() {
  ensureAudio();
  resetGame();
  state = "running";
  overlay.hidden = true;
  lastTime = performance.now();
  startMusic();
}

function endGame() {
  state = "over";
  stopMusic();
  playGameOverSound();
  const finalScore = Math.floor(score);
  if (finalScore > highScore) {
    highScore = finalScore;
    localStorage.setItem(STORAGE_KEY, String(highScore));
    highScoreElement.textContent = highScore;
  }
  overlayTitle.textContent = "Partie terminée !";
  overlayText.textContent = `Tu as marqué ${finalScore} points et atteint le niveau ${level}. Essaie de battre ton record !`;
  startButton.textContent = "Rejouer";
  overlay.hidden = false;
}

function spawnObstacle() {
  const size = 46 + Math.random() * 30 + Math.min(level - 1, 5) * 3;
  const doubleChance = Math.min(0.1 + Math.max(level - 4, 0) * 0.06, 0.35);
  const count = level >= 4 && Math.random() < doubleChance ? 2 : 1;

  for (let index = 0; index < count; index += 1) {
    obstacles.push({
      x: 18 + Math.random() * (WIDTH - size - 36),
      y: -size - index * (size + 20),
      size,
      speed: getObstacleSpeed(),
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 2.5,
    });
  }
}

function circleHitsObstacle(circleX, circleY, radius, obstacle) {
  const nearestX = Math.max(obstacle.x, Math.min(circleX, obstacle.x + obstacle.size));
  const nearestY = Math.max(obstacle.y, Math.min(circleY, obstacle.y + obstacle.size));
  const dx = circleX - nearestX;
  const dy = circleY - nearestY;
  return dx * dx + dy * dy < radius * radius * 0.72;
}

function update(delta) {
  let direction = 0;
  if (keys.has("ArrowLeft") || keys.has("KeyA") || keys.has("KeyQ")) direction -= 1;
  if (keys.has("ArrowRight") || keys.has("KeyD")) direction += 1;

  if (direction !== 0) {
    pointerX = null;
    player.x += direction * player.speed * delta;
  } else if (pointerX !== null) {
    const difference = pointerX - player.x;
    player.x += Math.sign(difference) * Math.min(Math.abs(difference), player.speed * delta);
  }

  player.x = Math.max(PLAYER_RADIUS + 8, Math.min(WIDTH - PLAYER_RADIUS - 8, player.x));
  score = Math.max(0, score + delta * 10);
  scoreElement.textContent = Math.floor(score);

  const nextLevel = Math.max(1, Math.floor(score / POINTS_PER_LEVEL) + 1);
  if (nextLevel !== level) {
    level = nextLevel;
    levelElement.textContent = String(level);
    showLevelBanner();
  }

  spawnDelay = getSpawnDelay();
  spawnTimer += delta;
  if (spawnTimer >= spawnDelay) {
    spawnTimer = 0;
    spawnObstacle();
  }

  for (let index = obstacles.length - 1; index >= 0; index -= 1) {
    const obstacle = obstacles[index];
    obstacle.y += obstacle.speed * delta;
    obstacle.rotation += obstacle.spin * delta;

    if (circleHitsObstacle(player.x, player.y, PLAYER_RADIUS, obstacle)) {
      endGame();
      return;
    }

    if (obstacle.y > HEIGHT) {
      obstacles.splice(index, 1);
    }
  }
}

function drawClouds() {
  ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
  for (let index = 0; index < 6; index += 1) {
    const x = 45 + index * 82;
    const y = 70 + (index % 3) * 58;
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI * 2);
    ctx.arc(x + 22, y + 4, 24, 0, Math.PI * 2);
    ctx.arc(x + 48, y, 16, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSun() {
  ctx.fillStyle = "#fff3b0";
  ctx.beginPath();
  ctx.arc(WIDTH - 78, 78, 38, 0, Math.PI * 2);
  ctx.fill();
}

function drawStars() {
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  for (let index = 0; index < 18; index += 1) {
    const x = (index * 73 + 31) % WIDTH;
    const y = 40 + (index * 47) % 260;
    ctx.beginPath();
    ctx.arc(x, y, index % 3 === 0 ? 3 : 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBackground() {
  const theme = getLevelTheme();
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, theme.sky[0]);
  sky.addColorStop(1, theme.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  if (theme.decoration === "sun") {
    drawSun();
  } else if (theme.decoration === "stars") {
    drawStars();
  } else {
    drawClouds();
  }

  ctx.fillStyle = theme.ground;
  ctx.fillRect(0, HEIGHT - GROUND_HEIGHT, WIDTH, GROUND_HEIGHT);
  ctx.fillStyle = theme.groundTop;
  ctx.fillRect(0, HEIGHT - GROUND_HEIGHT, WIDTH, 10);
}

function drawRoundedRect(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawObstacle(obstacle) {
  ctx.save();
  ctx.translate(obstacle.x + obstacle.size / 2, obstacle.y + obstacle.size / 2);
  ctx.rotate(obstacle.rotation);
  ctx.fillStyle = obstacle.color;
  drawRoundedRect(-obstacle.size / 2, -obstacle.size / 2, obstacle.size, obstacle.size, 12);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
  ctx.fillRect(-obstacle.size / 2 + 8, -obstacle.size / 2 + 8, obstacle.size - 16, 8);
  ctx.restore();
}

function drawPlayer() {
  ctx.save();
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.clip();

  if (girlImage.complete && girlImage.naturalWidth > 0) {
    const sourceSize = girlImage.naturalWidth * 0.57;
    const sourceX = girlImage.naturalWidth * 0.09;
    const sourceY = girlImage.naturalHeight * 0.2;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      girlImage,
      sourceX,
      sourceY,
      sourceSize,
      sourceSize,
      player.x - PLAYER_RADIUS,
      player.y - PLAYER_RADIUS,
      PLAYER_RADIUS * 2,
      PLAYER_RADIUS * 2,
    );
  } else {
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(player.x - PLAYER_RADIUS, player.y - PLAYER_RADIUS, PLAYER_RADIUS * 2, PLAYER_RADIUS * 2);
  }
  ctx.restore();

  ctx.lineWidth = 5;
  ctx.strokeStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
}

function draw() {
  drawBackground();
  obstacles.forEach(drawObstacle);
  drawPlayer();
}

function frame(time) {
  const elapsed = (time - lastTime) / 1000;
  const delta = Number.isFinite(elapsed) ? Math.max(0, Math.min(elapsed, 0.035)) : 0;
  lastTime = time;

  if (state === "running") {
    update(delta);
  }
  draw();
  requestAnimationFrame(frame);
}

startButton.addEventListener("click", startGame);

soundButton.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundButton.textContent = soundEnabled ? "Son : activé" : "Son : coupé";
  soundButton.setAttribute("aria-pressed", String(soundEnabled));
  if (soundEnabled) {
    ensureAudio();
    if (state === "running") startMusic();
  } else {
    stopMusic();
  }
});

window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
    event.preventDefault();
  }
  keys.add(event.code);
  if (event.code === "Space" && state !== "running") {
    startGame();
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

function movePointer(event) {
  const rect = canvas.getBoundingClientRect();
  pointerX = ((event.clientX - rect.left) / rect.width) * WIDTH;
}

canvas.addEventListener("pointerdown", (event) => {
  canvas.setPointerCapture(event.pointerId);
  movePointer(event);
});

canvas.addEventListener("pointermove", (event) => {
  if (event.buttons > 0 || event.pointerType === "touch") {
    movePointer(event);
  }
});

canvas.addEventListener("pointerup", () => {
  pointerX = null;
});

requestAnimationFrame(frame);
