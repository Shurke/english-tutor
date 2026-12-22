// Офлайн и мгновенный запуск: файлы версии неизменны, поэтому отдаются из кэша без перепроверки по сети.
// Обновление приходит только через новый sw.js: после изменения любого файла приложения меняйте VERSION.
// Страница, открытая до обновления, до перезагрузки читает кэш своей версии: модули двух версий не смешиваются.
const VERSION = 'english-tutor-v111';
const ASSETS = [
  'js/deck-row.js', 'js/reload.js',
  './', 'index.html', 'css/style.css', 'js/app.js', 'js/lessons.js', 'js/check.js', 'js/progress.js',
  'js/data/idioms.js',
  'css/words.css', 'css/idioms.css', 'js/idioms.js', 'js/idioms-ui.js', 'js/deck-ui.js', 'js/srs.js', 'js/srs-store.js', 'js/words.js', 'js/recall.js', 'js/speak.js', 'js/dom.js', 'js/exercise-ui.js', 'js/words-ui.js', 'js/review-ui.js',
  'js/data/verbs.js', 'js/synonyms.js', 'js/data/synonyms.js', 'js/data/synonyms-nouns.js', 'js/data/synonyms-adjectives.js', 'js/topics.js', 'js/topics-ui.js', 'js/data/ex/hr-verbs.js', 'js/data/ex/hr-nouns.js', 'js/data/ex/hr-adjectives.js', 'js/data/ex/tech-verbs.js', 'js/data/ex/tech-nouns.js', 'js/data/ex/tech-adjectives.js', 'js/data/ex/life-verbs.js', 'js/data/ex/life-nouns.js', 'js/data/ex/life-adjectives.js', 'js/data/nouns.js', 'js/data/adjectives.js',
  'css/letters.css', 'js/letters-ui.js', 'js/writecheck.js', 'js/ai.js', 'js/store.js', 'js/data/letters.js',
  'css/polish.css', 'js/activity.js', 'js/activity-store.js', 'js/activity-ui.js', 'js/fx.js', 'js/pwa.js', 'js/plan.js',
  'js/home-ui.js', 'js/tracks.js',
  'js/section-status.js',
  'js/lesson-resume.js',
  'js/features.js', 'js/theme.js',
  'js/answer-check.js', 'js/typed-ui.js',
  'css/exercise.css', 'css/summary.css', 'js/summary-ui.js', 'js/session-memory.js', 'js/answer-ui.js', 'js/answer-info.js', 'js/answer-attempt.js', 'js/markup.js', 'js/sound.js', 'js/session-bar.js', 'css/input.css', 'js/data/input-kit.js', 'js/data/input-grammar.js', 'js/data/input-order.js', 'js/data/input-translate.js',
  'js/card-id.js', 'js/practice.js', 'js/data/practice/kit.js', 'js/data/practice/statement.js', 'js/data/practice/objects.js', 'js/data/practice/adverbs.js', 'js/data/practice/questions.js', 'js/data/practice/inversion.js', 'js/data/practice/adj-order.js', 'js/data/practice/clauses.js', 'js/data/practice/emphasis.js', 'js/data/practice/word-form.js', 'js/data/practice/collocation.js', 'js/data/practice/idioms.js',
  'css/surface.css', 'js/press.js', 'css/motion.css', 'js/motion.js', 'js/viewport.js',
  'js/icons.js', 'css/tabs.css', 'js/tabs.js', 'js/progress-stats.js', 'js/progress-ui.js', 'css/progress.css',
  'js/data/advanced.js', 'js/data/advanced2.js', 'js/arrange-ui.js', 'js/precheck.js', 'js/precheck-ui.js', 'css/advanced.css',
  'css/checkpoint.css', 'js/checkpoint.js', 'js/checkpoint-ui.js', 'js/path-ui.js', 'js/data/checkpoint.js',
  'js/checkpoint-work.js', 'js/checkpoint-review-ui.js', 'js/data/checkpoint-kinds.js',
  'js/data/grammar.js', 'js/data/irregular.js', 'js/irregular.js', 'js/irregular-ui.js', 'js/forms-input.js', 'css/grammar.css',
  'js/quick.js', 'js/quick-ui.js', 'js/quick-settings.js', 'js/lesson-cards.js', 'js/step-ui.js', 'js/drag.js', 'css/quick.css',
  'css/screens.css', 'js/data/general.js', 'js/data/phrases.js', 'js/phrases.js', 'js/phrases-ui.js',
  'js/placement.js', 'js/placement-ui.js',
  'js/myphrases.js', 'js/myphrases-ui.js', 'js/backup.js', 'js/backup-ui.js',
  'css/depth.css', 'js/data/depth.js', 'js/data/depth-extra.js', 'js/depth.js', 'js/depth-ui.js',
  'css/upgrade.css', 'js/upgrade.js', 'js/upgrade-ui.js', 'js/timed.js', 'js/data/upgrade.js',
  'js/dictation.js', 'js/dictation-ui.js',
  'css/reading.css', 'js/reading.js', 'js/reading-ui.js', 'js/data/reading.js', 'js/data/reading-kit.js', 'js/data/reading-a.js', 'js/data/reading-b.js', 'js/data/reading-c.js',
  'css/everyday.css', 'js/everyday.js', 'js/everyday-ui.js', 'js/everyday-audio.js', 'js/everyday-progress.js', 'js/data/everyday/home.js', 'js/data/everyday/food.js',
  'js/data/everyday/travel.js',
  'js/data/everyday/health.js',
  'js/data/everyday/social.js',
  'js/data/everyday/shopping.js',
  'js/data/everyday/housing.js',
  'js/data/everyday/leisure.js',
  'js/data/story/ep01.js', 'js/data/story/ep02.js', 'js/data/story/ep03.js', 'js/data/story/ep04.js', 'js/data/story/ep05.js', 'js/data/story/ep06.js', 'js/data/story/ep07.js', 'js/data/story/ep08.js', // серии сериала (пишет test/story-import.js)
  'css/story.css', 'js/story.js', 'js/story-ui.js', 'js/story-audio.js', 'js/story-entry.js', 'js/data/story/index.js', 'js/data/story/lexicon.js',
  'js/normalize-en.js', 'js/answer-graph.js', 'js/answer-diag.js', 'js/grammar-slips.js', 'js/word-forms.js', 'js/disputes.js',
  'js/pen.js', 'js/long-text.js', 'js/theory.js', 'js/home-preview.js',
  'js/next-task.js', 'js/task-text.js', 'js/placement-migrate.js', 'js/turnaround-ui.js',
  'js/word-wall.js',
  'js/memory.js', 'js/mistakes.js', 'js/learner.js', 'js/learner-store.js', 'js/answer-log.js', 'js/turnarounds.js', 'js/coach-words.js', 'js/coach.js',
  'js/first-ui.js', 'css/firstrun.css', 'css/settings.css',
  'js/coach-session.js', 'js/coach-ui.js', 'js/insights.js',
  'js/lesson-ui.js', 'js/settings-ui.js', 'js/home-data.js', 'js/home-cache.js',
  'js/search.js', 'js/search-data.js', 'js/search-ui.js', 'js/search-entry.js',
  'css/card.css', 'js/card-content.js', 'js/card-ui.js', 'js/tap-words.js',
  'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

// Какая открытая страница на каком старом кэше. Лежит в кэше: браузер вправе остановить воркер в любой момент.
const PINS = 'english-tutor-pins';
const versionOf = (name) => Number(/^english-tutor-v(\d+)$/.exec(name)?.[1] ?? NaN);
let pins = null;
const readPins = () => (pins ??= caches.open(PINS).then((c) => c.match('pins')).then((r) => (r ? r.json() : {})).catch(() => ({})));
const writePins = async (map) => (await caches.open(PINS)).put('pins', new Response(JSON.stringify(map)));
const openPages = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).map((c) => c.id);

/**
 * Страницы, открытые на прежней версии, остаются на её кэше. Записывается ещё при установке: запрос может прийти
 * новому воркеру раньше, чем тот обработает activate.
 */
async function pinOpenPages() {
  const old = (await caches.keys()).filter((k) => k !== VERSION && versionOf(k) >= 0).sort((a, b) => versionOf(b) - versionOf(a));
  const was = await caches.open(PINS).then((c) => c.match('pins')).then((r) => (r ? r.json() : {}));
  const next = {};
  for (const id of await openPages()) {
    const name = old.includes(was[id]) ? was[id] : old[0]; // кто пережил два обновления, остаётся на самом первом
    if (name) next[id] = name;
  }
  await writePins(next);
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
    .then(pinOpenPages)
    .then(() => self.skipWaiting()));
});

// Убрать кэши, которые больше никто не читает, и забрать открытые страницы.
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const open = new Set(await openPages()), was = await readPins();
    const next = Object.fromEntries(Object.entries(was).filter(([id]) => open.has(id)));
    await writePins(next);
    const keep = new Set([VERSION, PINS, ...Object.values(next)]);
    await Promise.all((await caches.keys()).filter((k) => !keep.has(k)).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  const page = e.request.mode === 'navigate';
  e.respondWith((async () => {
    // переход на страницу всегда открывает свежую версию
    const name = (!page && (await readPins())[e.clientId]) || VERSION;
    const cache = await caches.open(name);
    const hit = await cache.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    // Нет в кэше: берём из сети мимо HTTP-кэша браузера, чтобы не подмешать старый файл.
    try {
      const res = await fetch(e.request, page ? undefined : { cache: 'no-cache' });
      if (res.ok && res.type === 'basic' && name === VERSION) e.waitUntil(cache.put(e.request, res.clone()));
      return res;
    } catch {
      // Нет и сети: страницу открываем из кэша главной (любой адрес приложения — это index.html),
      // а для прочего отдаём честную ошибку 504, а не «сломанный» ответ.
      if (page) return (await cache.match('index.html')) || Response.error();
      return new Response('', { status: 504, statusText: 'Offline' });
    }
  })());
});
