import { icon } from './icons.js';

const main = document.querySelector('main');
const shell = document.querySelector('#shell');
const header = document.querySelector('#header');
const sidebar = document.querySelector('#sidebar');
const bottom = document.querySelector('#bottom-nav');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const letters = 'ABCD';
const jpText = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const navigation = [
  ['home','Beranda','home'], ['learn','Jalur belajar','route'], ['library','Pustaka','library'],
  ['practice','Latihan','exercise'], ['exams','Simulasi JLPT','exam'],
];
const levelNames = { pre: 'Pre-N5', n5: 'N5', n4: 'N4', n3: 'N3' };
const paletteNames = { lavender: 'Lavender', matcha: 'Matcha', sakura: 'Sakura' };
const practiceModes = [
  ['hiragana','Hiragana','あ','46 huruf dasar dan bunyinya.'],
  ['katakana','Katakana','ア','46 huruf untuk serapan dan nama asing.'],
  ['kanji','Kanji','日','Kenali arti, bentuk, dan arah goresan.'],
  ['kosakata','Kosakata','語','Ingat arti kata melalui konteks dan contoh.'],
];
const libTabs = [
  ['dokumen','Materi'],['kanji','Kanji'],['kosakata','Kosakata'],['hiragana','Hiragana'],['katakana','Katakana'],['disimpan','Disimpan'],
];
const app = {
  course: null, state: null, route: { name: 'home', arg: '', query: new URLSearchParams() },
  docs: new Map(), catalog: { key: '', q: '', level: '', page: 1 },
  expanded: new Set(), cursors: new Map(), attempt: null, deck: null, lock: false,
  renderId: 0, searchId: 0,
};
let toastTimer;
let catalogTimer;
let searchTimer;
const clean = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const fmt = value => new Intl.NumberFormat('id-ID').format(value);
const percent = (a,b) => b ? Math.min(100,Math.round(100*a/b)) : 0;
const lang = (value, cls = '') => `<span ${jpText.test(value || '') ? 'lang="ja"' : ''}${cls ? ` class="${cls}"` : ''}>${clean(value)}</span>`;
const media = value => './material/' + value.split('/').map(encodeURIComponent).join('/');
const pathFor = (doc, anchor = '') => `#/doc/${encodeURIComponent(doc)}${anchor ? '?a='+encodeURIComponent(anchor) : ''}`;
const level = id => app.course.levels.find(entry => entry.id === id);
const allLessons = () => app.course.levels.flatMap(entry => entry.lessons.map(lesson => ({ ...lesson, level: entry.id })));
const lessonById = id => allLessons().find(lesson => lesson.id === id);
const currentLevel = () => level(app.route.arg) ?? level(app.state.settings.level) ?? app.course.levels[0];
const isKanji = card => /^k/.test(card?.id ?? '');
const kanjiMark = id => app.state?.kanjiMarks?.[id] ?? { tried: false, memorized: false };
function markBadges(id) {
  const m = kanjiMark(id);
  const today = !!dailyIds()[id];
  if (!m.tried && !m.memorized && !today) return '';
  return `<span class="mark-badges" aria-label="${m.memorized?'Sudah hafal':'Pernah dicoba'}">${today?`<i class="mark-badge today" title="Ditulis hari ini">${icon('edit',10)}</i>`:''}${m.tried?`<i class="mark-badge" title="Pernah dicoba">${icon('check',10)}</i>`:''}${m.memorized?`<i class="mark-badge done" title="Sudah hafal">${icon('check',10)}</i>`:''}</span>`;
}
const dailyIds = () => app.state?.kanjiDaily?.ids ?? {};
function dailyRouteMarkup() {
  const { mode } = app.state.kanjiDaily;
  const count = Object.keys(dailyIds()).length;
  const modeBtn = (value,label) => `<button type="button" class="chip" data-action="kanji-daily-mode" data-mode="${value}" aria-pressed="${mode===value}">${label}</button>`;
  return `<section class="panel daily-route" id="daily-route" aria-label="Rute harian kanji">
    <div class="daily-route-info"><strong>${icon('route',16)} Rute harian kanji</strong>
      <small>${count ? `${count} kanji sudah ditulis hari ini.` : 'Belum ada kanji yang ditandai hari ini.'} ${mode==='auto' ? 'Reset otomatis saat ganti hari.' : 'Centang tetap sampai kamu tekan Reset.'}</small></div>
    <div class="daily-route-actions"><div class="chips" role="group" aria-label="Mode reset">${modeBtn('manual','Reset manual')}${modeBtn('auto','Reset otomatis')}</div>
      ${act('kanji-daily-reset','Reset','refresh','button outline',count?'':'disabled')}</div>
  </section>`;
}
function marksMarkup(card) {
  const m = kanjiMark(card.id);
  const row = (key,label,on) => `<button type="button" class="mark-check" role="checkbox" aria-checked="${on}" data-action="kanji-mark" data-card="${card.id}" data-key="${key}"><i class="mark-box">${on?icon('check',13):''}</i><span>${label}</span></button>`;
  const today = !!dailyIds()[card.id];
  const daily = `<button type="button" class="mark-check" role="checkbox" aria-checked="${today}" data-action="kanji-daily-toggle" data-card="${card.id}"><i class="mark-box">${today?icon('check',13):''}</i><span>Ditulis hari ini</span></button>`;
  return `<div class="kanji-marks" id="kanji-marks" role="group" aria-label="Status belajar kanji">${row('tried','Pernah dicoba',m.tried)}${row('memorized','Sudah hafal',m.memorized)}${daily}</div>`;
}
const activeResume = (kind,key) => app.state.ongoing.find(record => record.kind === kind && record.key === key);

let staticApi;
async function request(path, payload) {
  staticApi ??= import('./static-api.js');
  return (await staticApi).request(path, payload);
}
function info(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'),2900);
}
function readRoute() {
  const [raw,query] = location.hash.slice(1).split('?',2);
  const parts = raw.split('/').filter(Boolean);
  let arg = '';
  try { arg = decodeURIComponent(parts[1] ?? ''); } catch { /* route fallback */ }
  return { name: parts[0] ?? 'home', arg, query: new URLSearchParams(query ?? '') };
}
function go(to) {
  if (dialog.open) dialog.close();
  if (location.hash === to) void render();
  else location.hash = to;
}
function link(href,text,ico='',cls='button') {
  return `<a class="${cls}" href="${clean(href)}">${ico ? icon(ico,17) : ''}${clean(text)}</a>`;
}
function act(action,text,ico='',cls='button',attrs='') {
  return `<button type="button" class="${cls}" data-action="${action}" ${attrs}>${ico ? icon(ico,17) : ''}${clean(text)}</button>`;
}
function iconAct(action,label,ico,attrs='') {
  return `<button type="button" class="icon-button" data-action="${action}" aria-label="${clean(label)}" title="${clean(label)}" ${attrs}>${icon(ico,19)}</button>`;
}
function box(ico,tone='') {
  return `<span class="iconbox ${tone}">${icon(ico,22)}</span>`;
}
function section(title,desc,kicker='') {
  return `<div class="section-head">${kicker ? `<div class="eyebrow">${clean(kicker)}</div>` : ''}<h1>${clean(title)}</h1>${desc ? `<p>${clean(desc)}</p>` : ''}</div>`;
}
function meter(value,label) {
  return `<div class="bar" role="progressbar" aria-label="${clean(label)}" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="100" style="--value:${value}%"><span></span></div>`;
}
function waitView() {
  return '<div class="initial-loading"><span class="spinner"></span> Memuat…</div>';
}
function empty(title,desc,ico='book',action='') {
  return `<div class="panel empty">${icon(ico,29)}<h2>${clean(title)}</h2><p>${clean(desc)}</p>${action}</div>`;
}
function theme() {
  const { theme, palette } = app.state.settings;
  document.documentElement.dataset.theme = theme === 'system'
    ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : theme;
  document.documentElement.dataset.palette = palette;
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (app.state?.settings.theme === 'system') { theme(); chrome(); }
});
function activeNav() {
  const { name } = app.route;
  if (name === 'lesson') return 'learn';
  if (name === 'doc') return 'library';
  if (name === 'deck') return 'practice';
  if (name === 'quiz') return app.attempt?.kind === 'exam' ? 'exams' : app.attempt?.kind === 'lesson' ? 'learn' : 'practice';
  return name;
}
function chrome() {
  theme();
  const selected = activeNav();
  const nav = (id,text,ico) => `<a href="#/${id}" class="nav-item" aria-label="${clean(text)}" title="${clean(text)}" ${selected===id ? 'aria-current="page"' : ''}>${icon(ico,20)}<span>${clean(text)}</span></a>`;
  const dark = document.documentElement.dataset.theme === 'dark';
  sidebar.innerHTML = `
    <a class="brand" href="#/home" aria-label="Kotoba, beranda">
      <img src="./assets/kotoba.svg" alt="" width="43" height="43"><span class="brand-copy"><strong>Kotoba</strong><small>Belajar bahasa Jepang</small></span>
    </a>
    <div class="menu-caption">BELAJAR</div><nav class="side-nav" aria-label="Belajar">${navigation.map(n=>nav(...n)).join('')}</nav>
    <hr class="side-divider"><div class="menu-caption">AKUN LOKAL</div>
    <nav class="side-nav" aria-label="Akun lokal">${nav('progress','Progres','chart')}${nav('settings','Pengaturan','settings')}</nav>
    <div class="side-bottom">
      <button type="button" class="button outline side-theme" data-action="toggle-theme" aria-label="${dark?'Mode terang':'Mode gelap'}" title="${dark?'Mode terang':'Mode gelap'}">${icon(dark?'sun':'moon',18)}<span>${dark?'Mode terang':'Mode gelap'}</span></button>
    </div>`;
  const label = navigation.find(n=>n[0]===selected)?.[1] ?? ({progress:'Progres',settings:'Pengaturan'})[selected] ?? 'Kotoba';
  const crumb = `<div class="breadcrumb"><a href="#/home">Ruang belajar</a>${icon('chevron',14)}<b>${clean(label)}</b></div>`;
  const user = app.state.settings.name;
  header.innerHTML = `${crumb}<div class="top-actions">
    <button type="button" class="top-search" data-action="open-search" aria-label="Cari materi">${icon('search',16)}<span>Cari materi</span><kbd>/</kbd></button>
    <a class="top-stat warm" href="#/progress" title="Streak belajar">${icon('flame',19)}${fmt(app.state.streak)} hari</a>
    <a class="top-stat" href="#/progress" title="Poin belajar">${icon('exercise',18)}${fmt(app.state.xp)} XP</a>
    <a class="avatar" href="#/settings" aria-label="Pengaturan profil">${user ? clean([...user][0].toUpperCase()) : icon('user',18)}</a>
  </div>`;
  bottom.innerHTML = [...navigation.slice(0,4),['exams','Simulasi','exam']].map(([id,text,ico]) => `<a href="#/${id}" ${selected===id ? 'aria-current="page"' : ''}><span class="nav-pill">${icon(ico,18)}</span>${clean(id==='learn'?'Jalur':text)}</a>`).join('');
}
function weekDots() {
  return `<div class="daily-week">${app.state.week.map(({date,xp},i) => {
    const label = new Intl.DateTimeFormat('id-ID',{weekday:'short',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
    return `<div class="day-dot ${xp?'done':''} ${i===6?'today':''}" title="${clean(label)} · ${xp} XP"><i>${xp?icon('check',9):''}</i><span>${clean(label.slice(0,3))}</span></div>`;
  }).join('')}</div>`;
}
function daily() {
  const {xpToday,settings,streak,xp,due} = app.state;
  const completed = Object.values(app.state.progress).filter(p=>p.completed).length;
  const featured = app.course.featured;
  return `<aside class="side-stack" aria-label="Ringkasan belajar">
    <section class="panel panel-pad"><div class="panel-head"><h2>Target harian</h2>${icon('target',19)}</div>
      <div class="daily-body"><div class="ring" style="--value:${percent(xpToday,settings.goal)}%">${icon('exercise',22)}</div>
      <div><strong>${fmt(xpToday)} / ${settings.goal} XP</strong><p>${xpToday>=settings.goal?'Target hari ini tercapai.':'Latihan singkat untuk mulai mengisi target.'}</p></div></div>
      ${weekDots()}
    </section>
    <section class="panel panel-pad daily-kanji">
      <div class="panel-head"><h2>Kanji pilihan</h2>${icon('sparkles',18)}</div>
      <div class="kanji-feature"><span class="kanji-tile jp" lang="ja">${featured.symbol}</span><div><strong>${clean(featured.meaning)}</strong><p>${clean(featured.word)} · ${featured.strokes} goresan</p>${markBadges(featured.id)}</div></div>
      ${act('card','Lihat urutan goresan','arrow','small-link',`data-card="${featured.id}"`)}
    </section>
    <section class="panel panel-pad stat-panel">
      <div class="panel-head"><h2>Progres belajar</h2><a href="#/progress" aria-label="Lihat progres">${icon('chevron',18)}</a></div>
      <div class="mini-stats">
        <div class="mini-stat">${box('flag','good')}<div><b>${completed} pelajaran selesai</b><small>dari ${allLessons().length} pelajaran dan aktivitas</small></div></div>
        <div class="mini-stat">${box('flame','warm')}<div><b>${streak} hari streak</b><small>${fmt(xp)} XP sepanjang belajar</small></div></div>
        <div class="mini-stat">${box('cards')}<div><b>${due} kartu untuk diulang</b><small>sesuai jadwal latihan</small></div></div>
      </div>
    </section>
  </aside>`;
}
function coursePath(selected, full=false) {
  const first = selected.lessons.find(entry=>!app.state.progress[entry.id]?.completed) ?? selected.lessons[0];
  const total = selected.lessons.length;
  const passed = selected.lessons.filter(entry=>app.state.progress[entry.id]?.completed).length;
  const extended = app.expanded.has(selected.id);
  const list = full || extended ? selected.lessons : selected.lessons.slice(0,Math.min(6,total));
  const title = selected.id === 'pre' ? 'Fondasi bahasa Jepang' : selected.description;
  const choices = app.course.levels.map(v => `<button type="button" class="chip" data-action="level" data-level="${v.id}" aria-pressed="${selected.id===v.id}">${levelNames[v.id]}</button>`).join('');
  return `<div class="path-header"><div><h2>Jalur belajar</h2><p>Pilih level, lalu lanjutkan sesuai ritmemu.</p></div><div class="chips" aria-label="Level pelajaran">${choices}</div></div>
    <div class="unit-card">${box('flag')}<div><h3>${clean(title)}</h3><p>${levelNames[selected.id]} · ${total} pelajaran dan aktivitas</p></div>
      <div class="unit-progress"><span>${passed} / ${total} selesai</span>${meter(percent(passed,total),'Progres level')}</div>
    </div>
    <div class="lesson-list">${list.map((lesson) => {
      const done = app.state.progress[lesson.id]?.completed;
      const next = lesson.id === first.id && !done;
      return `<div class="lesson-row">
        <span class="lesson-node ${done?'done':next?'current':''}">${icon(done?'check':lesson.icon,18)}</span>
        <a class="lesson-link ${next?'current':''}" href="#/lesson/${lesson.id}"><div class="lesson-main"><h3>${clean(lesson.title)}</h3><p>${clean(lesson.description)}</p></div>
          <span class="lesson-label ${next?'now':''}">${done?'Selesai':next?'Mulai di sini':lesson.minutes+' menit'}</span>${icon('chevron',16)}
        </a></div>`;
    }).join('')}</div>
    ${!full && total>6 ? `<div class="path-more">${act('expand',extended?'Ringkas daftar':`Lihat semua ${total} pelajaran`,'down','button outline',`data-level="${selected.id}" aria-expanded="${extended}"`)}</div>` : ''}`;
}
function renderHome(full=false) {
  const selected = currentLevel();
  const first = selected.lessons.find(entry=>!app.state.progress[entry.id]?.completed) ?? selected.lessons[0];
  const resume = activeResume('lesson',first.id);
  const completed = app.state.xp > 0;
  const name = app.state.settings.name;
  return `<div class="main-columns appearing"><div>
    ${full ? section('Jalur belajar','Pelajari materi, kerjakan kuis singkat, lalu pantau kemajuanmu.') : `<section class="hero" aria-labelledby="home-title"><div class="hero-content">
      <div class="eyebrow">${icon('sparkles',15)} DARI PRE-N5 SAMPAI N3</div>
      <h1 id="home-title">Belajar bahasa<br>Jepang</h1>
      <p>${name ? `Hai, ${clean(name)}. Pilih satu pelajaran untuk hari ini.` : 'Mulai dari kana, lalu bangun kemampuan membaca dan menyimak.'}</p>
      ${link(resume ? '#/quiz/'+resume.id : '#/lesson/'+first.id,completed||resume?'Lanjutkan belajar':'Mulai belajar','play')}
    </div></section>`}
    ${coursePath(selected,full)}</div>${daily()}</div>`;
}

function activeStatus(kind,key) {
  const latest=activeResume(kind,key);
  return latest ? `<a class="button" href="#/quiz/${latest.id}">${icon('play',17)} Lanjutkan</a>`
    : act('start',kind==='exam'?'Mulai simulasi':'Mulai kuis','play','button',`data-kind="${kind}" data-key="${key}"`);
}
function resumeBox(kind) {
  const ongoing = app.state.ongoing.filter(entry=>entry.kind===kind);
  if (!ongoing.length) return '';
  return `<div class="queue" aria-label="Sesi yang belum selesai">${ongoing.map(entry=>`<div class="queue-row"><div><strong>${clean(entry.title)}</strong><small>${entry.completed} / ${entry.total} soal dijawab</small></div>${link('#/quiz/'+entry.id,'Lanjutkan','play','button alt')}</div>`).join('')}</div>`;
}
function renderPractice() {
  const due=app.state.due;
  const mistakes=app.state.mistakeCount;
  return `<div class="content-width appearing">${section('Ruang latihan','Pilih kuis untuk menguji ingatan atau balik kartu untuk belajar dengan jadwal ulang.')}
    <div class="cards-grid two">${practiceModes.map(([key,title,glyph,desc])=>`<section class="panel feature-card"><span class="iconbox kana-letter" lang="ja">${glyph}</span><h2>${title}</h2><p>${desc}</p>
        <div class="gap-row">${act('start','Kuis','play','button',`data-kind="practice" data-key="${key}"`)}${link('#/deck/'+key,'Kartu hafalan','cards','button outline')}</div></section>`).join('')}
    </div>
    <h2 class="section-subtitle">Ulangi materi</h2>
    <div class="cards-grid two">
      <section class="panel feature-card">${box('refresh','good')}<h2>Kartu jatuh tempo</h2><p>${due ? `${due} kartu siap diulang. Pilih kelompok kartu untuk membuka jadwalnya.` : 'Kartu akan muncul di jadwal setelah kamu menilai seberapa baik kamu mengingatnya.'}</p>
        <div class="gap-row">${practiceModes.map(([k,t])=>link('#/deck/'+k+'?mode=due',t,'','chip')).join('')}</div>
      </section>
      <section class="panel feature-card">${box('target','warm')}<h2>Ulangi kesalahan</h2><p>${mistakes ? `${mistakes} jawaban salah tersimpan untuk sesi berikutnya.`: 'Jawaban yang keliru akan muncul di sini setelah sesi selesai.'}</p>
        ${act('start','Mulai pengulangan','refresh','button alt',`data-kind="practice" data-key="kesalahan" ${mistakes?'':'disabled'}`)}</section>
    </div>${resumeBox('practice')}</div>`;
}
function renderExams() {
  return `<div class="content-width appearing">${section('Simulasi JLPT','Kerjakan 34 soal kosakata, tata bahasa, bacaan, dan menyimak. Pembahasan tersedia setelah semua jawaban dikirim.')}
    <div class="cards-grid">${app.course.exams.map(exam=>`<section class="panel feature-card">
      ${box('exam')}<h2>${clean(exam.title)}</h2><p>${exam.count} soal · sekitar ${exam.minutes} menit</p>
      ${activeStatus('exam',exam.id)}
    </section>`).join('')}</div>
    <h2 class="section-subtitle">Hasil simulasi</h2>
    ${examHistory()}</div>`;
}
function examHistory() {
  return app.state.exams.length ? `<div class="queue">${app.state.exams.map(entry=>`<div class="queue-row"><div><strong>${clean(entry.title)}</strong><small>${new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeZone:'Asia/Jakarta'}).format(new Date(entry.at))} · skor ${entry.score}%</small></div>${link('#/quiz/'+entry.id,'Lihat hasil','arrow','button outline')}</div>`).join('')}</div>`
    : empty('Belum ada hasil simulasi','Selesaikan satu simulasi untuk melihat nilai dan pembahasan di sini.','exam');
}
function renderProgress() {
  const passed=Object.values(app.state.progress).filter(p=>p.completed).length;
  return `<div class="content-width appearing">${section('Progres belajar','Lihat pelajaran yang sudah kamu kuasai, riwayat latihan, dan target XP.')}
    <div class="cards-grid">
      <div class="panel feature-card">${box('exercise')}<h2>${fmt(app.state.xp)} XP</h2><p>Total poin belajar</p></div>
      <div class="panel feature-card">${box('flame','warm')}<h2>${app.state.streak} hari</h2><p>Streak belajar</p></div>
      <div class="panel feature-card">${box('flag','good')}<h2>${passed} / ${allLessons().length}</h2><p>Pelajaran dan aktivitas selesai</p></div>
    </div>
    <h2 class="section-subtitle">Per level</h2><div class="cards-grid two">
      ${app.course.levels.map(l=>{ const n=l.lessons.filter(s=>app.state.progress[s.id]?.completed).length; return `<div class="panel panel-pad"><div class="panel-head"><h2>${l.label}</h2><a class="small-link" href="#/learn/${l.id}">Buka ${icon('arrow',14)}</a></div>${meter(percent(n,l.lessons.length),'Progres '+l.label)}<p class="catalog-count">${n} dari ${l.lessons.length} selesai</p></div>`; }).join('')}
    </div>
    <h2 class="section-subtitle">Simulasi terakhir</h2>${examHistory()}${resumeBox('lesson')}</div>`;
}
function renderSettings() {
  const settings=app.state.settings;
  const choice=(key,options)=>options.map(([value,label])=>`<button type="button" data-action="setting" data-key="${key}" data-value="${value}" class="chip" aria-pressed="${String(settings[key])===String(value)}">${label}</button>`).join('');
  return `<div class="content-width appearing">${section('Pengaturan','Atur profil belajar, target harian, dan warna aplikasi.')}
    <div class="settings-grid">
      <section class="panel panel-pad"><div class="panel-head"><h2>Profil lokal</h2>${icon('user',19)}</div>
        <form id="profile-form"><label for="profile-name">Nama panggilan</label><input id="profile-name" class="field" name="name" maxlength="36" value="${clean(settings.name)}" placeholder="Misalnya Rina" autocomplete="off">
          <button type="submit" class="button">Simpan nama</button></form></section>
      <section class="panel panel-pad"><div class="panel-head"><h2>Target XP</h2>${icon('target',19)}</div>
        <p>Jumlah XP yang ingin kamu capai per hari.</p><div class="chips">${choice('goal',[[15,'15 XP'],[30,'30 XP'],[50,'50 XP']])}</div></section>
      <section class="panel panel-pad"><div class="panel-head"><h2>Tampilan</h2>${icon('sun',19)}</div><div class="chips">${choice('theme',[['light','Terang'],['dark','Gelap'],['system','Sesuai perangkat']])}</div>
        <h3 class="section-subtitle">Palet Material You</h3><div class="chips">${Object.entries(paletteNames).map(([key,label],i)=>`<button type="button" class="chip palette" style="--swatch:${['#9c7ad9','#55936c','#d2779e'][i]}" data-action="setting" data-key="palette" data-value="${key}" aria-pressed="${settings.palette===key}">${label}</button>`).join('')}</div>
      </section>
      <section class="panel panel-pad"><div class="panel-head"><h2>Level aktif</h2>${icon('route',19)}</div><p>Dipakai untuk membuka jalur utama dan memilih kosakata dalam latihan.</p>
        <div class="chips">${choice('level',Object.entries(levelNames))}</div>
        <header class="site-footer">${link(pathFor('SOURCES.md'),'Sumber dan lisensi','book','small-link')}</header>
      </section>
    </div></div>`;
}

const collections = [
  ['Dasar dari nol','00-FOUNDATION/index.md','sparkles','Tulisan, bunyi, angka, dan perkenalan.'],
  ['Tata bahasa N5','N5/grammar/index.md','book','Partikel, waktu, dan kalimat sehari-hari.'],
  ['Tata bahasa N4','N4/grammar/index.md','book','Syarat, pengalaman, dan konjugasi.'],
  ['Tata bahasa N3','N3/grammar/index.md','book','Keigo, perbandingan, dan simpulan.'],
  ['Percakapan','CONVERSATIONS/index.md','chat','Dialog sesuai situasi dan tingkat.'],
  ['Audio menyimak','LISTENING/index.md','headphones','Dialog dan latihan mora dengan MP3.'],
  ['Latihan menulis','WRITING/index.md','edit','Kana, kanji, dan paragraf pendek.'],
  ['Budaya dan keigo','REVIEW/culture-and-keigo.md','file','Ragam sopan, hormat, dan informal.'],
  ['Glosarium','GLOSSARY.md','library','Arti istilah yang dipakai dalam pelajaran.'],
];
function catalogDoc(row) {
  return `<a href="${pathFor(row.path)}" class="panel catalog-item">${box('file')}<span class="grow"><strong>${clean(row.title||row.path)}</strong><small>${clean(row.path.split('/').slice(0,-1).join(' / ') || 'Panduan')}</small></span>${icon('chevron',15)}</a>`;
}
function catalogCard(row) {
  return `<button type="button" data-action="card" data-card="${row.id}" class="panel catalog-item">
    <span class="iconbox jp" lang="ja">${row.symbol.length<3?clean(row.symbol):icon('book',17)}</span><span class="grow"><strong>${lang(row.symbol)} ${row.reading?`<small>${lang(row.reading)}</small>`:''}</strong><small>${clean(row.meaning)}${row.strokes?' · '+row.strokes+' goresan':''}</small>${isKanji(row)?markBadges(row.id):''}</span>${icon('chevron',15)}
  </button>`;
}
function libraryMarkup() {
  const kind=libTabs.some(x=>x[0]===app.route.arg)?app.route.arg:'dokumen';
  if (app.catalog.key!==kind) app.catalog={key:kind,q:app.route.query.get('q') ?? '',level:'',page:1};
  const displaySearch=kind!=='disimpan';
  return `<div class="content-width appearing">${section('Pustaka','Telusuri materi, cari bacaan dan arti kata, atau buka diagram goresan.')}
    <nav class="tabs chips" aria-label="Kategori pustaka">${libTabs.map(([key,label])=>`<a href="#/library/${key}" class="chip ${kind===key?'active':''}" ${kind===key?'aria-current="page"':''}>${label}</a>`).join('')}</nav>
    ${kind==='kanji'?dailyRouteMarkup():''}
    ${displaySearch?`<div class="catalog-filters"><div class="search-wrap">${icon('search',18)}<input id="catalog-search" class="field search-field" value="${clean(app.catalog.q)}" autocomplete="off" aria-label="Cari pustaka" placeholder="${kind==='dokumen'?'Cari judul materi':'Cari huruf, bacaan, atau arti'}"></div>
      ${['kanji','kosakata'].includes(kind)?`<select class="select" id="catalog-level" aria-label="Filter level"><option value="">Semua level</option>${Object.entries(levelNames).filter(([key])=>key!=='pre'||kind==='kanji').map(([key,label])=>`<option value="${key}" ${key===app.catalog.level?'selected':''}>${label}</option>`).join('')}</select>`:''}
      </div>`:''}
    <div id="catalog-results" aria-live="polite">${waitView()}</div></div>`;
}
async function loadCatalog() {
  const zone=document.querySelector('#catalog-results');
  if (!zone) return;
  const {key,q,page,level}=app.catalog;
  const requested=JSON.stringify(app.catalog);
  if (key==='disimpan') {
    const saved=app.state.bookmarks;
    const items=await Promise.all(saved.map(p=>loadDocument(p).catch(()=>({path:p,title:p}))));
    if (zone.isConnected && app.catalog.key===key) zone.innerHTML=items.length
      ? `<div class="catalog-grid">${items.map(catalogDoc).join('')}</div>`
      : empty('Belum ada materi tersimpan','Gunakan tombol Simpan saat membaca untuk menambahkan materi.', 'bookmark');
    return;
  }
  if (key==='dokumen'&&!q) {
    zone.innerHTML=`<div class="catalog-count">Pilihan materi · ${app.course.counts.docs} dokumen tersedia lewat pencarian</div>
    <div class="cards-grid">${collections.map(([title,path,ico,desc])=>`<a class="panel feature-card catalog-feature" href="${pathFor(path)}">${box(ico)}<h2>${title}</h2><p>${desc}</p><span class="small-link">Buka materi ${icon('arrow',15)}</span></a>`).join('')}</div>`;
    return;
  }
  try {
    const result=await request('/api/catalog?'+new URLSearchParams({type:key,q,page,level}));
    if (!zone.isConnected||JSON.stringify(app.catalog)!==requested) return;
    if (!result.items.length) {
      zone.innerHTML=empty('Tidak ada hasil','Coba ejaan lain atau pilih level yang berbeda.','search');
      return;
    }
    zone.innerHTML=`<div class="catalog-count">${fmt(result.total)} hasil</div><div class="catalog-grid">${result.items.map(key==='dokumen'?catalogDoc:catalogCard).join('')}</div>
      ${result.pageCount>1?`<div class="pagination">
        ${act('catalog-page','Kembali','back','button outline',`data-page="${result.page-1}" ${result.page===1?'disabled':''}`)}
        <span>${result.page} / ${result.pageCount}</span>
        ${act('catalog-page','Lanjut','arrow','button outline',`data-page="${result.page+1}" ${result.page===result.pageCount?'disabled':''}`)}
      </div>`:''}`;
  } catch(error) {
    if (zone.isConnected) zone.innerHTML=empty('Pencarian belum berhasil',error.message,'search');
  }
}
async function loadDocument(path) {
  if (app.docs.has(path)) return app.docs.get(path);
  const content=await request('/api/doc?'+new URLSearchParams({path}));
  app.docs.set(path,content);
  return content;
}
function audioPlayer(path) {
  return `<audio controls preload="metadata" aria-label="Rekaman bahasa Jepang" src="${media(path)}"></audio>`;
}
function articleMarkup(doc,lesson) {
  const bookmarked=app.state.bookmarks.includes(doc.path);
  const progress=lesson && app.state.progress[lesson.id];
  const back=lesson?'#/learn/'+lesson.level:'#/library/dokumen';
  const controls=`<div class="article-toolbar">${link(back,lesson?'Jalur belajar':'Pustaka','back','small-link')}
    ${act('bookmark',bookmarked?'Tersimpan':'Simpan','bookmark','button outline',`data-doc="${clean(doc.path)}" aria-pressed="${bookmarked}"`)}
  </div>`;
  const aside=lesson ? `<aside class="panel lesson-aside">${box(lesson.icon)}<h2>Latihan pelajaran</h2>
    <p>${levelNames[lesson.level]} · ${lesson.count} soal · sekitar ${lesson.minutes} menit. ${progress?.completed?`Skor terbaik ${progress.best}%.`:'Raih minimal 75% untuk menandai selesai.'}</p>${activeStatus('lesson',lesson.id)}
    ${lesson.audio ? `<div class="article-details"><p>Rekaman dialog</p>${audioPlayer(lesson.audio)}</div>` : ''}
  </aside>` : '';
  return `<div class="content-width appearing">${controls}<div class="${lesson?'article-layout':''}"><section class="panel article-box"><article class="article">${doc.html}</article></section>${aside}</div></div>`;
}
function pictureCards(card,view='stroke') {
  let content='';
  if (view==='write') {
    content=`<div class="writing-pad"><span class="ghost-char jp" lang="ja">${clean(card.symbol)}</span><canvas aria-label="Buku latihan menulis ${clean(card.symbol)}"></canvas></div>
    <div class="gap-row" style="justify-content:center">${act('erase','Hapus garis','refresh','button outline')}${act('ghost','Sembunyikan contoh','type','button outline')}</div>`;
  } else if (card.svg) {
    content=`<figure class="detail-media"><img src="${media(card.svg)}" alt="Urutan goresan ${clean(card.symbol)}"></figure>`;
  }
  return content;
}
function showDialog(title,content) {
  dialog.setAttribute('aria-label',title);
  dialog.innerHTML=`<div class="dialog-content"><div class="dialog-head"><h2>${clean(title)}</h2>${iconAct('close-dialog','Tutup','close')}</div>${content}</div>`;
  if (!dialog.open) dialog.showModal();
}
function paintCard(card,view='stroke') {
  app.detail=card;
  showDialog(card.svg ? 'Kartu aksara' : 'Kartu kosakata',`
    <div class="detail-header"><div class="kanji-tile jp" lang="ja">${card.symbol.length<=2?clean(card.symbol):icon('book',26)}</div>
      <div><h3>${lang(card.symbol)}${card.reading?' · '+lang(card.reading):''}</h3><p>${clean(card.meaning)}${card.roman?' · '+clean(card.roman):''}${card.strokes?' · '+card.strokes+' goresan':''}</p></div>
    </div>
    ${card.on?`<p class="detail-text"><strong>On’yomi</strong> ${lang(card.on)}</p>`:''}
    ${card.kun?`<p class="detail-text"><strong>Kun’yomi</strong> ${lang(card.kun)}</p>`:''}
    ${card.radical?`<p class="detail-text"><strong>Radikal</strong> ${lang(card.radical)} · ${clean(levelNames[card.level])}</p>`:''}
    ${card.token?`<p class="detail-text"><strong>Kosakata</strong> ${lang(card.token)}</p>`:''}
    ${card.example?`<p class="detail-text"><strong>Contoh</strong> ${lang(card.example)}${card.translation?'<br>'+clean(card.translation):''}</p>`:''}
    ${card.forms && card.forms!=='—'?`<p class="detail-text"><strong>Bentuk</strong> ${lang(card.forms)}</p>`:''}
    ${isKanji(card)?marksMarkup(card):''}
    ${card.svg?`<div class="chips tabs" aria-label="Goresan dan menulis">
      <button class="chip" type="button" data-action="stroke-tab" data-view="stroke" aria-pressed="${view==='stroke'}">Diagram goresan</button>
      <button class="chip" type="button" data-action="stroke-tab" data-view="write" aria-pressed="${view==='write'}">Coba menulis</button></div>${pictureCards(card,view)}`:''}
    <div class="gap-row" style="margin-top:12px">${link(pathFor(card.doc,card.anchor),'Baca materi','book','button outline')}</div>`);
  if (view==='write') startDrawing(dialog.querySelector('canvas'));
}
function startDrawing(canvas) {
  const rect=canvas.getBoundingClientRect();
  const scale=Math.max(1,window.devicePixelRatio||1);
  canvas.width=Math.round(rect.width*scale);
  canvas.height=Math.round(rect.height*scale);
  const ctx=canvas.getContext('2d');
  ctx.scale(scale,scale);
  ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--primary').trim();
  ctx.fillStyle=ctx.strokeStyle;
  ctx.lineWidth=4;
  ctx.lineCap='round'; ctx.lineJoin='round';
  let active=null; let last=[];
  const at=e=>{const v=canvas.getBoundingClientRect();return [e.clientX-v.left,e.clientY-v.top];};
  canvas.addEventListener('pointerdown',e=>{
    if (active!==null) return;
    e.preventDefault(); active=e.pointerId; canvas.setPointerCapture(active); last=at(e);
    ctx.beginPath(); ctx.arc(...last,2,0,Math.PI*2); ctx.fill();
  });
  canvas.addEventListener('pointermove',e=>{
    if (e.pointerId!==active) return;
    const next=at(e); ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(...next); ctx.stroke(); last=next;
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(event,e=>{
    if (e.pointerId===active) active=null;
  });
}
function openSearch() {
  showDialog('Cari di Kotoba',`<div class="search-wrap">${icon('search',18)}<input id="global-search" class="field search-field" aria-label="Cari judul, kanji, atau arti" placeholder="Cari judul, kanji, atau arti" autocomplete="off"></div>
  <div id="global-results" class="search-matches" aria-live="polite"><p class="catalog-count">Contoh: hiragana, Jepang, atau 日.</p></div>`);
  dialog.querySelector('#global-search').focus();
}
async function loadGlobal(q,id) {
  const zone=dialog.querySelector('#global-results');
  if (!zone||!q.trim()) {
    if (zone) zone.innerHTML='<p class="catalog-count">Contoh: hiragana, Jepang, atau 日.</p>';
    return;
  }
  const entries=await Promise.all(['dokumen','kanji','kosakata'].map(type=>request('/api/catalog?'+new URLSearchParams({type,q}))));
  if (id!==app.searchId||!zone.isConnected||!dialog.open) return;
  const matches=[...entries[0].items.slice(0,4).map(catalogDoc),...entries[1].items.slice(0,3).map(catalogCard),...entries[2].items.slice(0,3).map(catalogCard)];
  zone.innerHTML=matches.join('')||'<p class="catalog-count">Tidak ada hasil untuk pencarian ini.</p>';
}

function deckMarkup(deck) {
  const title=practiceModes.find(entry=>entry[0]===deck.kind)?.[1] ?? 'Kartu hafalan';
  let body;
  const entry=deck.cards[deck.index];
  if (!entry) {
    body=deck.cards.length ? empty('Sesi kartu selesai',`${deck.cards.length} kartu dinilai. Jadwal ulang sudah disimpan.`,'check',
      link('#/practice','Kembali ke latihan','back','button alt'))
      : empty('Belum ada kartu jatuh tempo','Pilih kartu baru untuk mempelajarinya terlebih dahulu.','cards',
        link('#/deck/'+deck.kind,'Buka kartu baru','arrow','button alt'));
  } else {
    body=`<div class="panel quiz-area"><button type="button" class="flash-face ${deck.flip?'turned':''}" data-action="flip" aria-label="Balik kartu" aria-pressed="${deck.flip}">
      <span><strong>${deck.flip?clean(entry.meaning):lang(entry.symbol)}</strong>
      <small>${deck.flip?clean([entry.symbol,entry.reading,entry.roman].filter(Boolean).join(' · ')):'Ketuk untuk membalik kartu'}</small></span>
      </button>
      ${deck.flip?`<div class="gap-row">${act('rate','Ulangi lagi','refresh','button outline','data-mode="again"')}${act('rate','Saya ingat','check','button','data-mode="known"')}</div>`:''}
      ${act('card','Lihat detail kartu','book','flash-card-detail',`data-card="${entry.id}"`)}
    </div>`;
  }
  return `<div class="flash appearing">
    ${section(title,deck.mode==='due'?'Kartu yang sudah jatuh tempo.':'Balik kartu, lalu nilai apakah kamu ingat artinya.')}
    <div class="quiz-top">${link('#/practice','Latihan','back','small-link')}${meter(percent(deck.index,deck.cards.length),'Progres kartu')}<p>${Math.min(deck.index+1,deck.cards.length)}/${deck.cards.length}</p></div>
    ${body}
  </div>`;
}
function attemptBack(attempt) {
  if (attempt.kind==='lesson') return '#/lesson/'+attempt.key;
  return attempt.kind==='exam'?'#/exams':'#/practice';
}
function cursorFor(a) {
  const unanswered=a.answers.findIndex(x=>x===null);
  if (!app.cursors.has(a.id)) app.cursors.set(a.id,{index:unanswered<0?a.questions.length-1:unanswered,pending:null});
  return app.cursors.get(a.id);
}
function attemptOptions(question, saved, chosen, result) {
  return question.options.map((option,i)=>{
    const chosenClass=i===chosen?'selected':'';
    const gradeClass=result?(i===result.correctIndex?'correct':i===saved?'incorrect':''):'';
    return `<button type="button" class="option ${chosenClass} ${gradeClass}" data-action="option" data-choice="${i}" aria-pressed="${i===chosen||i===saved}" ${result?'disabled':''}>
      <span class="option-key">${letters[i]}</span>${lang(option)}
    </button>`;
  }).join('');
}
function quizMarkup(a) {
  if (a.result) return resultMarkup(a);
  const cur=cursorFor(a);
  const i=cur.index;
  const q=a.questions[i];
  const saved=a.answers[i];
  const isExam=a.kind==='exam';
  const corrected=a.feedback?.[i];
  const chosen=cur.pending ?? saved;
  const count=a.answers.filter(x=>x!==null).length;
  const done=count===a.questions.length;
  const title=isExam?(done?'Kirim semua jawaban':i===a.questions.length-1?'Cari soal kosong':'Lanjut') : corrected ? (done?'Lihat hasil':'Soal berikutnya') : 'Periksa jawaban';
  return `<div class="quiz-layout appearing">
    <div class="quiz-top">${iconAct('exit-attempt','Keluar dari sesi','close')}${meter(percent(count,a.questions.length),'Soal dijawab')}<p>${count} / ${a.questions.length}</p></div>
    <div class="panel quiz-area">
      <div class="eyebrow">${clean(a.title)}</div>
      ${isExam?`<div class="exam-dots" aria-label="Daftar soal">${a.questions.map((_,j)=>`<button type="button" data-action="jump-question" data-index="${j}" class="exam-dot ${a.answers[j]!==null?'done':''} ${j===i?'here':''}" aria-label="Soal ${j+1}${a.answers[j]!==null?', sudah dijawab':''}" ${j===i?'aria-current="step"':''}>${j+1}</button>`).join('')}</div>`:''}
      <div class="quiz-meta">Soal ${i+1}${q.section?' · '+clean(q.section):''}</div>
      ${q.passage?`<div class="quote-card" lang="ja" id="question-passage">${clean(q.passage)}</div>`:''}
      ${q.audio?audioPlayer(q.audio):''}
      <h1 class="quiz-heading">${lang(q.prompt)}</h1>
      <div class="quiz-options" role="group" aria-label="Pilihan jawaban">${attemptOptions(q,saved,chosen,corrected)}</div>
      ${corrected?`<div class="feedback ${corrected.correct?'':'wrong'}" role="status"><strong>${corrected.correct?'Jawaban benar':'Belum tepat'}</strong><p>${clean(corrected.why)}</p></div>`:''}
      <div class="quiz-footer"><small>${isExam?'Jawaban dapat diubah sebelum dikirim.':'Tombol 1–4 untuk memilih jawaban'}</small>
      ${act('check',title,done&&corrected?'trophy':'arrow','button',`${!isExam&&chosen===null?'disabled':''}`)}
      </div>
    </div>
  </div>`;
}
function resultMarkup(a) {
  const r=a.result;
  const caption=a.kind==='exam'?'Skor dari latihan JLPT ringkas.'
    : a.kind==='lesson' ? (r.passed?'Pelajaran ditandai selesai.':'Raih 75% untuk menandai pelajaran selesai.')
      : 'Jawaban yang keliru tersimpan untuk diulang.';
  return `<div class="quiz-layout appearing"><div class="panel quiz-area result">
    ${box(r.passed?'trophy':'target',r.passed?'good':'warm')}
    <h1>${a.kind==='exam'?'Hasil simulasi':r.passed?'Latihan selesai!':'Sesi selesai'}</h1>
    <p>${clean(a.title)} · ${clean(caption)}</p>
    <div class="score-row"><div class="score-box"><strong>${r.score}%</strong><small>Skor</small></div><div class="score-box"><strong>${r.correct}/${r.total}</strong><small>Jawaban benar</small></div><div class="score-box"><strong>+${r.xp}</strong><small>XP</small></div></div>
    <div class="gap-row">${link(attemptBack(a),'Kembali','back','button outline')}
    ${act('start','Ulangi sesi','refresh','button alt',`data-kind="${a.kind}" data-key="${a.key}"`)}
    ${a.transcript?link(pathFor(a.transcript),'Transkrip','headphones','button outline'):''}</div>
    ${r.misses.length?`<section class="miss-list"><h2 class="section-subtitle">Bahas jawaban yang keliru</h2>${r.misses.map(m=>{
      const q=a.questions[m.index];
      return `<details><summary>Soal ${m.index+1} · ${clean(q.prompt)}</summary>
        ${q.passage?`<p lang="ja">${clean(q.passage)}</p>`:''}
        ${q.audio?audioPlayer(q.audio):''}
        <p>Pilihanmu: ${lang(q.options[m.choice])}</p><p><b>Jawaban: ${lang(q.options[m.correctIndex])}</b></p><p>${clean(m.why)}</p>
      </details>`;
    }).join('')}</section>`:''}
    </div></div>`;
}

function setPage(html) { main.innerHTML=html; }
async function render(reset=false) {
  if (!app.state) return;
  const token=++app.renderId;
  app.route=readRoute();
  if (app.route.name!=='quiz') app.attempt=null;
  if (app.route.name!=='deck') app.deck=null;
  chrome();
  if (reset) window.scrollTo({top:0});
  const route=app.route;
  try {
    switch (route.name) {
      case 'home': setPage(renderHome()); break;
      case 'learn': setPage(renderHome(true)); break;
      case 'practice': setPage(renderPractice()); break;
      case 'exams': setPage(renderExams()); break;
      case 'progress': setPage(renderProgress()); break;
      case 'settings': setPage(renderSettings()); break;
      case 'library':
        setPage(libraryMarkup());
        void loadCatalog();
        break;
      case 'lesson':
      case 'doc': {
        const lesson=route.name==='lesson'?lessonById(route.arg):null;
        if (!lesson&&route.name==='lesson') throw new Error('Pelajaran tidak ditemukan.');
        const path=lesson?.path ?? route.arg;
        if (!app.docs.has(path)) setPage(waitView());
        const doc=await loadDocument(path);
        if (token!==app.renderId) return;
        setPage(articleMarkup(doc,lesson));
        for (const table of main.querySelectorAll('.article table')) {
          const wrap=document.createElement('div');
          wrap.className='table-scroll';
          wrap.tabIndex=0;
          table.before(wrap);
          wrap.append(table);
        }
        const anchor=route.query.get('a');
        if (anchor) requestAnimationFrame(()=>document.getElementById(anchor)?.scrollIntoView({block:'start'}));
        break;
      }
      case 'quiz': {
        if (app.attempt?.id!==route.arg) {
          setPage(waitView());
          const draft=await request('/api/attempts/'+encodeURIComponent(route.arg));
          if (token!==app.renderId) return;
          app.attempt=draft;
          chrome();
        }
        setPage(quizMarkup(app.attempt));
        break;
      }
      case 'deck': {
        const mode=route.query.get('mode')==='due'?'due':'new';
        if (!app.deck||app.deck.kind!==route.arg||app.deck.mode!==mode) {
          setPage(waitView());
          const result=await request('/api/deck?'+new URLSearchParams({kind:route.arg,mode}));
          if (token!==app.renderId) return;
          app.deck={...result,kind:route.arg,mode,index:0,flip:false};
        }
        setPage(deckMarkup(app.deck));
        break;
      }
      default: throw new Error('Halaman tidak ditemukan.');
    }
    if (reset&&!route.query.get('a')) main.focus({preventScroll:true});
  } catch(error) {
    if (token===app.renderId) setPage(empty('Halaman belum bisa dibuka',error.message,'info',link('#/home','Kembali ke beranda','home','button alt')));
  }
}
function repaintQuiz() {
  const old=main.querySelector('.quiz-area > audio');
  const moment=old?.currentTime ?? 0;
  const running=old && !old.paused;
  setPage(quizMarkup(app.attempt));
  const now=main.querySelector('.quiz-area > audio');
  if (old&&now&&old.src===now.src&&moment) {
    const resume=()=>{ now.currentTime=moment; if (running) now.play().catch(()=>{}); };
    if (now.readyState>=1) resume();
    else now.addEventListener('loadedmetadata',resume,{once:true});
  }
}
async function refreshDaily(cardId) {
  const zone=dialog.querySelector('#kanji-marks');
  if (zone&&cardId) zone.outerHTML=marksMarkup({id:cardId});
  const bar=document.querySelector('#daily-route');
  if (bar) bar.outerHTML=dailyRouteMarkup();
  if (['home','learn'].includes(app.route.name)) await render();
  else if (app.route.name==='library'&&app.catalog.key==='kanji') await loadCatalog();
}
async function changeSetting(key,value,silent=false) {
  app.state=await request('/api/settings',{[key]:key==='goal'?Number(value):value});
  chrome();
  if (!silent) info('Pengaturan disimpan.');
}
async function finish() {
  const id=app.attempt.id;
  const data=await request('/api/attempts/'+id+'/finish',{});
  app.state=data.state;
  if (app.attempt?.id!==id) return;
  app.attempt=data.attempt;
  chrome();
  setPage(quizMarkup(app.attempt));
  window.scrollTo({top:0});
}
async function selectAnswer(choice) {
  const a=app.attempt;
  if (!a||a.result) return;
  const cur=cursorFor(a);
  if (!a.questions[cur.index].options[choice]||a.feedback?.[cur.index]) return;
  if (a.kind==='exam') {
    const index=cur.index;
    await request('/api/attempts/'+a.id+'/answer',{index,choice});
    a.answers[index]=choice;
    if (app.attempt===a) repaintQuiz();
  } else {
    cur.pending=choice;
    main.querySelectorAll('button[data-action="option"]').forEach(button=>{
      const selected=Number(button.dataset.choice)===choice;
      button.classList.toggle('selected',selected);
      button.setAttribute('aria-pressed',selected?'true':'false');
    });
    main.querySelector('button[data-action="check"]').disabled=false;
  }
}
async function checkAnswer() {
  const a=app.attempt;
  if (!a||a.result) return;
  const cur=cursorFor(a);
  const i=cur.index;
  if (a.kind==='exam') {
    if (a.answers.every(choice=>choice!==null)) { await finish(); return; }
    cur.index = i===a.questions.length-1 ? a.answers.findIndex(x=>x===null) : i+1;
    cur.pending=null;
    repaintQuiz();
    return;
  }
  if (a.feedback[i]) {
    if (a.answers.every(choice=>choice!==null)) { await finish(); return; }
    cur.index=a.answers.findIndex(x=>x===null);
    cur.pending=null;
    repaintQuiz();
    return;
  }
  if (cur.pending===null) return;
  const choice=cur.pending;
  const corrected=await request('/api/attempts/'+a.id+'/answer',{index:i,choice});
  a.answers[i]=choice; a.feedback[i]=corrected;
  if (app.attempt===a) repaintQuiz();
}
async function startAttempt(kind,key) {
  const attempt=await request('/api/attempts',{kind,key});
  app.state=await request('/api/state');
  app.attempt=attempt;
  app.cursors.delete(attempt.id);
  go('#/quiz/'+attempt.id);
}
const handlers={
  async level(el) {
    await changeSetting('level',el.dataset.level,true);
    if (app.route.name==='learn') go('#/learn/'+el.dataset.level);
    else await render();
  },
  expand(el) {
    const id=el.dataset.level;
    if (app.expanded.has(id)) app.expanded.delete(id);
    else app.expanded.add(id);
    return render();
  },
  async 'toggle-theme'() {
    await changeSetting('theme',document.documentElement.dataset.theme==='dark'?'light':'dark',true);
    if (app.route.name==='settings') await render();
  },
  async setting(el) {
    await changeSetting(el.dataset.key,el.dataset.value);
    await render();
  },
  'open-search':openSearch,
  'close-dialog'() { dialog.close(); },
  'catalog-page'(el) { app.catalog.page=Number(el.dataset.page); return loadCatalog(); },
  async bookmark(el) {
    app.state=await request('/api/bookmark',{path:el.dataset.doc});
    info(app.state.bookmarks.includes(el.dataset.doc)?'Materi disimpan.':'Materi dihapus dari daftar simpan.');
    await render();
  },
  async card(el) { paintCard(await request('/api/cards/'+encodeURIComponent(el.dataset.card))); },
  async 'kanji-mark'(el) {
    const id=el.dataset.card, key=el.dataset.key;
    app.state=await request('/api/kanji-mark',{card:id,key,value:el.getAttribute('aria-checked')!=='true'});
    const zone=dialog.querySelector('#kanji-marks');
    if (zone) zone.outerHTML=marksMarkup({id});
    if (['home','learn'].includes(app.route.name)) await render();
    else if (app.route.name==='library') await loadCatalog();
  },
  async 'kanji-daily-toggle'(el) {
    const id=el.dataset.card;
    app.state=await request('/api/kanji-daily',{action:'toggle',card:id});
    await refreshDaily(id);
  },
  async 'kanji-daily-reset'() {
    app.state=await request('/api/kanji-daily',{action:'reset'});
    await refreshDaily(); info('Rute harian direset.');
  },
  async 'kanji-daily-mode'(el) {
    app.state=await request('/api/kanji-daily',{action:'mode',mode:el.dataset.mode});
    await refreshDaily(); info(el.dataset.mode==='auto'?'Reset otomatis tiap hari.':'Reset manual.');
  },
  'stroke-tab'(el) { paintCard(app.detail,el.dataset.view); },
  erase() {
    const canvas=dialog.querySelector('canvas');
    const ctx=canvas.getContext('2d');
    ctx.save(); ctx.resetTransform(); ctx.clearRect(0,0,canvas.width,canvas.height); ctx.restore();
  },
  ghost(el) {
    const char=dialog.querySelector('.ghost-char');
    char.hidden=!char.hidden;
    el.innerHTML=icon('type',17)+(char.hidden?'Tampilkan contoh':'Sembunyikan contoh');
  },
  flip() {
    app.deck.flip=!app.deck.flip;
    setPage(deckMarkup(app.deck));
    main.querySelector('[data-action="flip"]')?.focus({preventScroll:true});
  },
  async rate(el) {
    const deck=app.deck;
    await request('/api/deck/rate',{card:deck.cards[deck.index].id,mode:el.dataset.mode});
    app.state=await request('/api/state');
    if (app.deck!==deck) return;
    deck.index++; deck.flip=false; chrome(); setPage(deckMarkup(deck));
  },
  start(el) { return startAttempt(el.dataset.kind,el.dataset.key); },
  option(el) { return selectAnswer(Number(el.dataset.choice)); },
  check:checkAnswer,
  'jump-question'(el) {
    const cur=cursorFor(app.attempt);
    cur.index=Number(el.dataset.index); cur.pending=null; repaintQuiz();
  },
  'exit-attempt'() {
    const a=app.attempt;
    showDialog('Jeda sesi',`<p class="detail-text">Jawaban yang sudah dikirim tersimpan. Kamu bisa melanjutkan sesi dari halaman latihan.</p><div class="gap-row" style="margin-top:12px">
      ${link(attemptBack(a),'Simpan dan keluar','back','button')}
      ${act('cancel-attempt','Buang sesi','close','button danger')}
      ${act('close-dialog','Tetap di sini','','button outline')}</div>`);
  },
  async 'cancel-attempt'() {
    const a=app.attempt;
    app.state=await request('/api/attempts/'+a.id+'/cancel',{});
    go(attemptBack(a)); info('Sesi dibuang.');
  },
};
async function dispatch(action,el) {
  if (app.lock||!Object.hasOwn(handlers,action)) return;
  app.lock=true;
  try { await handlers[action](el); } catch(error) { info(error.message); }
  finally { app.lock=false; }
}
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-action]');
  if (target) {
    event.preventDefault();
    if (!target.disabled) void dispatch(target.dataset.action,target);
    return;
  }
  if (event.target.closest('a.skip')) {
    event.preventDefault(); main.focus(); return;
  }
  if (event.target.closest('a[href^="#/"]')&&dialog.open) dialog.close();
});
document.addEventListener('submit',event=>{
  if (event.target.id==='profile-form') {
    event.preventDefault();
    void changeSetting('name',new FormData(event.target).get('name')).catch(error=>info(error.message));
  }
});
document.addEventListener('change',event=>{
  if (event.target.id==='catalog-level') {
    app.catalog.level=event.target.value; app.catalog.page=1; void loadCatalog();
  }
});
document.addEventListener('input',event=>{
  if (event.target.id==='catalog-search') {
    app.catalog.q=event.target.value; app.catalog.page=1;
    clearTimeout(catalogTimer); catalogTimer=setTimeout(()=>void loadCatalog(),150);
  } else if (event.target.id==='global-search') {
    clearTimeout(searchTimer);
    const val=event.target.value;
    const id=++app.searchId;
    searchTimer=setTimeout(()=>void loadGlobal(val,id).catch(error=>info(error.message)),150);
  }
});
document.addEventListener('keydown',event=>{
  if (event.target.matches('input, textarea, select, [contenteditable]')) return;
  if ((event.key==='/'||((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'))&&!dialog.open) {
    event.preventDefault(); openSearch(); return;
  }
  if (!dialog.open&&app.route.name==='quiz'&&app.attempt&&!app.attempt.result&&/^[1-4]$/.test(event.key)) {
    event.preventDefault();
    void dispatch('option',{dataset:{choice:String(Number(event.key)-1)}});
  }
});
window.addEventListener('hashchange',()=>void render(true));
dialog.addEventListener('click',event=>{ if (event.target===dialog) dialog.close(); });
(async () => {
  try {
    [app.course,app.state]=await Promise.all([request('/api/course'),request('/api/state')]);
    await render();
  } catch(error) {
    setPage(empty('Kotoba belum bisa dibuka',error.message,'info'));
  }
})();
