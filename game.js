const gameArea = document.getElementById("gameArea");
const basket = document.getElementById("basket");
const scoreEl = document.getElementById("score");
const livesEl = document.getElementById("lives");
const levelEl = document.getElementById("level");
const highScoreEl = document.getElementById("highScore");
const overlay = document.getElementById("overlay");
const overlayText = document.getElementById("overlayText");
const overlayBest = document.getElementById("overlayBest");
const restartBtn = document.getElementById("restartBtn");

const HIGH_SCORE_KEY = "emojiDropHighScore";

let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

async function resumeAudio() {
  const ctx = getAudioContext();
  if (ctx.state === "suspended") {
    await ctx.resume();
  }
}

function playTone({ freq, duration, type = "sine", gain = 0.12, freqEnd }) {
  const ctx = getAudioContext();
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.connect(g);
  g.connect(ctx.destination);
  osc.type = type;
  const now = ctx.currentTime;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd != null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 1), now + duration);
  }
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(gain, now + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playCatchGood() {
  playTone({ freq: 520, duration: 0.06, gain: 0.11 });
  setTimeout(() => playTone({ freq: 880, duration: 0.08, gain: 0.1 }), 40);
}

function playCatchBad() {
  playTone({ freq: 140, duration: 0.18, type: "sawtooth", gain: 0.08 });
  setTimeout(() => playTone({ freq: 90, duration: 0.22, type: "square", gain: 0.06 }), 60);
}

function playMiss() {
  playTone({ freq: 300, duration: 0.12, gain: 0.09 });
  setTimeout(() => playTone({ freq: 160, duration: 0.2, freqEnd: 80 }), 80);
}

function playLevelUp() {
  playTone({ freq: 440, duration: 0.07, gain: 0.1 });
  setTimeout(() => playTone({ freq: 660, duration: 0.09, gain: 0.1 }), 70);
  setTimeout(() => playTone({ freq: 880, duration: 0.12, gain: 0.09 }), 160);
}

function playGameOver() {
  playTone({ freq: 220, duration: 0.35, freqEnd: 55, gain: 0.11 });
}

function getHighScore() {
  try {
    const raw = localStorage.getItem(HIGH_SCORE_KEY);
    if (raw == null) {
      return 0;
    }
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

function setHighScore(score) {
  try {
    localStorage.setItem(HIGH_SCORE_KEY, String(score));
  } catch {
    /* ignore quota / private mode */
  }
}

function trySaveHighScore(score) {
  const prev = getHighScore();
  if (score > prev) {
    setHighScore(score);
    return true;
  }
  return false;
}

const GOOD_EMOJIS = ["🍎", "🍕", "💰", "🍪", "⭐", "🍉"];
const BAD_EMOJIS = ["💣", "🦠", "🌩️", "☠️"];

const state = {
  score: 0,
  lives: 3,
  level: 1,
  basketX: 0,
  basketWidth: 44,
  moveDir: 0,
  drops: [],
  spawnTimer: 0,
  spawnEvery: 900,
  running: false,
  lastTime: 0,
  pointerActive: false
};

function getAreaRect() {
  return gameArea.getBoundingClientRect();
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function resetGame() {
  state.score = 0;
  state.lives = 3;
  state.level = 1;
  state.moveDir = 0;
  state.drops.forEach((drop) => drop.el.remove());
  state.drops = [];
  state.spawnTimer = 0;
  state.spawnEvery = 900;
  const rect = getAreaRect();
  state.basketX = rect.width / 2;
  updateHud();
  updateBasket();
}

function updateHud() {
  scoreEl.textContent = String(state.score);
  livesEl.textContent = String(state.lives);
  levelEl.textContent = String(state.level);
  highScoreEl.textContent = String(getHighScore());
}

function updateBasket() {
  const rect = getAreaRect();
  state.basketX = clamp(state.basketX, 0, rect.width);
  basket.style.left = `${state.basketX}px`;
}

function spawnDrop() {
  const rect = getAreaRect();
  const isGood = Math.random() < 0.78;
  const emojiList = isGood ? GOOD_EMOJIS : BAD_EMOJIS;
  const emoji = emojiList[Math.floor(Math.random() * emojiList.length)];
  const x = 20 + Math.random() * (rect.width - 40);
  const baseSpeed = 120 + state.level * 22;
  const speed = baseSpeed + Math.random() * 80;

  const el = document.createElement("div");
  el.className = "drop";
  el.textContent = emoji;
  gameArea.appendChild(el);

  const drop = { x, y: -35, speed, isGood, emoji, el, radius: 16 };
  state.drops.push(drop);
  renderDrop(drop);
}

function renderDrop(drop) {
  drop.el.style.transform = `translate(${drop.x}px, ${drop.y}px)`;
}

function removeDrop(drop) {
  drop.el.remove();
}

function levelFromScore(score) {
  return 1 + Math.floor(score / 10);
}

function basketHit(drop) {
  const rect = getAreaRect();
  const basketY = rect.height - 28;
  const dx = Math.abs(drop.x - state.basketX);
  const dy = Math.abs(drop.y - basketY);
  return dx < state.basketWidth / 2 && dy < 28;
}

function applyCatch(drop) {
  const prevLevel = state.level;
  if (drop.isGood) {
    state.score += 1;
  } else {
    state.lives -= 1;
  }
  state.level = levelFromScore(state.score);
  state.spawnEvery = Math.max(260, 900 - state.level * 48);
  if (drop.isGood) {
    playCatchGood();
  } else {
    playCatchBad();
  }
  if (state.level > prevLevel) {
    playLevelUp();
  }
  updateHud();
}

function gameOver() {
  state.running = false;
  playGameOver();
  const isNewBest = trySaveHighScore(state.score);
  updateHud();
  overlayText.textContent = `Final score: ${state.score}`;
  overlayBest.textContent = isNewBest
    ? `New high score: ${state.score}!`
    : `Best: ${getHighScore()}`;
  overlay.classList.remove("hidden");
}

function step(timestamp) {
  if (!state.running) {
    return;
  }
  if (!state.lastTime) {
    state.lastTime = timestamp;
  }
  const delta = Math.min(40, timestamp - state.lastTime);
  state.lastTime = timestamp;

  const moveSpeed = 0.5 * delta;
  state.basketX += state.moveDir * moveSpeed;
  updateBasket();

  state.spawnTimer += delta;
  if (state.spawnTimer >= state.spawnEvery) {
    state.spawnTimer = 0;
    spawnDrop();
  }

  const rect = getAreaRect();
  const nextDrops = [];
  for (const drop of state.drops) {
    drop.y += (drop.speed * delta) / 1000;
    renderDrop(drop);

    if (basketHit(drop)) {
      applyCatch(drop);
      removeDrop(drop);
      if (state.lives <= 0) {
        gameOver();
      }
      continue;
    }

    if (drop.y > rect.height + 30) {
      if (drop.isGood) {
        playMiss();
        state.lives -= 1;
        updateHud();
        if (state.lives <= 0) {
          gameOver();
        }
      }
      removeDrop(drop);
      continue;
    }

    nextDrops.push(drop);
  }
  state.drops = nextDrops;

  if (state.running) {
    requestAnimationFrame(step);
  }
}

function startGame() {
  resumeAudio();
  overlay.classList.add("hidden");
  overlayBest.textContent = "";
  resetGame();
  state.running = true;
  state.lastTime = 0;
  requestAnimationFrame(step);
}

window.addEventListener("keydown", (event) => {
  resumeAudio();
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") {
    state.moveDir = -1;
  }
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") {
    state.moveDir = 1;
  }
  if (!state.running && (event.key === " " || event.key === "Enter")) {
    startGame();
  }
});

window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  if (event.key === "ArrowLeft" || key === "a") {
    if (state.moveDir < 0) {
      state.moveDir = 0;
    }
  }
  if (event.key === "ArrowRight" || key === "d") {
    if (state.moveDir > 0) {
      state.moveDir = 0;
    }
  }
});

function placeBasketFromClientX(clientX) {
  const rect = getAreaRect();
  state.basketX = clamp(clientX - rect.left, 0, rect.width);
  updateBasket();
}

gameArea.addEventListener("pointerdown", (event) => {
  resumeAudio();
  state.pointerActive = true;
  placeBasketFromClientX(event.clientX);
});

gameArea.addEventListener("pointermove", (event) => {
  if (state.pointerActive) {
    placeBasketFromClientX(event.clientX);
  }
});

window.addEventListener("pointerup", () => {
  state.pointerActive = false;
});

restartBtn.addEventListener("click", startGame);
window.addEventListener("resize", updateBasket);

highScoreEl.textContent = String(getHighScore());
startGame();
