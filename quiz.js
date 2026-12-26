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

// 성향 조아용의 장소를 한 줄로 알려 주는 글. 장소 맞히기에 있는 곳이면 그 힌트를 같이 쓴다.
const hintOf = ({ place, hint }) => hint ?? PLACES.find(({ name }) => name === place)?.hint;
const randomSeed = () => 1 + Math.floor(Math.random() * 2147483645);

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

  // 짝 맞추기: 짝을 찾을 때마다 하루가 흘러, 여덟 쌍을 다 찾으면 밤이 된다.
  const showMatch = () => {
    let open = [];
    let tries = 0;
    let found = 0;
    let start;
    let closing;

    const count = () => { $('match-count').textContent = `${RESULTS.length}쌍 중 ${found}쌍, ${tries}번 뒤집었어용`; };
    const tell = friend => {
      $('match-who').textContent = `${friend.name} 추천!`;
      $('match-place').textContent = friend.place;
      $('match-place').href = friend.link;
      $('match-hint').textContent = hintOf(friend);
      $('match-place').hidden = $('match-hint').hidden = false;
    };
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
    $('match-who').textContent = '같은 조아용을 두 장씩 찾아 봐용. 찾을 때마다 용인에서 가 볼 곳을 알려 줄게용.';
    $('match-place').hidden = $('match-hint').hidden = true;
    $('share-match').textContent = '기록 자랑하기';
    $('share-match').hidden = $('again').hidden = true;
    show('match');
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
  addEventListener('hashchange', route);
  route();
}
