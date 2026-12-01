import { config } from './leads-config.js?v=telegram-v2';
import { attributionFromSearch, attributionLink } from './attribution.js';

let allowed = false;
export function applicationAttribution() {
  return allowed ? attributionFromSearch(location.search) : undefined;
}

// Consent lives only in this document. Never put it in a URL or browser storage.
if (config.attributionEnabled === true) {
  const uk = document.documentElement.lang === 'uk';
  const choices = [];
  const originals = new Map();
  const updateLinks = () => {
    for (const link of document.querySelectorAll('a[href]')) {
      if (!originals.has(link)) originals.set(link, link.getAttribute('href'));
      const original = originals.get(link);
      link.setAttribute('href', allowed ? attributionLink(original, location.href) : original);
    }
  };
  const update = value => {
    allowed = value;
    for (const input of choices) input.checked = value;
    updateLinks();
  };
  const choice = (name, navigation) => {
    const box = document.createElement('div');
    box.className = 'attribution-choice fine';
    const label = document.createElement('label');
    label.className = 'consent';
    const input = document.createElement('input');
    input.type = 'checkbox'; input.name = name; input.checked = false;
    choices.push(input);
    label.append(input, document.createTextNode(uk
      ? ' Дозволяю враховувати джерело заявки (необов’язково). '
      : ' Разрешаю учитывать источник заявки (необязательно). '));
    const link = document.createElement('a');
    link.href = '/mypage/privacy/#attribution';
    link.textContent = uk ? 'Докладніше (RU/PL)' : 'Подробнее';
    box.append(label, link);
    const helper = document.createElement('p');
    helper.textContent = navigation
      ? (uk ? 'За згодою загальні UTM-мітки залишаться у внутрішніх посиланнях. На новій сторінці згоду потрібно надати знову.'
        : 'С согласия общие UTM-метки останутся во внутренних ссылках. На новой странице согласие нужно дать снова.')
      : (uk ? 'Відмова не впливає на підбір роботи.' : 'Отказ не влияет на подбор работы.');
    box.append(helper);
    input.addEventListener('change', () => update(input.checked));
    return box;
  };
  // Visible choice before navigation; mirrored in the application, not two purposes.
  const header = document.querySelector('main > header');
  if (header) header.after(choice('attributionNavigationConsent', true));
  const antiSpam = document.querySelector('#candidate-form #anti-spam');
  if (antiSpam) antiSpam.before(choice('attributionConsent', false));
  // BFCache may restore form controls. Never resurrect an earlier opt-in.
  addEventListener('pageshow', () => update(false));
  addEventListener('popstate', () => update(false));
  addEventListener('hashchange', updateLinks);
}
