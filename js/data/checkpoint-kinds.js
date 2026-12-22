// Вид ошибки (js/mistakes.js, KINDS) каждого задания с вводом в контрольной (js/data/checkpoint.js): вариант → навык →
// 10 видов по порядку заданий. Размечено по смыслу note: какое правило задание проверяет. Без DOM (проверяет test/checkpoint.js).
export default {
  A: {
    transform: ['conditionals', 'modals', 'passive', 'emphasis', 'inversion', 'passive', 'gerund', 'inversion', 'connectors', 'collocation'],
    cloze: ['collocation', 'inversion', 'prepositions', 'modals', 'future', 'connectors', 'inversion', 'conditionals', 'prepositions', 'subjunctive'],
    wordform: ['word-form', 'word-form', 'word-form', 'word-form', 'word-form', 'word-form', 'word-form', 'word-form', 'word-form', 'word-form'],
  },
  B: {
    transform: ['modals', 'gerund', 'word-choice', 'conditionals', 'connectors', 'gerund', 'passive', 'verb-form', 'passive', 'register'],
    cloze: ['collocation', 'verb-form', 'idioms', 'collocation', 'collocation', 'subjunctive', 'collocation', 'inversion', 'clauses', 'collocation'],
    wordform: ['word-form', 'word-form', 'word-form', 'word-form', 'word-form', 'word-form', 'word-form', 'word-form', 'word-form', 'word-form'],
  },
  C: {
    transform: ['modals', 'inversion', 'passive', 'emphasis', 'emphasis', 'subjunctive', 'clauses', 'subjunctive', 'gerund', 'nominal'],
    cloze: ['prepositions', 'connectors', 'conditionals', 'clauses', 'collocation', 'prepositions', 'idioms', 'inversion', 'word-choice', 'collocation'],
    wordform: ['word-form', 'word-form', 'word-form', 'word-form', 'word-form', 'word-form', 'word-form', 'word-form', 'word-form', 'word-form'],
  },
};
