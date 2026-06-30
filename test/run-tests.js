/*
 * Headless tests for the 2048 game logic, driven through the real DOM code
 * using jsdom. Run with: node test/run-tests.js
 */
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const ROOT = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const gameSrc = fs.readFileSync(path.join(ROOT, "game.js"), "utf8");

let passed = 0;
let failed = 0;
function assert(cond, msg) {
  if (cond) {
    passed++;
    console.log("  ok  - " + msg);
  } else {
    failed++;
    console.error("  FAIL- " + msg);
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Build a fresh game instance with a controllable Math.random queue.
function makeGame(randomQueue) {
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    url: "http://localhost/",
    pretendToBeVisual: true,
  });
  const win = dom.window;

  const queue = randomQueue ? randomQueue.slice() : null;
  let counter = 123456789;
  win.Math.random = function () {
    if (queue && queue.length) return queue.shift();
    counter = (counter * 1664525 + 1013904223) >>> 0;
    return counter / 4294967296;
  };

  win.eval(gameSrc);
  return dom;
}

const tiles = (dom) =>
  Array.from(dom.window.document.querySelectorAll(".tile-container .tile"));
const score = (dom) => dom.window.document.getElementById("score").textContent;
const best = (dom) => dom.window.document.getElementById("best").textContent;
const messageVisible = (dom) =>
  dom.window.document.getElementById("game-message").hidden === false;
function press(dom, key) {
  const ev = new dom.window.KeyboardEvent("keydown", { key: key, bubbles: true });
  dom.window.document.dispatchEvent(ev);
}

async function main() {
  console.log("Test: initial board has exactly two tiles");
  {
    const dom = makeGame([0.0, 0.0, 0.2, 0.0]);
    assert(tiles(dom).length === 2, "two tiles present after setup");
    assert(score(dom) === "0", "score starts at 0");
  }

  console.log("Test: merging two equal tiles doubles value and adds to score");
  {
    const dom = makeGame([0.0, 0.0, 0.2, 0.0, 0.0, 0.0]);
    press(dom, "ArrowLeft");
    assert(score(dom) === "4", "score becomes 4 after a single 2+2 merge");
    const fours = tiles(dom).filter((t) => t.textContent === "4");
    assert(fours.length === 1, "exactly one '4' tile exists after merge");
  }

  console.log("Test: a changing move spawns exactly one new tile");
  {
    const dom = makeGame([0.0, 0.0, 0.2, 0.0, 0.0, 0.0]);
    press(dom, "ArrowLeft");
    await sleep(200); // let merge-cleanup timers remove the source tiles
    const live = tiles(dom);
    assert(live.length === 2, "two live tiles after merge+spawn (got " + live.length + ")");
  }

  console.log("Test: best score persists and tracks max score");
  {
    const dom = makeGame([0.0, 0.0, 0.2, 0.0, 0.0, 0.0]);
    press(dom, "ArrowLeft");
    assert(best(dom) === "4", "best updates to 4");
    const stored = dom.window.localStorage.getItem("bestScore2048");
    assert(stored === "4", "best score saved to localStorage");
  }

  console.log("Test: a no-op move does not change score or add tiles");
  {
    // Two tiles far apart vertically; pressing Up against a wall where they
    // can't move shouldn't spawn. Set tile(0,0)=2 and tile(0,1)=4 so Up is no-op.
    // setup spawn1 -> (0,0)=2 ; spawn2 -> (0,1) value 4 (random>=0.9)
    const dom = makeGame([0.0, 0.0, 0.0, 0.95]);
    const before = tiles(dom).length;
    press(dom, "ArrowUp");
    await sleep(50);
    assert(tiles(dom).length === before, "tile count unchanged on no-op move");
    assert(score(dom) === "0", "score unchanged on no-op move");
  }

  console.log("Test: stress - 300 random moves never throw and stay <= 16 tiles");
  {
    const dom = makeGame(null);
    const keys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
    let threw = false;
    try {
      for (let i = 0; i < 300; i++) {
        press(dom, keys[i % 4]);
        if (i % 7 === 0) press(dom, keys[(i * 3) % 4]);
      }
    } catch (e) {
      threw = true;
      console.error(e);
    }
    await sleep(250);
    assert(!threw, "no exceptions during stress run");
    assert(tiles(dom).length <= 16, "never more than 16 live tiles (got " + tiles(dom).length + ")");
  }

  console.log("Test: game over is reachable and locks the board");
  {
    // Play many random games; at least one should reach a game-over state.
    // Once over, additional moves must not change the score.
    const keys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
    let sawGameOver = false;
    let lockedCorrectly = true;
    for (let g = 0; g < 8 && !sawGameOver; g++) {
      const dom = makeGame(null);
      for (let i = 0; i < 1500 && !messageVisible(dom); i++) {
        press(dom, keys[(i * 7 + g * 3) % 4]);
      }
      if (messageVisible(dom)) {
        sawGameOver = true;
        const scoreBefore = score(dom);
        keys.forEach((k) => press(dom, k));
        if (score(dom) !== scoreBefore) lockedCorrectly = false;
      }
    }
    assert(sawGameOver, "a random game reaches the game-over message");
    assert(lockedCorrectly, "board is locked (score frozen) after game over");
  }

  console.log("");
  console.log("Passed: " + passed + ", Failed: " + failed);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
