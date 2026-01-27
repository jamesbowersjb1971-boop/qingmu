const levels = [
    [
        "  ##### ",
        "###   # ",
        "# $ # ##",
        "# #  . #",
        "#    # #",
        "## #   #",
        " #@  ###",
        " #####  "
    ],
    [
        "#####",
        "#@  #",
        "# $ #",
        "# . #",
        "#####"
    ],
    // Add more levels here
];

// Game State
let currentLevelIndex = 0;
let grid = []; // 2D array representing the board layout (walls, floors, targets)
let originalGrid = [];
let playerPos = { x: 0, y: 0 };
let boxes = []; // Array of box objects {x, y, id}
let moves = 0;
let history = []; // Stack for undo functionality

// DOM Elements
const gameBoard = document.getElementById('game-board');
const levelDisplay = document.getElementById('level-display');
const movesDisplay = document.getElementById('moves-display');
const winOverlay = document.getElementById('win-overlay');
const nextLevelBtn = document.getElementById('next-level-btn');
const replayLevelBtn = document.getElementById('replay-level-btn');
const undoBtn = document.getElementById('undo-btn');
const resetBtn = document.getElementById('reset-btn');

// Constants
const TILE_WALL = '#';
const TILE_FLOOR = ' ';
const TILE_TARGET = '.';
const TILE_PLAYER = '@';
const TILE_BOX = '$';
const TILE_BOX_ON_TARGET = '*';
const TILE_PLAYER_ON_TARGET = '+';

function initGame() {
    loadLevel(currentLevelIndex);
    setupEventListeners();
}

function loadLevel(levelIndex) {
    if (levelIndex >= levels.length) {
        alert("You beat all levels!");
        currentLevelIndex = 0;
    }
    
    const levelData = levels[currentLevelIndex];
    parseLevel(levelData);
    renderBoard();
    updateUI();
    winOverlay.classList.add('hidden');
    history = [];
}

function parseLevel(levelData) {
    grid = [];
    boxes = [];
    moves = 0;
    
    // Find dimensions
    const height = levelData.length;
    const width = Math.max(...levelData.map(row => row.length));
    
    gameBoard.style.gridTemplateColumns = `repeat(${width}, var(--cell-size))`;
    gameBoard.style.gridTemplateRows = `repeat(${height}, var(--cell-size))`;

    for (let y = 0; y < height; y++) {
        const row = [];
        const levelRow = levelData[y];
        
        for (let x = 0; x < width; x++) {
            const char = x < levelRow.length ? levelRow[x] : ' ';
            
            // Default floor
            let type = 'floor';
            let isTarget = false;
            
            if (char === TILE_WALL) {
                type = 'wall';
            } else if (char === TILE_TARGET || char === TILE_BOX_ON_TARGET || char === TILE_PLAYER_ON_TARGET) {
                type = 'floor'; // Visualized as target separately
                isTarget = true;
            }
            
            // Entities
            if (char === TILE_PLAYER || char === TILE_PLAYER_ON_TARGET) {
                playerPos = { x, y };
            }
            
            if (char === TILE_BOX || char === TILE_BOX_ON_TARGET) {
                boxes.push({ x, y, id: boxes.length });
            }
            
            row.push({ type, isTarget });
        }
        grid.push(row);
    }
}

function renderBoard() {
    gameBoard.innerHTML = '';
    
    // Render Static Grid (Walls, Floors, Targets)
    grid.forEach((row, y) => {
        row.forEach((cell, x) => {
            const el = document.createElement('div');
            el.classList.add('cell');
            el.classList.add(cell.type);
            el.dataset.x = x;
            el.dataset.y = y;
            
            if (cell.isTarget) {
                el.classList.add('target');
            }
            
            gameBoard.appendChild(el);
        });
    });

    // Render Dynamic Entities
    renderEntities();
}

function renderEntities() {
    // Clear existing dynamic entities if we weren't just transforming them
    // For now, simpler implementation: re-render dynamic elements over the grid
    // Prune old entities
    const existingEntities = gameBoard.querySelectorAll('.player, .box');
    existingEntities.forEach(e => e.remove());

    // Create Player
    const playerEl = document.createElement('div');
    playerEl.classList.add('player');
    setEntityPosition(playerEl, playerPos.x, playerPos.y);
    gameBoard.appendChild(playerEl);

    // Create Boxes
    boxes.forEach(box => {
        const boxEl = document.createElement('div');
        boxEl.classList.add('box');
        if (isTarget(box.x, box.y)) {
            boxEl.classList.add('on-target');
        }
        setEntityPosition(boxEl, box.x, box.y);
        gameBoard.appendChild(boxEl);
    });
}

function setEntityPosition(el, x, y) {
    // We are using CSS Grid, but absolute positioning for smooth movement is better for animations.
    // However, to keep it simple and aligned, we can use transform translate based on cell size.
    // Or just append them to the board and absolute position them relative to the board top-left.
    // Let's use absolute positioning relative to the grid container
    // Assuming 40px cell size + 2px gap.
    // Better yet, just match the grid cell position:
    // Actually, simplest consistent way for DOM manipulation:
    // Place them absolutely over the grid.
    const cellSize = 40; // Hardcoded in CSS as well, need to match or read from style
    const gap = 2;
    
    const left = x * (cellSize + gap);
    const top = y * (cellSize + gap);
    
    // CSS variable might be different, let's just use CSS Grid positioning logic?
    // No, smooth animations require transforms.
    el.style.transform = `translate(${left}px, ${top}px)`;
}

function isSolid(x, y) {
    if (y < 0 || y >= grid.length || x < 0 || x >= grid[0].length) return true;
    return grid[y][x].type === 'wall';
}

function isTarget(x, y) {
    if (y < 0 || y >= grid.length || x < 0 || x >= grid[0].length) return false;
    return grid[y][x].isTarget;
}

function getBoxAt(x, y) {
    return boxes.find(b => b.x === x && b.y === y);
}

function movePlayer(dx, dy) {
    const newX = playerPos.x + dx;
    const newY = playerPos.y + dy;

    if (isSolid(newX, newY)) return; // Wall collision

    const box = getBoxAt(newX, newY);
    
    // Save state for undo
    recordHistory();

    if (box) {
        // Pushing a box
        const boxNewX = newX + dx;
        const boxNewY = newY + dy;
        
        if (isSolid(boxNewX, boxNewY) || getBoxAt(boxNewX, boxNewY)) {
            return; // Cannot push: blocked by wall or another box
        }
        
        box.x = boxNewX;
        box.y = boxNewY;
        playerPos.x = newX;
        playerPos.y = newY;
        
        moves++;
        updateUI();
        renderEntities();
        checkWin();
    } else {
        // Just moving
        playerPos.x = newX;
        playerPos.y = newY;
        
        moves++;
        updateUI();
        renderEntities();
    }
}

function recordHistory() {
    history.push({
        player: { ...playerPos },
        boxes: JSON.parse(JSON.stringify(boxes)),
        moves: moves
    });
    // Limit history?
}

function undo() {
    if (history.length === 0) return;
    
    const lastState = history.pop();
    playerPos = lastState.player;
    boxes = lastState.boxes;
    moves = lastState.moves;
    
    updateUI();
    renderEntities();
    winOverlay.classList.add('hidden'); // In case handled after win
}

function checkWin() {
    const allOnTarget = boxes.every(box => isTarget(box.x, box.y));
    if (allOnTarget) {
        setTimeout(() => {
            winOverlay.classList.remove('hidden');
        }, 200);
    }
}

function updateUI() {
    levelDisplay.textContent = currentLevelIndex + 1;
    movesDisplay.textContent = moves;
}

function setupEventListeners() {
    document.addEventListener('keydown', (e) => {
        if (!winOverlay.classList.contains('hidden')) return;

        switch(e.key) {
            case 'ArrowUp': 
            case 'w':
            case 'W':
                e.preventDefault(); movePlayer(0, -1); break;
            case 'ArrowDown':
            case 's':
            case 'S':
                 e.preventDefault(); movePlayer(0, 1); break;
            case 'ArrowLeft':
            case 'a':
            case 'A':
                 e.preventDefault(); movePlayer(-1, 0); break;
            case 'ArrowRight':
            case 'd':
            case 'D':
                 e.preventDefault(); movePlayer(1, 0); break;
        }
    });

    nextLevelBtn.addEventListener('click', () => {
        currentLevelIndex++;
        if (currentLevelIndex >= levels.length) currentLevelIndex = 0;
        loadLevel(currentLevelIndex);
    });

    replayLevelBtn.addEventListener('click', () => {
        loadLevel(currentLevelIndex);
    });

    undoBtn.addEventListener('click', undo);
    
    resetBtn.addEventListener('click', () => {
        loadLevel(currentLevelIndex);
    });
}

initGame();
