const answers = []; // 질문마다 0(첫째) 또는 1(둘째)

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

// 조아용이나 역에 딸린 장소의 소개 글(hint)과 주소(link). 따로 적지 않았으면 장소 맞히기에 있는 것을 쓴다.
const spotOf = item => ({ ...PLACES.find(({ name }) => name === item.place), ...item });
const randomSeed = () => 1 + Math.floor(Math.random() * 2147483645);

// 경전철 세우기. 길이는 모두 화면 너비를 1로 본 값이고, 뒤로 갈수록 빨라지고 설 자리가 좁아진다.
// 누르는 때가 0.09초쯤 어긋나는 사람은 7역, 0.04초쯤이면 13역까지 가는 값이다.
const TRAIN = 0.34;
const BRAKE = 0.3; // 누르고 나서 멎을 때까지 걸리는 초
function levelOf(i) {
  const hard = i / (STATIONS.length - 1);
  return { speed: 0.45 + 0.55 * hard, room: 0.07 - 0.045 * hard, at: 0.52 + 0.14 * Math.sin(i * 2) };
}

if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);

  const SKY = ['day', 'day', 'day', 'day', 'day', 'dusk', 'dusk', 'dusk', 'night'];

  const setSky = step => {
    document.documentElement.style.setProperty('--day', step / (SKY.length - 1));
    document.body.className = SKY[step];
  };

  const show = id => {
    document.querySelectorAll('main > section').forEach(section => { section.hidden = section.id !== id; });
    scrollTo(0, 0);
    $(id).querySelector('[tabindex]').focus({ preventScroll: true });
  };

  const share = async (button, text) => {
    try {
      if (navigator.share) return await navigator.share({ title: document.title, text, url: location.href });
      await navigator.clipboard.writeText(`${text} ${location.href}`);
      button.textContent = '복사했어용! 붙여 넣어 봐용';
    } catch (error) {
      if (error.name !== 'AbortError') prompt('아래 주소를 복사해 주세용', location.href);
    }
  };

  const ask = (count, text, choices, onPick) => {
    $('count').textContent = count;
    $('question').textContent = text;
    $('choices').replaceChildren(...choices.map((choice, i) => {
      const button = document.createElement('button');
      button.textContent = choice;
      button.onclick = () => onPick(i);
      return button;
    }));
    show('ask');
  };

  const showQuestion = i => {
    const question = QUESTIONS[i];
    setSky(i);
    $('ask').classList.remove('quiz');
    $('previous').textContent = '이전으로';
    $('previous').href = `#${i || ''}`;
    ask(`${i + 1} / ${QUESTIONS.length}`, question.text, question.choices, value => {
      answers[i] = value;
      location.hash = i + 1 < QUESTIONS.length ? i + 2 : pick(answers).id;
    });
  };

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
      best: saved.best || 0, // 경전철 세우기에서 가장 멀리 간 역 수
    };
  };
  const save = state => {
    saved = state;
    try { localStorage.setItem('joayong', JSON.stringify(state)); } catch {}
  };

  const askPlace = (count, { place, choices }, onAnswer) => {
    $('ask').classList.add('quiz');
    ask(count, place.hint, choices.map(({ name }) => name), i => onAnswer(choices[i] === place));
  };

  const showQuiz = () => {
    const { day, marks } = load();
    if (marks.length >= DAILY) return showToday();
    const question = quizOf(day)[marks.length];
    setSky(marks.length + 2);
    $('previous').textContent = '처음으로';
    $('previous').href = '#';
    askPlace(`여기 어디용? ${marks.length + 1} / ${DAILY}`, question, right => {
      const state = load();
      // 자정이 지났거나 다른 창에서 이미 풀었으면 지금 차례의 문제로 다시
      if (state.day !== day || state.marks.length !== marks.length) return showQuiz();
      const rest = ALBUM.filter(({ id }) => !state.album.includes(id));
      const friend = right ? rest[Math.floor(Math.random() * rest.length)] : undefined;
      state.marks.push(right);
      if (friend) state.album.push(friend.id);
      save(state);
      showFound(question.place, right, friend, state);
    });
  };

  // 더 풀기: 조아용을 모으지 않고 저장도 하지 않는다. 다 떨어질 때까지 같은 문제가 다시 나오지 않는다.
  let more = [];
  let solved = 0;
  const showMore = () => {
    const { day, marks } = load();
    if (marks.length < DAILY) return location.replace('#quiz');
    if (!more.length) more = moreOf(day, randomSeed());
    const question = more.pop();
    setSky(solved % (SKY.length - 1));
    $('previous').textContent = '그만 풀기';
    $('previous').href = '#quiz';
    askPlace(`더 풀기 ${solved + 1}번째`, question, right => {
      solved++;
      showFound(question.place, right);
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
    $('marks').textContent = row;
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
  const showMatch = () => {
    let open = [];
    let tries = 0;
    let found = 0;
    let start;
    let closing;

    const count = () => { $('match-count').textContent = `${RESULTS.length}쌍 중 ${found}쌍, ${tries}번 뒤집었어용`; };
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

    $('cards').replaceChildren(...shuffle([...RESULTS, ...RESULTS], randomSeed()).map((friend, i) => {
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
          open.forEach(({ classList }) => classList.add('found'));
          open = [];
          setSky(++found);
          tell(friend);
        } else {
          closing = setTimeout(close, 900);
        }
        count();
        if (found === RESULTS.length) finish();
      };
      return card;
    }));
    setSky(0);
    count();
    $('match-name').textContent = '조아용 짝 맞추기';
    showSpot('match', '같은 조아용을 두 장씩 찾아 봐용. 찾을 때마다 용인에서 가 볼 곳을 알려 줄게용.');
    $('share-match').textContent = '기록 자랑하기';
    $('share-match').hidden = $('again').hidden = true;
    show('match');
  };

  // 경전철 세우기: 역에 세우면 다음 역으로, 세 번 놓치면 끝난다.
  let running; // 지금 달리는 열차. 새로 달리면 앞의 것은 저절로 멎는다.
  const showTrain = () => {
    const stage = $('stage');
    let passed = 0;
    let chances = 3;
    let exact = 0;
    let brake = () => {};

    const only = (...ids) => ['brake', 'depart', 'share-train', 'again-train'].forEach(id => { $(id).hidden = !ids.includes(id); });
    const count = () => { $('train-count').textContent = `${passed} / ${STATIONS.length}역 ${'❤️'.repeat(chances)}${'🤍'.repeat(3 - chances)}`; };
    // 역을 차려 놓고 열차는 왼쪽 바깥에서 기다린다
    const prepare = () => {
      const { room, at } = levelOf(passed);
      const guest = RESULTS[passed % RESULTS.length];
      stage.style.setProperty('--at', at);
      stage.style.setProperty('--room', room);
      $('car').style.translate = '-110%';
      $('sign').textContent = `${STATIONS[passed].name}역`;
      $('guest').src = `img/${guest.id}.png`;
      $('guest').alt = `${guest.name}이 기다려용`;
      setSky(Math.floor(passed * (SKY.length - 1) / (STATIONS.length - 1)));
    };
    const finish = () => {
      const state = load();
      const record = passed > state.best;
      if (record) save({ ...state, best: passed });
      $('train-name').textContent = passed === STATIONS.length ? '종점 도착!' : '여기까지 왔어용!';
      $('train-count').textContent = `${passed}역, 딱 맞춤 ${exact}번. ${record ? '새 기록!' : `최고 ${state.best}역`}`;
      $('share-train').onclick = () => share($('share-train'),
        `경전철 세우기\n${STATIONS.length}역 중 ${passed}역에 세웠어용! 딱 맞춤 ${exact}번\n`);
      only('share-train', 'again-train');
    };
    const arrive = (off, room) => {
      const good = Math.abs(off) <= room;
      if (good) {
        const perfect = Math.abs(off) <= room / 3;
        const station = STATIONS[passed++];
        if (perfect) exact++;
        showSpot('train', `${station.name}역, ${perfect ? '딱 맞아용!' : '잘 세웠어용!'}`, station);
      } else {
        chances--;
        showSpot('train', `${off < 0 ? '조금 일찍 섰어용.' : '역을 지나쳤어용.'} ${chances ? '다시 해 봐용!' : '다음엔 더 멀리 가용!'}`);
      }
      count();
      const over = !chances || passed === STATIONS.length;
      $('depart').textContent = good ? '다음 역으로' : '다시 들어가기';
      // 두 번 누른 사람이 장소를 못 보고 넘어가지 않게 잠깐 뒤에 단추를 바꾼다
      const mine = running;
      setTimeout(() => { if (mine === running) over ? finish() : only('depart'); }, 600);
    };
    const run = () => {
      const { speed, room, at } = levelOf(passed);
      let x = -TRAIN / 2; // 열차 한가운데
      let now = speed;
      let braking = false;
      let last;
      prepare();
      only('brake');
      brake = () => { braking = true; };
      const step = time => {
        if (step !== running || $('train').hidden) return;
        const dt = Math.min((time - (last ?? time)) / 1000, 0.05); // 다른 창을 보고 와도 열차가 건너뛰지 않게
        last = time;
        const next = braking ? Math.max(0, now - speed / BRAKE * dt) : now;
        x += (now + next) / 2 * dt;
        now = next;
        $('car').style.translate = `${(x / TRAIN - 0.5) * 100}%`;
        if (now > 0 && x < 1 + TRAIN / 2) return requestAnimationFrame(step);
        brake = () => {};
        arrive(x - at, room);
      };
      running = step;
      requestAnimationFrame(step);
    };

    running = undefined;
    stage.onpointerdown = $('brake').onpointerdown = () => brake();
    $('brake').onclick = () => brake(); // 자판으로 누를 때
    $('depart').onclick = run;
    $('depart').textContent = '출발해용';
    $('share-train').textContent = '기록 자랑하기';
    $('train-name').textContent = '경전철 세우기';
    prepare();
    count();
    showSpot('train', '누르면 열차가 서서히 멈춰용. 노란 자리에 쏙 세워 봐용. 세 번 놓치면 끝나용.');
    only('depart');
    show('train');
  };

  const showResult = result => {
    const mine = answers.length === QUESTIONS.length && pick(answers) === result;
    setSky(1);
    $('who').textContent = mine ? '나는' : '이 조아용은';
    $('name').textContent = result.name;
    $('say').textContent = result.say;
    $('picture').src = `img/${result.id}.png`;
    $('picture').alt = result.name;
    $('about').textContent = result.about;
    $('place').textContent = result.place;
    $('place').href = result.link;
    $('retry').textContent = mine ? '다시 해 볼래용' : '나도 해 볼래용';
    $('share').textContent = '결과 자랑하기';
    $('share').onclick = () => share($('share'),
      mine ? `나는 ${result.name}! 너는 어떤 조아용이에용?` : `${result.name}을 만나 봐용!`);
    show('result');
  };

  const route = () => {
    const hash = location.hash.slice(1);
    const result = RESULTS.find(({ id }) => id === hash);
    if (result) return showResult(result);
    if (hash === 'quiz') return showQuiz();
    if (hash === 'more') return showMore();
    if (hash === 'album') return showAlbum();
    if (hash === 'match') return showMatch();
    if (hash === 'train') return showTrain();
    if (QUESTIONS[hash - 1] && answers.length >= hash - 1) return showQuestion(hash - 1);
    setSky(1);
    show('start');
  };

  $('lineup').append(...RESULTS.map(({ id, name }) => {
    const image = new Image();
    image.src = `img/${id}.png`;
    image.alt = name;
    return image;
  }));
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
  $('again').onclick = showMatch;
  $('again-train').onclick = showTrain;
  addEventListener('hashchange', route);
  route();
}
