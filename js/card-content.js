// Содержимое карточки слова или выражения по id повторения: одно и то же на странице #/progress/<id> и в окне (js/card-ui.js).
import { h } from './dom.js';
import * as S from './srs.js';
import * as W from './words.js';
import * as I from './idioms.js';
import * as V from './irregular.js';
import * as G from './phrases.js';
import * as DP from './depth.js';
import * as E from './everyday.js'; // источник «e:»
import './myphrases.js'; // источник «u:»
import { depthCard } from './depth-ui.js';
import { phraseCard } from './phrases-ui.js';
import { verbCard } from './irregular-ui.js';
import { wordCard } from './words-ui.js';
import { idiomCard } from './idioms-ui.js';
import { speakButton } from './exercise-ui.js';

/** Свои и повседневные фразы: то, что знает источник повторений. */
function own(id) {
  const label = /^[ue]:/.test(id) ? S.sourceOf(id)?.label(id) : null;
  if (!label) return null;
  const it = S.sourceOf(id).getItem(id), everyday = id.startsWith('e:') ? E.getItem(id) : null;
  return { title: label.text, el: h('div', { class: 'xcard wcard' },
    h('div', { class: 'stem' }, h('span', { class: 'stem-text phrase-text', lang: 'en' }, label.text), speakButton(label.text, 'Произнести')),
    h('p', { class: 'wc-ru' }, label.sub),
    it.ex ? h('p', { class: 'wc-ex', lang: 'en' }, it.ex) : null,
    everyday?.exRu ? h('p', { class: 'wc-exru' }, everyday.exRu) : null) };
}

/** { title, el } или null, если такой карточки нет. */
export function cardFor(id) {
  const word = W.getWord(id), idiom = word ? null : I.getIdiom(id), verb = word || idiom ? null : V.getVerb(id);
  const phrase = G.getPhrase(id), depth = DP.getItem(id);
  if (depth) return { title: DP.describeText(depth), el: depthCard(depth) };
  if (!word && !idiom && !verb && !phrase) return own(id);
  const el = word ? wordCard(word, W.listById(word.list).pos) : idiom ? idiomCard(idiom) : phrase ? phraseCard(phrase) : verbCard(verb);
  return { title: word?.w ?? idiom?.en ?? phrase?.en ?? verb.base, el };
}
