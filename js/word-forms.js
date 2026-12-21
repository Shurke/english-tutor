// Формы слова: неправильные глаголы из данных и правила (-s/-es/-ies, -ed/-d/-ied, -ing, удвоение согласной). Без DOM.
export const IRREGULAR = {
  repay: ['repaid'], freeze: ['froze', 'frozen'], bring: ['brought'], build: ['built'], buy: ['bought'],
  choose: ['chose', 'chosen'], cut: ['cut'], deal: ['dealt'], draw: ['drew', 'drawn'], drive: ['drove', 'driven'],
  feed: ['fed'], feel: ['felt'], find: ['found'], forbid: ['forbade', 'forbidden'], forecast: ['forecast'],
  foresee: ['foresaw', 'foreseen'], get: ['got', 'gotten'], give: ['gave', 'given'], hold: ['held'], keep: ['kept'],
  lead: ['led'], lend: ['lent'], let: ['let'], make: ['made'], mean: ['meant'], overtake: ['overtook', 'overtaken'],
  overrun: ['overran'], pay: ['paid'], put: ['put'], read: ['read'], rebuild: ['rebuilt'], redo: ['redid', 'redone'],
  run: ['ran'], say: ['said'], see: ['saw', 'seen'], seek: ['sought'], sell: ['sold'], send: ['sent'], set: ['set'],
  shed: ['shed'], show: ['shown'], shrink: ['shrank', 'shrunk'], spend: ['spent'], spread: ['spread'],
  stand: ['stood'], strike: ['struck'], take: ['took', 'taken'], teach: ['taught'], tell: ['told'],
  think: ['thought'], undergo: ['underwent', 'undergone'], undertake: ['undertook', 'undertaken'],
  understand: ['understood'], undo: ['undid', 'undone'], upset: ['upset'], win: ['won'],
  withdraw: ['withdrew', 'withdrawn'], write: ['wrote', 'written'], overcome: ['overcame'], bear: ['bore', 'borne'],
  begin: ['began', 'begun'], break: ['broke', 'broken'], bid: ['bid'], burst: ['burst'], cost: ['cost'],
  fall: ['fell', 'fallen'], grow: ['grew', 'grown'], hide: ['hid', 'hidden'], hit: ['hit'], lay: ['laid'],
  lose: ['lost'], meet: ['met'], rise: ['rose', 'risen'], speak: ['spoke', 'spoken'], steal: ['stole', 'stolen'],
  swear: ['swore', 'sworn'], throw: ['threw', 'thrown'], wear: ['wore', 'worn'], withhold: ['withheld'],
  uphold: ['upheld'], mislead: ['misled'], override: ['overrode', 'overridden'], oversee: ['oversaw', 'overseen'],
  lead: ['led'], sit: ['sat'], spin: ['spun'], bind: ['bound'], bet: ['bet'], become: ['became'], come: ['came'],
  do: ['did', 'done'], go: ['went', 'gone'], know: ['knew', 'known'], leave: ['left'], offset: ['offset'],
  reset: ['reset'], undercut: ['undercut'], shut: ['shut'], split: ['split'], quit: ['quit'],
  rewrite: ['rewrote', 'rewritten'], resell: ['resold'], retell: ['retold'], unwind: ['unwound'],
  withstand: ['withstood'], foretell: ['foretold'], ring: ['rang', 'rung'], hurt: ['hurt'], lie: ['lay', 'lain'],
};

export function formsOf(w) {
  const s = new Set([w, w + 's', w + 'es', w + 'ed', w + 'ing']);
  if (/e$/.test(w)) { s.add(w + 'd'); s.add(w.slice(0, -1) + 'ing'); }
  if (/[^aeiou]y$/.test(w)) { const st = w.slice(0, -1); s.add(st + 'ies'); s.add(st + 'ied'); }
  const last = w.slice(-1);
  s.add(w + last + 'ed'); s.add(w + last + 'ing');
  for (const f of IRREGULAR[w] ?? []) s.add(f);
  return [...s];
}
