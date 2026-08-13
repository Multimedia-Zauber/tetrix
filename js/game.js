const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const nextCanvas = document.getElementById("next");
const nextCtx = nextCanvas.getContext("2d");

const scoreEl = document.getElementById("score");
const highScoreEl = document.getElementById("highScore");
const levelEl = document.getElementById("level");
const linesEl = document.getElementById("lines");

const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startBtn = document.getElementById("startBtn");
const restartBtn = document.getElementById("restartBtn");

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  "#00d9ff",
  "#2864ff",
  "#ff9d1f",
  "#ffe02d",
  "#3fd35f",
  "#ae57ff",
  "#ff4054"
];

const SHAPES = {
  I: [
    [0,0,0,0],
    [1,1,1,1],
    [0,0,0,0],
    [0,0,0,0]
  ],
  J: [
    [2,0,0],
    [2,2,2],
    [0,0,0]
  ],
  L: [
    [0,0,3],
    [3,3,3],
    [0,0,0]
  ],
  O: [
    [4,4],
    [4,4]
  ],
  S: [
    [0,5,5],
    [5,5,0],
    [0,0,0]
  ],
  T: [
    [0,6,0],
    [6,6,6],
    [0,0,0]
  ],
  Z: [
    [7,7,0],
    [0,7,7],
    [0,0,0]
  ]
};

const BAG = Object.keys(SHAPES);

let board = createBoard();
let current = null;
let nextPiece = null;

let score = 0;
let lines = 0;
let level = 1;
let highScore = Number(localStorage.getItem("tetrixHighScore") || 0);

let running = false;
let paused = false;
let gameOver = false;
let lastTime = 0;
let dropCounter = 0;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function randomPiece() {
  const name = BAG[Math.floor(Math.random() * BAG.length)];
  return {
    name,
    matrix: SHAPES[name].map(row => [...row]),
    x: Math.floor(COLS / 2) - Math.ceil(SHAPES[name][0].length / 2),
    y: -1
  };
}

function resetGame() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  current = randomPiece();
  nextPiece = randomPiece();
  running = false;
  paused = false;
  gameOver = false;
  dropCounter = 0;
  updateHud();
  drawNext();
  showOverlay("Tetrix", "Baue vollständige Reihen und räume sie ab.", "Start");
}

function startGame() {
  if (gameOver) resetGame();
  running = true;
  paused = false;
  overlay.classList.remove("visible");
  lastTime = performance.now();
}

function showOverlay(title, text, button) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  startBtn.textContent = button;
  overlay.classList.add("visible");
}

function collide(piece, matrix = piece.matrix, offsetX = piece.x, offsetY = piece.y) {
  for (let y = 0; y < matrix.length; y++) {
    for (let x = 0; x < matrix[y].length; x++) {
      if (!matrix[y][x]) continue;

      const bx = offsetX + x;
      const by = offsetY + y;

      if (bx < 0 || bx >= COLS || by >= ROWS) return true;
      if (by >= 0 && board[by][bx]) return true;
    }
  }
  return false;
}

function merge() {
  current.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value && current.y + y >= 0) {
        board[current.y + y][current.x + x] = value;
      }
    });
  });
}

function rotateMatrix(matrix) {
  return matrix[0].map((_, i) => matrix.map(row => row[i]).reverse());
}

function rotate() {
  if (!running || paused || gameOver) return;

  const rotated = rotateMatrix(current.matrix);
  const tests = [0, -1, 1, -2, 2];

  for (const offset of tests) {
    if (!collide(current, rotated, current.x + offset, current.y)) {
      current.matrix = rotated;
      current.x += offset;
      return;
    }
  }
}

function move(dx) {
  if (!running || paused || gameOver) return;
  if (!collide(current, current.matrix, current.x + dx, current.y)) {
    current.x += dx;
  }
}

function softDrop() {
  if (!running || paused || gameOver) return;

  if (!collide(current, current.matrix, current.x, current.y + 1)) {
    current.y++;
    score += 1;
  } else {
    lockPiece();
  }
  updateHud();
}

function hardDrop() {
  if (!running || paused || gameOver) return;

  let distance = 0;
  while (!collide(current, current.matrix, current.x, current.y + 1)) {
    current.y++;
    distance++;
  }
  score += distance * 2;
  lockPiece();
}

function lockPiece() {
  merge();
  clearLines();
  spawnNext();
}

function clearLines() {
  let cleared = 0;

  outer:
  for (let y = ROWS - 1; y >= 0; y--) {
    for (let x = 0; x < COLS; x++) {
      if (!board[y][x]) continue outer;
    }

    const row = board.splice(y, 1)[0].fill(0);
    board.unshift(row);
    y++;
    cleared++;
  }

  if (cleared > 0) {
    const points = [0, 100, 300, 500, 800];
    score += points[cleared] * level;
    lines += cleared;
    level = Math.floor(lines / 10) + 1;

    if (score > highScore) {
      highScore = score;
      localStorage.setItem("tetrixHighScore", String(highScore));
    }
  }

  updateHud();
}

function spawnNext() {
  current = nextPiece;
  current.x = Math.floor(COLS / 2) - Math.ceil(current.matrix[0].length / 2);
  current.y = -1;

  nextPiece = randomPiece();
  drawNext();

  if (collide(current)) {
    endGame();
  }
}

function endGame() {
  gameOver = true;
  running = false;

  if (score > highScore) {
    highScore = score;
    localStorage.setItem("tetrixHighScore", String(highScore));
  }

  updateHud();
  showOverlay("Game Over", `Score: ${score} · Linien: ${lines}`, "Nochmal");
}

function togglePause() {
  if (gameOver || !running) return;

  paused = !paused;

  if (paused) {
    showOverlay("Pause", "Drücke P oder Weiter.", "Weiter");
  } else {
    overlay.classList.remove("visible");
    lastTime = performance.now();
  }
}

function dropInterval() {
  return Math.max(90, 820 - (level - 1) * 65);
}

function update(dt) {
  if (!running || paused || gameOver) return;

  dropCounter += dt * 1000;

  if (dropCounter >= dropInterval()) {
    dropCounter = 0;

    if (!collide(current, current.matrix, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
}

function drawBlock(context, x, y, value, size = BLOCK) {
  if (!value) return;

  context.fillStyle = COLORS[value];
  context.fillRect(x * size, y * size, size, size);

  context.strokeStyle = "rgba(255,255,255,.45)";
  context.lineWidth = 2;
  context.strokeRect(x * size + 1, y * size + 1, size - 2, size - 2);

  context.fillStyle = "rgba(255,255,255,.14)";
  context.fillRect(x * size + 3, y * size + 3, size - 6, 5);
}

function drawBoard() {
  ctx.fillStyle = "#050505";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(255,255,255,.035)";
  ctx.lineWidth = 1;

  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath();
    ctx.moveTo(x * BLOCK, 0);
    ctx.lineTo(x * BLOCK, canvas.height);
    ctx.stroke();
  }

  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * BLOCK);
    ctx.lineTo(canvas.width, y * BLOCK);
    ctx.stroke();
  }

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      drawBlock(ctx, x, y, board[y][x]);
    }
  }
}

function drawGhost() {
  if (!current) return;

  let ghostY = current.y;
  while (!collide(current, current.matrix, current.x, ghostY + 1)) {
    ghostY++;
  }

  ctx.save();
  ctx.globalAlpha = 0.18;

  current.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value && ghostY + y >= 0) {
        drawBlock(ctx, current.x + x, ghostY + y, value);
      }
    });
  });

  ctx.restore();
}

function drawPiece() {
  if (!current) return;

  current.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value && current.y + y >= 0) {
        drawBlock(ctx, current.x + x, current.y + y, value);
      }
    });
  });
}

function drawNext() {
  nextCtx.fillStyle = "#090b12";
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);

  if (!nextPiece) return;

  const size = 24;
  const matrix = nextPiece.matrix;
  const width = matrix[0].length * size;
  const height = matrix.length * size;

  const ox = (nextCanvas.width - width) / 2;
  const oy = (nextCanvas.height - height) / 2;

  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (!value) return;

      nextCtx.fillStyle = COLORS[value];
      nextCtx.fillRect(ox + x * size, oy + y * size, size, size);
      nextCtx.strokeStyle = "rgba(255,255,255,.45)";
      nextCtx.strokeRect(ox + x * size + 1, oy + y * size + 1, size - 2, size - 2);
    });
  });
}

function draw() {
  drawBoard();
  drawGhost();
  drawPiece();
}

function updateHud() {
  scoreEl.textContent = score;
  highScoreEl.textContent = highScore;
  levelEl.textContent = level;
  linesEl.textContent = lines;
}

function loop(ts) {
  const dt = Math.min((ts - lastTime) / 1000 || 0, 0.05);
  lastTime = ts;

  update(dt);
  draw();

  requestAnimationFrame(loop);
}

window.addEventListener("keydown", e => {
  const key = e.key.toLowerCase();

  if (key === "arrowleft" || key === "a") {
    e.preventDefault();
    move(-1);
  }

  if (key === "arrowright" || key === "d") {
    e.preventDefault();
    move(1);
  }

  if (key === "arrowdown" || key === "s") {
    e.preventDefault();
    softDrop();
  }

  if (key === "arrowup" || key === "w" || key === "x") {
    e.preventDefault();
    rotate();
  }

  if (key === " ") {
    e.preventDefault();

    if (!running && !gameOver) {
      startGame();
    } else {
      hardDrop();
    }
  }

  if (key === "p") {
    e.preventDefault();

    if (paused) {
      paused = false;
      overlay.classList.remove("visible");
      lastTime = performance.now();
    } else {
      togglePause();
    }
  }
});

document.querySelectorAll("[data-action]").forEach(button => {
  button.addEventListener("pointerdown", () => {
    const action = button.dataset.action;

    if (action === "left") move(-1);
    if (action === "right") move(1);
    if (action === "rotate") rotate();
    if (action === "down") softDrop();
    if (action === "drop") hardDrop();
  });
});

startBtn.addEventListener("click", () => {
  if (paused) {
    paused = false;
    overlay.classList.remove("visible");
    lastTime = performance.now();
  } else {
    startGame();
  }
});

restartBtn.addEventListener("click", resetGame);

resetGame();
requestAnimationFrame(loop);
