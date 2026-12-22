// Правка в предложении: js/markup.js, diffWords.
import { diffWords, rewritten } from '../js/markup.js';

const show = (d) => d.map((x) => (x.kind === 'same' ? x.t : x.kind === 'cut' ? `-${x.t}` : `+${x.t}`)).join(' ');

export default function ({ check }) {
  console.log('Правка в предложении (test/markup.js)');
  const is = (mine, right, want, name) => { const got = show(diffWords(mine, right)); check(got === want, `${name}: ${got}`); };
  is('I sent him invoice.', 'I sent him the invoice.', 'I sent him +the invoice.', 'вставка артикля');
  is('We discussed about the plan.', 'We discussed the plan.', 'We discussed -about the plan.', 'лишний предлог');
  is('I tomorrow will send it.', 'I will send it tomorrow.', 'I -tomorrow will send it +tomorrow.', 'перестановка');
  is('the cat sat', 'Could you send me the report?', '+Could +you +send +me the -cat -sat +report?', 'другое предложение');
  is('I tomorrow will send you the report.', 'I will send you the report tomorrow.', 'I -tomorrow will send you the report +tomorrow.', 'точка одна, после последнего слова');
  is('I will send it tomorrow now.', 'I will send it tomorrow.', 'I will send it tomorrow. -now', 'лишнее слово в конце: знак остаётся у последнего нужного');
  check(rewritten('the cat sat', 'Could you send me the report?') && !rewritten('We discussed about the plan.', 'We discussed the plan.'), 'больше половины слов — две строки, иначе правка');
  is("we've got the team’s notes", "We’ve got the team's notes.", "we've got the team’s notes.", 'апострофы, регистр и точка не различие');
  is('I dont know', 'I don’t know.', 'I dont know.', 'пропущенный апостроф');
  is("I don't agree with you", 'I do not agree with you.', "I don't agree with you.", 'сокращение равно полной форме');
  is('', 'Yes.', '+Yes.', 'пустой ввод');
}
