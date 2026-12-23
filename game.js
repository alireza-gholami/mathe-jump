const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const levelTitle = document.getElementById("level-title");
const levelHint = document.getElementById("level-hint");
const formulaInput = document.getElementById("formula");
const jumpBtn = document.getElementById("jumpBtn");
const nextBtn = document.getElementById("nextBtn");
const statusMsg = document.getElementById("status-msg");

const playerNameInput = document.getElementById("playerNameInput");
const savePlayerBtn = document.getElementById("savePlayerBtn");
const savedBadge = document.getElementById("savedBadge");

// Eigene Bilder laden
const figureImg = new Image();
figureImg.src = "figure.png";
figureImg.onload = () => draw();

let currentPlayerName = localStorage.getItem("matheJump_lastPlayer") || "Gast";
let currentLevelIndex = 0;
// Spieler-Fortschritt laden & speichern
function loadPlayerProgress(name) {
  const cleanName = name.trim() || "Gast";
  currentPlayerName = cleanName;
  playerNameInput.value = cleanName;
  localStorage.setItem("matheJump_lastPlayer", cleanName);

  const savedLvl = parseInt(localStorage.getItem(`matheJump_lvl_${cleanName}`), 10);
  currentLevelIndex = (savedLvl >= 0 && savedLvl < LEVELS.length) ? savedLvl : 0;
  savedBadge.textContent = `Gespeichert: Level ${currentLevelIndex + 1}`;
  loadLevel(currentLevelIndex);
}

function savePlayerProgress() {
  localStorage.setItem(`matheJump_lvl_${currentPlayerName}`, currentLevelIndex);
  savedBadge.textContent = `Gespeichert: Level ${currentLevelIndex + 1}`;
}

savePlayerBtn.addEventListener("click", () => {
  loadPlayerProgress(playerNameInput.value);
});

const equation = document.getElementById("equation");
const score = document.getElementById("score");
const hats = [0.2, 0.43, 0.68];
const floorY = i => 365 - i * 90;
const direction = i => i % 2 ? -1 : 1;
const takeoff = i => 300 - direction(i) * 90;
const landing = i => 300 - direction(i) * 210;
let floor, player, flight, ready;
const held = new Map();

function loadLevel(index) {
  const level = LEVELS[index];
  levelTitle.textContent = `Level ${index + 1}: ${level.title}`;
  levelHint.textContent = "Mit ← → oder A/D zum gelben Pfeil laufen. Löse dort die Gleichung für x.";
  held.clear();
  floor = 0;
  flight = null;
  player = { x: landing(0), y: floorY(0), facing: 1 };
  nextBtn.classList.add("hidden");
  nextBtn.textContent = "Nächstes Level ➡️";
  jumpBtn.classList.remove("hidden");
  beginFloor();
  draw();
}

function beginFloor() {
  formulaInput.value = "";
  formulaInput.blur();
  ready = false;
  formulaInput.disabled = jumpBtn.disabled = true;
  updateScore();
  const task = LEVELS[currentLevelIndex].tasks[floor];
  if (task) {
    equation.textContent = task[0] + "   →   x =";
    showDirection();
    return;
  }
  equation.textContent = "Ziel erreicht!";
  jumpBtn.classList.add("hidden");
  statusMsg.style.color = "#a6e3a1";
  if (currentLevelIndex + 1 < LEVELS.length) {
    statusMsg.textContent = "Alle Mützen gesammelt! Weiter mit Enter.";
    nextBtn.classList.remove("hidden");
    localStorage.setItem("matheJump_lvl_" + currentPlayerName, currentLevelIndex + 1);
    savedBadge.textContent = "Gespeichert: Level " + (currentLevelIndex + 2);
  } else {
    statusMsg.textContent = `Glückwunsch, ${currentPlayerName}! Alle Level geschafft! 🏆`;
    nextBtn.textContent = "Nochmal spielen";
    nextBtn.classList.remove("hidden");
  }
}

function showDirection() {
  statusMsg.style.color = "#ffd166";
  statusMsg.textContent = ready ? "Wie groß ist x? Gib die Lösung ein und drücke Enter."
    : direction(floor) > 0 ? "Lauf nach rechts →" : "← Lauf nach links";
}

function updateScore() {
  const count = floor * hats.length + (flight?.collected ?? 0);
  score.textContent = `🧢 ${count} / ${LEVELS[currentLevelIndex].tasks.length * hats.length}`;
}

nextBtn.onclick = () => {
  currentLevelIndex = (currentLevelIndex + 1) % LEVELS.length;
  savePlayerProgress();
  loadLevel(currentLevelIndex);
};

jumpBtn.onclick = () => {
  if (!ready || flight) return;
  const answer = formulaInput.value.trim();
  if (!answer || Number(answer) !== LEVELS[currentLevelIndex].tasks[floor][1]) {
    statusMsg.style.color = "#fab387";
    statusMsg.textContent = "Noch nicht richtig. Versuch es noch einmal!";
    formulaInput.select();
    return;
  }
  held.clear();
  flight = { start: performance.now(), collected: 0 };
  ready = false;
  formulaInput.disabled = jumpBtn.disabled = true;
  statusMsg.style.color = "#a6e3a1";
  statusMsg.textContent = "Richtig! Auf zur nächsten Etage!";
};

const keys = { ArrowLeft: -1, ArrowRight: 1, KeyA: -1, KeyD: 1 };
document.addEventListener("keydown", event => {
  if (event.target === playerNameInput || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.key === "Enter") {
    event.preventDefault();
    if (!event.repeat) (nextBtn.classList.contains("hidden") ? jumpBtn : nextBtn).click();
  } else if (keys[event.code]) {
    event.preventDefault();
    if (!flight && !event.repeat) held.set(event.code, keys[event.code]);
  }
});
document.addEventListener("keyup", event => held.delete(event.code));
window.addEventListener("blur", () => held.clear());
for (const button of document.querySelectorAll("[data-dir]")) {
  button.onpointerdown = event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    if (!flight) held.set(event.pointerId, Number(button.dataset.dir));
  };
  button.onlostpointercapture = event => held.delete(event.pointerId);
}

function arc(t) {
  return {
    x: takeoff(floor) + direction(floor) * 300 * t,
    y: floorY(floor) - 90 * t - 170 * t * (1 - t)
  };
}

function move(dt) {
  const dir = Array.from(held.values()).pop();
  if (!dir || !LEVELS[currentLevelIndex].tasks[floor]) return;
  const left = floor % 2 ? 390 : 45;
  player.facing = dir;
  player.x = Math.max(left, Math.min(left + 165, player.x + dir * 190 * dt));
  const atEdge = player.x === takeoff(floor);
  if (atEdge !== ready) {
    ready = atEdge;
    formulaInput.disabled = jumpBtn.disabled = !ready;
    if (ready) formulaInput.focus({ preventScroll: true });
    showDirection();
  }
}

function animateJump(now) {
  const t = Math.min(1, Math.max(0, (now - flight.start) / 950));
  player = { ...arc(t), facing: direction(floor) };
  while (t >= hats[flight.collected]) {
    flight.collected++;
    updateScore();
  }
  if (t === 1) {
    floor++;
    flight = null;
    beginFloor();
  }
}

function draw() {
  const sky = ctx.createLinearGradient(0, 0, 0, 400);
  sky.addColorStop(0, "#75c5fa");
  sky.addColorStop(1, "#e1f8ff");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 600, 400);
  for (const [x, y] of [[120, 55], [485, 132], [260, 260]]) {
    ctx.fillStyle = "#ffffff99";
    for (const dx of [-28, 0, 28]) {
      ctx.beginPath();
      ctx.arc(x + dx, y, dx ? 20 : 30, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const total = LEVELS[currentLevelIndex].tasks.length;
  ctx.textAlign = "center";
  for (let i = 0; i <= total; i++) {
    const x = i % 2 ? 370 : 20;
    const y = floorY(i);
    ctx.fillStyle = "#754831";
    ctx.fillRect(x, y, 210, 24);
    ctx.fillStyle = "#ab6944";
    ctx.fillRect(x, y + 6, 210, 13);
    ctx.fillStyle = "#258356";
    ctx.fillRect(x, y, 210, 7);
    ctx.fillStyle = "#91df64";
    ctx.fillRect(x, y, 210, 3);
    if (i === total) {
      ctx.font = "36px system-ui";
      ctx.fillText("🏁", landing(i) + 43, y - 3);
    } else if (i >= floor) {
      ctx.fillStyle = i === floor ? "#ffd166" : "#c4e7ed";
      ctx.fillRect(takeoff(i) - 20, y, 40, 24);
      ctx.fillStyle = "#202438";
      ctx.font = "bold 21px system-ui";
      ctx.fillText(direction(i) > 0 ? "→" : "←", takeoff(i), y + 18);
    }
  }
  if (floor < total) {
    ctx.font = "26px system-ui";
    for (const t of hats.slice(flight?.collected ?? 0)) {
      const p = arc(t);
      ctx.fillText("🧢", p.x, p.y - 14);
    }
  }
  ctx.save();
  ctx.translate(player.x, player.y);
  if (figureImg.naturalWidth) {
    ctx.scale(player.facing, 1);
    ctx.drawImage(figureImg, -20, -50, 40, 50);
  } else {
    ctx.scale(-player.facing, 1);
    ctx.font = "40px system-ui";
    ctx.fillText("🏃", 0, -5);
  }
  ctx.restore();
}

let previous = performance.now();
function frame(now) {
  if (flight || held.size) {
    if (flight) animateJump(now);
    else move(Math.min(0.05, (now - previous) / 1000));
    draw();
  }
  previous = now;
  requestAnimationFrame(frame);
}

loadPlayerProgress(currentPlayerName);
requestAnimationFrame(frame);
