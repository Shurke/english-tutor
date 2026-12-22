// Настройки и «Проверить свой текст»: грузятся только когда их открывают.
import { renderCheck as check, renderSettings as letters } from './letters-ui.js';
import { quickSettingsCard } from './quick-settings.js';
import { soundSettingsCard } from './sound.js';
import { backupSettingsCard } from './backup-ui.js';
import { disputesCard } from './disputes.js';

export const renderCheck = check;

export function renderSettings(host) {
  letters(host);
  // порядок групп: Тема, Сколько заданий в день, Быстрое занятие, Примеры к словам, Звуки ответов, Ваши данные
  host.querySelector('#goal-status').closest('.card').after(quickSettingsCard());
  const data = host.querySelector('#data-group');
  data.before(soundSettingsCard());
  data.querySelector('p').after(backupSettingsCard());
  const disputes = disputesCard();
  if (disputes) data.append(disputes);
}
