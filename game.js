const SIZE = 5;
const TOTAL_CARDS = 10;
const INITIAL_DRAW = 3;

let state = {
  board: [],
  currentPos: { r: 0, c: 0 },
  deck: [],
  hand: [],
  usedCards: [],
  selectedCardIndex: null,
  highlightCells: [],
  gameOver: false,
  history: [],
  _movePending: null,
};

const CARDS = [
  {
    name: 'Pawn',
    desc: '上下左右移动1格',
    action: (r, c) => {
      const targets = [];
      for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) targets.push({r:nr, c:nc});
      }
      return { type: 'target', targets, execute: (nr, nc) => {
        return { newPos: {r:nr, c:nc}, markCells: [{r, c}, {r:nr, c:nc}] };
      }};
    }
  },
  {
    name: 'King',
    desc: '周围8方向移动1格',
    action: (r, c) => {
      const targets = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) targets.push({r:nr, c:nc});
        }
      }
      return { type: 'target', targets, execute: (nr, nc) => {
        return { newPos: {r:nr, c:nc}, markCells: [{r, c}, {r:nr, c:nc}] };
      }};
    }
  },
  {
    name: 'Knight',
    desc: 'L形移动(2x3)，标记矩形内所有格',
    action: (r, c) => {
      const targets = [];
      const moves = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
      for (const [dr, dc] of moves) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) targets.push({r:nr, c:nc});
      }
      return { type: 'target', targets, execute: (nr, nc) => {
        const r1 = Math.min(r, nr), r2 = Math.max(r, nr);
        const c1 = Math.min(c, nc), c2 = Math.max(c, nc);
        const markCells = [];
        for (let rr = r1; rr <= r2; rr++) {
          for (let cc = c1; cc <= c2; cc++) {
            markCells.push({r:rr, c:cc});
          }
        }
        return { newPos: {r:nr, c:nc}, markCells };
      }};
    }
  },
  {
    name: 'Rook',
    desc: '上下左右移动任意格',
    action: (r, c) => {
      const targets = [];
      for (let i = 0; i < SIZE; i++) {
        if (i !== r) targets.push({r:i, c});
        if (i !== c) targets.push({r, c:i});
      }
      return { type: 'target', targets, execute: (nr, nc) => {
        const markCells = [];
        if (nr === r) {
          const c1 = Math.min(c, nc), c2 = Math.max(c, nc);
          for (let cc = c1; cc <= c2; cc++) markCells.push({r, c:cc});
        } else {
          const r1 = Math.min(r, nr), r2 = Math.max(r, nr);
          for (let rr = r1; rr <= r2; rr++) markCells.push({r:rr, c:nc});
        }
        return { newPos: {r:nr, c:nc}, markCells };
      }};
    }
  },
  {
    name: 'Bishop',
    desc: '对角线移动任意格',
    action: (r, c) => {
      const targets = [];
      for (let dr = -1; dr <= 1; dr += 2) {
        for (let dc = -1; dc <= 1; dc += 2) {
          let nr = r + dr, nc = c + dc;
          while (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) {
            targets.push({r:nr, c:nc});
            nr += dr;
            nc += dc;
          }
        }
      }
      return { type: 'target', targets, execute: (nr, nc) => {
        const dr = nr > r ? 1 : -1;
        const dc = nc > c ? 1 : -1;
        const markCells = [];
        let cr = r, cc = c;
        while (cr !== nr || cc !== nc) {
          markCells.push({r:cr, c:cc});
          cr += dr;
          cc += dc;
        }
        markCells.push({r:nr, c:nc});
        return { newPos: {r:nr, c:nc}, markCells };
      }};
    }
  },
  {
    name: 'Queen',
    desc: '8方向移动任意格',
    action: (r, c) => {
      const targets = [];
      for (let i = 0; i < SIZE; i++) {
        if (i !== r) targets.push({r:i, c});
        if (i !== c) targets.push({r, c:i});
      }
      for (let dr = -1; dr <= 1; dr += 2) {
        for (let dc = -1; dc <= 1; dc += 2) {
          let nr = r + dr, nc = c + dc;
          while (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) {
            targets.push({r:nr, c:nc});
            nr += dr;
            nc += dc;
          }
        }
      }
      return { type: 'target', targets, execute: (nr, nc) => {
        const markCells = [];
        if (nr === r || nc === c) {
          if (nr === r) {
            const c1 = Math.min(c, nc), c2 = Math.max(c, nc);
            for (let cc = c1; cc <= c2; cc++) markCells.push({r, c:cc});
          } else {
            const r1 = Math.min(r, nr), r2 = Math.max(r, nr);
            for (let rr = r1; rr <= r2; rr++) markCells.push({r:rr, c:nc});
          }
        } else {
          const dr = nr > r ? 1 : -1;
          const dc = nc > c ? 1 : -1;
          let cr = r, cc = c;
          while (cr !== nr || cc !== nc) {
            markCells.push({r:cr, c:cc});
            cr += dr;
            cc += dc;
          }
          markCells.push({r:nr, c:nc});
        }
        return { newPos: {r:nr, c:nc}, markCells };
      }};
    }
  },
  {
    name: 'Teleport',
    desc: '传送到任意一格',
    action: (r, c) => {
      const targets = [];
      for (let rr = 0; rr < SIZE; rr++) {
        for (let cc = 0; cc < SIZE; cc++) {
          if (rr !== r || cc !== c) targets.push({r:rr, c:cc});
        }
      }
      return { type: 'target', targets, execute: (nr, nc) => {
        return { newPos: {r:nr, c:nc}, markCells: [{r, c}, {r:nr, c:nc}] };
      }};
    }
  },
  {
    name: 'Flip',
    desc: '上下左右移动2格，只标记落点',
    action: (r, c) => {
      const targets = [];
      for (const [dr, dc] of [[-2,0],[2,0],[0,-2],[0,2]]) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) targets.push({r:nr, c:nc});
      }
      return { type: 'target', targets, execute: (nr, nc) => {
        return { newPos: {r:nr, c:nc}, markCells: [{r:nr, c:nc}] };
      }};
    }
  },
  {
    name: 'Boom',
    desc: '标记周围8格（不移动）',
    action: (r, c) => {
      const markCells = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) {
            markCells.push({r:nr, c:nc});
          }
        }
      }
      return { type: 'instant', execute: () => {
        return { newPos: {r, c}, markCells };
      }};
    }
  },
  {
    name: 'Move',
    desc: '上下左右移动1格，再重复一次',
    action: (r, c) => {
      const firstTargets = [];
      for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) firstTargets.push({r:nr, c:nc});
      }
      return { type: 'doubleMove', firstTargets, execute: (nr1, nc1, nr2, nc2) => {
        return { newPos: {r:nr2, c:nc2}, markCells: [{r, c}, {r:nr1, c:nc1}, {r:nr2, c:nc2}] };
      }};
    }
  }
];

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function countMarked() {
  let count = 0;
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (state.board[r][c]) count++;
    }
  }
  return count;
}

function initGame() {
  state.board = Array.from({length: SIZE}, () => Array(SIZE).fill(false));
  state.currentPos = { r: 0, c: 0 };
  state.board[0][0] = true;
  state.deck = CARDS.map((_, i) => i);
  shuffle(state.deck);
  state.hand = [];
  state.usedCards = [];
  state.selectedCardIndex = null;
  state.highlightCells = [];
  state.gameOver = false;
  state.history = [];
  state._movePending = null;
  for (let i = 0; i < INITIAL_DRAW; i++) {
    if (state.deck.length > 0) state.hand.push(state.deck.pop());
  }
  render();
}

function selectCard(index) {
  if (state.gameOver) return;
  if (index < 0 || index >= state.hand.length) return;
  state.selectedCardIndex = index;
  const cardIdx = state.hand[index];
  const card = CARDS[cardIdx];
  const result = card.action(state.currentPos.r, state.currentPos.c);
  if (result.type === 'instant') {
    const executeResult = result.execute();
    applyCardEffect(index, executeResult);
  } else if (result.type === 'target') {
    state.highlightCells = result.targets;
    render();
  } else if (result.type === 'doubleMove') {
    state.highlightCells = result.firstTargets;
    state._movePending = { first: true };
    render();
  }
}

function handleCellClick(r, c) {
  if (state.gameOver) return;
  const isHighlighted = state.highlightCells.some(h => h.r === r && h.c === c);
  if (!isHighlighted) return;

  const cardIdx = state.hand[state.selectedCardIndex];
  const card = CARDS[cardIdx];
  const result = card.action(state.currentPos.r, state.currentPos.c);

  if (state._movePending && state._movePending.first) {
    const secondTargets = [];
    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) secondTargets.push({r:nr, c:nc});
    }
    state._movePending = { first: false, firstPos: {r, c} };
    state.highlightCells = secondTargets;
    render();
    return;
  }

  if (state._movePending && !state._movePending.first) {
    const executeResult = result.execute(state._movePending.firstPos.r, state._movePending.firstPos.c, r, c);
    applyCardEffect(state.selectedCardIndex, executeResult);
    return;
  }

  const executeResult = result.execute(r, c);
  applyCardEffect(state.selectedCardIndex, executeResult);
}

function applyCardEffect(index, executeResult) {
  state.history.push({
    board: state.board.map(row => [...row]),
    pos: { ...state.currentPos },
    handIndex: index,
  });

  for (const cell of executeResult.markCells) {
    state.board[cell.r][cell.c] = true;
  }
  state.currentPos = executeResult.newPos;

  const usedCard = state.hand.splice(index, 1)[0];
  state.usedCards.push(usedCard);
  if (state.deck.length > 0) {
    state.hand.push(state.deck.pop());
  }

  state.selectedCardIndex = null;
  state.highlightCells = [];
  state._movePending = null;

  if (countMarked() === SIZE * SIZE) {
    state.gameOver = true;
  }
  render();
}

function undo() {
  if (state.history.length === 0) return;
  const prev = state.history.pop();
  state.board = prev.board;
  state.currentPos = prev.pos;
  const usedCard = state.usedCards.pop();
  state.hand.splice(prev.handIndex, 0, usedCard);
  state.selectedCardIndex = null;
  state.highlightCells = [];
  state._movePending = null;
  state.gameOver = false;
  render();
}

function render() {
  const boardEl = document.getElementById('board');
  boardEl.innerHTML = '';
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      if (state.board[r][c]) cell.classList.add('marked');
      if (r === state.currentPos.r && c === state.currentPos.c) cell.classList.add('current');
      const isHighlighted = state.highlightCells.some(h => h.r === r && h.c === c);
      if (isHighlighted) cell.classList.add('highlight');
      cell.addEventListener('click', () => handleCellClick(r, c));
      boardEl.appendChild(cell);
    }
  }

  const handEl = document.getElementById('hand');
  handEl.innerHTML = '';
  state.hand.forEach((cardIdx, i) => {
    const card = CARDS[cardIdx];
    const cardEl = document.createElement('div');
    cardEl.className = 'card';
    if (i === state.selectedCardIndex) cardEl.classList.add('selected');
    cardEl.innerHTML = `<div>${card.name}</div><div class="card-desc">${card.desc}</div>`;
    cardEl.addEventListener('click', () => selectCard(i));
    handEl.appendChild(cardEl);
  });

  document.getElementById('card-count').textContent = `剩余卡牌: ${state.deck.length}`;
  document.getElementById('used-count').textContent = `已用卡牌: ${state.usedCards.length}`;
  document.getElementById('marked-count').textContent = `已标记: ${countMarked()} / 25`;

  const msgEl = document.getElementById('message');
  if (state.gameOver) {
    msgEl.textContent = `🎉 恭喜通关！用了 ${state.usedCards.length} 张卡牌`;
  } else {
    msgEl.textContent = '';
  }

  document.getElementById('undo-btn').disabled = state.history.length === 0;
}

document.addEventListener('DOMContentLoaded', () => {
  initGame();
  document.getElementById('new-game-btn').addEventListener('click', initGame);
  document.getElementById('undo-btn').addEventListener('click', undo);
});
