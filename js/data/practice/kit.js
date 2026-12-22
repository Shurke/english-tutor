// Конструкторы заданий банка: те же шаги, что в уроках. Ответ с вводом — translate, transform, cloze (js/data/input-kit.js),
// собрать предложение — order. Пояснение — последний аргумент (у transform, cloze и translate после него extra: accept, near, traps).
// Лишний аргумент — ошибка: второй объект с ловушками молча не загрузился бы.
import { transform, cloze, translate, wordform } from '../input-kit.js';
import { order } from '../../lessons.js';

const strict = (make, max) => (...args) => {
  if (args.length > max) throw new Error(`лишний аргумент в задании банка: ${args[0]}`);
  return make(...args);
};
export const T = strict((...a) => transform(...a), 7);
export const C = strict((...a) => cloze(...a), 4);
export const Q = strict((...a) => translate(...a), 4);
export const W = strict((...a) => wordform(...a), 5);
export const O = strict((...a) => order(...a), 3);
