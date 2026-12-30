// 내용을 고친 뒤 확인: node check.js
const assert = require('node:assert');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const vm = require('node:vm');

const read = name => fs.readFileSync(`${__dirname}/${name}`, 'utf8');
const { NEWS, QUESTIONS, RESULTS, PLACES, BALLS, ALBUM, SIZES, DEPTH, SMALL, CANDY, STAR, FULL, TRIES, TRIP, MATES, STEPS, STARTER, pick, quizOf, moreOf, cardsOf, CHEERS, STATIONS, STAGES, SEATS, CAR, stageOf, rideOf, freeOf, send, stuck, spotOf, newGame, nextOf, drop, tick, CLIMB, SEASONS, POWER, paceOf, turnsAt } = vm.runInNewContext(
  `${read('content.js')}\n${read('quiz.js')}\n({ NEWS, QUESTIONS, RESULTS, PLACES, BALLS, ALBUM, SIZES, DEPTH, SMALL, CANDY, STAR, FULL, TRIES, TRIP, MATES, STEPS, STARTER, pick, quizOf, moreOf, cardsOf, CHEERS, STATIONS, STAGES, SEATS, CAR, stageOf, rideOf, freeOf, send, stuck, spotOf, newGame, nextOf, drop, tick, CLIMB, SEASONS, POWER, paceOf, turnsAt })`);

for (const axis of [0, 1, 2]) {
  assert.equal(QUESTIONS.filter(q => q.axis === axis).length, 3, `갈래 ${axis} 질문은 3개여야 해용`);
}
for (const q of QUESTIONS) assert(q.text && q.choices.length === 2 && q.choices.every(Boolean), `빈 질문: ${q.text}`);
for (const r of RESULTS) {
  for (const key of ['id', 'name', 'say', 'about', 'place']) assert(r[key], `${r.name || r.id}: ${key} 가 비었어용`);
  assert(spotOf(r).hint, `${r.name}: 짝 맞추기에 나올 장소 소개(hint)가 없어용`);
}
assert.equal(BALLS.length + 2, SIZES.length, '합치기 차례와 크기의 수가 달라용');
BALLS.forEach(({ id, name, place, link, hint }, i) => {
  assert(name && place && link?.startsWith('https://') && hint, `${id}: 합치기에 나올 이름이나 장소 소개가 없어용`);
  assert(!i || SIZES[i] > SIZES[i - 1], `${id}: 앞 것보다 작아용`);
});
{
  const run = (game, seconds) => { const events = []; for (let t = 0; t < seconds * 60; t++) events.push(...tick(game)); return events; };
  const pair = newGame();
  drop(pair, 0, 0.5);
  run(pair, 1);
  drop(pair, 0, 0.5);
  run(pair, 1);
  assert.deepEqual([pair.balls.length, pair.balls[0].level, pair.top, pair.score], [1, 1, 1, 1], '같은 것 둘은 다음 것 하나가 되어야 해용');
  const last = newGame();
  drop(last, BALLS.length - 1, 0.31);
  drop(last, BALLS.length - 1, 0.69);
  run(last, 2);
  assert(last.balls.length === 0 && last.score > 0, '가장 큰 것 둘은 함께 사라져야 해용');

  const star = newGame();
  drop(star, 3, 0.5);
  run(star, 1);
  drop(star, STAR, 0.5);
  run(star, 1);
  assert.deepEqual([star.balls.length, star.balls[0].level], [1, 4], '별은 닿은 것을 한 단계 키워야 해용');

  const candy = newGame();
  drop(candy, CANDY, 0.11);
  drop(candy, CANDY, 0.89);
  drop(candy, 2, 0.31);
  run(candy, 1);
  assert.equal(candy.balls.length, 3, '솜사탕은 저절로 사라지면 안 돼용');
  drop(candy, 2, 0.31);
  run(candy, 1);
  assert.deepEqual([...candy.balls.map(({ level }) => level)].sort((a, b) => a - b), [3, CANDY], '합친 곳 바로 옆의 솜사탕만 사라져야 해용');

  const line = newGame();
  const candies = Array.from({ length: 4 }, () => Array.from({ length: 25 }, () => nextOf(line)).filter(level => level === CANDY).length);
  assert(candies[0] >= 4 && candies.every((n, i) => !i || n > candies[i - 1]), `솜사탕은 갈수록 자주 와야 해용: ${candies}`);

  const guest = Object.assign(newGame(), { drops: 10, order: { level: 5, left: 2 } });
  drop(guest, 4, 0.5);
  drop(guest, 4, 0.5);
  assert.equal(guest.order.left, 0);
  const [arrived] = run(guest, 1);
  assert(arrived.served && guest.served === 1 && nextOf(guest) === STAR && guest.order.left === TRIES[guest.order.level], '손님이 바란 것을 만들면 별을 받고 다음 손님이 타야 해용');
  const missed = guest.order = { level: 8, left: 0 };
  drop(guest, 0, 0.1);
  assert(guest.order !== missed && !guest.stars, '횟수를 넘기면 별 없이 다음 손님으로 바뀌어야 해용');

  const pointsOf = heat => {
    const game = Object.assign(newGame(), { heat });
    for (const x of [0.2, 0.2, 0.8, 0.8]) { drop(game, 3, x); run(game, 1); }
    return game.score;
  };
  assert.deepEqual([pointsOf(0), pointsOf(FULL - 1)], [20, 30], '퍼레이드 동안에는 점수가 두 배여야 해용');

  // 아무 데나 놓는 사람을 흉내 내, 너무 쉽거나 어려워지지 않았는지 본다
  let seed = 7;
  const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  const drops = [];
  for (let n = 0; n < 9; n++) {
    const game = newGame(random);
    let count = 0;
    while (!game.over && count < 400) {
      const level = nextOf(game);
      drop(game, level, SIZES[level] + random() * (1 - 2 * SIZES[level]));
      count++;
      run(game, 0.8);
      for (const { x, y, r } of game.balls) assert(x >= r - 1e-9 && x <= 1 - r + 1e-9 && y <= DEPTH - r + 1e-9, '조아용이 통 밖으로 나갔어용');
    }
    drops.push(count);
  }
  drops.sort((a, b) => a - b);
  assert(drops[4] >= 45 && drops[4] <= 85, `아무렇게나 놓을 때 끝나는 때가 45~85번을 벗어났어용: ${drops}`);
}
for (const file of [...CLIMB.map(({ stair }) => stair), 'gold', ...SEASONS.flatMap(({ name, floats }) => [name, ...floats])]) assert(fs.existsSync(`${__dirname}/stairs/${file}.webp`), `계단 그림이 없어용: ${file}`);
assert.equal(SEASONS[0].from, 0);
for (const { place, id } of CLIMB) assert(PLACES.some(({ name }) => name === place) && ALBUM.some(friend => friend.id === id), `계단 오르기 장소나 조아용이 없어용: ${place}`);
assert(!turnsAt(3, 3, 0) && turnsAt(4, 1, 0) && turnsAt(4, 6, 0.99), '처음 세 칸은 곧고, 같은 쪽은 여섯 칸까지여야 해용');
{
  // 1초에 speed 칸씩 틀리지 않고 누르는 사람이 힘이 빠져 끝나는 계단
  const reach = speed => {
    let n = 0;
    for (let power = POWER; n < 9999; n++) {
      power -= paceOf(n) / speed;
      if (power <= 0) break;
      power = Math.min(POWER, power + 1);
    }
    return n;
  };
  const ends = [1.5, 2.5, 3.5].map(reach);
  assert(ends[0] >= 60 && ends[0] < ends[1] && ends[1] < ends[2] && ends[2] < 600, `계단 오르기가 너무 쉽거나 어려워용: ${ends}`);
}
for (const { id } of ALBUM) assert(CHEERS[id], `${id}: 오늘의 조아용에 적을 응원 한마디가 없어용`);
for (let day = 20800; day < 20800 + 64; day += 16) {
  const friends = [];
  for (let d = day; d < day + 16; d++) {
    const cards = cardsOf(d);
    const quiz = [...quizOf(d), ...quizOf(d + 1)].map(({ place }) => place);
    assert(cards.length === 3 && cards.every(({ friend, place }) => friend && place.link && place.hint && !quiz.includes(place)), `${d}일째 카드가 이상하거나 문제의 답을 미리 알려 줘용`);
    friends.push(...cards.map(({ friend }) => friend.id));
  }
  assert.equal(new Set(friends).size, 48, '16일 동안 같은 조아용이 카드에 두 번 나오면 안 돼용');
}
assert.equal(STATIONS.length, STAGES.length, '역과 판의 수가 달라용');
for (const station of STATIONS) assert(spotOf(station).link?.startsWith('https://') && spotOf(station).hint, `${station.name}역: 가까운 곳의 주소나 소개가 없어용`);
{
  // 정답대로 하면 모든 판이 풀리는지, 아무나 눌러도 되는 판에서 살펴야 하는 판으로 어려워지는지 본다
  let seed = 7;
  const random = count => (seed = seed * 48271 % 2147483647) % count;
  const wins = [];
  for (let n = 0; n < 45; n++) {
    const stage = stageOf(n);
    const ride = rideOf(stage);
    assert(stage.spots.size % CAR === 0 && stage.answer.every(rider => !stuck(ride) && send(ride, rider)) && ride.left.size === 0 && ride.train === stage.trains.length, `${n + 1}번째 판이 안 풀려용`);
    if (n >= STAGES.length) continue;
    let won = 0;
    for (let t = 0; t < 40; t++) {
      const game = rideOf(stage);
      while (game.left.size && !stuck(game)) {
        const free = freeOf(game);
        const good = free.filter(rider => game.kinds[rider] === game.trains[game.train]);
        const pool = good.length ? good : free;
        send(game, pool[random(pool.length)]);
        assert(game.seats.length === SEATS && game.aboard.length < CAR, '의자나 열차에 너무 많이 탔어용');
      }
      won += !game.left.size;
    }
    wins.push(won);
  }
  assert(wins[0] === 40 && wins[1] >= 32 && wins.slice(-4).every(won => won < 24), `경전철 태우기가 너무 쉽거나 어려워용: ${wins}`);
}
{
  // 용인 한 바퀴: 질문 아홉 개를 한 번씩, 게임 여섯 개를 한 판씩 지난다
  const asks = STEPS.map(({ ask }) => ask).filter(ask => ask !== undefined);
  assert.deepEqual([...asks].sort(), [...QUESTIONS.keys()], '여행에서 질문 아홉 개를 한 번씩 모두 물어야 해용');
  assert.equal(new Set(TRIP.map(({ game }) => game)).size, 6, '여행에서 여섯 게임을 한 번씩 지나야 해용');
  for (const [i, { name, go, story, fact, stamp, place, title, link, photo, by, from, friend, climb, road }] of TRIP.entries()) {
    assert(name && go && story && fact && fs.existsSync(`${__dirname}/bg/${stamp}.webp`), `${name}: 여행 글이나 도장이 없어용`);
    assert(place ? PLACES.some(item => item.name === place) : title && link.startsWith('https://'), `${name}: 장소가 없어용`);
    assert(fs.existsSync(`${__dirname}/${photo}`) && by && from.startsWith('https://'), `${name}: 사진이나 출처가 없어용`);
    assert(road.flat().every(n => n > 0 && n < 100) && (!i || String(road[0]) === String(TRIP[i - 1].road.at(-1))), `${name}: 지도의 길이 앞 자리에서 이어지지 않아용`);
    assert(!friend || ALBUM.some(({ id }) => id === friend), `${name}: 만날 조아용이 도감에 없어용`);
    assert(!climb || climb.at(-1) === place && CLIMB.filter(item => climb.includes(item.place)).map(item => item.place).join() === climb.join(), `${name}: 계단이 다른 곳에서 끝나용`);
  }
  for (const id of MATES) assert(ALBUM.some(friend => friend.id === id) && [STARTER, ...CLIMB].some(item => item.id === id), `길동무가 계단을 못 올라용: ${id}`);
}
// 파일을 고치면 꼬리표도 바뀌어야, 전에 온 사람의 브라우저가 옛 파일을 섞어 쓰지 않는다.
for (const file of ['content.js', 'quiz.js']) {
  const tag = createHash('sha256').update(read(file).replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
  assert(read('index.html').includes(`src="${file}?v=${tag}"`), `index.html 에서 ${file} 뒤를 ?v=${tag} 로 바꿔 주세용`);
}
for (const { name } of PLACES) assert(fs.existsSync(`${__dirname}/place/${name}.webp`), `단추 그림 없음: ${name}`);
for (const [, file] of read('index.html').matchAll(/url\((.+?)\)/g)) assert(fs.existsSync(`${__dirname}/${file}`), `파일 없음: ${file}`);
for (const { id, name } of ALBUM) {
  assert(name, `이름 없음: ${id}`);
  assert(fs.existsSync(`${__dirname}/img/${id}.png`), `그림 없음: ${id}.png`);
}
assert.equal(new Set(ALBUM.map(f => f.id)).size, ALBUM.length, '도감에 같은 조아용이 두 번 있어용');
for (const { link } of [...RESULTS, ...NEWS, ...PLACES]) assert(link.startsWith('https://'), `주소 확인: ${link}`);

const count = {};
for (let n = 0; n < 512; n++) {
  const { id } = pick([...n.toString(2).padStart(9, '0')].map(Number));
  count[id] = (count[id] || 0) + 1;
}
assert.deepEqual(Object.values(count), Array(8).fill(64), '결과가 고르게 나오지 않아용');
assert.equal(pick(Array(9).fill(0)).id, 'nongchon');
assert.equal(pick(Array(9).fill(1)).id, 'dokseo');
assert.equal(pick([0, 1, 0, 1, 0, 0, 1, 0, 0]).id, 'noripark'); // 신나게·동네·여럿이

assert.equal(new Set(PLACES.map(p => p.name)).size, PLACES.length, '같은 장소가 두 번 있어용');
for (const p of PLACES) {
  assert(p.name && p.hint, `빈 문제: ${p.name}`);
  assert(!p.hint.includes(p.name), `힌트에 답이 있어용: ${p.name}`);
  assert(PLACES.filter(q => q.kind === p.kind).length >= 4, `${p.kind} 장소가 4곳보다 적어용`);
}
const cycle = Math.floor(PLACES.length / 5); // 이만큼의 날 동안은 같은 문제가 다시 나오지 않는다
const position = [0, 0, 0, 0];
for (let day = 20800; day < 21200; day++) {
  const names = [];
  for (let d = day; d < day + cycle; d++) names.push(...quizOf(d).map(q => q.place.name));
  assert.equal(new Set(names).size, cycle * 5, `${day}일째부터 같은 문제가 겹쳐용`);
  for (const { place, choices } of quizOf(day)) {
    assert.equal(new Set(choices.map(c => c.name)).size, 4, '보기는 서로 다른 4곳이어야 해용');
    assert(choices.includes(place), `보기에 답이 없어용: ${place.name}`);
    assert(choices.every(c => c.kind === place.kind), '보기는 같은 종류여야 해용');
    position[choices.indexOf(place)]++;
  }
}
assert(Math.min(...position) > 400, `답 자리가 쏠렸어용: ${position}`);
assert.deepEqual(quizOf(20813), quizOf(20813), '같은 날은 같은 문제여야 해용');
for (let day = 20800; day < 20860; day++) {
  const more = moreOf(day, day * 7919);
  const names = [...quizOf(day), ...quizOf(day + 1), ...more].map(q => q.place.name);
  assert.equal(new Set(names).size, PLACES.length, '더 풀기는 오늘·내일 문제를 뺀 나머지를 한 번씩 내야 해용');
  assert(more.length > 0 && more.every(q => q.choices.length === 4 && q.choices.includes(q.place)), '더 풀기 보기가 이상해용');
}

console.log(`이상 없어용: 결과 8가지가 고르게 나오고, 장소 ${PLACES.length}곳이 ${cycle}일 동안 안 겹치고, 도감은 ${ALBUM.length}명이에용 (답 자리 ${position})`);
