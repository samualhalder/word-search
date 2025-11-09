/**
 * ECO WORD SEARCH GAME
 * A production-quality word-finding game with environment/ecology theme
 *
 * CONFIGURATION:
 * - Grid size: Change GRID_SIZE constant
 * - Word lists: Modify WORD_LISTS object
 * - Timer: Change GAME_DURATION
 * - Scoring: Adjust POINTS_PER_LETTER and TIME_BONUS
 */

// ===================================
// CONFIGURATION & CONSTANTS
// ===================================

const CONFIG = {
  GRID_SIZE: 10,
  GAME_DURATION: 300, // 5 minutes in seconds
  POINTS_PER_LETTER: 10,
  TIME_BONUS: 20,
  TIME_BONUS_THRESHOLD: 30, // seconds from start
  HINT_PENALTY: 10,
  MAX_HINTS: 3,
  STORAGE_KEY: "ecoWordSearchState",
};

// Word lists by difficulty - MODIFY THESE TO CHANGE WORDS
const WORD_LISTS = {
  easy: ["TREE", "RAIN", "SOIL", "SUN", "WATER", "AIR", "LEAF"],
  medium: [
    "RECYCLE",
    "OCEAN",
    "FOREST",
    "HABITAT",
    "CLIMATE",
    "NATURE",
    "PLANET",
    "ENERGY",
    "CARBON",
    "WILDLIFE",
  ],
  hard: [
    "BIODIVERSITY",
    "SUSTAINABLE",
    "EMISSIONS",
    "DEFORESTATION",
    "COMPOSTING",
    "RENEWABLE",
    "ECOSYSTEM",
    "CONSERVATION",
    "POLLUTION",
    "GREENHOUSE",
    "ORGANIC",
    "WETLANDS",
    "ENDANGERED",
    "PRESERVE",
    "ECOLOGY",
  ],
};

// Direction vectors for word placement
const DIRECTIONS = [
  { dx: 1, dy: 0, name: "horizontal" }, // Right
  { dx: -1, dy: 0, name: "horizontal-rev" }, // Left
  { dx: 0, dy: 1, name: "vertical" }, // Down
  { dx: 0, dy: -1, name: "vertical-rev" }, // Up
  { dx: 1, dy: 1, name: "diagonal-dr" }, // Diagonal down-right
  { dx: -1, dy: -1, name: "diagonal-ul" }, // Diagonal up-left
  { dx: 1, dy: -1, name: "diagonal-ur" }, // Diagonal up-right
  { dx: -1, dy: 1, name: "diagonal-dl" }, // Diagonal down-left
];

// ===================================
// GAME STATE
// ===================================

const gameState = {
  grid: [],
  gridSize: CONFIG.GRID_SIZE,
  words: [],
  placedWords: [],
  foundWords: new Set(),
  currentSelection: [],
  score: 0,
  hintsUsed: 0,
  startTime: null,
  timeRemaining: CONFIG.GAME_DURATION,
  timerInterval: null,
  isSelecting: false,
  selectionStart: null,
  gameActive: false,
  difficulty: "medium",
};

// ===================================
// DOM ELEMENTS
// ===================================

const DOM = {
  grid: document.getElementById("letter-grid"),
  wordList: document.getElementById("word-list"),
  score: document.getElementById("score"),
  timer: document.getElementById("timer"),
  wordsFound: document.getElementById("words-found"),
  highScore: document.getElementById("high-score"),
  currentSelection: document.getElementById("current-selection"),
  newGameBtn: document.getElementById("new-game-btn"),
  hintBtn: document.getElementById("hint-btn"),
  shuffleBtn: document.getElementById("shuffle-btn"),
  difficultySelect: document.getElementById("difficulty"),
  modal: document.getElementById("game-over-modal"),
  playAgainBtn: document.getElementById("play-again-btn"),
  finalMessage: document.getElementById("final-message"),
  finalStats: document.getElementById("final-stats"),
  toast: document.getElementById("feedback-toast"),
};

// ===================================
// INITIALIZATION
// ===================================

function init() {
  loadHighScore();
  setupEventListeners();
  startNewGame();
}

function setupEventListeners() {
  DOM.newGameBtn.addEventListener("click", startNewGame);
  DOM.hintBtn.addEventListener("click", useHint);
  DOM.shuffleBtn.addEventListener("click", shuffleGrid);
  DOM.playAgainBtn.addEventListener("click", () => {
    DOM.modal.classList.remove("show");
    DOM.modal.setAttribute("aria-hidden", "true");
    startNewGame();
  });
  DOM.difficultySelect.addEventListener("change", (e) => {
    gameState.difficulty = e.target.value;
    startNewGame();
  });

  // Grid event listeners (mouse)
  DOM.grid.addEventListener("mousedown", handleMouseDown);
  DOM.grid.addEventListener("mouseover", handleMouseOver);
  document.addEventListener("mouseup", handleMouseUp);

  // Keyboard navigation
  DOM.grid.addEventListener("keydown", handleKeyDown);

  // Global keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (e.key === "h" || e.key === "H") {
      useHint();
    } else if (e.key === "s" || e.key === "S") {
      shuffleGrid();
    }
  });
}

// ===================================
// GAME LOGIC
// ===================================

function startNewGame() {
  // Reset state
  clearInterval(gameState.timerInterval);
  gameState.grid = [];
  gameState.foundWords.clear();
  gameState.currentSelection = [];
  gameState.score = 0;
  gameState.hintsUsed = 0;
  gameState.timeRemaining = CONFIG.GAME_DURATION;
  gameState.startTime = Date.now();
  gameState.gameActive = true;
  gameState.placedWords = [];

  // Get words for selected difficulty
  gameState.words = [...WORD_LISTS[gameState.difficulty]];

  // Generate grid
  generateGrid();
  renderGrid();
  renderWordList();
  updateUI();

  // Start timer
  startTimer();

  showToast("Game started! Find all the words!", "info");
}

function generateGrid() {
  // Initialize empty grid
  gameState.grid = Array(gameState.gridSize)
    .fill(null)
    .map(() => Array(gameState.gridSize).fill(""));

  // Place words
  const shuffledWords = [...gameState.words].sort(() => Math.random() - 0.5);

  for (const word of shuffledWords) {
    let placed = false;
    let attempts = 0;
    const maxAttempts = 100;

    while (!placed && attempts < maxAttempts) {
      const direction =
        DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)];
      const startRow = Math.floor(Math.random() * gameState.gridSize);
      const startCol = Math.floor(Math.random() * gameState.gridSize);

      if (canPlaceWord(word, startRow, startCol, direction)) {
        placeWord(word, startRow, startCol, direction);
        placed = true;
      }
      attempts++;
    }
  }

  // Fill empty cells with random letters
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (let row = 0; row < gameState.gridSize; row++) {
    for (let col = 0; col < gameState.gridSize; col++) {
      if (gameState.grid[row][col] === "") {
        gameState.grid[row][col] =
          letters[Math.floor(Math.random() * letters.length)];
      }
    }
  }
}

function canPlaceWord(word, startRow, startCol, direction) {
  const { dx, dy } = direction;

  // Check if word fits in grid
  const endRow = startRow + dy * (word.length - 1);
  const endCol = startCol + dx * (word.length - 1);

  if (
    endRow < 0 ||
    endRow >= gameState.gridSize ||
    endCol < 0 ||
    endCol >= gameState.gridSize
  ) {
    return false;
  }

  // Check if cells are empty or match the letter
  for (let i = 0; i < word.length; i++) {
    const row = startRow + dy * i;
    const col = startCol + dx * i;
    const currentCell = gameState.grid[row][col];

    if (currentCell !== "" && currentCell !== word[i]) {
      return false;
    }
  }

  return true;
}

function placeWord(word, startRow, startCol, direction) {
  const { dx, dy } = direction;
  const positions = [];

  for (let i = 0; i < word.length; i++) {
    const row = startRow + dy * i;
    const col = startCol + dx * i;
    gameState.grid[row][col] = word[i];
    positions.push({ row, col });
  }

  gameState.placedWords.push({
    word,
    positions,
    direction: direction.name,
  });
}

function shuffleGrid() {
  if (!gameState.gameActive) return;

  // Get all positions that are NOT part of placed words
  const wordPositions = new Set();
  gameState.placedWords.forEach(({ positions }) => {
    positions.forEach(({ row, col }) => {
      wordPositions.add(`${row}-${col}`);
    });
  });

  // Collect non-word letters
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const nonWordPositions = [];

  for (let row = 0; row < gameState.gridSize; row++) {
    for (let col = 0; col < gameState.gridSize; col++) {
      if (!wordPositions.has(`${row}-${col}`)) {
        nonWordPositions.push({ row, col });
      }
    }
  }

  // Shuffle and replace
  nonWordPositions.forEach(({ row, col }) => {
    gameState.grid[row][col] =
      letters[Math.floor(Math.random() * letters.length)];
  });

  renderGrid();
  showToast("Grid shuffled!", "info");
}

function useHint() {
  if (!gameState.gameActive || gameState.hintsUsed >= CONFIG.MAX_HINTS) {
    showToast("No hints remaining!", "error");
    return;
  }

  // Find an unfound word
  const unfoundWords = gameState.placedWords.filter(
    ({ word }) => !gameState.foundWords.has(word)
  );

  if (unfoundWords.length === 0) return;

  // Pick random unfound word and reveal first letter
  const randomWord =
    unfoundWords[Math.floor(Math.random() * unfoundWords.length)];
  const firstPos = randomWord.positions[0];

  // Highlight the cell temporarily
  const cell = document.querySelector(
    `[data-row="${firstPos.row}"][data-col="${firstPos.col}"]`
  );
  if (cell) {
    cell.classList.add("hint");
    setTimeout(() => cell.classList.remove("hint"), 800);
  }

  gameState.hintsUsed++;
  gameState.score = Math.max(0, gameState.score - CONFIG.HINT_PENALTY);
  updateUI();
  showToast(
    `Hint: Look for "${randomWord.word[0]}"! (-${CONFIG.HINT_PENALTY} points)`,
    "info"
  );
}

// ===================================
// SELECTION & VALIDATION
// ===================================

function handleMouseDown(e) {
  if (!gameState.gameActive) return;
  const cell = e.target.closest(".letter-cell");
  if (!cell) return;

  gameState.isSelecting = true;
  gameState.currentSelection = [];
  gameState.selectionStart = {
    row: parseInt(cell.dataset.row),
    col: parseInt(cell.dataset.col),
  };

  addToSelection(cell);
}

function handleMouseOver(e) {
  if (!gameState.isSelecting || !gameState.gameActive) return;
  const cell = e.target.closest(".letter-cell");
  if (!cell) return;

  const row = parseInt(cell.dataset.row);
  const col = parseInt(cell.dataset.col);

  // Check if selection is valid (straight line)
  if (isValidSelection(row, col)) {
    addToSelection(cell);
  }
}

function handleMouseUp() {
  if (!gameState.isSelecting || !gameState.gameActive) return;

  gameState.isSelecting = false;
  submitSelection();
}

function isValidSelection(row, col) {
  if (gameState.currentSelection.length === 0) return true;
  if (gameState.currentSelection.length === 1) return true;

  const first = gameState.currentSelection[0];
  const second = gameState.currentSelection[1];

  // Determine direction from first two cells
  const dx = Math.sign(second.col - first.col);
  const dy = Math.sign(second.row - first.row);

  // Check if new cell follows the same direction
  const last =
    gameState.currentSelection[gameState.currentSelection.length - 1];
  const expectedRow = last.row + dy;
  const expectedCol = last.col + dx;

  return row === expectedRow && col === expectedCol;
}

function addToSelection(cell) {
  const row = parseInt(cell.dataset.row);
  const col = parseInt(cell.dataset.col);

  // Check if already selected
  const alreadySelected = gameState.currentSelection.some(
    (item) => item.row === row && item.col === col
  );

  if (alreadySelected) return;

  gameState.currentSelection.push({
    row,
    col,
    letter: gameState.grid[row][col],
  });

  updateSelectionDisplay();
  renderGrid();
}

function submitSelection() {
  if (gameState.currentSelection.length === 0) return;

  const selectedWord = gameState.currentSelection
    .map((cell) => cell.letter)
    .join("");

  // Check if word is valid and not already found
  if (
    gameState.words.includes(selectedWord) &&
    !gameState.foundWords.has(selectedWord)
  ) {
    handleCorrectWord(selectedWord);
  } else {
    handleIncorrectWord();
  }

  gameState.currentSelection = [];
  updateSelectionDisplay();
  renderGrid();
}

function handleCorrectWord(word) {
  gameState.foundWords.add(word);

  // Calculate score
  const basePoints = word.length * CONFIG.POINTS_PER_LETTER;
  const elapsedTime = Math.floor((Date.now() - gameState.startTime) / 1000);
  const bonus =
    elapsedTime < CONFIG.TIME_BONUS_THRESHOLD ? CONFIG.TIME_BONUS : 0;
  const points = basePoints + bonus;

  gameState.score += points;

  // Mark cells as found
  gameState.currentSelection.forEach(({ row, col }) => {
    const cell = document.querySelector(
      `[data-row="${row}"][data-col="${col}"]`
    );
    if (cell) {
      cell.classList.add("found", "correct");
      setTimeout(() => cell.classList.remove("correct"), 500);
    }
  });

  updateUI();
  renderWordList();

  const bonusText = bonus > 0 ? ` +${bonus} time bonus!` : "";
  showToast(`Found "${word}"! +${points} points${bonusText}`, "success");

  // Check if game is won
  if (gameState.foundWords.size === gameState.words.length) {
    endGame(true);
  }
}

function handleIncorrectWord() {
  const cells = gameState.currentSelection.map(({ row, col }) =>
    document.querySelector(`[data-row="${row}"][data-col="${col}"]`)
  );

  cells.forEach((cell) => {
    if (cell) {
      cell.style.background = "var(--color-error)";
      setTimeout(() => {
        cell.style.background = "";
      }, 300);
    }
  });

  showToast("Not a valid word!", "error");
}

// ===================================
// KEYBOARD NAVIGATION
// ===================================

function handleKeyDown(e) {
  if (!gameState.gameActive) return;

  const focusedCell = document.activeElement;
  if (!focusedCell.classList.contains("letter-cell")) return;

  const row = parseInt(focusedCell.dataset.row);
  const col = parseInt(focusedCell.dataset.col);

  let newRow = row;
  let newCol = col;

  switch (e.key) {
    case "ArrowUp":
      newRow = Math.max(0, row - 1);
      e.preventDefault();
      break;
    case "ArrowDown":
      newRow = Math.min(gameState.gridSize - 1, row + 1);
      e.preventDefault();
      break;
    case "ArrowLeft":
      newCol = Math.max(0, col - 1);
      e.preventDefault();
      break;
    case "ArrowRight":
      newCol = Math.min(gameState.gridSize - 1, col + 1);
      e.preventDefault();
      break;
    case " ":
      e.preventDefault();
      if (gameState.currentSelection.length === 0) {
        gameState.selectionStart = { row, col };
      }
      addToSelection(focusedCell);
      break;
    case "Enter":
      e.preventDefault();
      submitSelection();
      break;
    case "Escape":
      e.preventDefault();
      gameState.currentSelection = [];
      updateSelectionDisplay();
      renderGrid();
      break;
    default:
      return;
  }

  // Move focus to new cell
  if (newRow !== row || newCol !== col) {
    const newCell = document.querySelector(
      `[data-row="${newRow}"][data-col="${newCol}"]`
    );
    if (newCell) newCell.focus();
  }
}

// ===================================
// RENDERING
// ===================================

function renderGrid() {
  DOM.grid.innerHTML = "";
  DOM.grid.style.gridTemplateColumns = `repeat(${gameState.gridSize}, 1fr)`;

  for (let row = 0; row < gameState.gridSize; row++) {
    for (let col = 0; col < gameState.gridSize; col++) {
      const cell = document.createElement("div");
      cell.className = "letter-cell";
      cell.textContent = gameState.grid[row][col];
      cell.dataset.row = row;
      cell.dataset.col = col;
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("tabindex", row === 0 && col === 0 ? "0" : "-1");
      cell.setAttribute(
        "aria-label",
        `Letter ${gameState.grid[row][col]} at row ${row + 1}, column ${
          col + 1
        }`
      );

      // Check if cell is in current selection
      const isSelected = gameState.currentSelection.some(
        (item) => item.row === row && item.col === col
      );

      // Check if cell is part of a found word
      const isFound = gameState.placedWords.some(({ word, positions }) => {
        if (!gameState.foundWords.has(word)) return false;
        return positions.some((pos) => pos.row === row && pos.col === col);
      });

      if (isSelected) cell.classList.add("selected");
      if (isFound) cell.classList.add("found");

      DOM.grid.appendChild(cell);
    }
  }
}

function renderWordList() {
  DOM.wordList.innerHTML = "";

  gameState.words.forEach((word) => {
    const li = document.createElement("li");
    li.textContent = word;
    li.setAttribute("role", "listitem");

    if (gameState.foundWords.has(word)) {
      li.classList.add("found");
      li.setAttribute("aria-label", `${word} - found`);
    } else {
      li.setAttribute("aria-label", `${word} - not found yet`);
    }

    DOM.wordList.appendChild(li);
  });
}

function updateSelectionDisplay() {
  if (gameState.currentSelection.length === 0) {
    DOM.currentSelection.textContent = "Select letters to form a word";
  } else {
    const word = gameState.currentSelection.map((cell) => cell.letter).join("");
    DOM.currentSelection.textContent = word;
  }
}

function updateUI() {
  DOM.score.textContent = gameState.score;
  DOM.wordsFound.textContent = `${gameState.foundWords.size}/${gameState.words.length}`;
  DOM.hintBtn.disabled =
    gameState.hintsUsed >= CONFIG.MAX_HINTS || !gameState.gameActive;
  DOM.shuffleBtn.disabled = !gameState.gameActive;
}

// ===================================
// TIMER
// ===================================

function startTimer() {
  clearInterval(gameState.timerInterval);

  gameState.timerInterval = setInterval(() => {
    gameState.timeRemaining--;

    const minutes = Math.floor(gameState.timeRemaining / 60);
    const seconds = gameState.timeRemaining % 60;
    DOM.timer.textContent = `${minutes}:${seconds.toString().padStart(2, "0")}`;

    if (gameState.timeRemaining <= 0) {
      endGame(false);
    }
  }, 1000);
}

// ===================================
// GAME END
// ===================================

function endGame(won) {
  gameState.gameActive = false;
  clearInterval(gameState.timerInterval);

  // Update high score
  const currentHighScore = getHighScore();
  if (gameState.score > currentHighScore) {
    saveHighScore(gameState.score);
    DOM.highScore.textContent = gameState.score;
  }

  // Show modal
  if (won) {
    DOM.finalMessage.textContent =
      "🎉 Congratulations! You found all the words!";
  } else {
    DOM.finalMessage.textContent = "⏰ Time's up! Good effort!";
  }

  DOM.finalStats.innerHTML = `
        <p><strong>Final Score:</strong> ${gameState.score}</p>
        <p><strong>Words Found:</strong> ${gameState.foundWords.size}/${gameState.words.length}</p>
        <p><strong>Hints Used:</strong> ${gameState.hintsUsed}/${CONFIG.MAX_HINTS}</p>
    `;

  DOM.modal.classList.add("show");
  DOM.modal.setAttribute("aria-hidden", "false");
  DOM.playAgainBtn.focus();
}

// ===================================
// STORAGE
// ===================================

function saveHighScore(score) {
  try {
    localStorage.setItem("ecoWordSearchHighScore", score.toString());
  } catch (e) {
    console.warn("Could not save high score:", e);
  }
}

function getHighScore() {
  try {
    return parseInt(localStorage.getItem("ecoWordSearchHighScore") || "0", 10);
  } catch (e) {
    return 0;
  }
}

function loadHighScore() {
  DOM.highScore.textContent = getHighScore();
}

// ===================================
// UTILITY FUNCTIONS
// ===================================

function showToast(message, type = "info") {
  DOM.toast.textContent = message;
  DOM.toast.className = `toast ${type} show`;

  setTimeout(() => {
    DOM.toast.classList.remove("show");
  }, 3000);
}

// ===================================
// START APPLICATION
// ===================================

document.addEventListener("DOMContentLoaded", init);
