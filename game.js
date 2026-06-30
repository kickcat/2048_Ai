(function () {
  "use strict";

  const SIZE = 4;
  const GAP = 0.026; // gap as a fraction of the board's width
  const TILE = (1 - GAP * (SIZE + 1)) / SIZE; // tile size as a fraction
  const BEST_KEY = "bestScore2048";
  const WIN_VALUE = 2048;

  const DIRECTIONS = {
    up: { x: 0, y: -1 },
    right: { x: 1, y: 0 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
  };

  // ---- DOM references -------------------------------------------------------
  const gridBackground = document.getElementById("grid-background");
  const tileContainer = document.getElementById("tile-container");
  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const newGameBtn = document.getElementById("new-game");
  const retryBtn = document.getElementById("retry");
  const keepGoingBtn = document.getElementById("keep-going");
  const messageEl = document.getElementById("game-message");
  const messageTextEl = document.getElementById("message-text");

  // ---- Geometry helpers -----------------------------------------------------
  function posPct(index) {
    return (GAP + index * (TILE + GAP)) * 100;
  }
  const sizePct = TILE * 100;

  // ---- Tile model -----------------------------------------------------------
  let tileId = 0;
  function makeTile(x, y, value) {
    return {
      id: ++tileId,
      x: x,
      y: y,
      value: value,
      previous: null, // { x, y } before the last move
      mergedFrom: null, // [tileA, tileB] when this tile is a merge result
      el: null,
    };
  }

  // ---- Game state -----------------------------------------------------------
  let cells; // 2D array [x][y] of tile | null
  let score;
  let best = readBest();
  let won; // already reached 2048 and chose to keep going
  let over; // no moves left
  let inputLocked = false;

  function readBest() {
    try {
      return parseInt(window.localStorage.getItem(BEST_KEY), 10) || 0;
    } catch (e) {
      return 0;
    }
  }

  function saveBest() {
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch (e) {
      /* storage unavailable; ignore */
    }
  }

  // ---- Setup ----------------------------------------------------------------
  function buildBackground() {
    gridBackground.innerHTML = "";
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const cell = document.createElement("div");
        cell.className = "grid-cell";
        cell.style.left = posPct(x) + "%";
        cell.style.top = posPct(y) + "%";
        cell.style.width = sizePct + "%";
        cell.style.height = sizePct + "%";
        gridBackground.appendChild(cell);
      }
    }
  }

  function eachCell(cb) {
    for (let x = 0; x < SIZE; x++) {
      for (let y = 0; y < SIZE; y++) {
        cb(x, y, cells[x][y]);
      }
    }
  }

  function availableCells() {
    const out = [];
    eachCell(function (x, y, tile) {
      if (!tile) out.push({ x: x, y: y });
    });
    return out;
  }

  function randomAvailableCell() {
    const spots = availableCells();
    if (!spots.length) return null;
    return spots[Math.floor(Math.random() * spots.length)];
  }

  function spawnRandomTile() {
    const spot = randomAvailableCell();
    if (!spot) return;
    const value = Math.random() < 0.9 ? 2 : 4;
    const tile = makeTile(spot.x, spot.y, value);
    cells[spot.x][spot.y] = tile;
  }

  function setup() {
    cells = [];
    for (let x = 0; x < SIZE; x++) {
      cells[x] = [];
      for (let y = 0; y < SIZE; y++) cells[x][y] = null;
    }
    score = 0;
    won = false;
    over = false;
    inputLocked = false;
    tileContainer.innerHTML = "";

    spawnRandomTile();
    spawnRandomTile();

    hideMessage();
    updateScore();
    render();
  }

  // ---- Movement -------------------------------------------------------------
  function withinBounds(pos) {
    return pos.x >= 0 && pos.x < SIZE && pos.y >= 0 && pos.y < SIZE;
  }

  function cellContent(pos) {
    return withinBounds(pos) ? cells[pos.x][pos.y] : null;
  }

  function buildTraversals(vector) {
    const order = { x: [], y: [] };
    for (let i = 0; i < SIZE; i++) {
      order.x.push(i);
      order.y.push(i);
    }
    // Always traverse from the farthest cell in the direction of movement.
    if (vector.x === 1) order.x.reverse();
    if (vector.y === 1) order.y.reverse();
    return order;
  }

  function findFarthest(pos, vector) {
    let previous;
    do {
      previous = pos;
      pos = { x: previous.x + vector.x, y: previous.y + vector.y };
    } while (withinBounds(pos) && !cellContent(pos));
    return { farthest: previous, next: pos };
  }

  function moveTileTo(tile, x, y) {
    cells[tile.x][tile.y] = null;
    cells[x][y] = tile;
    tile.x = x;
    tile.y = y;
  }

  function prepareTiles() {
    eachCell(function (x, y, tile) {
      if (tile) {
        tile.mergedFrom = null;
        tile.previous = { x: tile.x, y: tile.y };
      }
    });
  }

  function move(direction) {
    if (over || inputLocked) return;
    const vector = DIRECTIONS[direction];
    const traversals = buildTraversals(vector);
    let moved = false;

    prepareTiles();

    traversals.x.forEach(function (x) {
      traversals.y.forEach(function (y) {
        const tile = cells[x][y];
        if (!tile) return;

        const positions = findFarthest({ x: x, y: y }, vector);
        const next = cellContent(positions.next);

        if (next && next.value === tile.value && !next.mergedFrom) {
          // Merge tile into next.
          const merged = makeTile(positions.next.x, positions.next.y, tile.value * 2);
          merged.mergedFrom = [tile, next];

          cells[next.x][next.y] = merged;
          cells[tile.x][tile.y] = null;
          tile.x = next.x;
          tile.y = next.y;

          score += merged.value;
          if (merged.value === WIN_VALUE && !won) {
            won = true;
          }
          moved = true;
        } else {
          if (positions.farthest.x !== tile.x || positions.farthest.y !== tile.y) {
            moveTileTo(tile, positions.farthest.x, positions.farthest.y);
            moved = true;
          }
        }
      });
    });

    if (moved) {
      spawnRandomTile();
      updateScore();
      render();

      if (won) {
        showMessage(true);
      } else if (!movesAvailable()) {
        over = true;
        showMessage(false);
      }
    }
  }

  function movesAvailable() {
    if (availableCells().length) return true;
    // Check for any adjacent equal tiles.
    for (let x = 0; x < SIZE; x++) {
      for (let y = 0; y < SIZE; y++) {
        const tile = cells[x][y];
        if (!tile) continue;
        for (const key in DIRECTIONS) {
          const v = DIRECTIONS[key];
          const other = cellContent({ x: x + v.x, y: y + v.y });
          if (other && other.value === tile.value) return true;
        }
      }
    }
    return false;
  }

  // ---- Rendering ------------------------------------------------------------
  function render() {
    // Tiles currently on the board (post-move state).
    const liveTiles = [];
    eachCell(function (x, y, tile) {
      if (tile) liveTiles.push(tile);
    });

    const liveIds = new Set();

    liveTiles.forEach(function (tile) {
      liveIds.add(tile.id);

      // Tiles produced by a merge: the two source tiles slide first, then the
      // merged tile pops in their place.
      if (tile.mergedFrom) {
        tile.mergedFrom.forEach(function (src) {
          // Slide the source tiles into the merge cell, then remove them.
          if (src.el) {
            positionTile(src.el, tile.x, tile.y);
            const el = src.el;
            window.setTimeout(function () {
              if (el && el.parentNode) el.parentNode.removeChild(el);
            }, 130);
            src.el = null;
          }
        });
        const el = ensureTileElement(tile);
        positionTile(el, tile.x, tile.y);
        applyValue(el, tile.value);
        // Pop after the slide completes.
        window.setTimeout(function () {
          el.classList.add("tile-merged");
        }, 100);
      } else if (tile.previous) {
        // Existing tile that may have moved.
        const el = ensureTileElement(tile);
        applyValue(el, tile.value);
        positionTile(el, tile.x, tile.y);
      } else {
        // Freshly spawned tile.
        const el = ensureTileElement(tile);
        applyValue(el, tile.value);
        positionTile(el, tile.x, tile.y);
        el.classList.add("tile-new");
      }
    });
  }

  function ensureTileElement(tile) {
    if (tile.el) return tile.el;
    const el = document.createElement("div");
    el.style.width = sizePct + "%";
    el.style.height = sizePct + "%";
    // Place the element at its starting (previous) position so the transition
    // animates from there to its destination.
    const start = tile.previous || { x: tile.x, y: tile.y };
    positionTile(el, start.x, start.y);

    const inner = document.createElement("div");
    inner.className = "tile-inner";
    el.appendChild(inner);

    tileContainer.appendChild(el);
    tile.el = el;
    // Force a reflow so the starting position is committed before we move it.
    void el.offsetWidth;
    return el;
  }

  function positionTile(el, x, y) {
    el.style.left = posPct(x) + "%";
    el.style.top = posPct(y) + "%";
  }

  function applyValue(el, value) {
    const cls = value > WIN_VALUE ? "tile-super" : "tile-" + value;
    el.className = "tile " + cls;
    el.querySelector(".tile-inner").textContent = value;
  }

  function updateScore() {
    scoreEl.textContent = score;
    if (score > best) {
      best = score;
      saveBest();
    }
    bestEl.textContent = best;
  }

  // ---- Messages -------------------------------------------------------------
  function showMessage(isWin) {
    messageEl.hidden = false;
    messageEl.classList.toggle("win", isWin);
    messageTextEl.textContent = isWin ? "You win!" : "Game over!";
    keepGoingBtn.hidden = !isWin;
    if (isWin) inputLocked = true;
  }

  function hideMessage() {
    messageEl.hidden = true;
    messageEl.classList.remove("win");
    keepGoingBtn.hidden = true;
  }

  // ---- Input ----------------------------------------------------------------
  const KEY_MAP = {
    ArrowUp: "up",
    ArrowRight: "right",
    ArrowDown: "down",
    ArrowLeft: "left",
    w: "up",
    d: "right",
    s: "down",
    a: "left",
    W: "up",
    D: "right",
    S: "down",
    A: "left",
    k: "up",
    l: "right",
    j: "down",
    h: "left",
  };

  document.addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const dir = KEY_MAP[e.key];
    if (!dir) return;
    e.preventDefault();
    move(dir);
  });

  // Touch / swipe handling.
  let touchStartX = null;
  let touchStartY = null;
  const SWIPE_THRESHOLD = 24;

  const gameWrapper = document.querySelector(".game-wrapper");

  gameWrapper.addEventListener(
    "touchstart",
    function (e) {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    },
    { passive: true }
  );

  gameWrapper.addEventListener(
    "touchend",
    function (e) {
      if (touchStartX === null || touchStartY === null) return;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - touchStartX;
      const dy = touch.clientY - touchStartY;
      touchStartX = null;
      touchStartY = null;

      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      if (Math.max(absX, absY) < SWIPE_THRESHOLD) return;

      if (absX > absY) {
        move(dx > 0 ? "right" : "left");
      } else {
        move(dy > 0 ? "down" : "up");
      }
    },
    { passive: true }
  );

  // Prevent the page from scrolling while swiping on the board.
  gameWrapper.addEventListener(
    "touchmove",
    function (e) {
      if (touchStartX !== null) e.preventDefault();
    },
    { passive: false }
  );

  // ---- Buttons --------------------------------------------------------------
  newGameBtn.addEventListener("click", setup);
  retryBtn.addEventListener("click", setup);
  keepGoingBtn.addEventListener("click", function () {
    inputLocked = false;
    hideMessage();
  });

  // ---- Boot -----------------------------------------------------------------
  buildBackground();
  bestEl.textContent = best;
  setup();
})();
