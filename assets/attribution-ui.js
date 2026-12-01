import { config } from './leads-config.js?v=telegram-v2';
import { attributionFromSearch } from './attribution.js';

let choice;
// Parse only for a separately opted-in application, never during navigation.
export function applicationAttribution() {
  return choice?.checked ? attributionFromSearch(location.search) : undefined;
}

const antiSpam = document.querySelector('#candidate-form #anti-spam');
if (config.attributionEnabled === true && antiSpam) {
  const uk = document.documentElement.lang === 'uk';
  const box = document.createElement('div');
  box.className = 'attribution-choice fine';
  const label = document.createElement('label');
  label.className = 'consent';
  choice = document.createElement('input');
  choice.type = 'checkbox'; choice.name = 'attributionConsent'; choice.checked = false;
  label.append(choice, document.createTextNode(uk
    ? ' Дозволяю враховувати джерело заявки (необов’язково). '
    : ' Разрешаю учитывать источник заявки (необязательно). '));
  const link = document.createElement('a');
  link.href = '/mypage/privacy/#attribution';
  link.textContent = uk ? 'Докладніше (RU/PL)' : 'Подробнее';
  const helper = document.createElement('p');
  helper.textContent = uk ? 'Відмова не впливає на підбір роботи.' : 'Отказ не влияет на подбор работы.';
  box.append(label, link, helper);
  antiSpam.before(box);
  // BFCache/history must not silently restore a previous optional opt-in.
  addEventListener('pageshow', () => { choice.checked = false; });
  addEventListener('popstate', () => { choice.checked = false; });
}
