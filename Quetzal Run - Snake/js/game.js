const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const setupForm = document.getElementById("setupForm");
const menuOverlay = document.getElementById("menuOverlay");
const hud = document.getElementById("hud");
const pauseOverlay = document.getElementById("pauseOverlay");
const playerOneInput = document.getElementById("playerOne");
const playerTwoInput = document.getElementById("playerTwo");
const playerOneError = document.getElementById("playerOneError");
const playerTwoError = document.getElementById("playerTwoError");
const playerTwoGroup = document.getElementById("playerTwoGroup");
const scoreOne = document.getElementById("scoreOne");
const scoreTwo = document.getElementById("scoreTwo");
const livesOne = document.getElementById("livesOne");
const livesTwo = document.getElementById("livesTwo");
const scoreTwoCard = document.getElementById("scoreTwoCard");
const labelOne = document.getElementById("labelOne");
const labelTwo = document.getElementById("labelTwo");
const gameState = document.getElementById("gameState");
const levelText = document.getElementById("levelText");
const sunProgress = document.getElementById("sunProgress");
const messageBox = document.getElementById("messageBox");
const pauseButton = document.getElementById("pauseButton");
const resetButton = document.getElementById("resetButton");
const quickResetButton = document.getElementById("quickResetButton");
const menuButton = document.getElementById("menuButton");
const rankingList = document.getElementById("rankingList");
const clearRankingButton = document.getElementById("clearRankingButton");
const touchPadTwo = document.getElementById("touchPadTwo");

let cellSize = 28;
const MAX_LIVES = 3;
const START_LENGTH = 4;
const RESPAWN_LENGTH = 2;
const WINNING_SUNS = 15;
const STORAGE_KEY = "quetzal-run-partidas";
const THEME_KEY = "quetzal-run-theme";

// Cada nivel se activa por soles acumulados y acelera el juego de forma progresiva.
const LEVELS = [
  { number: 1, minSuns: 0, tickMs: 115, name: "Templo inicial" },
  { number: 2, minSuns: 3, tickMs: 100, name: "Sendero veloz" },
  { number: 3, minSuns: 6, tickMs: 86, name: "Arena cerrada" },
  { number: 4, minSuns: 9, tickMs: 72, name: "Ritual intenso" },
  { number: 5, minSuns: 12, tickMs: 58, name: "Prueba del sol" }
];

const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

let arena = { cols: 30, rows: 20, offsetX: 0, offsetY: 0, width: 840, height: 560 };
let game = createEmptyGame();
let lastValidSetup = null;

function createEmptyGame() {
  return {
    mode: "1",
    players: [],
    deadBodies: [],
    food: null,
    totalSuns: 0,
    level: 1,
    deathCount: 0,
    finishReason: "",
    running: false,
    paused: false,
    ended: false,
    timer: null
  };
}

function resizeCanvas() {
  canvas.width = Math.max(window.innerWidth, 320);
  canvas.height = Math.max(window.innerHeight, 520);

  const playableWidth = Math.min(canvas.width * 0.74, 980);
  const playableHeight = Math.min(canvas.height * 0.70, 620);
  cellSize = Math.max(16, Math.min(30, Math.floor(Math.min(playableWidth / 28, playableHeight / 20))));
  const cols = Math.max(18, Math.min(32, Math.floor(playableWidth / cellSize)));
  const rows = Math.max(16, Math.min(22, Math.floor(playableHeight / cellSize)));
  const arenaWidth = cols * cellSize;
  const arenaHeight = rows * cellSize;

  arena = {
    cols,
    rows,
    width: arenaWidth,
    height: arenaHeight,
    offsetX: Math.max(0, (canvas.width - arenaWidth) / 2),
    offsetY: Math.max(0, (canvas.height - arenaHeight) / 2)
  };
  canvas.dataset.arenaWidth = String(arena.width);
  canvas.dataset.arenaHeight = String(arena.height);
  canvas.dataset.arenaCols = String(arena.cols);
  canvas.dataset.arenaRows = String(arena.rows);
  drawGame();
}

function getSelectedMode() {
  const selected = document.querySelector("input[name='mode']:checked");
  return selected ? selected.value : "1";
}

function setMessage(text) {
  messageBox.textContent = text;
}

function setFieldError(input, errorElement, hasError) {
  input.classList.toggle("input-error", hasError);
  errorElement.hidden = !hasError;
}

// Valida el formulario con JavaScript antes de permitir una partida.
function validateSetup() {
  const mode = getSelectedMode();
  const playerOneName = playerOneInput.value.trim();
  const playerTwoName = playerTwoInput.value.trim();

  setFieldError(playerOneInput, playerOneError, false);
  setFieldError(playerTwoInput, playerTwoError, false);

  if (!QuetzalValidaciones.nombreValido(playerOneName)) {
    setFieldError(playerOneInput, playerOneError, true);
    setMessage("Revisa el nombre del jugador 1.");
    return null;
  }

  if (mode === "2") {
    if (!QuetzalValidaciones.nombreValido(playerTwoName)) {
      setFieldError(playerTwoInput, playerTwoError, true);
      setMessage("Revisa el nombre del jugador 2.");
      return null;
    }

    if (!QuetzalValidaciones.nombresDistintos(playerOneName, playerTwoName)) {
      setFieldError(playerTwoInput, playerTwoError, true);
      setMessage("Los dos jugadores no pueden tener el mismo nombre.");
      return null;
    }
  }

  return {
    mode,
    playerOneName,
    playerTwoName: mode === "2" ? playerTwoName : ""
  };
}

function createPlayer(id, name, snake, direction, colors) {
  return {
    id,
    name,
    snake,
    direction,
    nextDirection: direction,
    alive: true,
    lives: MAX_LIVES,
    score: 0,
    suns: 0,
    colors
  };
}

function createPlayers(setup) {
  const playerOneSpawn = buildSpawnSnake("one", START_LENGTH, new Set());

  const playerOne = createPlayer(
    "one",
    setup.playerOneName,
    playerOneSpawn.snake,
    playerOneSpawn.direction,
    { body: "#10b981", head: "#0f766e", feather: "#f2b705", detail: "#062f2b" }
  );

  if (setup.mode === "1") {
    return [playerOne];
  }

  const blockedCells = collectSpawnBlockedCells();
  playerOne.snake.forEach((segment) => blockedCells.add(cellKey(segment)));
  const playerTwoSpawn = buildSpawnSnake("two", START_LENGTH, blockedCells);

  const playerTwo = createPlayer(
    "two",
    setup.playerTwoName,
    playerTwoSpawn.snake,
    playerTwoSpawn.direction,
    { body: "#6366f1", head: "#3730a3", feather: "#f97316", detail: "#111827" }
  );

  return [playerOne, playerTwo];
}

function buildSpawnSnake(playerId, length, blockedCells) {
  const direction = getSpawnDirection(playerId);
  const rows = getSpawnRows(playerId);

  for (const row of rows) {
    const snake = createSpawnSnake(playerId, row, length);

    if (snake.every((segment) => !isOutsideArena(segment) && !blockedCells.has(cellKey(segment)))) {
      return { snake, direction };
    }
  }

  for (let y = 2; y < arena.rows - 2; y += 1) {
    for (let x = 2; x < arena.cols - length - 2; x += 1) {
      const snake = Array.from({ length }, (_, index) => ({ x: x + length - 1 - index, y }));

      if (snake.every((segment) => !blockedCells.has(cellKey(segment)))) {
        return { snake, direction: DIRECTIONS.right };
      }
    }
  }

  return { snake: [], direction };
}

function createSpawnSnake(playerId, row, length) {
  if (playerId === "two") {
    const headX = Math.max(2, arena.cols - length - 3);
    return Array.from({ length }, (_, index) => ({ x: headX + index, y: row }));
  }

  const headX = Math.min(arena.cols - 3, length + 2);
  return Array.from({ length }, (_, index) => ({ x: headX - index, y: row }));
}

function getSpawnDirection(playerId) {
  return playerId === "two" ? DIRECTIONS.left : DIRECTIONS.right;
}

function getSpawnRows(playerId) {
  const center = Math.floor(arena.rows / 2);

  if (playerId === "two") {
    return [center - 1, center + 2, center - 4, 3, arena.rows - 4].filter((row) => row > 1 && row < arena.rows - 1);
  }

  return [center, center + 3, center - 3, arena.rows - 4, 3].filter((row) => row > 1 && row < arena.rows - 1);
}

function startGame(setup) {
  clearInterval(game.timer);
  game = createEmptyGame();
  game.mode = setup.mode;
  game.players = createPlayers(setup);
  game.food = createFood();
  game.running = true;
  lastValidSetup = setup;

  menuOverlay.classList.add("is-hidden");
  document.body.classList.add("is-playing");
  hud.hidden = false;
  pauseOverlay.hidden = true;
  pauseButton.textContent = "Pausar";
  gameState.textContent = "En juego";
  labelOne.textContent = setup.playerOneName;
  labelTwo.textContent = setup.playerTwoName || "J2";
  setMessage("Partida iniciada.");
  updateModeView();
  updateHud();
  drawGame();
  restartGameTimer();
}

function restartGameTimer() {
  clearInterval(game.timer);

  if (!game.running || game.ended) {
    return;
  }

  game.timer = window.setInterval(tick, getCurrentLevel().tickMs);
}

function getCurrentLevel() {
  return LEVELS.find((level) => level.number === game.level) || LEVELS[0];
}

function getLevelBySuns(totalSuns) {
  for (let index = LEVELS.length - 1; index >= 0; index -= 1) {
    if (totalSuns >= LEVELS[index].minSuns) {
      return LEVELS[index];
    }
  }

  return LEVELS[0];
}

function updateLevelAfterSun() {
  const nextLevel = getLevelBySuns(game.totalSuns);

  if (nextLevel.number === game.level) {
    return;
  }

  game.level = nextLevel.number;
  gameState.textContent = "En juego";
  setMessage(`Nivel ${game.level}: ${nextLevel.name}.`);
  restartGameTimer();
}

function pauseGame() {
  if (!game.running || game.ended) {
    setMessage("Primero inicia una partida.");
    return;
  }

  game.paused = !game.paused;
  pauseButton.textContent = game.paused ? "Continuar" : "Pausar";
  gameState.textContent = game.paused ? "Pausado" : "En juego";
  pauseOverlay.hidden = !game.paused;
  drawGame();
}

function resetGame() {
  const setup = lastValidSetup || validateSetup();

  if (!setup) {
    return;
  }

  startGame(setup);
}

function showMenu() {
  if (game.running && !game.ended) {
    game.paused = true;
    pauseOverlay.hidden = true;
  }

  menuOverlay.classList.remove("is-hidden");
  document.body.classList.remove("is-playing");
  hud.hidden = true;
  setMessage(game.running && !game.ended ? "Menu abierto. Presiona jugar para iniciar otra partida." : "Carga jugadores y presiona jugar.");
}

function updateModeView() {
  const mode = getSelectedMode();
  const isTwoPlayers = mode === "2";

  playerTwoGroup.hidden = !isTwoPlayers;
  scoreTwoCard.hidden = !isTwoPlayers;
  touchPadTwo.hidden = !isTwoPlayers;

  if (!isTwoPlayers) {
    playerTwoInput.value = "";
    setFieldError(playerTwoInput, playerTwoError, false);
  }
}

function handleModeChange() {
  if (game.running && !menuOverlay.classList.contains("is-hidden")) {
    clearInterval(game.timer);
    game = createEmptyGame();
    hud.hidden = true;
  }

  updateModeView();
}

function setDirection(playerId, directionName) {
  if (!game.running || game.paused) {
    return;
  }

  const player = game.players.find((currentPlayer) => currentPlayer.id === playerId);
  const newDirection = DIRECTIONS[directionName];

  if (!player || !player.alive || !newDirection || isOpposite(player.direction, newDirection)) {
    return;
  }

  player.nextDirection = newDirection;
}

function isOpposite(currentDirection, nextDirection) {
  return currentDirection.x + nextDirection.x === 0 && currentDirection.y + nextDirection.y === 0;
}

function tick() {
  if (!game.running || game.paused) {
    return;
  }

  const moves = game.players
    .filter((player) => player.alive)
    .map((player) => {
      const head = player.snake[0];
      const nextHead = {
        x: head.x + player.nextDirection.x,
        y: head.y + player.nextDirection.y
      };

      return {
        player,
        oldHead: head,
        nextHead,
        eats: sameCell(nextHead, game.food),
        dies: false
      };
    });

  const eatingPlayers = new Set(moves.filter((move) => move.eats).map((move) => move.player.id));
  const blockedCells = collectBlockedCells(eatingPlayers);

  moves.forEach((move) => {
    if (isOutsideArena(move.nextHead) || blockedCells.has(cellKey(move.nextHead))) {
      move.dies = true;
    }
  });

  markHeadCrashes(moves);
  markSwapCrashes(moves);

  let foodWasEaten = false;
  const deathMoves = [];

  moves.forEach((move) => {
    const { player } = move;

    if (move.dies) {
      deathMoves.push(move);
      return;
    }

    player.direction = player.nextDirection;
    player.snake.unshift(move.nextHead);

    if (move.eats) {
      player.score += 10;
      player.suns += 1;
      game.totalSuns += 1;
      foodWasEaten = true;
    } else {
      player.snake.pop();
    }
  });

  if (deathMoves.length) {
    resolveDeaths(deathMoves);
  }

  if (foodWasEaten) {
    updateLevelAfterSun();

    if (game.totalSuns >= WINNING_SUNS) {
      updateHud();
      drawGame();
      endGame("victory");
      return;
    }

    game.food = createFood();

    if (game.ended) {
      return;
    }
  }

  updateHud();
  drawGame();

  if (game.players.every((player) => player.lives <= 0)) {
    endGame("defeat");
  }
}

function resolveDeaths(deathMoves) {
  deathMoves.forEach(({ player }) => {
    if (!player.alive || !player.snake.length) {
      return;
    }

    game.deadBodies.push({
      segments: player.snake.map((segment) => ({ ...segment })),
      colors: player.colors
    });

    player.lives -= 1;
    player.alive = false;
    game.deathCount += 1;
  });

  deathMoves.forEach(({ player }) => {
    if (player.lives <= 0) {
      player.snake = [];
      return;
    }

    const spawn = buildSpawnSnake(player.id, RESPAWN_LENGTH, collectSpawnBlockedCells(player.id));

    if (!spawn.snake.length) {
      player.lives = 0;
      player.snake = [];
      return;
    }

    player.snake = spawn.snake;
    player.direction = spawn.direction;
    player.nextDirection = spawn.direction;
    player.alive = true;
  });
}

function collectBlockedCells(eatingPlayers) {
  const blockedCells = new Set();

  game.deadBodies.forEach((body) => {
    body.segments.forEach((segment) => blockedCells.add(cellKey(segment)));
  });

  game.players.forEach((player) => {
    const tailCanMove = player.alive && !eatingPlayers.has(player.id);
    const limit = tailCanMove ? player.snake.length - 1 : player.snake.length;

    for (let index = 0; index < limit; index += 1) {
      blockedCells.add(cellKey(player.snake[index]));
    }
  });

  return blockedCells;
}

function collectSpawnBlockedCells(excludedPlayerId = "") {
  const blockedCells = new Set();

  game.deadBodies.forEach((body) => {
    body.segments.forEach((segment) => blockedCells.add(cellKey(segment)));
  });

  game.players.forEach((player) => {
    if (player.id === excludedPlayerId) {
      return;
    }

    player.snake.forEach((segment) => blockedCells.add(cellKey(segment)));
  });

  return blockedCells;
}

function markHeadCrashes(moves) {
  for (let a = 0; a < moves.length; a += 1) {
    for (let b = a + 1; b < moves.length; b += 1) {
      if (sameCell(moves[a].nextHead, moves[b].nextHead)) {
        moves[a].dies = true;
        moves[b].dies = true;
      }
    }
  }
}

function markSwapCrashes(moves) {
  if (moves.length < 2) {
    return;
  }

  const [firstMove, secondMove] = moves;

  if (sameCell(firstMove.nextHead, secondMove.oldHead) && sameCell(secondMove.nextHead, firstMove.oldHead)) {
    firstMove.dies = true;
    secondMove.dies = true;
  }
}

function isOutsideArena(cell) {
  return cell.x < 0 || cell.x >= arena.cols || cell.y < 0 || cell.y >= arena.rows;
}

function sameCell(a, b) {
  return a && b && a.x === b.x && a.y === b.y;
}

function cellKey(cell) {
  return `${cell.x}-${cell.y}`;
}

function createFood() {
  const occupied = new Set();

  game.deadBodies.forEach((body) => {
    body.segments.forEach((segment) => occupied.add(cellKey(segment)));
  });

  game.players.forEach((player) => {
    player.snake.forEach((segment) => occupied.add(cellKey(segment)));
  });

  const freeCells = [];

  for (let y = 1; y < arena.rows - 1; y += 1) {
    for (let x = 1; x < arena.cols - 1; x += 1) {
      const cell = { x, y };

      if (!occupied.has(cellKey(cell))) {
        freeCells.push(cell);
      }
    }
  }

  if (!freeCells.length) {
    endGame("arena");
    return { x: 1, y: 1 };
  }

  return freeCells[Math.floor(Math.random() * freeCells.length)];
}

function updateHud() {
  const playerOne = game.players.find((player) => player.id === "one");
  const playerTwo = game.players.find((player) => player.id === "two");

  scoreOne.textContent = playerOne ? playerOne.score : "0";
  scoreTwo.textContent = playerTwo ? playerTwo.score : "0";
  livesOne.textContent = `Vidas ${playerOne ? playerOne.lives : MAX_LIVES}`;
  livesTwo.textContent = `Vidas ${playerTwo ? playerTwo.lives : MAX_LIVES}`;
  levelText.textContent = String(game.level);
  sunProgress.textContent = `${game.totalSuns}/${WINNING_SUNS} soles`;
}

function endGame(reason = "defeat") {
  if (game.ended) {
    return;
  }

  clearInterval(game.timer);
  game.running = false;
  game.ended = true;
  game.finishReason = reason;
  gameState.textContent = "Finalizado";
  pauseButton.textContent = "Pausar";
  pauseOverlay.hidden = true;

  const result = buildResult();
  saveResult(result);
  renderRanking();
  drawGame();
  drawOverlay(getEndOverlayText(result));
  menuOverlay.classList.remove("is-hidden");
  document.body.classList.remove("is-playing");
  hud.hidden = true;
  setMessage(`Resultado guardado: ${result.summary}.`);
}

function buildResult() {
  const players = game.players.map((player) => ({
    name: player.name,
    score: player.score,
    suns: player.suns,
    lives: player.lives
  }));
  const maxScore = Math.max(...players.map((player) => player.score));
  const perfectTwoPlayerRun = game.finishReason === "victory" && game.mode === "2" && game.deathCount === 0;
  const winners = perfectTwoPlayerRun ? [] : players.filter((player) => player.score === maxScore);
  const winner = winners.length === 1 ? winners[0].name : "Empate";
  const summary = `${players.map((player) => `${player.name}: ${player.score}`).join(" / ")} - Nivel ${game.level} - Soles ${game.totalSuns}/${WINNING_SUNS}`;

  return {
    id: Date.now(),
    mode: game.mode,
    reason: game.finishReason,
    winner,
    maxScore,
    summary,
    level: game.level,
    totalSuns: game.totalSuns,
    deaths: game.deathCount,
    players
  };
}

function getEndOverlayText(result) {
  if (result.reason === "victory" && result.winner === "Empate") {
    return "Meta completa: empate";
  }

  if (result.reason === "victory") {
    return `Meta completa: gana ${result.winner}`;
  }

  return result.winner === "Empate" ? "Empate" : `Gana ${result.winner}`;
}

function loadResults() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(stored) ? stored : [];
  } catch (error) {
    return [];
  }
}

function saveResult(result) {
  const results = loadResults();
  results.unshift(result);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(results.slice(0, 20)));
}

function clearRanking() {
  localStorage.removeItem(STORAGE_KEY);
  renderRanking();
  setMessage("Top de jugadores limpiado.");
}

function renderRanking() {
  const results = loadResults();

  if (!results.length) {
    rankingList.innerHTML = '<p class="ranking-empty">Todavia no hay puntajes guardados.</p>';
    return;
  }

  const ordered = [...results].sort((a, b) => b.maxScore - a.maxScore).slice(0, 5);

  rankingList.innerHTML = ordered
    .map((result, index) => `
      <article class="ranking-item">
        <span class="ranking-position">${index + 1}</span>
        <strong class="ranking-name">${QuetzalValidaciones.escapeHtml(result.winner)}</strong>
        <span class="ranking-score">${result.maxScore} pts</span>
      </article>
    `)
    .join("");
}

function drawGame() {
  drawArena();

  game.deadBodies.forEach(drawDeadBody);

  if (game.food) {
    drawSun(game.food);
  }

  game.players.forEach(drawSnake);

  if (!game.running && !game.ended) {
    drawOverlay("Quetzal Run");
  }

  if (game.paused && menuOverlay.classList.contains("is-hidden")) {
    drawOverlay("Pausa");
  }
}

function drawArena() {
  const lightMode = !document.body.classList.contains("dark-mode");
  const worldGradient = ctx.createRadialGradient(
    canvas.width * 0.5,
    canvas.height * 0.45,
    40,
    canvas.width * 0.5,
    canvas.height * 0.45,
    Math.max(canvas.width, canvas.height)
  );
  worldGradient.addColorStop(0, lightMode ? "#f7dfaa" : "#182d42");
  worldGradient.addColorStop(0.52, lightMode ? "#c79655" : "#102033");
  worldGradient.addColorStop(1, lightMode ? "#6f5527" : "#050b15");
  ctx.fillStyle = worldGradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawSoftMotifs(lightMode);
  drawPlayField(lightMode);
  drawArenaBorder(lightMode);
}

function drawSoftMotifs(lightMode) {
  ctx.save();
  ctx.globalAlpha = lightMode ? 0.24 : 0.18;
  ctx.strokeStyle = lightMode ? "#332512" : "#f2b705";
  ctx.lineWidth = 2;

  for (let y = 75; y < canvas.height; y += 155) {
    for (let x = 80; x < canvas.width; x += 190) {
      drawGlyph(x, y, 24 + ((x + y) % 18));
    }
  }

  ctx.globalAlpha = lightMode ? 0.13 : 0.10;
  ctx.fillStyle = lightMode ? "#fff4cf" : "#5eead4";
  for (let y = -40; y < canvas.height; y += 210) {
    for (let x = -30; x < canvas.width; x += 260) {
      drawSteppedDiamond(x, y, 46);
    }
  }

  ctx.restore();
}

function drawGlyph(x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.48, 0, Math.PI * 2);
  ctx.stroke();

  for (let point = 0; point < 8; point += 1) {
    const angle = (Math.PI * 2 * point) / 8;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * radius * 0.62, y + Math.sin(angle) * radius * 0.62);
    ctx.lineTo(x + Math.cos(angle) * radius * 1.22, y + Math.sin(angle) * radius * 1.22);
    ctx.stroke();
  }
}

function drawSteppedDiamond(x, y, size) {
  ctx.beginPath();
  ctx.moveTo(x, y + size / 2);
  ctx.lineTo(x + size / 2, y);
  ctx.lineTo(x + size, y + size / 2);
  ctx.lineTo(x + size / 2, y + size);
  ctx.closePath();
  ctx.fill();
}

function drawPlayField(lightMode) {
  const fieldGradient = ctx.createLinearGradient(arena.offsetX, arena.offsetY, arena.offsetX + arena.width, arena.offsetY + arena.height);
  fieldGradient.addColorStop(0, lightMode ? "#f5deb0" : "#14263a");
  fieldGradient.addColorStop(0.45, lightMode ? "#c69657" : "#203750");
  fieldGradient.addColorStop(1, lightMode ? "#ead0a0" : "#0f1c2d");

  ctx.save();
  ctx.shadowColor = lightMode ? "rgba(34, 24, 8, 0.34)" : "rgba(0, 0, 0, 0.46)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 14;
  roundedRect(arena.offsetX, arena.offsetY, arena.width, arena.height, 26);
  ctx.fillStyle = fieldGradient;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundedRect(arena.offsetX, arena.offsetY, arena.width, arena.height, 26);
  ctx.clip();
  ctx.globalAlpha = lightMode ? 0.16 : 0.14;
  ctx.strokeStyle = lightMode ? "#6b4f1d" : "#f2b705";
  ctx.lineWidth = 2;

  for (let y = arena.offsetY + 34; y < arena.offsetY + arena.height; y += 96) {
    for (let x = arena.offsetX + 42; x < arena.offsetX + arena.width; x += 124) {
      drawGlyph(x, y, 18);
    }
  }

  ctx.restore();
}

function drawArenaBorder(lightMode) {
  ctx.save();
  roundedRect(arena.offsetX, arena.offsetY, arena.width, arena.height, 26);
  ctx.lineWidth = 10;
  ctx.strokeStyle = lightMode ? "rgba(43, 31, 14, 0.70)" : "rgba(242, 183, 5, 0.42)";
  ctx.stroke();

  roundedRect(arena.offsetX + 14, arena.offsetY + 14, arena.width - 28, arena.height - 28, 18);
  ctx.lineWidth = 2;
  ctx.strokeStyle = lightMode ? "rgba(255, 250, 235, 0.64)" : "rgba(94, 234, 212, 0.20)";
  ctx.stroke();

  const steps = Math.max(10, Math.floor(arena.width / 58));
  ctx.fillStyle = lightMode ? "rgba(242, 183, 5, 0.72)" : "rgba(94, 234, 212, 0.35)";

  for (let index = 0; index <= steps; index += 1) {
    const x = arena.offsetX + (arena.width / steps) * index;
    drawMiniTempleStep(x, arena.offsetY + 3, 12, true);
    drawMiniTempleStep(x, arena.offsetY + arena.height - 3, 12, false);
  }

  ctx.restore();
}

function drawMiniTempleStep(x, y, size, top) {
  ctx.beginPath();
  if (top) {
    ctx.moveTo(x - size, y);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x + size, y);
  } else {
    ctx.moveTo(x - size, y);
    ctx.lineTo(x, y - size);
    ctx.lineTo(x + size, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawSnake(player) {
  if (!player.snake.length) {
    return;
  }

  const points = player.snake.map(cellCenter);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.strokeStyle = player.alive ? player.colors.detail : "#334155";
  ctx.lineWidth = cellSize * 0.95;
  drawSnakePath(points);
  ctx.stroke();

  ctx.strokeStyle = player.alive ? player.colors.body : "#64748b";
  ctx.lineWidth = cellSize * 0.72;
  drawSnakePath(points);
  ctx.stroke();

  ctx.strokeStyle = player.alive ? "rgba(255, 255, 255, 0.34)" : "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = cellSize * 0.18;
  drawSnakePath(points.slice(0, Math.max(2, points.length - 1)));
  ctx.stroke();

  drawScaleMarks(points, player);
  ctx.restore();

  drawHead(player.snake[0], player);
}

function drawDeadBody(body) {
  if (!body.segments.length) {
    return;
  }

  const points = body.segments.map(cellCenter);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.globalAlpha = 0.92;

  ctx.strokeStyle = "rgba(53, 40, 22, 0.74)";
  ctx.lineWidth = cellSize * 0.95;
  drawSnakePath(points);
  ctx.stroke();

  ctx.strokeStyle = "rgba(204, 164, 92, 0.82)";
  ctx.lineWidth = cellSize * 0.68;
  drawSnakePath(points);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 245, 210, 0.36)";
  ctx.lineWidth = cellSize * 0.12;
  drawSnakePath(points);
  ctx.stroke();

  ctx.restore();

  drawDeadBodyMarks(points);
}

function drawDeadBodyMarks(points) {
  ctx.save();
  ctx.fillStyle = "rgba(43, 31, 14, 0.50)";

  for (let index = 1; index < points.length; index += 2) {
    const point = points[index];
    ctx.beginPath();
    ctx.arc(point.x, point.y, Math.max(2, cellSize * 0.13), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function toPixel(cell) {
  return {
    x: arena.offsetX + cell.x * cellSize,
    y: arena.offsetY + cell.y * cellSize
  };
}

function cellCenter(cell) {
  const pixel = toPixel(cell);
  return {
    x: pixel.x + cellSize / 2,
    y: pixel.y + cellSize / 2
  };
}

function drawSnakePath(points) {
  if (!points.length) {
    return;
  }

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);

  if (points.length === 1) {
    return;
  }

  for (let index = 1; index < points.length - 1; index += 1) {
    const midX = (points[index].x + points[index + 1].x) / 2;
    const midY = (points[index].y + points[index + 1].y) / 2;
    ctx.quadraticCurveTo(points[index].x, points[index].y, midX, midY);
  }

  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
}

function drawScaleMarks(points, player) {
  ctx.fillStyle = player.alive ? "rgba(255, 252, 242, 0.42)" : "rgba(226, 232, 240, 0.24)";

  for (let index = 2; index < points.length; index += 2) {
    const point = points[index];
    ctx.beginPath();
    ctx.ellipse(point.x, point.y, cellSize * 0.12, cellSize * 0.22, Math.PI / 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHead(segment, player) {
  const pixel = toPixel(segment);
  const centerX = pixel.x + cellSize / 2;
  const centerY = pixel.y + cellSize / 2;
  const angle = directionToAngle(player.direction);

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(angle);

  ctx.fillStyle = player.alive ? player.colors.feather : "#94a3b8";
  ctx.strokeStyle = player.colors.detail;
  ctx.lineWidth = 2;

  for (let feather = -1; feather <= 1; feather += 1) {
    ctx.beginPath();
    ctx.moveTo(-cellSize / 2 + 2, feather * 7);
    ctx.lineTo(-cellSize / 2 - 13, feather * 7 - 7);
    ctx.lineTo(-cellSize / 2 - 9, feather * 7 + 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.ellipse(0, 0, cellSize * 0.55, cellSize * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = player.alive ? player.colors.head : "#475569";
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#fffdf7";
  ctx.beginPath();
  ctx.arc(7, -6, 3.6, 0, Math.PI * 2);
  ctx.arc(7, 6, 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(8.5, -6, 1.6, 0, Math.PI * 2);
  ctx.arc(8.5, 6, 1.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#fffdf7";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, -9);
  ctx.lineTo(-2, -4);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-2, 5);
  ctx.lineTo(-8, 10);
  ctx.stroke();
  ctx.restore();
}

function drawSun(cell) {
  const pixel = toPixel(cell);
  const centerX = pixel.x + cellSize / 2;
  const centerY = pixel.y + cellSize / 2;
  const outer = cellSize * 0.47;
  const inner = cellSize * 0.28;

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.fillStyle = "#f2b705";
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 2;

  ctx.beginPath();
  for (let point = 0; point < 18; point += 1) {
    const radius = point % 2 === 0 ? outer : inner;
    const angle = (Math.PI * 2 * point) / 18;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;

    if (point === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, cellSize * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = "#ffe08a";
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function roundedRect(x, y, width, height, radius) {
  const safeRadius = Math.min(radius, width / 2, height / 2);

  ctx.beginPath();
  ctx.moveTo(x + safeRadius, y);
  ctx.lineTo(x + width - safeRadius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + safeRadius);
  ctx.lineTo(x + width, y + height - safeRadius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - safeRadius, y + height);
  ctx.lineTo(x + safeRadius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - safeRadius);
  ctx.lineTo(x, y + safeRadius);
  ctx.quadraticCurveTo(x, y, x + safeRadius, y);
  ctx.closePath();
}

function drawOverlay(text) {
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
  ctx.fillRect(0, canvas.height / 2 - 58, canvas.width, 116);
  ctx.fillStyle = "#fffdf7";
  ctx.font = "800 38px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  ctx.restore();
}

function directionToAngle(direction) {
  if (direction === DIRECTIONS.right) return 0;
  if (direction === DIRECTIONS.down) return Math.PI / 2;
  if (direction === DIRECTIONS.left) return Math.PI;
  return -Math.PI / 2;
}

function handleKeyboard(event) {
  const key = event.key.toLowerCase();

  if (key === "r" && game.running && menuOverlay.classList.contains("is-hidden")) {
    event.preventDefault();
    resetGame();
    return;
  }

  if (event.code === "Space" && game.running) {
    event.preventDefault();
    pauseGame();
    return;
  }

  if (!game.running || game.paused) {
    return;
  }

  const mappings = {
    w: ["one", "up"],
    a: ["one", "left"],
    s: ["one", "down"],
    d: ["one", "right"]
  };

  if (game.mode === "1") {
    mappings.arrowup = ["one", "up"];
    mappings.arrowleft = ["one", "left"];
    mappings.arrowdown = ["one", "down"];
    mappings.arrowright = ["one", "right"];
  } else {
    mappings.arrowup = ["two", "up"];
    mappings.arrowleft = ["two", "left"];
    mappings.arrowdown = ["two", "down"];
    mappings.arrowright = ["two", "right"];
  }

  if (!mappings[key]) {
    return;
  }

  event.preventDefault();
  setDirection(mappings[key][0], mappings[key][1]);
}

function setupThemeAndScroll() {
  const themeButtons = document.querySelectorAll("[data-theme-toggle]");
  const backToTopButton = document.querySelector(".back-to-top");

  function updateThemeButtons() {
    const darkMode = document.body.classList.contains("dark-mode");

    themeButtons.forEach((button) => {
      const showText = button.dataset.themeToggle === "page";
      button.innerHTML = darkMode
        ? (showText ? "&#9728;" : "&#9728;")
        : (showText ? "&#9790;" : "&#9790;");
      button.setAttribute("aria-pressed", String(darkMode));
    });
  }

  function applySavedTheme() {
    if (localStorage.getItem(THEME_KEY) === "dark") {
      document.body.classList.add("dark-mode");
    }

    updateThemeButtons();
  }

  function toggleTheme() {
    document.body.classList.add("theme-changing");
    document.body.classList.toggle("dark-mode");
    localStorage.setItem(THEME_KEY, document.body.classList.contains("dark-mode") ? "dark" : "light");
    updateThemeButtons();
    drawGame();

    window.setTimeout(() => {
      document.body.classList.remove("theme-changing");
    }, 520);
  }

  themeButtons.forEach((button) => {
    button.addEventListener("click", toggleTheme);
  });

  backToTopButton.addEventListener("click", (event) => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  applySavedTheme();
}

document.querySelectorAll("input[name='mode']").forEach((radio) => {
  radio.addEventListener("change", handleModeChange);
});

setupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const setup = validateSetup();

  if (setup) {
    startGame(setup);
  }
});

pauseButton.addEventListener("click", pauseGame);
resetButton.addEventListener("click", resetGame);
quickResetButton.addEventListener("click", resetGame);
menuButton.addEventListener("click", showMenu);
clearRankingButton.addEventListener("click", clearRanking);
document.addEventListener("keydown", handleKeyboard);

document.querySelectorAll("[data-dir]").forEach((button) => {
  button.addEventListener("click", () => {
    setDirection(button.dataset.player, button.dataset.dir);
  });
});

window.addEventListener("resize", resizeCanvas);
setupThemeAndScroll();
resizeCanvas();
updateModeView();
renderRanking();

