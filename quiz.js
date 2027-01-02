// answers: 질문마다 0(첫째) 또는 1(둘째)
function pick(answers) {
  const votes = [0, 0, 0];
  answers.forEach((answer, i) => { votes[QUESTIONS[i].axis] += answer; });
  return RESULTS[votes.reduce((index, vote) => index * 2 + (vote >= 2), 0)];
}

const DAILY = 5;
const ALBUM = [...RESULTS, ...FRIENDS];

// 씨앗이 같으면 늘 같은 순서로 섞는다. 그래야 같은 날 누구에게나 같은 문제가 나온다.
function shuffle(list, seed) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    seed = seed * 48271 % 2147483647;
    const j = seed % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function questionOf(place, seed) {
  const others = shuffle(PLACES.filter(p => p.kind === place.kind && p !== place), seed).slice(0, 3);
  return { place, choices: shuffle([place, ...others], seed) };
}

function quizOf(day) {
  const order = shuffle(PLACES, 1);
  return Array.from({ length: DAILY }, (_, i) => {
    const seed = day * DAILY + i;
    return questionOf(order[seed % order.length], seed);
  });
}

// 더 풀기에 낼 문제. 오늘 푼 것과, 미리 알면 안 되는 내일 것은 뺀다.
function moreOf(day, seed) {
  const used = [...quizOf(day), ...quizOf(day + 1)].map(({ place }) => place);
  return shuffle(PLACES.filter(place => !used.includes(place)), seed).map(place => questionOf(place, seed));
}

// 「오늘의 조아용」에 놓을 카드 세 장. 16일 동안은 같은 조아용이 다시 나오지 않고, 가 볼 곳은 오늘·내일 문제의 답을 피한다.
function cardsOf(day) {
  const turn = day % 16 * 3;
  const places = moreOf(day, day);
  return shuffle(ALBUM, 1 + Math.floor(day / 16)).slice(turn, turn + 3).map((friend, i) => ({ friend, place: places[i].place }));
}

const friendOf = id => ALBUM.find(friend => friend.id === id);
// 조아용에 딸린 장소의 소개 글(hint)과 주소(link). 따로 적지 않았으면 장소 맞히기에 있는 것을 쓴다.
const spotOf = item => ({ ...PLACES.find(({ name }) => name === item.place), ...item });
const randomSeed = () => 1 + Math.floor(Math.random() * 2147483645);

// 조아용 합치기. 길이는 모두 통의 너비를 1로 본 값이고, 높이 0이 넘으면 안 되는 줄이다.
// 차례마다의 반지름. 끝의 둘은 솜사탕과 별이다. 자동으로 해 보니 아무 데나 놓으면 64번쯤, 앞을 내다보고 놓으면 99번쯤에서 끝나고, 가장 큰 것은 열 판에 한 번 나왔다.
const SIZES = [0.056, 0.071, 0.087, 0.104, 0.121, 0.139, 0.158, 0.179, 0.202, 0.228, 0.258, 0.11, 0.075];
const CANDY = CHAIN.length; // 합쳐지지 않고 자리만 차지한다. 바로 옆에서 합치면 사라진다
const STAR = CANDY + 1; // 무엇과 닿아도 그것을 한 단계 키운다. 손님을 태워 주면 받는다
const DEPTH = 1.1;
const HANG = 0.12; // 열차가 줄 위로 이만큼 높은 데서 내려 준다
const SMALL = 5; // 열차가 내려 주는 것은 작은 것 다섯 가지. 그보다 커지면 놀이공원에 노을이 진다
const NIGHT = 8; // 이만큼 커지면 밤이 되어 불이 켜진다
const TICK = 1 / 60;
const candyEvery = sent => Math.max(2, 5 - Math.floor(sent / 25)); // 이만큼에 한 번 솜사탕이 온다. 갈수록 자주 온다
const RIDE_EVERY = 22; // 이만큼 내릴 때마다 롤러코스터가 지나가며 통을 흔든다
const FULL = 20; // 합쳐서 이만큼 채우면 퍼레이드
const PARADE = 10; // 퍼레이드 시간(초). 점수가 두 배다
const TRIES = { 5: 6, 6: 10, 7: 17, 8: 28 }; // 손님이 바라는 조아용마다, 몇 번 안에 만들어야 하는지

const BALLS = CHAIN.map(item => spotOf({ ...ALBUM.find(({ id }) => id === item.id), ...item }));
// 경전철 손님. 지금까지 만든 가장 큰 것과 그 앞뒤 것을 바라서, 갈수록 어려워진다.
const orderOf = ({ top, random }) => {
  const level = Math.max(5, Math.min(8, top + 1 - Math.floor(random() * 3)));
  return { level, left: TRIES[level] };
};
const newGame = (random = Math.random) => ({ balls: [], score: 0, top: 0, combo: 0, over: false, random, sent: 0, stars: 0, drops: 0, served: 0, heat: 0, parade: 0, shake: 0 });
// 열차가 다음에 실어 올 것
const nextOf = game => {
  if (game.stars) {
    game.stars--;
    return STAR;
  }
  return ++game.sent % candyEvery(game.sent) ? Math.floor(game.random() * SMALL) : CANDY;
};
const drop = (game, level, x) => {
  const ball = { level, x, y: SIZES[level] - HANG, r: SIZES[level], vx: 0, vy: 0, age: 0, high: 0 };
  game.balls.push(ball);
  game.combo = 0;
  game.drops++;
  if (game.drops === 3 || game.order?.left === 0) game.order = orderOf(game); // 처음 두 번은 손님 없이 익힌다
  else if (game.order) game.order.left--;
  if (game.drops % RIDE_EVERY === 0) game.shake = 1.5;
  return ball;
};

// 한 틱(1/60초)을 흘리고, 그사이 합쳐진 것을 돌려준다.
function tick(game) {
  const merged = [];
  const h = TICK / 6;
  const { balls } = game;
  const sway = game.shake > 0 ? 7 * Math.sin(game.shake * 12) : 0;
  game.shake -= TICK;
  game.parade -= TICK;
  for (const ball of balls) {
    ball.age += TICK;
    ball.r = Math.min(SIZES[ball.level], ball.r + 0.9 * TICK); // 합쳐진 것은 조금씩 커져야 옆 것이 튕겨 나가지 않는다
  }
  for (let part = 0; part < 6; part++) {
    for (const ball of balls) {
      ball.vy += 6 * h;
      ball.vx += sway * h;
      ball.px = ball.x;
      ball.py = ball.y;
      ball.x += ball.vx * h;
      ball.y += ball.vy * h;
    }
    const pairs = [];
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i];
        const b = balls[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const far = Math.hypot(dx, dy) || 1e-6;
        const near = a.r + b.r - far;
        if (near <= 0 || a.gone || b.gone) continue;
        const low = Math.min(a.level, b.level);
        if (low < CANDY && (a.level === b.level || a.level + b.level === low + STAR)) {
          a.gone = b.gone = true;
          pairs.push([a, b]);
          continue;
        }
        const share = b.r ** 2 / (a.r ** 2 + b.r ** 2); // 작은 쪽이 더 많이 밀린다
        a.x -= dx / far * near * share;
        a.y -= dy / far * near * share;
        b.x += dx / far * near * (1 - share);
        b.y += dy / far * near * (1 - share);
      }
    }
    for (const ball of balls) {
      ball.x = Math.min(1 - ball.r, Math.max(ball.r, ball.x));
      ball.y = Math.min(DEPTH - ball.r, ball.y);
      const vx = (ball.x - ball.px) / h;
      const vy = (ball.y - ball.py) / h;
      const slow = Math.min(1 - 0.8 * h, 3.5 / Math.hypot(vx, vy)); // 끼였다가 총알처럼 튀지 않게
      ball.vx = vx * slow;
      ball.vy = vy * slow;
    }
    for (const [a, b] of pairs) {
      balls.splice(balls.indexOf(a), 1);
      balls.splice(balls.indexOf(b), 1);
      const level = Math.min(a.level, b.level) + 1;
      const eaten = balls.filter(({ level, x, y, r }) => level === CANDY && [a, b].some(ball => Math.hypot(x - ball.x, y - ball.y) < r + ball.r + 0.03));
      for (const candy of eaten) balls.splice(balls.indexOf(candy), 1);
      game.combo++; // 하나를 놓아 줄줄이 합쳐지면 점수가 두 배, 세 배
      const event = { a, b, level, eaten, combo: game.combo, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      event.points = (level * (level + 1) / 2 * game.combo + eaten.length * 10) * (game.parade > 0 ? 2 : 1);
      if (level === game.order?.level) {
        event.served = game.order;
        event.points += level * 10;
        game.served++;
        game.stars++;
        game.order = orderOf(game);
      }
      game.score += event.points;
      if (game.parade <= 0 && (game.heat += game.combo) >= FULL) {
        game.heat = 0;
        game.parade = PARADE;
        event.parade = true;
      }
      if (level < CANDY) { // 가장 큰 것 둘은 함께 사라진다
        event.ball = { ...a, level, gone: false, x: event.x, y: event.y, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2, age: 0, high: 0 };
        balls.push(event.ball);
        game.top = Math.max(game.top, level);
      }
      merged.push(event);
    }
  }
  for (const ball of balls) {
    if (game.shake > 0) break; // 흔들려서 넘은 것은 봐준다
    ball.high = ball.age > 1 && ball.y < ball.r ? ball.high + TICK : 0;
    if (ball.high > 1.5) game.over = true;
  }
  return merged;
}

// 조아용 계단 오르기. 남은 힘은 8칸 어치이고, 한 칸 오르면 한 칸 어치가 찬다.
const POWER = 10;
const MISS = 2; // 헛디디면 줄어드는 힘. 한 칸 오르면 1이 차니, 아무렇게나 누르면 손해다
const FLOOR = 10; // 계단 이만큼마다 용인 장소를 지난다
// 1초에 줄어드는 힘. 모의 시험: 1초에 1.6번 누르고 8% 틀리면 67계단, 2.3번에 5%면 144계단, 3.3번에 3%면 293계단쯤에서 끝난다.
const paceOf = n => 0.7 + 3 * n / (n + 180) + n / 300;
// n번째 계단에서 방향이 바뀌는지. run 은 같은 쪽으로 이어진 칸 수, chance 는 0~1 사이의 아무 수
const turnsAt = (n, run, chance) => n > 3 && (run >= 6 || chance < Math.min(0.3 + n / 1000, 0.5));

// 들길 건너기. 모두 들판 가로를 360으로 본 값이고, 굴러오는 것과 통나무의 자리는 시각만으로 정해져 화면 빠르기와 상관없다.
const FIELD = 360;
const COLS = 7;
const CELL = FIELD / COLS;
const ROW = 50;
const GATE = 20; // 몇 걸음마다 용인 명소가 나오는지
const HOP = 0.11; // 한 칸 뛰는 시간(초)
const SLED = { speed: 620, long: 300, warn: 1.3 };
const mod = (a, b) => ((a % b) + b) % b;
const centerOf = col => (col + 0.5) * CELL;
const colOf = x => Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL)));
const newWalk = (random = Math.random) => ({ random, time: 0, lanes: [], plan: [], row: 0, x: centerOf(3), from: { row: 0, x: centerOf(3) }, hop: 1, top: 0, coins: 0, cam: -3, going: false });
const laneAt = (game, n) => {
  while (game.lanes.length <= n) game.lanes.push(makeLane(game, game.lanes.length));
  return game.lanes[n];
};
const makeLane = (game, n) => {
  const { random, plan, lanes } = game;
  const hard = Math.min(n / 130, 1);
  const between = (a, b) => a + random() * (b - a);
  if (n % GATE === 0) { // 명소 앞은 안전한 쉼터
    plan.length = 0;
    return { kind: 'grass', blocks: [], gate: n / GATE };
  }
  if (!plan.length) {
    const many = most => 1 + Math.floor(random() * most);
    const last = lanes.at(-1)?.kind;
    if (n < 3) plan.push('grass');
    else if (last !== 'grass') plan.push(...Array(many(2 - hard * 0.6)).fill('grass'));
    else {
      const pick = random();
      if (n > 9 && pick < 0.28) plan.push(...Array(many(1.4 + hard * 2)).fill('water'));
      else if (n > 6 && pick < 0.46) plan.push(...Array(many(1.2 + hard * 1.4)).fill('sled'));
      else plan.push(...Array(many(1.2 + hard * 3.4)).fill('roll'));
    }
  }
  const kind = plan.shift();
  const before = lanes.at(-1);
  const way = before?.kind === kind && before.speed ? -Math.sign(before.speed) : random() < 0.5 ? -1 : 1;
  const coin = random() < 0.3 && kind !== 'water' && kind !== 'sled' ? Math.floor(random() * COLS) : undefined;
  if (kind === 'grass') {
    const blocks = [];
    if (before?.kind === 'grass' || (before && before.kind !== 'water' && random() < 0.5)) for (let i = 0; i < 2; i++) blocks.push(Math.floor(random() * COLS));
    return { kind, blocks: n < 3 ? [0, 6] : blocks.filter(col => col !== coin), coin };
  }
  if (kind === 'sled') return { kind, way, every: between(5.5, 8) - hard * 1.5, late: between(0, 6) };
  const items = [];
  let at = 0;
  while (at < 620) {
    const long = kind === 'water' ? between(100, 150) - hard * 18 : random() < 0.22 ? 92 : 56;
    items.push({ at, long, look: Math.floor(random() * 6) });
    at += long + (kind === 'water' ? between(42, 80) + hard * 14 : between(150, 260) * (1 - hard * 0.35));
  }
  return { kind, items, loop: at, late: between(0, 600), speed: way * (kind === 'water' ? between(28, 48) + hard * 28 : between(40, 74) + hard * 85), coin };
};
// 그 시각에 줄 위에 있는 것들의 왼쪽과 오른쪽 끝
const itemsAt = (lane, time) => {
  if (lane.kind === 'sled') {
    const since = mod(time + lane.late, lane.every) - SLED.warn;
    if (since < 0 || since > (FIELD + SLED.long) / SLED.speed) return [];
    const left = lane.way > 0 ? since * SLED.speed - SLED.long : FIELD - since * SLED.speed;
    return [{ left, right: left + SLED.long }];
  }
  return (lane.items ?? []).map(({ at, long, look }) => {
    const left = mod(at + lane.late + lane.speed * time, lane.loop) - 130;
    return { left, right: left + long, look };
  });
};
const warnAt = (lane, time) => mod(time + lane.late, lane.every) < SLED.warn + 0.9;
const hitAt = (lane, x, time) => (lane.kind === 'roll' || lane.kind === 'sled') && itemsAt(lane, time).some(({ left, right }) => x + 12 > left + 7 && x - 12 < right - 7);
const logAt = (lane, x, time) => itemsAt(lane, time).some(({ left, right }) => x > left - 5 && x < right + 5);
// 한 칸 움직인다. 막혔으면 false
const hopTo = (game, side, ahead) => {
  if (game.hop < 1) {
    game.next = [side, ahead]; // 뛰는 중에 누른 것은 내려서 바로 한다
    return true;
  }
  const row = game.row + ahead;
  if (row < 0 || row < game.cam - 0.4) return false;
  const lane = laneAt(game, row);
  let x = game.x + side * CELL;
  if (lane.kind !== 'water') {
    const free = [0, 1, -1].map(add => colOf(x) + add).filter(col => col >= 0 && col < COLS && !lane.blocks?.includes(col));
    const col = free.find(col => Math.abs(centerOf(col) - x) < CELL * 0.72);
    if (col === undefined || (laneAt(game, game.row).kind !== 'water' && col !== colOf(x))) return false;
    x = centerOf(col);
  }
  if (x < 6 || x > FIELD - 6) return false;
  game.from = { row: game.row, x: game.x };
  Object.assign(game, { row, x, hop: 0, going: true });
  return true;
};
// seconds 만큼 흐른다. 걸음이 늘면 'step', 명소면 'gate', 엽전이면 'coin', 지면 'roll'·'sled'·'water'·'cloud'
const stride = (game, seconds) => {
  game.time += seconds;
  const lane = laneAt(game, game.row);
  const landed = game.hop < 1 && (game.hop += seconds / HOP) >= 1;
  if (hitAt(lane, game.x, game.time) && game.hop > 0.5) return lane.kind === 'roll' ? 'roll' : 'sled';
  if (lane.kind === 'water' && game.hop >= 1) {
    if (landed && !logAt(lane, game.x, game.time)) return 'water';
    game.x += lane.speed * seconds;
    if (game.x < 4 || game.x > FIELD - 4) return 'water';
  }
  if (game.going) game.cam += seconds * Math.min(0.42 + game.top / 260, 0.95); // 먹구름이 쫓아온다
  game.cam += Math.max(0, game.row - 4.2 - game.cam) * Math.min(seconds * 6, 1);
  if (game.row < game.cam - 0.7) return 'cloud';
  if (!landed) return;
  const { next } = game;
  game.next = undefined;
  let news;
  if (game.row > game.top) {
    game.top = game.row;
    news = lane.gate ? 'gate' : 'step';
  }
  if (lane.coin !== undefined && lane.coin === colOf(game.x)) {
    lane.coin = undefined;
    game.coins++;
    news = 'coin';
  }
  if (next) hopTo(game, ...next);
  return news;
};

// 용인 한 바퀴의 걸음들: 첫 지도, 그리고 곳마다 질문, 게임, 도착. 다 걸으면 결과가 나온다.
const LEGS = [...TRIP, HOME];
const STEPS = [{ i: -1 }, ...LEGS.flatMap(({ asks, game }, i) => [...asks.map(ask => ({ i, ask })), ...game ? [{ i, game }, { i }] : []])];

if (typeof document !== 'undefined') {
  CanvasRenderingContext2D.prototype.roundRect ??= function (x, y, w, h) { this.rect(x, y, w, h); }; // 옛 폰에는 없어서 게임이 멈춘다
  const $ = id => document.getElementById(id);

  const SKY = ['day', 'day', 'day', 'day', 'day', 'dusk', 'dusk', 'dusk', 'night'];

  const setSky = step => {
    document.documentElement.style.setProperty('--day', step / (SKY.length - 1));
    document.body.className = SKY[step];
  };

  const show = id => {
    document.querySelectorAll('main > section').forEach(section => { section.hidden = section.id !== id; });
    $('scene').classList.toggle('raised', id === 'start');
    $('scene').classList.toggle('park', id === 'merge');
    $('scene').classList.toggle('village', ['match', 'card', 'cross'].includes(id));
    $('scene').classList.toggle('ride', ['found', 'today', 'album'].includes(id) || (id === 'ask' && $('ask').classList.contains('quiz')));
    scrollTo(0, 0);
    $(id).querySelector('[tabindex]').focus({ preventScroll: true });
  };

  const share = async (button, text, url = location.href) => {
    try {
      if (navigator.share) return await navigator.share({ title: document.title, text, url });
      await navigator.clipboard.writeText(`${text} ${url}`);
      button.textContent = '복사했어용! 붙여 넣어 봐용';
    } catch (error) {
      if (error.name !== 'AbortError') prompt('아래 주소를 복사해 주세용', url);
    }
  };

  const ask = (count, text, choices, onPick) => {
    const shown = performance.now();
    $('count').textContent = count;
    $('question').textContent = text;
    $('choices').replaceChildren(...choices.map((choice, i) => {
      const button = document.createElement('button');
      button.textContent = choice;
      button.onclick = () => { if (performance.now() - shown > 350) onPick(i); }; // 앞 화면을 두 번 누른 것이 답이 되지 않게
      return button;
    }));
    show('ask');
  };

  const back = (text, href, onclick = null) => Object.assign($('previous'), { textContent: text, href, onclick });

  // 오늘 푼 문제와 모은 조아용은 이 기기에만 남는다. 저장이 막힌 브라우저에서는 화면을 닫을 때까지만 기억한다.
  let saved = {};
  const load = () => {
    try { saved = JSON.parse(localStorage.getItem('joayong')) || saved; } catch {}
    const now = new Date();
    const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5;
    return {
      day,
      marks: saved.day === day ? saved.marks : [],
      album: (saved.album || []).filter(id => ALBUM.some(friend => friend.id === id)),
      points: saved.points || 0, // 조아용 합치기에서 가장 높은 점수
      climb: saved.climb || 0, // 계단 오르기에서 가장 높이 오른 계단 수
      lucky: saved.lucky || {}, // 오늘의 조아용: 뽑은 날(day), 고른 자리(pick), 이어서 온 날수(days)
      walked: saved.walked || 0, // 들길 건너기에서 가장 멀리 간 걸음 수
      trip: { at: 0, answers: [], marks: [], tries: 0, ...saved.trip }, // 용인 한 바퀴: 걸음(STEPS 의 번호), 질문의 답, 열차에서 맞혔는지, 이번 게임을 못 깬 횟수, 길동무(mate)
      quiet: !!saved.quiet,
    };
  };
  const save = state => {
    saved = state;
    try { localStorage.setItem('joayong', JSON.stringify(state)); } catch {}
  };

  const drawStamps = (box, marks, total = DAILY) => box.replaceChildren(...Array.from({ length: total }, (_, i) => {
    const slot = document.createElement('i');
    if (i < marks.length) slot.className = marks[i] ? 'right' : 'wrong';
    return slot;
  }));

  // marks 는 이번 표에서 푼 문제들. 풀수록 창밖이 낮, 노을, 밤으로 바뀐다. onAnswer 는 저장을 마치고 다음 화면을 여는 일을 돌려준다.
  let stamping;
  const askPlace = (count, { place, choices }, marks, onAnswer, total) => {
    setSky(marks.length > 3 ? SKY.length - 1 : marks.length > 1 ? 5 : 0);
    $('ask').classList.add('quiz');
    drawStamps($('stamps'), marks, total);
    preload(`stamp-${marks.length + 1}`);
    let picked = false;
    ask(count, place.hint, choices.map(({ name }) => name), i => {
      if (picked) return; // 도장이 찍히는 동안 또 눌러도 한 번만
      picked = true;
      const right = choices[i] === place;
      const stamped = [...marks, right]; // 저장이 막힌 기기에서는 onAnswer 가 marks 도 늘린다
      const next = onAnswer(right);
      if (!next || !right) return next?.();
      drawStamps($('stamps'), stamped, total);
      $('stamps').children[stamped.length - 1].classList.add('new');
      stamping = setTimeout(next, 900);
    });
    // 단추마다 장소를 떠올리게 하는 그림을 얹는다
    [...$('choices').children].forEach((button, i) => {
      const shot = document.createElement('span');
      shot.className = 'shot';
      shot.style.backgroundImage = `url("place/${choices[i].name}.webp")`;
      button.className = 'thumb';
      button.prepend(shot);
    });
  };

  const showQuiz = () => {
    const { day, marks } = load();
    if (marks.length >= DAILY) return showToday();
    const question = quizOf(day)[marks.length];
    back('처음으로', '#');
    askPlace(`여기 어디용? ${marks.length + 1} / ${DAILY}`, question, marks, right => {
      const state = load();
      // 자정이 지났거나 다른 창에서 이미 풀었으면 지금 차례의 문제로 다시
      if (state.day !== day || state.marks.length !== marks.length) return showQuiz;
      const rest = ALBUM.filter(({ id }) => !state.album.includes(id));
      const friend = right ? rest[Math.floor(Math.random() * rest.length)] : undefined;
      state.marks.push(right);
      if (friend) state.album.push(friend.id);
      save(state);
      return () => showFound(question.place, right, friend, state);
    });
  };

  // 더 풀기: 조아용을 모으지 않고 저장도 하지 않는다. 다 떨어질 때까지 같은 문제가 다시 나오지 않는다.
  let more = [];
  const solved = [];
  const showMore = () => {
    const { day, marks } = load();
    if (marks.length < DAILY) return location.replace('#quiz');
    if (!more.length) more = moreOf(day, randomSeed());
    const question = more.pop();
    back('그만 풀기', '#quiz');
    askPlace(`더 풀기 ${solved.length + 1}번째`, question, solved.slice(solved.length - solved.length % DAILY), right => {
      solved.push(right);
      return () => showFound(question.place, right);
    });
  };

  // state 가 없으면 더 풀기에서 온 것
  const showFound = (place, right, friend, state) => {
    $('found-who').textContent = right ? '딩동댕! 맞혔어용' : '정답은 여기였어용';
    $('found-name').textContent = friend ? friend.name : !right ? '아쉬워용!' : state ? '도감 완성!' : '대단해용!';
    $('found-say').hidden = $('found-picture').hidden = !friend;
    if (friend) {
      $('found-say').textContent = `도감 ${state.album.length}번째 친구예용`;
      $('found-picture').src = `img/${friend.id}.png`;
      $('found-picture').alt = friend.name;
    }
    $('found-place').textContent = place.name;
    $('found-place').href = place.link;
    $('found-hint').textContent = place.hint;
    $('next').textContent = !state || state.marks.length < DAILY ? '다음 문제' : '오늘 점수 보기';
    $('found-out').textContent = state ? '조아용 도감 보기' : '그만 풀기';
    $('found-out').href = state ? '#album' : '#quiz';
    show('found');
  };

  const showToday = () => {
    const { marks, album } = load();
    const score = marks.filter(Boolean).length;
    const row = marks.map(right => (right ? '🟢' : '⚪')).join('');
    setSky(SKY.length - 1);
    $('score').textContent = `${DAILY}개 중 ${score}개 맞혔어용`;
    drawStamps($('marks'), marks);
    $('tomorrow').textContent = album.length < ALBUM.length ? '새 조아용은 내일 또 만나용' : '내일 새 문제가 나와용';
    $('to-album').textContent = `조아용 도감 보기 (${album.length} / ${ALBUM.length})`;
    $('share-today').textContent = '점수 자랑하기';
    $('share-today').onclick = () => share($('share-today'),
      `여기 어디용? ${score} / ${DAILY}\n${row}\n조아용 도감 ${album.length} / ${ALBUM.length}\n`);
    show('today');
  };

  const showAlbum = () => {
    const { marks, album } = load();
    setSky(1);
    $('album-count').textContent = album.length < ALBUM.length
      ? `${ALBUM.length}명 중 ${album.length}명 모았어용` : `${ALBUM.length}명을 다 모았어용! 대단해용!`;
    // 새로 만난 친구가 맨 앞. 못 만난 친구는 물음표로 둔다(그림을 검게 칠하는 것도 변형이라 하지 않는다).
    const met = album.map(id => ALBUM.find(friend => friend.id === id)).reverse();
    $('friends').replaceChildren(...ALBUM.map((_, i) => {
      const item = document.createElement('li');
      if (!met[i]) {
        item.textContent = '?';
        item.ariaLabel = '아직 못 만난 조아용';
        return item;
      }
      const { id, name } = met[i];
      const image = new Image();
      image.loading = 'lazy';
      image.src = `img/${id}.png`;
      image.alt = '';
      item.append(image, name);
      return item;
    }));
    $('to-quiz').textContent = marks.length < DAILY ? '오늘의 문제 풀기' : '오늘 점수 보기';
    show('album');
  };

  // 오늘의 조아용: 하루 한 장. 카드 세 장은 그날 누구에게나 같고, 무엇을 고르느냐가 다르다.
  const showCard = trip => {
    const { day, lucky } = load();
    const cards = trip ? shuffle(MATES, randomSeed()).map(id => ({ friend: friendOf(id) })) : cardsOf(day);
    const open = ({ friend, place }, days) => {
      $('card').classList.add('picked');
      $('card-who').textContent = days > 1 ? `${days}일째 이어서 만났어용` : '오늘의 조아용';
      $('card-name').textContent = friend.name;
      $('card-say').textContent = CHEERS[friend.id];
      $('card-picture').src = `img/${friend.id}.png`;
      $('card-picture').alt = friend.name;
      $('card-shot').style.backgroundImage = `url("place/${place.name}.webp")`;
      $('card-place').textContent = place.name;
      $('card-place').href = place.link;
      $('card-hint').textContent = place.hint;
      $('share-card').textContent = '친구에게 보내기';
      $('share-card').onclick = () => share($('share-card'),
        `오늘의 조아용은 ${friend.name}!\n“${CHEERS[friend.id]}”\n가 볼 곳: ${place.name}\n너도 한 장 뽑아 봐용!\n`);
    };
    $('card').classList.remove('picked');
    setSky(1);
    if (!trip && lucky.day === day) {
      open(cards[lucky.pick], lucky.days);
      return show('card');
    }
    $('card-who').textContent = trip ? '누구랑 같이 갈까용?' : '하루에 한 장!';
    $('card-name').textContent = trip ? '길동무 뽑기' : '오늘의 조아용';
    $('card-say').textContent = '마음이 가는 카드를 골라 봐용';
    preload('coin', 'plum');
    let picked = false;
    $('deck').replaceChildren(...cards.map((card, pick) => {
      const button = document.createElement('button');
      const image = new Image();
      image.src = `img/${card.friend.id}.png`;
      image.alt = '';
      button.append(image);
      button.ariaLabel = `카드 ${pick + 1}`;
      button.onclick = () => {
        if (picked) return;
        const state = load();
        if (!trip && (state.day !== day || state.lucky.day === day)) return showCard(); // 자정이 지났거나 다른 창에서 이미 뽑았으면
        picked = true;
        const days = state.lucky.day === day - 1 ? state.lucky.days + 1 : 1;
        if (!trip) save({ ...state, lucky: { day, pick, days } });
        button.classList.add('open');
        beep(523, 0.16, 0.35);
        burst($('deck'), `${button.offsetLeft + button.offsetWidth / 2}px`, `${button.offsetTop + button.offsetHeight / 2}px`, ['var(--coin)', 'var(--plum)']);
        if (trip) return trip.win({ mate: card.friend.id });
        stamping = setTimeout(() => {
          open(card, days);
          scrollTo(0, 0);
          $('card-name').focus({ preventScroll: true });
        }, 1100);
      };
      return button;
    }));
    show('card');
  };

  // 게임 화면 아래 종이에 한 줄 말과, 있으면 용인 장소를 보여 준다.
  const showSpot = (game, text, item) => {
    $(`${game}-who`).textContent = text;
    $(`${game}-place`).hidden = $(`${game}-hint`).hidden = !item;
    if (!item) return;
    const { place, link, hint } = spotOf(item);
    $(`${game}-place`).textContent = place;
    $(`${game}-place`).href = link;
    $(`${game}-hint`).textContent = hint;
  };

  // 짝 맞추기: 짝을 찾을 때마다 하루가 흘러, 여덟 쌍을 다 찾으면 밤이 된다.
  const showMatch = trip => {
    const friends = trip ? RESULTS.slice(4) : RESULTS; // 여행에서는 민속촌이 든 네 쌍만
    let open = [];
    let tries = 0;
    let found = 0;
    let start;
    let closing;

    const count = () => { $('match-count').textContent = `${friends.length}쌍 중 ${found}쌍, ${tries}번 뒤집었어용`; };
    const tell = friend => showSpot('match', `${friend.name} 추천!`, friend);
    const close = () => {
      clearTimeout(closing);
      open.forEach(card => {
        card.classList.remove('open');
        card.ariaLabel = card.dataset.label;
      });
      open = [];
    };
    const finish = () => {
      const seconds = Math.round((Date.now() - start) / 1000);
      const time = seconds < 60 ? `${seconds}초` : `${Math.floor(seconds / 60)}분 ${seconds % 60}초`;
      $('match-name').textContent = '다 찾았어용!';
      $('match-count').textContent = `${tries}번 뒤집어서 ${time} 걸렸어용`;
      $('share-match').onclick = () => share($('share-match'), `조아용 짝 맞추기\n${tries}번, ${time}에 다 찾았어용!\n`);
      $('share-match').hidden = $('again').hidden = false;
    };

    $('cards').replaceChildren(...shuffle([...friends, ...friends], randomSeed()).map((friend, i) => {
      const card = document.createElement('button');
      const image = new Image();
      image.src = `img/${friend.id}.png`;
      image.alt = '';
      card.append(image);
      card.dataset.id = friend.id;
      card.dataset.label = card.ariaLabel = `카드 ${i + 1}`;
      card.onclick = () => {
        if (card.classList.contains('found')) return tell(friend);
        if (open.length === 2) close(); // 틀린 두 장이 덮이기 전에 눌러도 기다리지 않게
        if (open.includes(card)) return;
        start ??= Date.now();
        card.classList.add('open');
        card.ariaLabel = `${card.dataset.label}, ${friend.name}`;
        open.push(card);
        if (open.length < 2) return;
        tries++;
        if (open[0].dataset.id === open[1].dataset.id) {
          open.forEach(pair => {
            pair.classList.add('found');
            burst($('cards'), `${pair.offsetLeft + pair.offsetWidth / 2}px`, `${pair.offsetTop + pair.offsetHeight / 2}px`, ['var(--coin)', 'var(--plum)']);
          });
          open = [];
          found++;
          if (!trip) setSky(found > 5 ? SKY.length - 1 : found > 2 ? 5 : 0); // 다 찾으면 단추에 마을이 가려지니 밤을 미리 보여 준다
          tell(friend);
        } else {
          closing = setTimeout(close, 900);
        }
        count();
        if (found === friends.length) trip ? trip.win() : finish();
      };
      return card;
    }));
    preload('coin', 'plum');
    setSky(0);
    count();
    $('match-name').textContent = '조아용 짝 맞추기';
    showSpot('match', '같은 조아용을 두 장씩 찾아 봐용. 찾을 때마다 용인에서 가 볼 곳을 알려 줄게용.');
    $('share-match').textContent = '기록 자랑하기';
    $('share-match').hidden = $('again').hidden = true;
    show('match');
  };

  // 조아용 합치기
  const ballOf = level => {
    const ball = document.createElement('div');
    ball.className = 'ball';
    ball.style.setProperty('--size', `${SIZES[level] * 200}cqw`);
    if (level >= CANDY) {
      ball.classList.add(level === CANDY ? 'candy' : 'star');
      return ball;
    }
    const { id, color, fit: [x, y, r] } = BALLS[level];
    ball.style.background = color;
    const image = new Image();
    image.src = `img/${id}.png`;
    image.alt = '';
    image.draggable = false;
    const scale = 47 / r; // 감싸는 원이 동그라미 안에 조금 여유 있게 들어가는 크기(%)
    image.style.cssText = `width: ${830 * scale}%; left: ${50 - x * scale}%; top: ${50 - y * scale}%`;
    ball.append(image);
    return ball;
  };
  const move = (element, x, y) => { element.style.translate = `calc(${x * 100}cqw - 50%) calc(${(y + HANG * 2) * 100}cqw - 50%)`; };

  // 도전장: 받은 사람이 열면 보낸 사람의 기록이 목표로 나온다. 기록은 주소에만 담기고 어디에도 모이지 않는다.
  const challenge = (button, game, record, text) => {
    button.hidden = false;
    button.textContent = '친구에게 도전장 보내기';
    button.onclick = () => share(button, `${text}\n나를 이겨 봐용!\n`, `${location.origin}${location.pathname}#${game}-${record}`);
  };

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 터지는 꾸밈이 처음부터 보이게 미리 받는다
  const preload = (...names) => names.forEach(name => { new Image().src = `bg/${name}.webp`; });
  const burst = (parent, left, top, colors) => {
    if (calm) return;
    for (let i = 0; i < 14; i++) {
      const bit = document.createElement('i');
      bit.className = 'bit';
      bit.style.cssText = `left: ${left}; top: ${top}; background: ${colors[i % colors.length]}`;
      parent.append(bit);
      const turn = Math.PI * 2 * (i + Math.random()) / 14;
      const far = 12 + Math.random() * 14;
      bit.animate([{ translate: '0 0' }, { translate: `${Math.cos(turn) * far}cqw ${Math.sin(turn) * far + 8}cqw`, rotate: '1turn', opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'forwards' });
      setTimeout(() => bit.remove(), 650);
    }
  };

  let audio;
  const beep = (pitch, volume, seconds) => {
    if (load().quiet) return;
    audio ??= new AudioContext();
    audio.resume();
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(pitch, audio.currentTime);
    tone.frequency.exponentialRampToValueAtTime(pitch * 1.5, audio.currentTime + seconds);
    gain.gain.setValueAtTime(volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
    tone.connect(gain).connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + seconds);
  };

  let playing; // 지금 하는 판. 새 판을 열면 앞의 것은 저절로 멎는다.
  const showMerge = (rival, trip) => { // 여행에서는 손님 한 명을 태우면 끝난다
    const box = $('box');
    const game = playing = newGame();
    const { points: record } = load();
    let beaten = !rival;
    const elements = new Map();
    let next = nextOf(game);
    const known = new Set(); // 솜사탕과 별은 처음 올 때 한 번만 알려 준다
    let guest; // 머리말에 보이는 손님
    let step; // 퍼레이드 음악의 박자
    let held; // 열차에 매달린 것
    let aim = 0.5;
    let last;
    let owed = 0;

    const steer = x => {
      if (held) aim = Math.min(1 - SIZES[held.level], Math.max(SIZES[held.level], x));
      box.style.setProperty('--aim', `${aim * 100}%`);
      if (held) move(held.element, aim, SIZES[held.level] - HANG);
    };
    const hang = () => {
      if (playing !== game || game.over) return;
      held = { level: next, element: ballOf(next) };
      box.append(held.element);
      if (held.level >= CANDY && !known.has(held.level)) {
        known.add(held.level);
        tell(held.level === CANDY ? '솜사탕은 안 합쳐져용.\n옆에서 합치면 사라져용' : '별이 왔어용!\n아무 조아용이나 키워 줘용', held.level);
      }
      next = nextOf(game);
      $('next-ball').replaceChildren(ballOf(next));
      steer(aim);
    };
    const release = () => {
      if (!held || game.over) return;
      const { order } = game;
      elements.set(drop(game, held.level, aim), held.element);
      held = undefined;
      if (game.order !== order) {
        const { level, left } = game.order;
        tell(order ? `늦어서 내렸어용.\n다음 손님은 ${left}번 안에!` : `손님이 탔어용!\n${left}번 안에 만들어 줘용`, level, `이 손님은 ${BALLS[level].place}에 가고 싶대용. ${BALLS[level].name}을 만들면 도착해용.`);
      }
      showGuest();
      if (game.drops % RIDE_EVERY === 0) {
        tell('롤러코스터가 지나가용!\n통이 흔들려용');
        if (!calm) box.animate([0, -7, 7, -6, 6, -4, 4, 0].map(x => ({ translate: `${x}px 0` })), 1500);
        navigator.vibrate?.([80, 60, 80, 60, 80]);
      }
      beep(180, 0.08, 0.08);
      setTimeout(hang, 300);
    };
    const score = () => {
      const state = load();
      if (game.score > state.points) save({ ...state, points: game.score }); // 도중에 나가도 남게
      $('merge-score').textContent = game.score.toLocaleString();
      $('merge-best').textContent = trip ? '손님 1명 태우기' : rival ? `친구 ${rival.toLocaleString()}` : `최고 ${Math.max(record, game.score).toLocaleString()}`;
      if (beaten || game.score <= rival) return;
      beaten = true;
      reveal('친구를 이겼어용!');
    };
    // 손님이 바라는 조아용과 남은 횟수. 손님이 타기 전에는 제목이 보인다
    const showGuest = () => {
      const { order } = game;
      $('merge').querySelector('h2').hidden = order;
      $('guest').hidden = !order;
      if (!order) return;
      if (guest !== order) $('guest-ball').replaceChildren(ballOf(order.level));
      guest = order;
      $('guest-left').textContent = `${order.left}번 남음`;
      $('guest').classList.toggle('low', order.left < 4);
    };
    const sky = () => setSky(trip || game.parade > 0 || game.top >= NIGHT ? SKY.length - 1 : game.top >= SMALL ? 5 : 0);
    const chain = () => $('chain').replaceChildren(...BALLS.map(({ color }, level) => {
      if (level <= game.top || level === BALLS.length - 1) return ballOf(level);
      const ball = document.createElement('div');
      ball.className = 'ball';
      ball.style.background = color;
      ball.textContent = '?';
      return ball;
    }));
    // 잠깐 떴다 사라지는 것
    const flash = (className, x, y, text = '', seconds = 0.7) => {
      const element = document.createElement('div');
      element.className = className;
      element.textContent = text;
      element.style.left = `${x * 100}%`;
      element.style.top = `${(y + HANG * 2) * 100}cqw`;
      box.append(element);
      setTimeout(() => element.remove(), seconds * 1000);
      return element;
    };
    // 큰 조아용이 처음 나오거나 친구를 이기면 위쪽에 크게 보여 준다
    const reveal = (text, level) => {
      box.querySelector('.reveal')?.remove(); // 두 가지가 한꺼번에 나와도 겹치지 않게
      const seconds = text.includes('\n') ? 2.2 : 1.3;
      const card = flash('reveal', 0.5, 0.2, text, seconds);
      card.style.animationDuration = `${seconds}s`;
      if (level !== undefined) card.prepend(ballOf(level));
      beep(523, 0.16, 0.35);
    };
    const tell = (text, level, more = text) => {
      reveal(text, level);
      $('merge-who').textContent = more.replaceAll('\n', ' ');
    };
    const cheer = ({ a, b, ball, level, points, combo, x, y, eaten, served, parade }, fresh) => {
      for (const candy of eaten) burst(box, `${candy.x * 100}%`, `${(candy.y + HANG * 2) * 100}cqw`, ['var(--candy)']);
      for (const old of [a, b, ...eaten]) {
        elements.get(old).remove();
        elements.delete(old);
      }
      if (ball) {
        const element = ballOf(level);
        elements.set(ball, element);
        box.append(element);
      }
      const ring = flash('ring', x, y);
      ring.style.setProperty('--size', `${SIZES[a.level] * 260}cqw`);
      flash('points', Math.min(0.8, Math.max(0.2, x)), y, `${eaten.length ? '냠! ' : ''}${combo > 1 ? `${combo}연속! ` : ''}+${points}`);
      beep(262 * 2 ** ([0, 2, 4, 7, 9][level % 5] / 12 + Math.floor(level / 5) + (combo - 1) / 12), 0.16, 0.22);
      navigator.vibrate?.(Math.min(10 + level * 4, 50));
      burst(box, `${x * 100}%`, `${(y + HANG * 2) * 100}cqw`, ['var(--star)', 'var(--candy)']);
      if (level > SMALL && !calm) box.animate([{ translate: '0 0' }, { translate: '5px 3px' }, { translate: '-4px -2px' }, { translate: '0 0' }], 180);
      if (fresh) grow(level);
      if (served) {
        tell(trip ? '손님을 태워 줬어용!' : `${BALLS[level].place} 도착!\n별을 받았어용`, level);
        showGuest();
        if (trip) game.over = true;
      }
      if (parade) {
        tell('퍼레이드 시작!\n점수가 두 배예용');
        sky();
      }
    };
    const grow = level => {
      chain();
      if (level >= SMALL) reveal(BALLS[level].name, level);
      sky();
      $('merge-who').textContent = level === BALLS.length - 1 ? `드디어 ${BALLS[level].place} 도착! 정말 대단해용!` : `${BALLS[level].name} 추천! ${BALLS[level].place}`;
    };
    const finish = () => {
      if (trip && game.served) return trip.win();
      const left = BALLS.length - 1 - game.top;
      const best = game.score > record;
      held?.element.remove();
      held = undefined;
      $('merge-crown').hidden = left && !best;
      $('merge-name').textContent = left ? '줄을 넘었어용!' : `${BALLS.at(-1).place}까지 갔어용!`;
      $('merge-total').textContent = `${game.score.toLocaleString()}점`;
      $('merge-left').textContent = trip ? '손님이 바라는 조아용을 만들어 봐용.' : [best && '새 기록이에용!', game.served && `손님 ${game.served}명을 태워 줬어용!`, rival ? (beaten ? '친구를 이겼어용!' : `친구를 이기려면 ${(rival - game.score + 1).toLocaleString()}점 더!`) : left && `${BALLS.at(-1).place}까지 ${left}단계 남았어용`].filter(Boolean).join(' ');
      showSpot('merge', `${BALLS[game.top].name} 추천!`, BALLS[game.top]);
      if (trip) trip.lose($('share-merge'));
      else challenge($('share-merge'), 'merge', game.score, `조아용 합치기 ${game.score.toLocaleString()}점!`);
      // 놓던 손가락이 단추를 잘못 누르지 않게 조금 뒤에 연다
      setTimeout(() => {
        if (playing !== game || $('merge').hidden) return;
        $('merge-end').hidden = false;
        $('again-merge').focus({ preventScroll: true });
      }, 700);
    };
    // 합칠수록 차오르는 막대. 다 차면 퍼레이드 동안 줄어들며 노래가 나온다
    const TUNE = [523, 659, 784, 659, 698, 880, 1047, 880, 784, 988, 1175, 988, 1047, 784, 659, 784];
    const march = () => {
      const lit = game.parade > 0 && !game.over;
      $('heat').style.scale = `${lit ? game.parade / PARADE : game.heat / FULL} 1`;
      if (lit !== box.classList.contains('parade')) {
        for (const element of [box, $('parade')]) element.classList.toggle('parade', lit);
        sky();
      }
      const now = Math.floor(game.parade * 5);
      if (!lit || now === step) return;
      step = now;
      beep(TUNE[(PARADE * 5 - now) % TUNE.length], 0.05, 0.16);
      if (now % 6 === 0) burst(box, `${10 + Math.random() * 80}%`, `${30 + Math.random() * 40}cqw`, ['var(--star)', 'var(--candy)']);
    };
    const frame = time => {
      if (playing !== game || $('merge').hidden) return;
      owed = Math.min(owed + (time - (last ?? time)) / 1000, 4 * TICK); // 다른 창을 보고 와도 한꺼번에 흐르지 않게
      last = time;
      for (; owed >= TICK && !game.over; owed -= TICK) {
        const before = game.top;
        const events = tick(game);
        events.forEach(event => cheer(event, event.level > before && event.level === game.top));
        if (events.length) score();
      }
      for (const [ball, element] of elements) {
        move(element, ball.x, ball.y);
        element.style.scale = ball.r / SIZES[ball.level];
      }
      box.classList.toggle('danger', game.balls.some(({ high }) => high > 0.2));
      march();
      if (game.over) return finish();
      requestAnimationFrame(frame);
    };

    const at = event => {
      const { left, width } = box.getBoundingClientRect();
      steer((event.clientX - left) / width);
    };
    box.onpointerdown = event => {
      box.setPointerCapture(event.pointerId);
      at(event);
    };
    box.onpointermove = at;
    box.onpointerup = event => {
      at(event);
      release();
    };
    box.onkeydown = event => {
      const way = { ArrowLeft: -0.04, ArrowRight: 0.04 }[event.key];
      if (way) steer(aim + way);
      else if (event.key === ' ' || event.key === 'ArrowDown') release();
      else return;
      event.preventDefault();
    };
    box.querySelectorAll('.ball, .ring, .points, .reveal, .bit').forEach(element => element.remove());
    BALLS.forEach(({ id }) => { new Image().src = `img/${id}.png`; }); // 큰 조아용이 처음 나올 때 비어 보이지 않게
    preload('star', 'candy');
    $('merge-end').hidden = true;
    showSpot('merge', rival ? `친구 점수는 ${rival.toLocaleString()}점! 같은 조아용 둘을 붙여 이겨 봐용.` : trip ? '같은 조아용 둘이 닿으면 커져용. 손님이 바라는 조아용을 만들어 줘용!' : '같은 조아용 둘이 닿으면 커져용. 빨간 줄을 넘으면 끝나용!');
    score();
    chain();
    showGuest();
    march();
    sky();
    hang();
    show('merge');
    requestAnimationFrame(frame);
  };

  // 판 위에 잠깐 떴다 사라지는 알림
  const shout = (banner, text) => {
    banner.textContent = text;
    banner.animate([{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, offset: 0.12 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 1800, fill: 'forwards' });
    beep(523, 0.16, 0.3);
    navigator.vibrate?.(40);
  };

  // 조아용 계단 오르기: 두 단추 모두 한 칸을 오른다. 하나는 가던 쪽으로, 하나는 방향을 바꿔서.
  let climbing; // 지금 하는 판
  const WIDE = 13.5; // 계단 한 칸의 가로, 세로 간격(cqw)
  const TALL = 12;
  // 발바닥이 계단에 닿게 세운 조아용. 키는 모두 21cqw
  const standing = ({ id, feet: [x, bottom, tall] }) => {
    const image = new Image();
    const scale = 21 / tall;
    image.src = `img/${id}.png`;
    image.alt = '';
    image.draggable = false;
    image.className = 'standing';
    image.style.cssText = `width: ${830 * scale}cqw; margin-left: ${-x * scale}cqw; margin-bottom: ${(bottom - 552) * scale}cqw`;
    return image;
  };
  const seasonAt = n => SEASONS.filter(({ from }) => n >= from).pop();
  const level = () => SEASONS.forEach(({ name }) => { $('scene').querySelector(`.${name}`).style.translate = ''; });
  let pictures;
  // 계단 그림을 한꺼번에 미리 받는다. 다 받기 전이나 못 받았을 때는 색 판으로 보여서 그대로 오를 수 있다
  const loadStairs = () => {
    pictures ??= ['gold', ...new Set(CLIMB.map(({ stair }) => stair))].map(kind => Object.assign(new Image(), { src: `stairs/${kind}.webp` }));
    Promise.all(pictures.map(picture => picture.decode())).then(() => $('world').classList.add('drawn'), () => { pictures = undefined; });
  };
  const showStairs = (rival, trip) => {
    const world = $('world');
    const game = climbing = {};
    const { climb } = load();
    const spots = CLIMB.filter(({ place }) => !trip || trip.leg.climb.includes(place)).map(spotOf);
    const goal = trip && spots.length * FLOOR; // 여행에서는 여기까지만 오른다
    const path = [0]; // 계단마다의 가로 자리
    const stairs = [];
    let n = 0;
    let way = 1;
    let run = 0;
    let power = POWER;
    let state = 'ready';
    let last;

    const build = () => {
      while (path.length < n + 16) {
        const i = path.length;
        if (turnsAt(i, run, Math.random())) {
          way = -way;
          run = 0;
        }
        run++;
        path.push(path[i - 1] + way);
        lay(i);
      }
      while (world.children.length > 27) world.firstChild.remove();
    };
    const lay = i => {
      const stair = document.createElement('div');
      stair.className = 'stair';
      const kind = i && i % FLOOR === 0 ? 'gold' : spots[Math.floor(i / FLOOR) % spots.length].stair;
      stair.style.backgroundImage = `url(stairs/${kind}.webp)`;
      stair.style.left = `${path[i] * WIDE}cqw`;
      stair.style.bottom = `${i * TALL}cqw`;
      if (i && i === rival) stair.textContent = '친구';
      else if (i && i === climb) stair.textContent = '최고';
      if (i && i % FLOOR === 0) stair.append(standing(spots[(i / FLOOR - 1) % spots.length]));
      stairs[i] = stair;
      world.append(stair);
      if (i < 12 || i % 6) return;
      const { floats } = seasonAt(i);
      const float = new Image();
      float.src = `stairs/${floats[i / 6 % floats.length]}.webp`;
      float.alt = '';
      float.className = 'float';
      float.style.left = `${path[i] * WIDE + (Math.random() < 0.5 ? -1 : 1) * (26 + Math.random() * 16)}cqw`; // 계단을 가리지 않게 양옆으로
      float.style.bottom = `${i * TALL}cqw`;
      world.append(float);
    };
    const look = (x, y) => {
      world.style.translate = `${-x * WIDE}cqw ${y * TALL}cqw`;
      const { name, from } = seasonAt(n);
      $('scene').querySelector(`.${name}`).style.translate = `0 ${Math.min(y - from, 40)}dvh`; // 오를수록 풍경이 아래로 멀어진다
    };
    const season = () => { document.body.className = seasonAt(n).name; };
    const count = () => {
      $('stairs-count').textContent = n;
      $('gauge').style.scale = `${power / POWER} 1`;
      $('gauge').classList.toggle('low', power < POWER * 0.35);
    };
    const step = side => {
      if (climbing !== game || state === 'over') return;
      if (state === 'ready') {
        state = 'run';
        $('stairs').classList.add('playing');
        $('banner').textContent = '';
        requestAnimationFrame(frame);
      }
      if (path[n + 1] !== path[n] + side) {
        power -= MISS;
        count();
        if (power <= 0) return finish(true);
        $('hero').animate([{ translate: '0 0' }, { translate: `${side * 6}cqw -2cqw` }, { translate: `${side * -2}cqw 0` }, { translate: '0 0' }], 220);
        $('bar').animate([{ translate: '0 0' }, { translate: '5px 0' }, { translate: '-5px 0' }, { translate: '0 0' }], 200);
        beep(170, 0.12, 0.12);
        return navigator.vibrate?.(35);
      }
      stairs[n].classList.add('gone'); // 지난 계단은 무너진다
      n++;
      power = Math.min(POWER, power + 1);
      build();
      look(path[n], n);
      count();
      $('hero').animate([{ translate: '0 0' }, { translate: '0 -5cqw' }, { translate: '0 0' }], 110);
      $('stairs-count').animate([{ scale: 1.2 }, { scale: 1 }], 120);
      if (n % FLOOR) {
        if (rival && n === rival + 1) return shout($('banner'), '친구를 이겼어용!');
        if (climb && n === climb + 1) return shout($('banner'), '새 기록이에용!');
        beep((side < 0 ? 294 : 262) * 2 ** ([0, 2, 4, 7, 9][n % 5] / 12), 0.08, 0.07);
        navigator.vibrate?.(6);
        return;
      }
      // 기다리던 조아용이 이어서 오른다
      $('hero').querySelector('.standing').replaceWith(stairs[n].querySelector('.standing'));
      shout($('banner'), `${spots[(n / FLOOR - 1) % spots.length].place} 도착!`);
      burst($('field'), '50%', '60%', ['var(--horn)', '#fff', '#ff7fae', '#3fb4e5']);
      season();
      if (n !== goal) return;
      state = 'over';
      trip.win();
    };
    const frame = time => {
      if (climbing !== game || state !== 'run' || $('stairs').hidden) return;
      power -= paceOf(n) * Math.min((time - (last ?? time)) / 1000, 0.05); // 다른 창을 보고 와도 힘이 한꺼번에 빠지지 않게
      last = time;
      count();
      if (power <= 0) return finish(false);
      requestAnimationFrame(frame);
    };
    const finish = fell => {
      state = 'over';
      const saving = load();
      if (n > climb) save({ ...saving, climb: n });
      if (fell) $('hero').animate([{ translate: '0 0' }, { translate: '0 -6cqw', offset: 0.2 }, { translate: '0 130cqw' }], { duration: 700, easing: 'ease-in', fill: 'forwards' });
      beep(150, 0.16, 0.35);
      navigator.vibrate?.(90);
      const floor = Math.floor(n / FLOOR);
      const ahead = spots[floor % spots.length];
      $('stairs-name').textContent = fell ? '앗, 헛디뎠어용!' : '힘이 다 빠졌어용!';
      $('stairs-total').textContent = `${n}계단`;
      const more = !rival ? `${ahead.place}까지 ${FLOOR - n % FLOOR}계단!` : n > rival ? '친구를 이겼어용!' : `친구를 이기려면 ${rival - n + 1}계단 더!`;
      showSpot('stairs', `${n > climb ? '새 기록이에용! ' : ''}${more}`, floor ? spots[(floor - 1) % spots.length] : undefined);
      if (trip) trip.lose($('share-stairs'));
      else challenge($('share-stairs'), 'stairs', n, `조아용 계단 오르기 ${n}계단!`);
      // 빠르게 누르던 손가락이 단추를 잘못 누르지 않게 조금 뒤에 연다
      setTimeout(() => {
        if (climbing !== game || $('stairs').hidden) return;
        $('stairs').classList.remove('playing');
        level(); // 아래 글씨가 풍경과 겹치지 않게
        $('stairs-end').hidden = false;
        $('again-stairs').focus({ preventScroll: true });
      }, 800);
    };

    for (const [id, side] of [['left', -1], ['right', 1]]) {
      $(id).onpointerdown = () => step(side); // 손을 뗄 때까지 기다리지 않아야 빠르게 누를 수 있다
      $(id).onclick = event => {
        audio?.resume(); // 아이폰은 눌렀다 뗀 다음에야 소리를 허락한다
        if (!event.detail) step(side); // 자판으로 누를 때
      };
    }
    $('stairs').onkeydown = event => {
      const side = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!side || event.repeat) return;
      event.preventDefault();
      step(side);
    };
    $('stairs').classList.remove('playing');
    $('stairs-end').hidden = true;
    $('stairs-best').textContent = trip ? `목표 ${goal}` : rival ? `친구 ${rival}` : `최고 ${climb}`;
    $('hero').querySelector('.standing')?.remove();
    $('hero').prepend(standing(CLIMB.find(({ id }) => id === trip?.mate) ?? STARTER));
    $('hero').getAnimations().concat($('banner').getAnimations()).forEach(animation => animation.cancel());
    $('banner').textContent = rival ? `친구가 ${rival}계단을 올랐어용.\n이길 수 있어용?` : trip ? `${goal}계단만 오르면 ${trip.leg.place}!\n다음 계단이 있는 쪽을 눌러용.` : '다음 계단이 있는 쪽을 눌러용.\n헛디디면 힘이 줄어들어용!';
    world.replaceChildren();
    lay(0);
    build();
    look(0, 0);
    count();
    loadStairs();
    $('scene').classList.add('climb'); // 계단 오르기를 열 때만 풍경 그림을 받는다
    level();
    season();
    show('stairs');
  };

  // 들길 건너기. 들판은 canvas 에 그린다.
  let crossing; // 지금 하는 판
  let sights; // 들판에 그릴 그림들
  const INK = '#17382e';
  const LANES = { grass: '#bfe096', roll: '#e3c48e', water: '#8fd0e6', sled: '#f3f8fd' };
  const TUBES = ['#ff8a9a', '#ffd95a', '#7cc8f0', '#9bdc8a', '#c9a6ee'];
  const FAR = 999; // 가로로 넓은 화면에서 들판 양옆까지 칠하는 길이
  const shape = (pen, fill, draw, line = 3) => {
    pen.beginPath();
    draw();
    pen.fillStyle = fill;
    pen.fill();
    if (!line) return;
    pen.strokeStyle = INK;
    pen.lineWidth = line;
    pen.stroke();
  };
  // 그림을 아직 못 받았으면 색 판으로 보여서 그대로 놀 수 있다
  const paintSight = (pen, name, x, y, wide, tall) => {
    if (sights[name].naturalWidth) return pen.drawImage(sights[name], x, y, wide, tall);
    pen.fillStyle = '#b9824f';
    pen.fillRect(x, y, wide, tall);
  };
  // 발바닥이 (x, y)에 닿게 세운 조아용
  const paintFriend = (pen, { id, feet }, x, y, tall) => {
    const scale = tall / feet[2];
    if (sights[id].naturalWidth) pen.drawImage(sights[id], x - feet[0] * scale, y - feet[1] * scale, 830 * scale, 552 * scale);
  };
  const paintTree = (pen, x, y) => { // 굴러오는 수박과 헷갈리지 않게 뾰족하다
    shape(pen, '#a5744b', () => pen.rect(x - 4, y + 4, 8, 16), 2.5);
    for (const low of [8, -6]) {
      const half = 18 + low / 4;
      shape(pen, '#3f8f63', () => { pen.moveTo(x, y + low - 22); pen.lineTo(x + half, y + low); pen.lineTo(x - half, y + low); pen.closePath(); }, 2.5);
    }
  };
  const paintBall = (pen, x, y, look) => { // 구르는 수박과 호박
    const melon = look < 3;
    pen.save();
    pen.translate(x, y);
    pen.rotate(x / 24);
    shape(pen, melon ? '#57b061' : '#f6a13a', () => pen.arc(0, 0, 23, 0, 7));
    pen.strokeStyle = melon ? '#2b7a42' : '#cf7420';
    pen.lineWidth = melon ? 4 : 3;
    for (const bend of [-26, 0, 26]) {
      pen.beginPath();
      pen.moveTo(0, -20);
      pen.quadraticCurveTo(bend, 0, 0, 20);
      pen.stroke();
    }
    if (!melon) shape(pen, '#5d8f45', () => pen.roundRect(-4, -30, 8, 11, 3), 2.5);
    pen.restore();
  };
  const paintCloud = (pen, y, time) => {
    for (const [color, low] of [['#5c6680', 0], ['#7c87a3', 13]]) {
      for (let x = -FAR; x < FAR + FIELD; x += 44) shape(pen, color, () => pen.arc(x + (calm ? 0 : Math.sin(time * 1.6 + x) * 5), y + low + 12, 30, 0, 7), 0);
      pen.fillRect(-FAR, y + low + 14, FAR * 3, 99);
    }
  };
  const paintLane = (pen, lane, row, y, time) => {
    pen.fillStyle = lane.kind === 'grass' && row % 2 ? '#b5d98a' : LANES[lane.kind];
    pen.fillRect(-FAR, y, FAR * 3, ROW + 1);
    if (lane.kind === 'roll') {
      pen.fillStyle = '#d3b078';
      for (let x = -30; x < FIELD + 30; x += 46) pen.fillRect(x + row * 17 % 46, y + 12 + mod(x, 3) * 9, 15, 3);
    }
    if (lane.kind === 'water') {
      pen.strokeStyle = '#d6f1f9';
      pen.lineWidth = 2.5;
      for (let n = 0; n < 5; n++) {
        pen.beginPath();
        pen.arc(mod(n * 90 + row * 31 + time * lane.speed * 0.6, 450) - 40, y + 36, 9, 0.6, 2.5);
        pen.stroke();
      }
    }
    if (lane.kind === 'sled') {
      pen.fillStyle = '#c9d9ea';
      for (const low of [15, 35]) pen.fillRect(-FAR, y + low, FAR * 3, 3);
    }
  };
  const showCross = (rival, trip) => { // 여행에서는 첫 명소까지만 간다
    const canvas = $('meadow');
    const pen = canvas.getContext('2d');
    const { walked } = load();
    const spots = CLIMB.filter(({ place }) => !trip || place === trip.leg.place).map(spotOf);
    const spotAt = gate => spots[(gate - 1) % spots.length]; // 1번째 명소부터
    const game = crossing = newWalk();
    const alive = () => crossing === game && !$('cross').hidden;
    let who = CLIMB.find(({ id }) => id === trip?.mate) ?? STARTER;
    let target = rival || walked; // 넘으면 한 번 알려 줄 걸음 수
    let over = false;
    let size = {};
    let clock = 0; // 지금(초)
    let landed = 0; // 마지막으로 내려선 때
    let rush = 0; // 쉬지 않고 이어서 뛴 횟수
    let cheer = -9; // 명소에 닿아 기뻐하기 시작한 때
    let flip = -9; // 공중제비를 돌기 시작한 때
    let steps = 0; // 뛸 때마다 자세를 바꾸려고 센다
    let lost; // 진 까닭(why)과 때(at), 튕겨 나갈 쪽(way)
    let bits = []; // 발밑 먼지와 물방울처럼 잠깐 날리는 것들
    let last;
    let hold; // 손가락이 처음 닿은 자리

    sights ??= Object.fromEntries([['log', 'stairs/log.webp'], ['hay', 'stairs/hay.webp'], ['coin', 'bg/coin.webp'], ...[STARTER, ...CLIMB, ...Object.values(POSES)].map(({ id }) => [id, `img/${id}.png`])]
      .map(([name, src]) => [name, Object.assign(new Image(), { src })]));
    $('cross').classList.remove('playing');
    $('cross-end').hidden = true;
    $('hand').hidden = false;
    setSky(1);
    show('cross');

    const fit = () => { // 도중에 화면을 돌려도 맞게
      const { clientWidth: wide, clientHeight: high } = canvas;
      if (size.wide === wide && size.high === high) return;
      const sharp = Math.min(devicePixelRatio, 2);
      const scale = Math.min(wide / FIELD, high / 470);
      size = { wide, high, tall: high / scale, scale: scale * sharp, left: (wide - FIELD * scale) / 2 * sharp };
      canvas.width = wide * sharp;
      canvas.height = high * sharp;
    };
    const topOf = row => size.tall - (row - game.cam + 0.9) * ROW; // 줄의 윗변
    const count = () => {
      $('cross-count').textContent = `${game.top}걸음 · 엽전 ${game.coins}개`;
      $('cross-best').textContent = trip ? `목표 ${GATE}걸음` : !rival ? `최고 ${Math.max(walked, game.top)}걸음` : game.top > rival ? '친구를 이겼어용!' : `친구 ${rival}걸음`;
    };
    const groundOf = row => topOf(row) + ROW - 8; // 그 줄에 선 발바닥의 높이
    // 조아용 둘레에 흩뿌린다. up 은 발바닥에서 얼마나 위인지, rise 는 위로 솟는 빠르기
    const scatter = (count, colors, { up = 0, wide = 70, rise = 70, fall = 260, life = 0.5, size = 4.5, ...more } = {}) => {
      if (calm) return;
      for (let n = 0; n < count; n++) {
        bits.push({ x: game.x + (Math.random() - 0.5) * 20, row: game.row, up, fast: (Math.random() - 0.5) * 2 * wide, rise: rise * (0.5 + Math.random()), fall, life, born: clock, size, color: colors[n % colors.length], ...more });
      }
    };
    const ring = () => scatter(1, ['#fff'], { wide: 0, rise: 0, fall: 0, life: 0.6, ring: true });
    const DUST = { grass: ['#6fa84a', '#fff6c9'], roll: ['#b88d4c', '#fff0d0'], sled: ['#b9cde4', '#dbe8f5'], water: ['#fff', '#bfe9f6'] };
    const land = () => {
      const { kind } = laneAt(game, game.row);
      rush = clock - landed < 0.32 ? rush + 1 : 0;
      landed = clock;
      scatter(8, DUST[kind], { wide: 95, rise: 95, size: 5.5 });
      if (rush && rush % 5 === 0) flip = clock; // 신나게 이어 가면 공중제비
      if (kind === 'water') ring();
      if (rush > 2) scatter(3, ['#fff'], { wide: 0, rise: 0, fall: 0, life: 0.3, streak: true }); // 이어서 빨리 가면 바람을 가른다
    };
    const paintBits = () => {
      bits = bits.filter(({ born, life }) => clock - born < life);
      for (const { x, row, up, fast, rise, fall, life, born, size: dot, color, ring: wave, streak, text } of bits) {
        const age = clock - born;
        const at = x + fast * age;
        const y = groundOf(row) - up - rise * age + fall * age * age / 2;
        pen.globalAlpha = 1 - age / life;
        pen.fillStyle = pen.strokeStyle = color;
        pen.lineWidth = 3;
        if (text) {
          pen.font = '22px Jua, sans-serif';
          pen.lineWidth = 5;
          pen.strokeStyle = '#fff';
          pen.strokeText(text, at, y);
          pen.fillText(text, at, y);
        } else if (wave) {
          pen.beginPath();
          pen.ellipse(x, y, 14 + age * 50, 5 + age * 18, 0, 0, 7);
          pen.stroke();
        } else if (streak) pen.fillRect(x - 1.5, y + 6, 3, 26);
        else shape(pen, color, () => pen.arc(at, y, dot, 0, 7), 0);
      }
      pen.globalAlpha = 1;
    };
    // 무서운 까닭: 눈썰매가 오면 '!', 구르는 것이나 먹구름이 바짝 오면 '~'
    const fearOf = lane => {
      if (!game.going || over) return;
      if (lane.kind === 'sled' && warnAt(lane, game.time)) return '!';
      const close = lane.kind === 'roll' && itemsAt(lane, game.time).some(({ left, right }) => lane.speed > 0 ? right < game.x && game.x - right < 50 : left > game.x && left - game.x < 50);
      if (close || game.row - game.cam < 0.9) return '~';
    };
    const LEAPS = [POSES.laugh, POSES.walk, POSES.jump];
    const poseOf = (lane, part, gone) => { // 움직임을 줄인 폰에서도 길에 맞는 자세는 갈아입는다
      if (lost) return lost.why === 'water' && gone > 0.45 ? POSES.tube : lost.way ? POSES.laugh : POSES.shy;
      if (clock - cheer < 1.2) return who;
      if (clock - flip < 0.45) return POSES.laugh;
      if (lane.kind === 'water') return POSES.surf;
      if (lane.kind === 'sled') return POSES.skate;
      if (!calm && (part < 1 || clock - landed < 0.3)) return LEAPS[steps % LEAPS.length];
      return fearOf(lane) ? POSES.shy : who;
    };
    const paintMe = () => {
      const lane = laneAt(game, game.row);
      const part = Math.min(game.hop, 1);
      let x = game.from.x + (game.x - game.from.x) * part;
      const y = groundOf(game.from.row + (game.row - game.from.row) * part);
      const gone = lost ? clock - lost.at : 0;
      let up = Math.sin(Math.PI * part) * (calm ? 24 : 34);
      let grow = 1; // 뛰어오르면 가까이 온 듯 조금 커진다
      let turn = 0;
      let high = 0; // 도는 가운데의 높이. 0이면 발바닥
      if (!calm) {
        const side = Math.sign(game.x - game.from.x) * (Math.abs(game.x - game.from.x) > 20);
        turn = Math.sin(Math.PI * part) * (side ? side * 0.4 : steps % 2 ? 0.26 : -0.26); // 가는 쪽으로 기울고, 앞으로 갈 때는 좌우로 번갈아 기운다
        grow += Math.sin(Math.PI * part) * 0.16;
        const rest = clock - landed;
        const spin = (clock - flip) / 0.45;
        if (spin < 1 && !lost) {
          turn += spin * spin * (3 - 2 * spin) * Math.PI * 2;
          up += Math.sin(Math.PI * spin) * 22;
          high = 31;
        }
        if (part === 1 && !lost) {
          if (rest < 0.2) up += Math.sin(rest / 0.2 * Math.PI) * 9; // 내려서면 한 번 통 튄다
          else if (lane.kind === 'water') turn += Math.sin(clock * 6) * 0.17; // 통나무 위에서 파도타기
          else if (rest > 0.6) { // 기다릴 때는 까딱까딱
            turn += Math.sin(clock * 5) * 0.15;
            up += Math.abs(Math.sin(clock * 5)) * 9;
          }
          if (fearOf(lane)) x += Math.sin(clock * 70) * 2;
        }
        const joy = clock - cheer;
        if (joy < 0.35) { // 기다리던 조아용이 뛰어와 자리를 잇는다
          x += (centerOf(5) - game.x) * (1 - joy / 0.35);
          up += Math.sin(joy / 0.35 * Math.PI) * 30;
        } else if (joy < 1.2) {
          up += Math.abs(Math.sin((joy - 0.35) * 7.4)) * 18;
          turn += Math.sin((joy - 0.35) * 14.8) * 0.14;
        }
        if (lost?.way) { // 빙글빙글 튕겨 나간다
          x += lost.way * gone * 190;
          up += 260 * gone - 330 * gone * gone;
          turn += lost.way * gone * 11;
          high = 31;
        }
      }
      if (lost?.why === 'water' && calm && gone < 0.45) return;
      if (!lost || lost.why === 'cloud') shape(pen, 'rgb(23 56 46 / .2)', () => pen.ellipse(x, y, Math.max(17 - up / 5, 7), Math.max(6 - up / 14, 3), 0, 0, 7), 0);
      pen.save();
      if (lost?.why === 'water') { // 물에 잠긴 데는 안 보인다
        pen.beginPath();
        pen.rect(-FAR, 0, FAR * 3, y);
        pen.clip();
        up = calm ? 0 : gone > 0.45 ? Math.min((gone - 0.45) * 330 - 62, Math.sin(clock * 6) * 3) : -gone * 150; // 잠겼다가 튜브를 타고 쑥 떠오른다
        if (gone > 0.45 && !calm) turn = Math.sin(clock * 5) * 0.12;
      }
      pen.translate(x, y - up - high);
      pen.rotate(turn);
      const pose = poseOf(lane, part, gone);
      paintFriend(pen, sights[pose.id].naturalWidth ? pose : who, 0, high, 62 * grow); // 아직 못 받은 자세는 건너뛴다
      pen.restore();
      if (fearOf(lane) !== '!') return;
      shape(pen, '#fffdf4', () => pen.arc(x + 24, y - up - 66, 12, 0, 7), 2.5);
      pen.fillStyle = '#e0483e';
      pen.font = '19px Jua, sans-serif';
      pen.fillText('!', x + 24, y - up - 65);
    };
    const paint = () => {
      const { time } = game;
      const first = Math.max(0, Math.floor(game.cam) - 2);
      const end = Math.ceil(game.cam + size.tall / ROW) + 1;
      pen.setTransform(size.scale, 0, 0, size.scale, size.left, 0);
      pen.lineJoin = 'round';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillStyle = LANES.grass; // 출발점 아래
      pen.fillRect(-FAR, 0, FAR * 3, size.tall);
      for (let row = end; row >= first; row--) paintLane(pen, laneAt(game, row), row, topOf(row), time);
      for (let row = end; row >= first; row--) {
        const lane = laneAt(game, row);
        const y = topOf(row);
        const middle = y + ROW / 2;
        if (lane.gate) {
          const spot = spotAt(lane.gate);
          const bob = calm ? 0 : Math.abs(Math.sin(clock * 5)) * 5;
          if (row > game.top) paintFriend(pen, spot, centerOf(5), y + ROW - 6 - bob, 66); // 여기서 폴짝거리며 기다리다 이어서 걷는다
          else if (lane.rest) paintFriend(pen, lane.rest, centerOf(5), y + ROW - 6, 62); // 다 걸은 조아용은 여기서 쉰다
          pen.font = '19px Jua, sans-serif';
          const wide = pen.measureText(spot.place).width + 24;
          const x = Math.max(centerOf(1.4), wide / 2 + 6);
          shape(pen, '#ffd95a', () => pen.roundRect(x - wide / 2, y + 5, wide, 34, 10));
          pen.fillStyle = INK;
          pen.fillText(spot.place, x, y + 23);
        }
        for (const col of lane.blocks ?? []) paintTree(pen, centerOf(col), middle);
        if (lane.coin !== undefined) paintSight(pen, 'coin', centerOf(lane.coin) - 13, middle - 13, 26, 26);
        for (const { left, right, look } of itemsAt(lane, time)) {
          if (lane.kind === 'water') paintSight(pen, 'log', left, y + 9, right - left, 33);
          else if (lane.kind === 'sled') TUBES.forEach((color, n) => { // 줄줄이 내려오는 눈썰매 튜브
            shape(pen, color, () => pen.arc(left + 30 + n * 60, middle, 26, 0, 7));
            shape(pen, '#fffdf4', () => pen.arc(left + 30 + n * 60, middle, 10, 0, 7));
          });
          else if (right - left > 60) paintSight(pen, 'hay', left, y + 7, right - left, 36);
          else paintBall(pen, (left + right) / 2, middle, look);
        }
        if (lane.kind === 'sled' && warnAt(lane, time) && (calm || Math.floor(time * 6) % 2)) { // 눈썰매가 올 쪽
          const x = lane.way > 0 ? 24 : FIELD - 24;
          shape(pen, '#e0483e', () => { pen.moveTo(x, middle - 19); pen.lineTo(x + 20, middle + 16); pen.lineTo(x - 20, middle + 16); pen.closePath(); });
          pen.fillStyle = '#fff';
          pen.font = '23px Jua, sans-serif';
          pen.fillText('!', x, middle + 5);
        }
        if (row === game.row) paintMe();
      }
      paintBits();
      paintCloud(pen, size.tall - ROW / 2 - (lost?.why === 'cloud' ? Math.min((clock - lost.at) * 4, 1) * 75 : 0), time); // 잡히면 먹구름이 덮친다
      const pop = lost?.why === 'cloud' ? Math.min((clock - lost.at - 0.3) * (calm ? 99 : 5), 1) : 0;
      if (pop > 0) paintFriend(pen, POSES.rain, game.x, size.tall - 84 - (calm ? 0 : Math.abs(Math.sin(clock * 5)) * 6), 74 * pop); // 우산을 쓰고 구름 위로 퐁 올라온다
    };
    const puff = () => burst($('track'), `${(size.left + game.x * size.scale) / canvas.width * 100}%`, `${(topOf(game.row) + ROW / 2) / size.tall * 100}%`, ['var(--horn)', '#fff', '#ff7fae', '#3fb4e5']);
    const WHY = { roll: '쿵! 부딪혔어용!', sled: '슝! 눈썰매였어용!', water: '풍덩! 개울에 빠졌어용!', cloud: '먹구름에 잡혔어용!' };
    const finish = why => {
      const { top, coins } = game;
      const gate = Math.floor(top / GATE);
      over = true;
      const lane = laneAt(game, game.row);
      lost = { why, at: clock, way: why === 'roll' ? Math.sign(lane.speed) : why === 'sled' ? lane.way : 0 };
      if (why === 'water') {
        ring();
        scatter(16, DUST.water, { wide: 90, rise: 190, fall: 520, life: 0.7, size: 5 });
      } else scatter(10, ['#ffd95a', '#fff'], { up: 34, wide: 130, rise: 120, life: 0.6, size: 5 });
      if (!trip && top > walked) save({ ...load(), walked: top });
      puff();
      if (!calm) $('track').animate([{ translate: '0 0' }, { translate: '8px 0' }, { translate: '-8px 0' }, { translate: '4px 0' }, { translate: '0 0' }], 300);
      beep(150, 0.16, 0.35);
      navigator.vibrate?.(90);
      const more = !rival ? `${spotAt(gate + 1).place}까지 ${GATE - top % GATE}걸음!` : top > rival ? '친구를 이겼어용!' : `친구를 이기려면 ${rival - top + 1}걸음 더!`;
      $('cross-why').textContent = WHY[why];
      $('cross-total').textContent = `${top}걸음`;
      showSpot('cross', `${!trip && top > walked ? '새 기록이에용!\n' : ''}${coins ? `엽전 ${coins}개를 주웠어용.\n` : ''}${more}`, gate ? spotAt(gate) : undefined);
      if (trip) trip.lose($('share-cross'));
      else challenge($('share-cross'), 'cross', top, `조아용 들길 건너기 ${top}걸음!`);
      setTimeout(() => { // 빠르게 누르던 손가락이 단추를 잘못 누르지 않게 조금 뒤에 연다
        if (!alive()) return;
        $('cross').classList.remove('playing');
        $('cross-end').hidden = false;
        $('again-cross').focus({ preventScroll: true });
      }, lost.way ? 800 : 1300); // 튜브나 우산이 보일 틈까지
    };
    const meet = news => {
      count();
      if (WHY[news]) return finish(news);
      if (news === 'coin') {
        beep(880, 0.12, 0.14);
        flip = clock;
        scatter(12, ['#ffd95a', '#fff3c4'], { up: 30, wide: 120, rise: 140, size: 5.5 });
        scatter(1, [INK], { up: 74, wide: 0, rise: 40, fall: 0, life: 0.7, text: '+1' });
      }
      if (news === 'gate') {
        const spot = spotAt(game.top / GATE);
        shout($('cross-banner'), `${spot.place} 도착!`);
        puff();
        if (trip) {
          cheer = clock - 0.35;
          laneAt(game, game.row).rest = spot; // 기다리던 조아용과 함께 기뻐한다
          over = true;
          return trip.win();
        }
        laneAt(game, game.row).rest = who;
        who = spot;
        cheer = clock;
      }
      if (trip || !target || game.top <= target) return;
      target = 0;
      shout($('cross-banner'), rival ? '친구를 이겼어용!' : '새 기록이에용!');
    };
    const frame = time => {
      if (!alive()) return;
      clock = time / 1000;
      // 다른 창을 보고 와도 한꺼번에 흐르지 않게 하고, 느린 화면에서는 잘게 나눠 센다
      for (let left = Math.min((time - (last ?? time)) / 1000, 0.1); left > 0 && !over; left -= 1 / 60) {
        const { hop } = game;
        const news = stride(game, Math.min(left, 1 / 60));
        if (hop < 1 && (game.hop >= 1 || game.hop < hop)) land();
        if (news) meet(news);
      }
      last = time;
      if (!calm && !game.going && clock - flip > 2.6) flip = clock; // 시작하기를 기다리며 재주를 부린다
      if (!calm && fearOf(laneAt(game, game.row)) && Math.random() < 0.12) scatter(1, ['#6fc3ee'], { up: 56, wide: 60, rise: 50, size: 3 }); // 식은땀
      fit();
      paint();
      if (!over || $('cross-end').hidden) requestAnimationFrame(frame); // 진 뒤에도 튕겨 나가는 모습까지
    };
    const move = (side, ahead) => {
      if (over || !alive()) return;
      if (!game.going) {
        $('cross').classList.add('playing');
        $('hand').hidden = true;
        $('cross-banner').textContent = '';
      }
      if (!hopTo(game, side, ahead)) return;
      steps++;
      beep(392, 0.07, 0.06);
      navigator.vibrate?.(6);
    };

    canvas.onpointerdown = event => {
      if (!event.isPrimary) return;
      canvas.setPointerCapture(event.pointerId);
      hold = { x: event.clientX, y: event.clientY };
    };
    canvas.onpointermove = event => { // 손을 떼기 전에 민 쪽으로 바로 간다
      if (!hold || !event.isPrimary) return;
      const [x, y] = [event.clientX - hold.x, event.clientY - hold.y];
      if (Math.max(Math.abs(x), Math.abs(y)) < 20) return;
      hold = undefined;
      if (Math.abs(x) > Math.abs(y)) move(Math.sign(x), 0);
      else move(0, y < 0 ? 1 : -1);
    };
    canvas.onpointerup = event => {
      audio?.resume(); // 아이폰은 눌렀다 뗀 다음에야 소리를 허락한다
      if (!hold || !event.isPrimary) return;
      hold = undefined;
      move(0, 1);
    };
    canvas.onpointercancel = () => { hold = undefined; };
    $('cross').onkeydown = event => {
      const way = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
      if (!way || over) return;
      event.preventDefault();
      if (!event.repeat) move(...way);
    };

    $('cross-banner').getAnimations().forEach(animation => animation.cancel());
    $('cross-banner').textContent = `${rival ? `친구는 ${rival}걸음을 갔어용!\n` : trip ? `${GATE}걸음만 가면 ${trip.leg.place}!\n` : ''}톡 누르면 앞으로, 옆으로 밀면 옆으로.\n굴러오는 것을 피하고 통나무를 밟아용.\n머뭇거리면 먹구름이 쫓아와용!`;
    count();
    requestAnimationFrame(frame);
  };

  const showSound = () => {
    const { quiet } = load();
    document.querySelectorAll('.sound').forEach(button => {
      button.textContent = quiet ? '🔇' : '🔊';
      button.ariaLabel = quiet ? '소리 켜기' : '소리 끄기';
    });
  };

  // 용인 한 바퀴. 한 걸음마다 저장해서, 나갔다 와도 그 자리에서 이어진다.
  const goBack = at => {
    const state = load();
    save({ ...state, trip: at ? { ...state.trip, at } : undefined });
  };
  // 도장은 지도의 빈 자리에 찍히고, 길동무는 마지막 도장 옆에 서 있다
  const drawMap = (box, stamps, mate) => {
    const spot = ([left, top]) => ({ left: `${left}%`, top: `${top}%` });
    box.ariaLabel = `용인 지도, 도장 ${TRIP.length}개 중 ${stamps}개`;
    box.replaceChildren(...TRIP.map(({ name, stamp, road }, i) => {
      const item = document.createElement('li');
      item.textContent = name;
      item.style.setProperty('--stamp', `url(bg/${stamp}.webp)`);
      Object.assign(item.style, spot(road.at(-1)));
      item.className = i < stamps ? 'done' : i === stamps ? 'next' : '';
      return item;
    }));
    if (!mate) return;
    const walker = Object.assign(new Image(), { src: `img/${mate}.png`, alt: '', className: 'walker' });
    const { road } = TRIP[stamps - 1];
    Object.assign(walker.style, spot(road.at(-1)));
    box.append(walker);
    return () => !calm && walker.animate(road.map(spot), 1200);
  };
  const showTrip = () => {
    const { trip } = load();
    const { at, answers, marks, mate } = trip;
    if (!STEPS[at]) return location.replace(`#${pick(answers).id}`);
    const { i, ask: question, game } = STEPS[at];
    const leg = LEGS[i];
    // 다음 걸음으로. 두 번 불려도 한 걸음만 가고, 게임을 마쳤으면 친구가 도감에 들어간다
    const pass = change => {
      const state = load();
      if (state.trip.at !== at) return;
      const friend = game && (change?.mate ?? leg.friend);
      if (friend && !state.album.includes(friend)) state.album.push(friend);
      save({ ...state, trip: { ...state.trip, ...change, at: at + 1, tries: 0 } });
    };
    if (question !== undefined) {
      setSky(leg.sky);
      $('ask').classList.remove('quiz');
      back('이전으로', '#trip', event => {
        event.preventDefault();
        goBack(at - 1);
        showTrip();
      });
      const count = STEPS.slice(0, at + 1).filter(({ ask }) => ask !== undefined).length;
      return ask(`나를 알아보는 질문 ${count} / ${QUESTIONS.length}`, QUESTIONS[question].text, QUESTIONS[question].choices, value => {
        answers[question] = value;
        pass({ answers });
        showTrip();
      });
    }
    if (game === 'quiz') { // 지나온 곳을 다시 맞힌다
      const past = TRIP.slice(0, i).filter(({ place }) => place);
      const now = questionOf(PLACES.find(({ name }) => name === past[marks.length].place), at + marks.length);
      back('처음으로', '#');
      askPlace(`지나온 곳 맞히기 ${marks.length + 1} / ${past.length}`, now, marks, right => {
        const state = load();
        if (state.trip.at !== at || state.trip.marks.length !== marks.length) return showTrip;
        const all = [...marks, right];
        if (all.length === past.length) pass({ marks: all });
        else save({ ...state, trip: { ...state.trip, marks: all } });
        return right ? showTrip : () => {
          showFound(now.place, right);
          $('next').textContent = '계속 가용';
          $('found-out').textContent = '처음으로';
          $('found-out').href = '#';
        };
      }, past.length);
      return setSky(leg.sky);
    }
    if (game) {
      const win = change => {
        pass(change);
        stamping = setTimeout(showTrip, 1400);
      };
      const lose = button => { // 두 번 못 깨면 그냥 지나갈 수 있다
        const state = load();
        const tries = state.trip.tries + 1;
        save({ ...state, trip: { ...state.trip, tries } });
        button.hidden = tries < 2;
        button.textContent = '이번엔 그냥 지나가용';
        button.onclick = () => {
          pass();
          showTrip();
        };
      };
      return { card: showCard, cross: way => showCross(0, way), match: showMatch, stairs: way => showStairs(0, way), merge: way => showMerge(0, way) }[game]({ leg, mate, win, lose });
    }
    // 첫 지도이거나 한 곳에 도착한 화면
    const { place, title, link, photo, by, from, fact, sky } = leg ?? { ...TRIP[0], fact: '게임 한 판에 한 곳씩, 5분이면 돼용. 중간에 나가도 이어서 할 수 있어용.' };
    const spot = PLACES.find(({ name }) => name === place);
    const friend = leg && friendOf(leg.friend ?? mate);
    const next = LEGS[i + 1];
    setSky(sky);
    $('trip-who').textContent = !leg ? '나는 어떤 조아용?' : leg.game === 'quiz' ? `${marks.length}문제 중 ${marks.filter(Boolean).length}개 맞혔어용` : `${i + 1}번째 도장을 받았어용`;
    $('trip-name').textContent = !leg ? '용인 한 바퀴' : leg.friend ? `${friend.name}을 만났어용` : `${friend.name}이 같이 가용`;
    const walk = drawMap($('trip-map'), i + 1, mate);
    $('trip-map').children[i]?.classList.add('new');
    $('trip-shot').hidden = !leg;
    $('trip-shot').style.backgroundImage = `url("${photo}")`;
    $('trip-by').hidden = !leg;
    $('trip-by').textContent = `사진: ${by}`;
    $('trip-by').href = from;
    if (leg) $('trip-friend').src = `img/${friend.id}.png`;
    $('trip-place').hidden = !leg;
    $('trip-place').textContent = title ?? place;
    $('trip-place').href = link ?? spot.link;
    $('trip-fact').textContent = [spot?.hint, fact].filter(Boolean).join(' ');
    $('trip-story').textContent = next.story;
    $('trip-next').textContent = next.go;
    $('trip-next').onclick = () => {
      pass();
      showTrip();
    };
    $('trip-again').hidden = !leg;
    show('trip');
    walk?.();
    if (leg) beep(523, 0.16, 0.35);
  };

  const showResult = result => {
    const { trip } = load();
    const mine = !STEPS[trip.at] && pick(trip.answers) === result;
    setSky(1);
    $('who').textContent = mine ? '나는' : '이 조아용은';
    $('name').textContent = result.name;
    $('say').textContent = result.say;
    $('picture').src = `img/${result.id}.png`;
    $('picture').alt = result.name;
    $('about').textContent = result.about;
    $('place').textContent = result.place;
    $('place').href = result.link;
    $('result-trip').hidden = !mine;
    if (mine) drawMap($('result-map'), TRIP.length, trip.mate);
    $('retry').textContent = mine ? '한 바퀴 더 돌아용' : '나도 해 볼래용';
    $('share').textContent = '결과 자랑하기';
    $('share').onclick = () => share($('share'),
      mine ? `용인을 한 바퀴 돌고 도장 ${TRIP.length}개를 다 모았어용!\n나는 ${result.name}! 너는 어떤 조아용이에용?\n` : `${result.name}을 만나 봐용!`);
    show('result');
  };

  const route = () => {
    clearTimeout(stamping); // 도장이 찍히는 사이 다른 화면으로 갔으면 끌고 오지 않게
    const hash = location.hash.slice(1);
    const result = RESULTS.find(({ id }) => id === hash);
    if (result) return showResult(result);
    if (hash === 'trip') return showTrip();
    if (hash === 'quiz') return showQuiz();
    if (hash === 'more') return showMore();
    if (hash === 'album') return showAlbum();
    if (hash === 'match') return showMatch();
    if (hash === 'card') return showCard();
    const [, game, rival] = /^(merge|stairs|cross)(?:-(\d{1,6}))?$/.exec(hash) || [];
    if (game) return { merge: showMerge, stairs: showStairs, cross: showCross }[game](Number(rival) || 0);
    const { at } = load().trip;
    $('go').textContent = at && STEPS[at] ? `이어서 여행해용 (도장 ${STEPS.slice(0, at).filter(({ game }) => game).length}개)` : '시작해용';
    setSky(1);
    show('start');
  };

  $('news').append(...NEWS.map(({ text, link }) => {
    const item = document.createElement('li');
    const anchor = document.createElement('a');
    anchor.href = link;
    anchor.target = '_blank';
    anchor.textContent = text;
    item.append(anchor);
    return item;
  }));
  $('next').onclick = route;
  $('go').parentElement.onclick = $('retry').onclick = () => { if (!STEPS[load().trip.at]) goBack(0); }; // 다 돌았으면 처음부터
  $('trip-again').onclick = () => {
    if (!confirm('모은 도장을 지우고 처음부터 다시 돌까용?')) return;
    goBack(0);
    showTrip();
  };
  $('again').onclick = route;
  $('again-merge').onclick = route;
  $('again-stairs').onclick = route;
  $('again-cross').onclick = route;
  document.querySelectorAll('.sound').forEach(button => {
    button.onclick = () => {
      const state = load();
      save({ ...state, quiet: !state.quiet });
      showSound();
    };
  });
  showSound();
  addEventListener('hashchange', route);
  route();
}
