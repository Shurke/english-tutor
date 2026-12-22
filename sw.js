// Офлайн и мгновенный запуск: отвечаем из кэша сразу, а свежую версию тихо докачиваем в фоне
// (stale-while-revalidate). Обновление видно со следующего открытия; после изменения файлов меняйте VERSION.
const VERSION = 'english-tutor-v95';
const ASSETS = [
  'js/deck-row.js',
  './', 'index.html', 'css/style.css', 'js/app.js', 'js/lessons.js', 'js/check.js', 'js/progress.js',
  'js/data/idioms.js',
  'css/words.css', 'css/idioms.css', 'js/idioms.js', 'js/idioms-ui.js', 'js/deck-ui.js', 'js/srs.js', 'js/srs-store.js', 'js/words.js', 'js/speak.js', 'js/dom.js', 'js/exercise-ui.js', 'js/words-ui.js', 'js/review-ui.js',
  'js/data/verbs.js', 'js/synonyms.js', 'js/data/synonyms.js', 'js/data/synonyms-nouns.js', 'js/data/synonyms-adjectives.js', 'js/topics.js', 'js/topics-ui.js', 'js/data/ex/hr-verbs.js', 'js/data/ex/hr-nouns.js', 'js/data/ex/hr-adjectives.js', 'js/data/ex/tech-verbs.js', 'js/data/ex/tech-nouns.js', 'js/data/ex/tech-adjectives.js', 'js/data/ex/life-verbs.js', 'js/data/ex/life-nouns.js', 'js/data/ex/life-adjectives.js', 'js/data/nouns.js', 'js/data/adjectives.js',
  'css/letters.css', 'js/letters-ui.js', 'js/writecheck.js', 'js/ai.js', 'js/store.js', 'js/data/letters.js',
  'css/polish.css', 'js/activity.js', 'js/activity-store.js', 'js/activity-ui.js', 'js/fx.js', 'js/pwa.js', 'js/plan.js',
  'js/home-ui.js', 'js/tracks.js',
  'js/section-status.js',
  'js/lesson-resume.js',
  'js/features.js', 'js/theme.js',
  'js/answer-check.js', 'js/typed-ui.js',
  'css/exercise.css', 'css/summary.css', 'js/summary-ui.js', 'js/session-memory.js', 'js/answer-ui.js', 'js/answer-info.js', 'js/answer-attempt.js', 'js/markup.js', 'js/sound.js', 'js/session-bar.js', 'css/input.css', 'js/data/input-kit.js', 'js/data/input-grammar.js', 'js/data/input-order.js', 'js/data/input-translate.js',
  'js/card-id.js', 'js/practice.js', 'js/data/practice/kit.js', 'js/data/practice/statement.js', 'js/data/practice/objects.js', 'js/data/practice/adverbs.js', 'js/data/practice/questions.js', 'js/data/practice/inversion.js', 'js/data/practice/adj-order.js', 'js/data/practice/clauses.js', 'js/data/practice/emphasis.js',
  'css/surface.css', 'js/press.js', 'css/motion.css', 'js/motion.js', 'js/viewport.js',
  'js/icons.js', 'css/tabs.css', 'js/tabs.js', 'js/progress-stats.js', 'js/progress-ui.js', 'css/progress.css',
  'js/data/advanced.js', 'js/data/advanced2.js', 'js/arrange-ui.js', 'js/precheck.js', 'js/precheck-ui.js', 'css/advanced.css',
  'css/checkpoint.css', 'js/checkpoint.js', 'js/checkpoint-ui.js', 'js/path-ui.js', 'js/data/checkpoint.js',
  'js/data/grammar.js', 'js/data/irregular.js', 'js/irregular.js', 'js/irregular-ui.js', 'js/forms-input.js', 'css/grammar.css',
  'js/quick.js', 'js/quick-ui.js', 'js/quick-settings.js', 'js/lesson-cards.js', 'js/step-ui.js', 'css/quick.css',
  'css/general.css', 'js/data/general.js', 'js/data/phrases.js', 'js/phrases.js', 'js/phrases-ui.js',
  'css/placement.css', 'js/placement.js', 'js/placement-ui.js', 'js/data/pseudowords.js',
  'css/myphrases.css', 'js/myphrases.js', 'js/myphrases-ui.js', 'js/backup.js', 'js/backup-ui.js',
  'css/depth.css', 'js/data/depth.js', 'js/depth.js', 'js/depth-ui.js',
  'css/upgrade.css', 'js/upgrade.js', 'js/upgrade-ui.js', 'js/timed.js', 'js/data/upgrade.js',
  'css/dictation.css', 'js/dictation.js', 'js/dictation-ui.js',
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
  'js/next-task.js', 'js/task-text.js', 'js/turnaround-ui.js',
  'js/word-wall.js',
  'js/memory.js', 'js/mistakes.js', 'js/learner.js', 'js/learner-store.js', 'js/answer-log.js', 'js/turnarounds.js', 'js/coach-words.js', 'js/coach.js',
  'js/first-ui.js', 'css/firstrun.css', 'css/settings.css',
  'js/coach-session.js', 'js/coach-ui.js', 'js/insights.js',
  'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    // мимо HTTP-кэша браузера (no-cache = сверка по ETag), иначе можно надолго закэшировать смесь старых и новых модулей
    const net = fetch(e.request, e.request.mode === 'navigate' ? undefined : { cache: 'no-cache' })
      .then((res) => { if (res.ok && res.type === 'basic') cache.put(e.request, res.clone()); return res; })
      .catch(() => hit);
    if (hit) { e.waitUntil(net); return hit; }
    // Нет в кэше и нет сети: страницу открываем из кэша главной (любой адрес приложения — это index.html),
    // а для прочего отдаём честную ошибку 504, а не «сломанный» ответ.
    const res = await net;
    if (res) return res;
    if (e.request.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
    return new Response('', { status: 504, statusText: 'Offline' });
  }));
});
