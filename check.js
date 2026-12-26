// 내용을 고친 뒤 확인: node check.js
const assert = require('node:assert');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const vm = require('node:vm');

const read = name => fs.readFileSync(`${__dirname}/${name}`, 'utf8');
const { NEWS, QUESTIONS, RESULTS, PLACES, STATIONS, ALBUM, TRAIN, pick, quizOf, moreOf, spotOf, levelOf } = vm.runInNewContext(
  `${read('content.js')}\n${read('quiz.js')}\n({ NEWS, QUESTIONS, RESULTS, PLACES, STATIONS, ALBUM, TRAIN, pick, quizOf, moreOf, spotOf, levelOf })`);

for (const axis of [0, 1, 2]) {
  assert.equal(QUESTIONS.filter(q => q.axis === axis).length, 3, `갈래 ${axis} 질문은 3개여야 해용`);
}
for (const q of QUESTIONS) assert(q.text && q.choices.length === 2 && q.choices.every(Boolean), `빈 질문: ${q.text}`);
for (const r of RESULTS) {
  for (const key of ['id', 'name', 'say', 'about', 'place']) assert(r[key], `${r.name || r.id}: ${key} 가 비었어용`);
  assert(spotOf(r).hint, `${r.name}: 짝 맞추기에 나올 장소 소개(hint)가 없어용`);
}
assert.equal(STATIONS.length, 15, '용인 경전철 역은 15개여야 해용');
STATIONS.forEach((station, i) => {
  const { link, hint } = spotOf(station);
  assert(link?.startsWith('https://') && hint, `${station.name}역: 장소 소개나 주소가 없어용`);
  const { speed, room, at } = levelOf(i);
  assert(at - TRAIN / 2 - room > 0 && at + TRAIN / 2 + room < 1, `${station.name}역: 설 자리가 화면 밖이에용`);
  assert(!i || (speed > levelOf(i - 1).speed && room < levelOf(i - 1).room), `${station.name}역: 앞 역보다 어려워야 해용`);
});
// 파일을 고치면 꼬리표도 바뀌어야, 전에 온 사람의 브라우저가 옛 파일을 섞어 쓰지 않는다.
for (const file of ['content.js', 'quiz.js']) {
  const tag = createHash('sha256').update(read(file).replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
  assert(read('index.html').includes(`src="${file}?v=${tag}"`), `index.html 에서 ${file} 뒤를 ?v=${tag} 로 바꿔 주세용`);
}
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
