import {
  curriculum, documents, cardById, flashcards, InputError, makeAttempt,
  publicAttempt, finishAttempt, feedback, publicProfile, cardList, rateCard, kanjiDailyEdit,
} from './course.js';
import { readProfile, updateProfile } from './browser-store.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const levelIds = new Set(curriculum.levels.map(x => x.id));
const course = {
  levels: curriculum.levels.map(level => ({
    ...level,
    lessons: level.lessons.map(({ questions, ...lesson }) => ({ ...lesson, count: questions.length })),
  })),
  exams: Object.values(curriculum.exams).map(({ questions, transcript, ...exam }) => ({ ...exam, count: questions.length })),
  counts: { kanji: curriculum.kanji.length, vocab: curriculum.vocab.length, docs: curriculum.docs.length },
  featured: curriculum.kanji.find(card => card.symbol === '朝'),
};

function mustAttempt(profile, id) {
  if (!uuid.test(id) || !Object.hasOwn(profile.attempts, id)) throw new InputError('Sesi tidak ditemukan.', 404);
  return profile.attempts[id];
}

function compact(text) {
  return String(text).normalize('NFKC').toLowerCase();
}

function catalog(query) {
  const type = query.get('type') ?? 'dokumen';
  const q = compact((query.get('q') ?? '').slice(0, 100)).trim();
  const level = query.get('level');
  const requestedPage = Math.max(1, Number.parseInt(query.get('page'), 10) || 1);
  let items = type === 'dokumen' ? curriculum.docs : Object.hasOwn(flashcards,type) ? flashcards[type] : null;
  if (!items) throw new InputError('Kategori pustaka tidak dikenal.');
  if (level && type !== 'dokumen') items = items.filter(card => card.level === level);
  if (q) items = items.filter(row => compact([
    row.title, row.path, row.symbol, row.meaning, row.reading, row.roman,
    row.radical, row.strokes, row.word, row.category, row.on, row.kun,
  ].filter(v => v != null).join(' ')).includes(q));
  const pageCount = Math.max(1, Math.ceil(items.length / 18));
  const page = Math.min(pageCount, requestedPage);
  return { items: items.slice((page - 1) * 18, page * 18), total: items.length, page, pageCount };
}

function settingsPatch(settings, patch) {
  const next = { ...settings };
  if (Object.hasOwn(patch, 'name')) {
    if (typeof patch.name !== 'string' || patch.name.length > 36) throw new InputError('Nama maksimal 36 karakter.');
    next.name = patch.name.trim();
  }
  if (Object.hasOwn(patch, 'goal')) {
    if (![15, 30, 50].includes(patch.goal)) throw new InputError('Pilih target yang tersedia.');
    next.goal = patch.goal;
  }
  if (Object.hasOwn(patch, 'theme')) {
    if (!['system', 'light', 'dark'].includes(patch.theme)) throw new InputError('Tema tidak tersedia.');
    next.theme = patch.theme;
  }
  if (Object.hasOwn(patch, 'palette')) {
    if (!['lavender', 'matcha', 'sakura'].includes(patch.palette)) throw new InputError('Palet tidak tersedia.');
    next.palette = patch.palette;
  }
  if (Object.hasOwn(patch, 'level')) {
    if (!levelIds.has(patch.level)) throw new InputError('Level tidak tersedia.');
    next.level = patch.level;
  }
  return next;
}

async function documentFor(path) {
  if (!documents.has(path)) throw new InputError('Materi tidak ditemukan.', 404);
  const encoded = path.split('/').map(encodeURIComponent).join('/');
  const response = await fetch(new URL(`./documents/${encoded}.json`, import.meta.url));
  if (!response.ok) throw new InputError('Materi tidak dapat dimuat.', response.status);
  return response.json();
}

function startAttempt(profile, { kind, key }) {
  if (!['lesson', 'practice', 'exam'].includes(kind) || typeof key !== 'string' ||
      (kind === 'exam' && !Object.hasOwn(curriculum.exams, key))) {
    throw new InputError('Pilihan latihan tidak valid.');
  }
  const inProgress = Object.values(profile.attempts).find(item => item.kind === kind && item.key === key && !item.result);
  if (inProgress) return publicAttempt(inProgress);
  const record = makeAttempt(profile, kind, key);
  profile.attempts[record.id] = record;
  const keep = Object.values(profile.attempts).sort((a, b) => b.created - a.created);
  const expired = [...keep.filter(a => !a.result).slice(8), ...keep.filter(a => a.result).slice(70)];
  for (const entry of expired) delete profile.attempts[entry.id];
  return publicAttempt(record);
}

function answer(attempt, { index, choice }) {
  if (attempt.result) throw new InputError('Sesi sudah berakhir.', 409);
  if (!Number.isInteger(index) || !Number.isInteger(choice)) throw new InputError('Pilihan soal tidak valid.');
  const question = attempt.questions[index];
  if (!question || choice < 0 || choice >= question.options.length) throw new InputError('Pilihan soal tidak valid.');
  if (attempt.kind !== 'exam' && attempt.answers[index] !== null && attempt.answers[index] !== choice) {
    throw new InputError('Jawaban sudah diperiksa.', 409);
  }
  attempt.answers[index] = choice;
  return attempt.kind === 'exam' ? { choice } : feedback(question, choice);
}

function attemptAction(profile, id, action, input) {
  const attempt = mustAttempt(profile, id);
  if (action === 'answer') return answer(attempt, input);
  if (action === 'finish') {
    finishAttempt(profile, attempt);
    return { attempt: publicAttempt(attempt), state: publicProfile(profile) };
  }
  if (attempt.result) throw new InputError('Sesi yang sudah selesai tetap tercatat.', 409);
  delete profile.attempts[id];
  return publicProfile(profile);
}

export async function request(path, input) {
  const {pathname, searchParams} = new URL(path, import.meta.url);
  const match = pathname.match(/^\/api\/attempts\/([\w-]+)(?:\/(answer|finish|cancel))?$/);
  if (input === undefined) {
    switch (pathname) {
      case '/api/course':
        return course;
      case '/api/catalog':
        return catalog(searchParams);
      case '/api/doc':
        return documentFor(searchParams.get('path'));
      case '/api/state':
        return publicProfile(await readProfile());
      case '/api/deck': {
        const cards = cardList(await readProfile(), searchParams.get('kind'), searchParams.get('mode'), searchParams.get('level'));
        return {cards: cards.slice(0, 16), total: cards.length};
      }
    }
    if (pathname.startsWith('/api/cards/')) {
      const key = pathname.slice('/api/cards/'.length);
      if (cardById.has(key)) return cardById.get(key);
    }
    if (match && !match[2]) return publicAttempt(mustAttempt(await readProfile(), match[1]));
  } else {
    switch (pathname) {
      case '/api/settings':
        return updateProfile(profile => {
          profile.settings = settingsPatch(profile.settings, input);
          return publicProfile(profile);
        });
      case '/api/bookmark':
        if (!documents.has(input.path)) throw new InputError('Materi tidak ditemukan.', 404);
        return updateProfile(profile => {
          const index = profile.bookmarks.indexOf(input.path);
          if (index < 0) profile.bookmarks.unshift(input.path);
          else profile.bookmarks.splice(index, 1);
          return publicProfile(profile);
        });
      case '/api/kanji-daily':
        return updateProfile(profile => kanjiDailyEdit(profile, input));
      case '/api/kanji-mark':
        if (!cardById.has(input.card) || !input.card.startsWith('k') || !['tried', 'memorized'].includes(input.key) || typeof input.value !== 'boolean') {
          throw new InputError('Pilihan kanji tidak valid.');
        }
        return updateProfile(profile => {
          profile.kanjiMarks ??= {};
          const mark = { tried: false, memorized: false, ...profile.kanjiMarks[input.card] };
          mark[input.key] = input.value;
          if (input.key === 'memorized' && input.value) mark.tried = true;
          if (input.key === 'tried' && !input.value) mark.memorized = false;
          if (mark.tried || mark.memorized) profile.kanjiMarks[input.card] = mark;
          else delete profile.kanjiMarks[input.card];
          return publicProfile(profile);
        });
      case '/api/deck/rate':
        if (!cardById.has(input.card) || !['known', 'again'].includes(input.mode)) {
          throw new InputError('Pilihan kartu tidak valid.');
        }
        return updateProfile(profile => rateCard(profile, input.card, input.mode));
      case '/api/attempts':
        return updateProfile(profile => startAttempt(profile, input));
    }
    if (match && match[2]) return updateProfile(profile => attemptAction(profile, match[1], match[2], input));
  }
  throw new InputError('Fitur Kotoba tidak ditemukan.', 404);
}
