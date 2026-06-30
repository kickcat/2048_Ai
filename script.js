const GRID_SIZE = 4;
const BEST_SCORE_KEY = "best2048Score";

const boardEl = document.getElementById("board");
const tileLayerEl = document.getElementById("tile-layer");
const scoreEl = document.getElementById("score");
const bestScoreEl = document.getElementById("best-score");
const overlayEl = document.getElementById("overlay");
const overlayMessageEl = document.getElementById("overlay-message");
const newGameButtonEl = document.getElementById("new-game-button");
const tryAgainButtonEl = document.getElementById("try-again-button");

let board = [];
let score = 0;
let bestScore = Number.parseInt(localStorage.getItem(BEST_SCORE_KEY), 10) || 0;
let isGameOver = false;

let touchStartX = 0;
let touchStartY = 0;

bestScoreEl.textContent = String(bestScore);

function createEmptyBoard() {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
}

function startNewGame() {
  board = createEmptyBoard();
  score = 0;
  isGameOver = false;
  hideOverlay();
  addRandomTile();
  addRandomTile();
  render();
}

function render() {
  scoreEl.textContent = String(score);
  bestScoreEl.textContent = String(bestScore);

  tileLayerEl.innerHTML = "";
  const layerRect = tileLayerEl.getBoundingClientRect();
  const gap = getComputedGap();
  const tileSize = (layerRect.width - gap * (GRID_SIZE - 1)) / GRID_SIZE;

  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let col = 0; col < GRID_SIZE; col += 1) {
      const value = board[row][col];
      if (value === 0) {
        continue;
      }

      const tile = document.createElement("div");
      tile.classList.add("tile");
      if (value <= 2048) {
        tile.classList.add(`tile-${value}`);
      } else {
        tile.classList.add("tile-super");
      }
      tile.textContent = String(value);
      tile.style.width = `${tileSize}px`;
      tile.style.height = `${tileSize}px`;
      tile.style.left = `${col * (tileSize + gap)}px`;
      tile.style.top = `${row * (tileSize + gap)}px`;
      tile.style.fontSize = `${Math.max(18, tileSize * 0.4 - String(value).length * 2)}px`;
      tileLayerEl.appendChild(tile);
    }
  }
}

function getComputedGap() {
  const cssGap = getComputedStyle(document.documentElement).getPropertyValue("--gap");
  const parsed = Number.parseFloat(cssGap);
  return Number.isFinite(parsed) ? parsed : 12;
}

function addRandomTile() {
  const emptyCells = [];
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let col = 0; col < GRID_SIZE; col += 1) {
      if (board[row][col] === 0) {
        emptyCells.push({ row, col });
      }
    }
  }

  if (emptyCells.length === 0) {
    return;
  }

  const randomCell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
  board[randomCell.row][randomCell.col] = Math.random() < 0.9 ? 2 : 4;
}

function slideAndMergeLine(line) {
  const compacted = line.filter((value) => value !== 0);
  const merged = [];

  for (let i = 0; i < compacted.length; i += 1) {
    const current = compacted[i];
    const next = compacted[i + 1];

    if (current === next) {
      const combined = current * 2;
      merged.push(combined);
      score += combined;
      i += 1;
    } else {
      merged.push(current);
    }
  }

  while (merged.length < GRID_SIZE) {
    merged.push(0);
  }

  return merged;
}

function move(direction) {
  if (isGameOver) {
    return false;
  }

  let moved = false;

  if (direction === "left" || direction === "right") {
    for (let row = 0; row < GRID_SIZE; row += 1) {
      const original = [...board[row]];
      const source = direction === "left" ? original : [...original].reverse();
      const merged = slideAndMergeLine(source);
      const nextRow = direction === "left" ? merged : merged.reverse();

      if (!arraysEqual(original, nextRow)) {
        moved = true;
      }
      board[row] = nextRow;
    }
  }

  if (direction === "up" || direction === "down") {
    for (let col = 0; col < GRID_SIZE; col += 1) {
      const original = [];
      for (let row = 0; row < GRID_SIZE; row += 1) {
        original.push(board[row][col]);
      }

      const source = direction === "up" ? original : [...original].reverse();
      const merged = slideAndMergeLine(source);
      const nextColumn = direction === "up" ? merged : merged.reverse();

      if (!arraysEqual(original, nextColumn)) {
        moved = true;
      }

      for (let row = 0; row < GRID_SIZE; row += 1) {
        board[row][col] = nextColumn[row];
      }
    }
  }

  if (!moved) {
    return false;
  }

  addRandomTile();
  updateBestScore();

  if (!hasMovesRemaining()) {
    isGameOver = true;
    showOverlay("Game Over!");
  }

  render();
  return true;
}

function hasMovesRemaining() {
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let col = 0; col < GRID_SIZE; col += 1) {
      const value = board[row][col];
      if (value === 0) {
        return true;
      }
      if (col < GRID_SIZE - 1 && value === board[row][col + 1]) {
        return true;
      }
      if (row < GRID_SIZE - 1 && value === board[row + 1][col]) {
        return true;
      }
    }
  }
  return false;
}

function updateBestScore() {
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem(BEST_SCORE_KEY, String(bestScore));
  }
}

function arraysEqual(a, b) {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function showOverlay(message) {
  overlayMessageEl.textContent = message;
  overlayEl.classList.remove("hidden");
}

function hideOverlay() {
  overlayEl.classList.add("hidden");
}

function handleKeydown(event) {
  const keyToDirection = {
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowUp: "up",
    ArrowDown: "down",
  };

  const direction = keyToDirection[event.key];
  if (!direction) {
    return;
  }

  event.preventDefault();
  move(direction);
}

function handleTouchStart(event) {
  if (event.touches.length !== 1) {
    return;
  }
  touchStartX = event.touches[0].clientX;
  touchStartY = event.touches[0].clientY;
}

function handleTouchEnd(event) {
  if (event.changedTouches.length !== 1) {
    return;
  }

  const endX = event.changedTouches[0].clientX;
  const endY = event.changedTouches[0].clientY;
  const dx = endX - touchStartX;
  const dy = endY - touchStartY;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);
  const minimumSwipeDistance = 24;

  if (Math.max(absDx, absDy) < minimumSwipeDistance) {
    return;
  }

  if (absDx > absDy) {
    move(dx > 0 ? "right" : "left");
  } else {
    move(dy > 0 ? "down" : "up");
  }
}

window.addEventListener("keydown", handleKeydown);
window.addEventListener("resize", render);

boardEl.addEventListener("touchstart", handleTouchStart, { passive: true });
boardEl.addEventListener("touchend", handleTouchEnd, { passive: true });

newGameButtonEl.addEventListener("click", startNewGame);
tryAgainButtonEl.addEventListener("click", startNewGame);

startNewGame();
