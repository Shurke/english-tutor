// js/grammar-slips.js не имеет права ошибаться: прогоняем правила по всему верному английскому приложения —
// принимаемые ответы (шаблоны в развёртке), near, тексты для чтения, сериал, диалоги, примеры. Ни одного срабатывания.
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { slips } from '../js/grammar-slips.js';
import { parseTemplate } from '../js/answer-graph.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.js') ? [join(dir, e.name)] : []));
// под этими ключами лежит намеренно неверный английский (или не английский вовсе)
const WRONG = /^(traps|wrong|bad|options|choices|distractors|fix|words|say|pseudo|mistake|mistakes)$/i;

let seed = 7;
const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n;
const walkTemplate = (items) => items.map((x) => (typeof x === 'string' ? x : walkTemplate(x.alts[rnd(x.alts.length)]))).join(' ');
const expand = (t, times) => [...new Set(Array.from({ length: times }, () => walkTemplate(parseTemplate(t))))];

async function english() {
  const out = new Set(), seen = new Set();
  const add = (s) => { if (typeof s === 'string' && /[a-z]{2}\s+[a-z]/i.test(s) && !/[а-яё]|___/i.test(s)) out.add(s); };
  const walk = (o) => {
    if (typeof o === 'string') return add(o);
    if (!o || typeof o !== 'object' || seen.has(o)) return;
    seen.add(o);
    if (o instanceof Map || o instanceof Set) { for (const v of o.values()) walk(v); return; }
    // в choose и fix неверные варианты лежат рядом с верным
    if (/^(choose|fix|pick)$/.test(o.goal ?? o.type ?? '')) return;
    if (Array.isArray(o.accept) || Array.isArray(o.near)) {
      const [pre, post] = typeof o.text === 'string' && o.text.includes('___') ? o.text.split('___') : [o.before ?? '', o.after ?? ''];
      const list = [...(o.answers ?? []), ...(o.accept ?? []), ...(o.near ?? []).flatMap((n) => n.answers ?? [])];
      for (const t of list) for (const x of expand(t, 40)) add(`${pre} ${x} ${post}`.trim());
    }
    for (const [k, v] of Object.entries(o)) {
      if (WRONG.test(k) || k === 'accept' || k === 'near') continue;
      walk(v);
    }
  };
  const top = ['lessons', 'everyday', 'checkpoint', 'story', 'reading', 'phrases', 'turnarounds', 'upgrade', 'synonyms', 'idioms'].map((n) => join(ROOT, `js/${n}.js`));
  for (const f of [...files(join(ROOT, 'js/data')), ...top]) walk({ ...(await import(pathToFileURL(f))) });
  return [...out];
}

export default async function testSlips({ check }) {
  console.log('ошибки, неверные всегда');
  const lines = await english();
  const bad = lines.flatMap((s) => slips(s).map((f) => `${s.slice(0, 160)} → ${f.say}`));
  check(lines.length > 3000 && !bad.length, `${lines.length} строк верного английского: срабатываний ${bad.length}${bad.slice(0, 40).map((x) => `\n      ${x}`).join('')}`);

  const wrong = ['Did she knew it', 'Seldom do our guests complains', 'Does it looks good', 'Did me met him', 'I did not went', 'You will to call me',
    'I could slept', 'I want to works here', 'Hardly had we land', 'Have I saw it', 'There is two strong candidates', 'We had a long meetings',
    'I have two interview', 'How much people came', 'They was late', 'He arrive at nine', 'I hardly never go', 'There wasn’t nobody',
    'Speak more slower', 'We goed home', 'Despite of the rain', 'In case if you need it', 'Let us discuss about money'];
  const missed = wrong.filter((s) => !slips(s).length);
  check(!missed.length, `настоящие ошибки названы${missed.length ? `, кроме: ${missed.join(' | ')}` : ''}`);
  const fine = ['Never did I see such a thing', 'Seldom have our guests complained', 'Only had he arrived late', 'Little does she know',
    'When will they make a decision?', 'The work I did changed everything', 'All I had went into it', 'If I were you', 'I suggest he go now',
    'The advice I gave you was good', 'Have him call me', 'Had we left earlier, we would be there', 'What I did was leave', 'Does your work suit you',
    'From May to June', 'Those who did it knew the risks', 'What did the damage was the flood', 'Those who never did it went home',
    'Does the report John wrote include it', 'Doing what we can helps', 'My wife and I were there', 'We discussed about ten candidates',
    'I know how much emails stress him', 'How much people earn varies', 'We have rose bushes', 'At ten interview with HR', 'There is a lot of news', 'Let it go', 'Can he and she come', 'It is not nothing', 'I need more faster computers'];
  // новые правила: ошибки и по десятку коварных верных предложений на каждое
  const wrong2 = ['All what we need is time', 'Despite he was tired, he stayed', 'In spite of it is late we go', 'How many people did have come', 'He did paid the bill', 'She does is a teacher',
    'Why you are leaving?', 'How long you have lived here?', 'Why she not called?', 'How does work this lamp?', 'What does cost your ticket?', 'I hardly ever don’t sleep', 'Nobody didn’t come', 'I am really want a break', 'They are very need help', 'I’m really like to swim'];
  const missed2 = wrong2.filter((s) => !slips(s).length);
  check(!missed2.length, `ещё классы ошибок названы${missed2.length ? `, кроме: ${missed2.join(' | ')}` : ''}`);
  fine.push(
    // all what
    'Above all what we need is rest', 'After all what we did, he left', 'I told them all what I knew', 'First of all what we want is clarity', 'I showed you all what we had', 'Tell us all what you saw', 'He gave them all what they asked for', 'In all what I enjoyed most was the food', 'That is all we know', 'After all, what you say is true',
    // despite
    'Despite it being late we stayed', 'Despite what he said, we left', 'Despite the work he did, it failed', 'Despite his being tired he stayed', 'Despite it all he smiled', 'In spite of what they were told they came', 'Despite that, he was happy', 'Despite me, they won', 'Despite everything she did not quit', 'She left in spite of herself',
    // do + форма
    'I did have a problem', 'What he does is art', 'The work she did helped us', 'All she does is sleep', 'We did have come-and-go access', 'They did have reserved seats', 'She did paid work abroad', 'The favour Ann did made a difference', 'What I did was wrong', 'He did his best', 'She does have gone-off milk in the fridge',
    // вопросы
    'How you did it?', 'What you have is enough?', 'What we do matters, right?', 'Who do you think you are?', 'Why are you leaving?', 'How long have you lived here?', 'Who I am is my business', 'When I am gone, will you stay?', 'What she said is true?', 'Who can we ask?', 'Why not call her?', 'What you see is what you get?',
    // how does look
    'How does work affect your health?', 'How does look matter here?', 'How does this printer work?', 'How does work the next day feel after a party?', 'What does work mean to you?', 'What does cost the company money is turnover', 'How much does the ticket cost?', 'How does your new office look?', 'What work do you do?', 'How does the look of it strike you?',
    // двойное отрицание
    'I hardly ever eat out', 'Saying never does not help', 'How we do this?', 'I never do the dishes', 'Nobody doesn’t like cake', 'If you never try, you don’t know', 'He hardly did a thing', 'Never have I seen it', 'I can hardly not notice it', 'Nobody does it better', 'She never did like him', 'Hardly anyone doesn’t know him',
    // am really
    'He is very like his father', 'I am really like my mother', 'She is really in need of help', 'I am very much in the know', 'They are really wanted here', 'I am really wanting a coffee', 'He is very knowledgeable', 'We are very like-minded', 'You are really needed', 'I am very like that');
  const claimed = fine.flatMap((s) => slips(s).map((f) => `${s} → ${f.say}`));
  check(!claimed.length, `верное не трогаем${claimed.length ? `: ${claimed.join(' | ')}` : ''}`);
}
