// Оглавление сериала. Не править руками: node test/story-import.js <папка>.
export default [
  { n: 1, title: "An Umbrella, Green", teaser: "Джоан работает в бюро находок. Ей приходит заявление о зонте, который ещё никто не потерял.", minutes: 7, writes: ["w1"], load: () => import('./ep01.js') },
  { n: 2, title: "The Man in the Gray Hat", teaser: "Раск отвечает на письмо. Джоан садится в автобус номер 9, чтобы посмотреть, как он потеряет очки.", minutes: 8, writes: ["w2"], load: () => import('./ep02.js') },
  { n: 3, title: "One Word, Metal, with Holes", teaser: "Как вернуть человеку слово? На полке между шляпами и костылями появляется новый раздел.", minutes: 8, writes: ["w3"], load: () => import('./ep03.js') },
  { n: 4, title: "We Regret", teaser: "У Джоан дома лежат четыре коробки из закрытой газеты. В одной из них — письмо, которое она сама написала.", minutes: 8, writes: ["w4"], load: () => import('./ep04.js') },
  { n: 5, title: "On Purpose", teaser: "Джоан приходит на Олдер-стрит без приглашения. Раск рассказывает, почему вычеркнул дочь.", minutes: 8, writes: ["w5"], load: () => import('./ep05.js') },
  { n: 6, title: "One Man, Gray Overcoat", teaser: "Четверг, десятое декабря. Метель. В 17:41 щель в двери молчит.", minutes: 9, writes: ["w6"], load: () => import('./ep06.js') },
  { n: 7, title: "Found By", teaser: "Джоан каждый день говорила этой женщине одну и ту же фразу и ни разу не спросила, как её зовут.", minutes: 12, writes: ["w7"], load: () => import('./ep07.js') },
  { n: 8, title: "Correction", teaser: "Четыре строки, которые нужно было напечатать шесть лет назад.", minutes: 10, writes: ["w8"], load: () => import('./ep08.js') },
];
