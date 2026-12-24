const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreElement = document.getElementById("score");
const highScoreElement = document.getElementById("high-score");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayText = document.getElementById("overlay-text");
const startButton = document.getElementById("start-button");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const GROUND_HEIGHT = 54;
const PLAYER_RADIUS = 36;
const STORAGE_KEY = "petite-fille-obstacles-record";

const keys = new Set();
const obstacles = [];
const colors = ["#ef476f", "#f78c6b", "#ffd166", "#06d6a0", "#118ab2"];

let state = "idle";
let score = 0;
let highScore = Number(localStorage.getItem(STORAGE_KEY)) || 0;
let lastTime = 0;
let spawnTimer = 0;
let spawnDelay = 0.85;
let pointerX = null;

const player = {
  x: WIDTH / 2,
  y: HEIGHT - GROUND_HEIGHT - PLAYER_RADIUS - 8,
  speed: 430,
};

const girlImage = new Image();
girlImage.src = "assets/girl.jpg";

highScoreElement.textContent = highScore;

function resetGame() {
  score = 0;
  obstacles.length = 0;
  spawnTimer = 0;
  spawnDelay = 0.85;
  pointerX = null;
  player.x = WIDTH / 2;
  scoreElement.textContent = "0";
}

function startGame() {
  resetGame();
  state = "running";
  overlay.hidden = true;
  lastTime = performance.now();
}

function endGame() {
  state = "over";
  const finalScore = Math.floor(score);
  if (finalScore > highScore) {
    highScore = finalScore;
    localStorage.setItem(STORAGE_KEY, String(highScore));
    highScoreElement.textContent = highScore;
  }
  overlayTitle.textContent = "Partie terminée !";
  overlayText.textContent = `Tu as marqué ${finalScore} points. Essaie de battre ton record !`;
  startButton.textContent = "Rejouer";
  overlay.hidden = false;
}

function spawnObstacle() {
  const size = 46 + Math.random() * 30;
  obstacles.push({
    x: 18 + Math.random() * (WIDTH - size - 36),
    y: -size,
    size,
    speed: 220 + Math.min(score * 1.8, 210),
    color: colors[Math.floor(Math.random() * colors.length)],
    rotation: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 2.5,
  });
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
  score += delta * 10;
  scoreElement.textContent = Math.floor(score);

  spawnTimer += delta;
  if (spawnTimer >= spawnDelay) {
    spawnTimer = 0;
    spawnDelay = Math.max(0.42, 0.85 - score * 0.002);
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

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, "#bfe3ff");
  sky.addColorStop(1, "#e8f7d4");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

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

  ctx.fillStyle = "#8ed081";
  ctx.fillRect(0, HEIGHT - GROUND_HEIGHT, WIDTH, GROUND_HEIGHT);
  ctx.fillStyle = "#6db55f";
  ctx.fillRect(0, HEIGHT - GROUND_HEIGHT, WIDTH, 10);
}

function drawObstacle(obstacle) {
  ctx.save();
  ctx.translate(obstacle.x + obstacle.size / 2, obstacle.y + obstacle.size / 2);
  ctx.rotate(obstacle.rotation);
  ctx.fillStyle = obstacle.color;
  ctx.beginPath();
  ctx.roundRect(-obstacle.size / 2, -obstacle.size / 2, obstacle.size, obstacle.size, 12);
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
    const sourceSize = 330;
    const sourceX = (girlImage.naturalWidth - sourceSize) / 2;
    const sourceY = 130;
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
  const delta = Math.min((time - lastTime) / 1000, 0.035);
  lastTime = time;

  if (state === "running") {
    update(delta);
  }
  draw();
  requestAnimationFrame(frame);
}

startButton.addEventListener("click", startGame);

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
