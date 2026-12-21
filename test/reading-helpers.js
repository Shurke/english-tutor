// Небольшие помощники проверок модуля «Чтение».
export const exerciseStepCheck = (step, q) => step.answer === q.answer && step.options.every((o, i) => o === q.options[i]) && step.explain === q.explain;
