# Emoji Drop

A fast-paced, arcade-style catching game that runs in Chrome using standard text emojis (no images or downloads).

## How to run

### Option A: Open the file directly
- Open `emoji-drop/index.html` in Chrome.

### Option B: Run a tiny local server (recommended)
From the repo root:

```bash
python3 -m http.server 8000
```

Then open:
- `http://localhost:8000/emoji-drop/`

## How to play

- **Move basket**: Left/Right Arrow keys, **A/D**, or **drag/touch** in the play area
- **Goal**: Catch **good** falling emojis to score points
- **Avoid**: Catching **bad** emojis reduces lives
- **Also**: Missing a **good** emoji costs a life
- **Progression**: As your score increases, emojis spawn faster and fall faster

## Sound effects

Sound is generated via the Web Audio API (no external audio files).  
Chrome requires user interaction before playing audio, so audio starts after your first key press, touch/drag, or clicking **Play Again**.

## High score

Your best score is saved locally in your browser using `localStorage` under the key `emojiDropHighScore`.

## Files

- `index.html` — UI + game container
- `styles.css` — styling
- `game.js` — game logic, sound effects, high score

