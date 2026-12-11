import { dayOffset, today } from './browser-store.js';

export const curriculum = (await fetch(new URL('./data/curriculum.json', import.meta.url)).then(response => {
  if (!response.ok) throw new Error('Data materi Kotoba tidak dapat dimuat.');
  return response.json();
}));
export const lessonById = new Map(curriculum.levels.flatMap(level =>
  level.lessons.map(lesson => [lesson.id, { ...lesson, level: level.id }]),
));
export const documents = new Map(curriculum.docs.map(doc => [doc.path, doc]));
export const flashcards = {
  hiragana: curriculum.kana.filter(card => card.kind === 'hiragana'),
  katakana: curriculum.kana.filter(card => card.kind === 'katakana'),
  kanji: curriculum.kanji,
  kosakata: curriculum.vocab,
};
export const cardById = new Map(Object.values(flashcards).flat().map(card => [card.id, card]));
export const practiceNames = {
  hiragana: 'Latihan hiragana', katakana: 'Latihan katakana',
  kanji: 'Latihan kanji', kosakata: 'Latihan kosakata', kesalahan: 'Ulangi kesalahan',
};

export class InputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function shuffled(rows) {
  const next = [...rows];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function practiceQuestions(items, mode, level) {
  let pool = items.filter(card => card.level === level);
  if (pool.length < 8) pool = items;
  const choices = shuffled(pool).slice(0, 8);
  return choices.map(card => {
    const nearby = pool.filter(other => mode !== 'kanji' || Math.abs(other.strokes - card.strokes) < 5);
    const distractors = [...shuffled(nearby), ...shuffled(pool)].map(other => other.meaning);
    const options = shuffled([...new Set([card.meaning, ...distractors])].slice(0, 4));
    return {
      prompt: mode === 'hiragana' || mode === 'katakana' ? `Apa bunyi huruf ${card.symbol}?` : `Apa arti ${card.symbol}?`,
      options, answer: options.indexOf(card.meaning), card: card.id,
      why: `${card.symbol}${card.reading ? `（${card.reading}）` : ''} → ${card.meaning}.`,
    };
  });
}

export function makeAttempt(profile, kind, key) {
  let set;
  if (kind === 'lesson') set = lessonById.get(key);
  if (kind === 'exam') set = curriculum.exams[key];
  if (kind === 'practice' && key === 'kesalahan') {
    const mistakes = Object.values(profile.mistakes).sort((a, b) => b.seen - a.seen).slice(0, 10);
    if (!mistakes.length) throw new InputError('Belum ada jawaban salah untuk diulang.');
    set = { title: practiceNames[key], questions: mistakes.map(m => ({ ...m.question, ref: m.ref })) };
  } else if (kind === 'practice' && Object.hasOwn(flashcards, key)) {
    set = { title: practiceNames[key], questions: practiceQuestions(flashcards[key], key, profile.settings.level) };
  }
  if (!set) throw new InputError('Latihan tidak ditemukan.', 404);
  const id = crypto.randomUUID();
  return {
    id, kind, key, title: set.title, path: set.path, transcript: set.transcript,
    questions: set.questions.map((question, index) => ({
      ...question, ref: question.ref ?? (question.card ? `card:${question.card}` : `${kind}:${key}:${index}`),
    })),
    answers: Array(set.questions.length).fill(null), created: Date.now(), result: null,
  };
}

export function feedback(question, choice) {
  return { correct: question.answer === choice, correctIndex: question.answer, why: question.why };
}

export function publicAttempt(attempt) {
  return {
    id: attempt.id, kind: attempt.kind, key: attempt.key, title: attempt.title,
    path: attempt.path, transcript: attempt.result ? attempt.transcript : undefined,
    questions: attempt.questions.map(({ answer, why, ref, card, ...question }) => question),
    answers: attempt.answers, result: attempt.result,
    feedback: attempt.kind === 'exam' || attempt.result ? undefined : attempt.answers.map((choice, i) =>
      choice === null ? null : feedback(attempt.questions[i], choice),
    ),
  };
}

export function finishAttempt(profile, attempt, day = today()) {
  if (attempt.result) return attempt.result;
  if (attempt.answers.includes(null)) throw new InputError('Jawab semua soal sebelum menyelesaikan sesi.');
  const misses = [];
  let correct = 0;
  attempt.questions.forEach((q, i) => {
    const choice = attempt.answers[i];
    if (choice === q.answer) {
      correct++;
      delete profile.mistakes[q.ref];
      return;
    }
    profile.mistakes[q.ref] = { ref: q.ref, question: q, seen: Date.now() };
    misses.push({ index: i, choice, correctIndex: q.answer, why: q.why });
  });
  const recent = Object.entries(profile.mistakes).sort((a, b) => b[1].seen - a[1].seen).slice(0, 120);
  profile.mistakes = Object.fromEntries(recent);
  const total = attempt.questions.length;
  const score = Math.round(correct / total * 100);
  const passed = score >= 75;
  let xp = correct === 0 ? 0 : Math.min(20, 2 + correct);
  if (attempt.kind === 'lesson') {
    const old = profile.progress[attempt.key] ?? { best: 0, count: 0, completed: false };
    xp = correct === 0 ? 0 : passed && !old.completed ? 12 : Math.min(6, correct + 1);
    profile.progress[attempt.key] = {
      best: Math.max(old.best, score), count: old.count + 1, completed: old.completed || passed,
      at: new Date().toISOString(),
    };
  }
  if (xp) {
    profile.xp += xp;
    profile.days[day] = (profile.days[day] ?? 0) + xp;
  }
  attempt.result = { correct, total, score, passed, xp, misses, at: new Date().toISOString() };
  return attempt.result;
}

export function cardList(profile, kind, mode, level) {
  if (!Object.hasOwn(flashcards,kind)) throw new InputError('Jenis kartu tidak ditemukan.', 404);
  const cards = flashcards[kind];
  const date = today();
  const pool = cards.filter(card => !level || card.level === level);
  if (mode === 'due') {
    return pool.filter(card => profile.cards[card.id] && profile.cards[card.id].due <= date);
  }
  return [...pool].sort((a, b) =>
    Number(Boolean(profile.cards[a.id])) - Number(Boolean(profile.cards[b.id])),
  );
}

export function rateCard(profile, id, mode, date = today()) {
  const box = profile.cards[id]?.box ?? 0;
  const next = mode === 'known' ? Math.min(5, box + 1) : 0;
  const days = [0, 1, 3, 7, 14, 30][next];
  const update = { box: next, due: dayOffset(date, days), reviewed: date };
  profile.cards[id] = update;
  return update;
}

export function kanjiDailyEdit(profile, input, date = today()) {
  const daily = profile.kanjiDaily ??= { mode: 'manual', date, ids: {} };
  if (daily.mode === 'auto' && daily.date !== date) daily.ids = {};
  if (input.action === 'toggle') {
    if (!cardById.has(input.card) || !input.card.startsWith('k')) throw new InputError('Pilihan kanji tidak valid.');
    if (daily.ids[input.card]) delete daily.ids[input.card];
    else daily.ids[input.card] = true;
  } else if (input.action === 'reset') {
    daily.ids = {};
  } else if (input.action === 'mode') {
    if (!['manual', 'auto'].includes(input.mode)) throw new InputError('Mode reset tidak tersedia.');
    daily.mode = input.mode;
  } else {
    throw new InputError('Aksi rute harian tidak valid.');
  }
  daily.date = date;
  return publicProfile(profile, date);
}

export function publicProfile(profile, date = today()) {
  const xpToday = profile.days[date] ?? 0;
  let day = xpToday ? date : dayOffset(date, -1);
  let streak = 0;
  while (profile.days[day] > 0) {
    streak++;
    day = dayOffset(day, -1);
  }
  const week = Array.from({ length: 7 }, (_, i) => {
    const key = dayOffset(date, i - 6);
    return { date: key, xp: profile.days[key] ?? 0 };
  });
  const attempts = Object.values(profile.attempts).sort((a, b) => b.created - a.created);
  return {
    settings: profile.settings, xp: profile.xp, xpToday, streak, week, progress: profile.progress,
    bookmarks: profile.bookmarks, kanjiMarks: profile.kanjiMarks ?? {},
    kanjiDaily: (kd => ({ mode: kd.mode, ids: kd.mode === 'auto' && kd.date !== date ? {} : kd.ids }))(profile.kanjiDaily ?? { mode: 'manual', date, ids: {} }),
    due: Object.values(profile.cards).filter(card => card.due <= date).length,
    reviewed: Object.keys(profile.cards).length,
    mistakeCount: Object.keys(profile.mistakes).length,
    ongoing: attempts.filter(a => !a.result).slice(0, 4).map(a => ({
      id: a.id, title: a.title, kind: a.kind, key: a.key, completed: a.answers.filter(x => x !== null).length,
      total: a.questions.length,
    })),
    exams: attempts.filter(a => a.kind === 'exam' && a.result).slice(0, 18).map(a => ({
      id: a.id, key: a.key, title: a.title, score: a.result.score, at: a.result.at,
    })),
  };
}
