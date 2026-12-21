// Длинные английские предложения задания (больше 90 знаков) набираются мельче. Экраны упражнений об этом не знают.
const SEL = '.cloze, .tf-text, .tf-ru, .reply-line, .wrong-sentence, .task .ru';
export const LONG = 90;

export function watchLongText(root) {
  const fit = () => {
    for (const el of root.querySelectorAll(SEL)) el.classList.toggle('long', el.textContent.trim().length > LONG);
  };
  new MutationObserver(fit).observe(root, { childList: true, subtree: true });
  fit();
}
