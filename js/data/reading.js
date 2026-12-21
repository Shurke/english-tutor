// Тексты модуля «Чтение»: 24 собственных делового текста (американский английский), 8 уровня B2+ и 16 уровня C1.
// Поля текста: id, title (рус.), genre (рус.), level ('b2' | 'c1'), paras, gloss [{ en, ru }], questions, summary, points.
// Части лежат в reading-a/b/c.js; gloss там записан парами [en, ru], здесь приводится к объектам.
import A from './reading-a.js';
import B from './reading-b.js';
import C from './reading-c.js';

export default [...A, ...B, ...C].map((t) => ({ ...t, gloss: t.gloss.map(([en, ru]) => ({ en, ru })) }));
