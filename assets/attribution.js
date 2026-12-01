// Public campaign taxonomy, not visitor identifiers. Extend only after owner review.
export const ATTRIBUTION_NOTICE = 'mypage-attribution-2026-12-01-v1';
export const ATTRIBUTION_TAGS = Object.freeze({
  utm_source: Object.freeze(['facebook','instagram','threads','google','direct','unknown']),
  utm_medium: Object.freeze(['social','paid_social','cpc','organic','referral','email','none']),
  utm_campaign: Object.freeze(['recruiter_promotion','pl_general']),
  utm_content: Object.freeze(['bio','post','reel','story','thread','link']),
  utm_term: Object.freeze(['general','housing','no_polish'])
});
const aliases = {fb:'facebook',ig:'instagram'};
export function normalizeAttribution(input) {
  if(input === undefined) return undefined;
  if(!input || typeof input !== 'object' || Array.isArray(input) ||
      input.consent !== true || input.noticeVersion !== ATTRIBUTION_NOTICE) throw Error('attribution');
  const out = {noticeVersion:ATTRIBUTION_NOTICE,consent:true};
  for(const key of Object.keys(ATTRIBUTION_TAGS)) {
    const raw = input[key];
    let value = typeof raw === 'string' && raw.length <= 48 && !/[\u0000-\u001f\u007f-\u009f]/.test(raw)
      ? raw.trim().toLowerCase().replace(/-/g,'_') : '';
    if(!/^[a-z][a-z0-9_]{0,47}$/.test(value)) value = '';
    if(key === 'utm_source') value = aliases[value] || value;
    out[key] = ATTRIBUTION_TAGS[key].includes(value) ? value : key === 'utm_source' ? 'unknown' : '';
  }
  return out;
}
// Invoke only after the separate optional attribution choice, never during page load.
export function attributionFromSearch(search) {
  const input = {noticeVersion:ATTRIBUTION_NOTICE,consent:true};
  if(typeof search === 'string' && search.length <= 4096) {
    const params = new URLSearchParams(search);
    for(const key of Object.keys(ATTRIBUTION_TAGS)) {
      const values = params.getAll(key);
      if(values.length === 1) input[key] = values[0];
    }
  }
  return normalizeAttribution(input);
}
const navigationPaths = new Set(['/mypage/','/mypage/vakansii/','/mypage/rabotodatelyam/','/mypage/uk/','/mypage/uk/vakansii/']);
// Called only after explicit choice. Copy only bounded public taxonomy values.
export function attributionLink(href, current) {
  if (!href || href.startsWith('#')) return href;
  let page, target;
  try { page = new URL(current); target = new URL(href, page); } catch { return href; }
  if (!['http:','https:'].includes(page.protocol) || target.origin !== page.origin || !navigationPaths.has(target.pathname)) return href;
  const input = attributionFromSearch(page.search);
  for (const key of Object.keys(ATTRIBUTION_TAGS)) {
    target.searchParams.delete(key);
    const values = page.searchParams.getAll(key);
    // Missing or rejected source must not manufacture an unknown-source URL.
    if (values.length !== 1 || page.search.length > 4096) continue;
    const raw = values[0];
    if (raw.length > 48 || /[\u0000-\u001f\u007f-\u009f]/.test(raw)) continue;
    const code = raw.trim().toLowerCase().replace(/-/g,'_');
    if (input[key] && (key !== 'utm_source' || ATTRIBUTION_TAGS.utm_source.includes(aliases[code] || code))) {
      target.searchParams.set(key, input[key]);
    }
  }
  return target.pathname + target.search + target.hash;
}
export function saveDigestFields(lead) {
  const fields = [lead.name,lead.contact,lead.city,lead.job,lead.consent,lead.privacyVersion];
  if(lead.attribution !== undefined) fields.push(normalizeAttribution(lead.attribution));
  return fields;
}
