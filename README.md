# 2048

A web version of the classic [2048](https://en.wikipedia.org/wiki/2048_(video_game)) puzzle game. Slide the numbered tiles around the board to combine matching numbers and work your way up to the **2048** tile.

No build step, no dependencies, no installation — it's plain HTML, CSS, and JavaScript.

## Play

Just open `index.html` in any modern web browser:

- **Double-click** `index.html`, or
- Serve the folder with any static server (e.g. `python3 -m http.server`) and visit the page.

### Controls

- **Desktop:** Arrow keys (`↑ ↓ ← →`). `WASD` and `HJKL` (vim-style) also work.
- **Mobile / touch:** Swipe up, down, left, or right on the board.

## Features

- Faithful classic look and feel with sliding tile animations.
- Fully responsive layout that adapts from phones to desktops.
- Live **score** plus a **best score** that persists between sessions via `localStorage`.
- **Win** detection (reaching 2048, with a "keep going" option) and **game over** detection when no moves remain.
- New Game / Try Again to restart at any time.

## Project structure

```
index.html   # markup and layout
style.css    # classic 2048 styling, colors, animations, responsiveness
game.js      # game state, move/merge logic, input handling, rendering
test/        # headless jsdom tests for the game logic
```

## Tests

The game logic is covered by headless tests that drive the real DOM code with [jsdom](https://github.com/jsdom/jsdom):

```bash
npm install
npm test
```

The tests cover board setup, tile merging and scoring, best-score persistence, no-op moves, a randomized stress run, and reaching the game-over state.

## License

MIT
