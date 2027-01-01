const API = '/api/vmh/api';
const today = new Intl.DateTimeFormat('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' });
const todayNode = document.querySelector('#today');
if (todayNode) todayNode.textContent = today.format(new Date());
const yearNode = document.querySelector('#year');
if (yearNode) yearNode.textContent = new Intl.DateTimeFormat('en-NG', { year:'numeric', timeZone:'Africa/Lagos' }).format(new Date());

const menuButton = document.querySelector('#menu-button');
const nav = document.querySelector('#main-nav');
if (menuButton && nav) {
  menuButton.addEventListener('click', () => {
    const opened = nav.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(opened));
    menuButton.setAttribute('aria-label', opened ? 'Close navigation' : 'Open navigation');
    menuButton.textContent = opened ? '×' : '☰';
  });
  nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
    nav.classList.remove('open'); menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open navigation'); menuButton.textContent = '☰';
  }));
}

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const safeExternalUrl = (value = '') => {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''; }
  catch { return ''; }
};
const dateLabel = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-NG', { day:'numeric', month:'short', hour:'numeric', minute:'2-digit', timeZone: 'Africa/Lagos' }).format(date) + ' WAT';
};
const categoryTone = (category = 'News') => String(category).toLowerCase().replace(/[^a-z0-9-]/g, '-');
const ACRONYM_GUIDE = {
  INEC:'Independent National Electoral Commission', NPFL:'Nigeria Premier Football League',
  NFF:'Nigeria Football Federation', CAF:'Confederation of African Football', AFCON:'Africa Cup of Nations',
  EFCC:'Economic and Financial Crimes Commission', NBS:'National Bureau of Statistics', FCT:'Federal Capital Territory',
  LGA:'Local Government Area', LGAs:'Local Government Areas', FG:'Federal Government',
  PDP:'Peoples Democratic Party', APC:'All Progressives Congress', NLC:'Nigeria Labour Congress',
  ASUU:'Academic Staff Union of Universities', NNPC:'Nigerian National Petroleum Company'
};
function annotatedText(value = '') {
  const safe = escapeHtml(value);
  const pattern = new RegExp(`\\b(${Object.keys(ACRONYM_GUIDE).sort((a,b) => b.length-a.length).join('|')})\\b`, 'gi');
  return safe.replace(pattern, (match) => `<abbr title="${escapeHtml(ACRONYM_GUIDE[match.toUpperCase()] || ACRONYM_GUIDE[match])}">${match}</abbr>`);
}
function acronymNotes(value = '') {
  const pattern = new RegExp(`\\b(${Object.keys(ACRONYM_GUIDE).sort((a,b) => b.length-a.length).join('|')})\\b`, 'gi');
  const found = [...new Set((String(value).match(pattern) || []).map((word) => word.toUpperCase()))];
  if (!found.length) return '';
  return `<aside class="onsite-acronyms" aria-label="Abbreviations explained"><strong>Abbreviations</strong><ul>${found.map((word) => `<li><abbr title="${escapeHtml(ACRONYM_GUIDE[word])}">${escapeHtml(word)}</abbr><span>${escapeHtml(ACRONYM_GUIDE[word])}</span></li>`).join('')}</ul></aside>`;
}
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[data-category]');
  if (!link) return;
  const filter = document.querySelector(`.category-row [data-category="${link.dataset.category}"]`);
  if (!filter) return;
  event.preventDefault();
  filter.click();
  document.querySelector('#newsroom')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
const storyContext = (item) => {
  const summary = String(item.summary || '').replace(/\s+/g, ' ').trim();
  if (summary) return summary;
  const title = String(item.title || '');
  return `A short summary is not available in the current feed for “${title}”. Vikis will add details when a source-backed update is available.`;
};

const VISUAL_SCENES = {
  incident: '<circle cx="470" cy="190" r="118" fill="none" stroke="currentColor" stroke-opacity=".12" stroke-width="2"/><circle cx="470" cy="190" r="82" fill="none" stroke="currentColor" stroke-opacity=".2" stroke-width="2"/><path d="M470 105 568 278H372z" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/><path d="M470 159v54m0 30v3" stroke="currentColor" stroke-width="11" stroke-linecap="round"/>',
  politics: '<path d="m348 153 122-70 122 70H348Zm22 15h200v12H370zm8 15h18v105h-18zm46 0h18v105h-18zm46 0h18v105h-18zm46 0h18v105h-18zm46 0h18v105h-18zm-204 110h204v15H378z" fill="currentColor"/><path d="M337 315h266" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>',
  sports: '<path d="M330 288c71-92 149-111 278-122M328 319c79-69 151-88 282-98" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-width="4"/><circle cx="476" cy="204" r="74" fill="none" stroke="currentColor" stroke-width="7"/><path d="m476 160 29 21-11 34h-36l-11-34 29-21zm-29 21-36-2m83 2 37-2m-73 36-21 35m47-35 21 35m-61-81-16-31m73 31 16-31" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
  entertainment: '<path d="M366 104h220v160H366z" fill="none" stroke="currentColor" stroke-width="7"/><path d="m366 153 220-34M405 104l-22 49m79-49-22 37m79-37-22 24m79-24-22 11" fill="none" stroke="currentColor" stroke-width="6"/><path d="M454 178v72l60-36z" fill="currentColor"/><circle cx="477" cy="215" r="105" fill="none" stroke="currentColor" stroke-opacity=".14" stroke-width="2"/>',
  business: '<path d="M345 298h248M373 298V206h52v92m24 0V153h54v145m24 0V111h54v187" fill="none" stroke="currentColor" stroke-width="9" stroke-linejoin="round"/><path d="m358 181 62-33 48 20 75-66" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M528 101h16v16" fill="none" stroke="currentColor" stroke-width="6"/>',
  location: '<path d="M470 85c-59 0-106 46-106 103 0 76 106 165 106 165s106-89 106-165c0-57-47-103-106-103Z" fill="none" stroke="currentColor" stroke-width="8"/><circle cx="470" cy="187" r="36" fill="none" stroke="currentColor" stroke-width="8"/><path d="M330 329h280m-240-21 32-20m150 20-32-20" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>',
  world: '<circle cx="470" cy="204" r="116" fill="none" stroke="currentColor" stroke-width="7"/><path d="M354 204h232M470 88c35 35 54 75 54 116s-19 81-54 116m0-232c-35 35-54 75-54 116s19 81 54 116M385 132c52 26 118 26 170 0m-170 144c52-26 118-26 170 0" fill="none" stroke="currentColor" stroke-opacity=".62" stroke-width="5"/>',
  newsroom: '<path d="M365 112h206v190H365z" fill="none" stroke="currentColor" stroke-width="7"/><path d="M396 151h108m-108 25h145m-145 25h100m-100 25h142m-142 25h81" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><circle cx="540" cy="250" r="31" fill="none" stroke="currentColor" stroke-width="7"/><path d="M540 231v38m-19-19h38" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>'
};

const VISUAL_PLACES = ['United Kingdom','Burkina Faso','Port Harcourt','South Africa','Myanmar','Indonesia','Pakistan','Ukraine','Somalia','Baidoa','Gambia','Mexico','Israel','Gaza','Iran','China','Tanzania','Arusha','Umuahia','Abuja','Lagos','Enugu','Kaduna','London','Washington','New York','Abia','Aba','Jos','Kano','Nigeria','Ghana','Africa'];
const STORY_SUBJECTS = [['Netanyahu','Benjamin Netanyahu'],['Atiku','Atiku Abubakar'],['Traoré','Ibrahim Traoré'],['Tinubu','Bola Tinubu'],['Barrow','Adama Barrow'],['Trump','Donald Trump'],['Araghchi','Abbas Araghchi'],['Pope Leo XIV','Pope Leo XIV'],['David Puig','David Puig'],['Justin Rose','Justin Rose'],['Bryson DeChambeau','Bryson DeChambeau'],['Ismaila Sarki','Ismaila Sarki'],['Ismaila','Ismaila Sarki'],['Kyaw Zwar Minn','Kyaw Zwar Minn']];
// Use a clearly named institution, person or subject when a story-specific
// reusable photograph is not supplied by its publisher.
const STORY_TOPIC_SUBJECTS = [
  [/\bUK\b|United Kingdom|British/i, 'United Kingdom'],
  [/ousted Myanmar ambassador|Myanmar ambassador/i, 'Kyaw Zwar Minn'],
  [/2027 election|election watch|ballot paper|peace accord|INEC/i, 'Independent National Electoral Commission'],
  [/Nigerian Sports Institute|uncertified coach|sporting event/i, 'Sport in Nigeria'],
  [/unequal global partnerships|global partnerships/i, 'African Union'],
  [/\bCIA chief\b|Central Intelligence Agency/i, 'Central Intelligence Agency'],
  [/plateau attack|Nigerian plateau|north-central Nigeria|central Nigeria attacks/i, 'Plateau State'],
  [/palm oil/i, 'Palm oil'],
  [/\bAMR\b|antimicrobial resistance/i, 'Antimicrobial resistance'],
  [/FCT high court|court judges/i, 'Federal Capital Territory'],
  [/sugar sector|sugar industry/i, 'Sugar industry'],
  [/food festival|festival.*Abuja/i, 'Abuja'],
  [/Ibom Air|Nigerian airlines/i, 'Ibom Air'],
  [/Israeli airstrike|Gaza|Palestinians/i, 'Gaza Strip'],
  [/transport index|\bAbia\b/i, 'Abia State'],
  [/95-year-old industrialist|industrialist/i, 'Industry'],
  [/Nigerian Navy|partisan politics/i, 'Nigerian Navy'],
  [/defence minister|defense minister|emerging technologies/i, 'Ministry of Defence (Nigeria)'],
  [/governors.*2027|governance.*governors/i, 'Governors of Nigeria'],
  [/Mrs\.? Dalloway/i, 'Mrs Dalloway'],
  [/samba train|photos of the weekend/i, 'Brazil'],
  [/Baidoa/i, 'Baidoa'],
  [/women.?s World Cup/i, "2027 FIFA Women's World Cup"],
  [/Tanzania|Arusha/i, 'Tanzania']
];
const STORY_STOP_WORDS = new Set('a an and are as at be by for from had has have in into is it its of on or says said the their this to was were will with over after against amid around how why what who where when'.split(' '));

function storyVisualKind(item) {
  const title = `${item.title || ''} ${item.summary || ''}`.toLowerCase();
  const category = String(item.category || '').toLowerCase();
  if (/\b(killed|attack|attacks|crash|explosion|fire|flood|storm|shooting|violence|disaster|rescue|injured|death toll)\b/.test(title)) return 'incident';
  if (/\b(president|governor|minister|election|inec|politic|senate|parliament|party|government|policy|tinubu)\b/.test(title) || category === 'politics') return 'politics';
  if (/\b(football|soccer|npfl|premier league|champions league|nba|match|goal|transfer|coach|tournament|cup final)\b/.test(title) || category === 'sports') return 'sports';
  if (/\b(singer|musician|actor|actress|album|song|film|movie|nollywood|concert|award|entertainment|box office)\b/.test(title) || category === 'entertainment') return 'entertainment';
  if (/\b(company|companies|business|bank|airline|industry|market|investor|economy|ceo|firm|corporate)\b/.test(title) || category === 'business') return 'business';
  if (VISUAL_PLACES.some((place) => title.includes(place.toLowerCase()))) return 'location';
  if (/\b(world|global|international|africa|united nations|europe|asia)\b/.test(title) || category === 'world' || category === 'africa') return 'world';
  return 'newsroom';
}

function storyPlace(item) {
  const title = String(item.title || '').toLowerCase();
  if (/\b(uk|united kingdom|britain|british)\b/.test(title)) return 'United Kingdom';
  if (/\b(plateau state|plateau attack|nigerian plateau|plateau.*nigeria|nigeria.*plateau)\b/.test(title)) return 'Plateau State';
  const mentions = VISUAL_PLACES.map((place) => ({ place, index:title.indexOf(place.toLowerCase()) })).filter((entry) => entry.index >= 0).sort((a,b) => a.index - b.index || b.place.length - a.place.length);
  return mentions[0]?.place || String(item.region || item.category || 'News');
}

function storyKey(item) {
  return String(item.id || item.video_id || item.url || item.title || '').slice(0, 240);
}

function commonsPlainText(value = '') {
  return String(value).replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/\s+/g, ' ').trim();
}

function approvedStoryPhoto(item) {
  const rights = String(item.image_rights || '').toLowerCase();
  const kind = String(item.image_kind || '').toLowerCase();
  const imageUrl = safeExternalUrl(item.image_url);
  const alt = String(item.image_alt || '').trim();
  if (!imageUrl || !alt || !['owned','licensed','publisher_preview'].includes(rights) || !['person','organization','location','event','logo','sports','photo'].includes(kind) || !String(item.image_credit || '').trim() || (rights !== 'owned' && !safeExternalUrl(item.image_source_url))) return null;
  return { imageUrl, alt, kind, credit: String(item.image_credit || '').trim(), source: safeExternalUrl(item.image_source_url) };
}

function compactSourceName(value = '') {
  const name = String(value || '').replace(/\s+/g, ' ').trim();
  const known = [
    [/^(the\s+)?associated press$/i, 'AP'],
    [/^(bbc news|bbc)$/i, 'BBC'],
    [/^bbc sport$/i, 'BBC Sport'],
    [/^(the\s+)?punch$/i, 'Punch'],
    [/^premium times$/i, 'PT'],
    [/^channels television$/i, 'Channels TV'],
    [/^the guardian( nigeria)?$/i, 'Guardian'],
    [/^daily trust$/i, 'DT'],
    [/^wikimedia commons$/i, 'Wikimedia Commons'],
    [/^al jazeera( english)?$/i, 'AJ'],
  ];
  const match = known.find(([pattern]) => pattern.test(name));
  if (match) return match[1];
  const words = name.replace(/^(the|a|an)\s+/i, '').split(/[\s&/-]+/).filter(Boolean);
  return words.length > 1 ? words.map(word => word[0].toUpperCase()).join('') : name;
}

function storyVisualMarkup(item, variant = 'card') {
  const title = String(item.title || 'Untitled story').replace(/\s+/g, ' ').trim();
  const key = storyKey(item);
  const kind = storyVisualKind(item);
  const category = String(item.category || 'News');
  const place = storyPlace(item);
  const photo = approvedStoryPhoto(item);
  if (photo) {
    const credit = photo.credit ? escapeHtml(photo.credit) : '';
    const creditMarkup = photo.source && photo.source.startsWith('https://commons.wikimedia.org/')
      ? (credit ? `<figcaption class="story-photo-credit"><a href="${photo.source}" target="_blank" rel="noopener noreferrer">${credit}</a></figcaption>` : '')
      : (credit ? `<figcaption class="story-photo-credit">${credit}</figcaption>` : '');
    return `<figure class="story-visual story-visual--photo story-visual--${variant}" role="img" aria-label="${escapeHtml(photo.alt)}"><img loading="${variant === 'hero' ? 'eager' : 'lazy'}" decoding="async" src="${escapeHtml(photo.imageUrl)}" alt="${escapeHtml(photo.alt)}" />${creditMarkup}</figure>`;
  }
  return ''
}

function wikiTitleTokens(value = '') {
  return String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z0-9]+/g)?.filter((word) => word.length > 2 && !STORY_STOP_WORDS.has(word)) || [];
}

function wikiPageMatchScore(storyTitle, pageTitle) {
  const storyTokens = [...new Set(wikiTitleTokens(storyTitle))];
  const pageTokens = [...new Set(wikiTitleTokens(pageTitle))];
  if (!storyTokens.length || !pageTokens.length) return 0;
  const matches = pageTokens.filter((word) => storyTokens.includes(word));
  const phrase = pageTokens.join(' ');
  if (phrase.length > 4 && wikiTitleTokens(storyTitle).join(' ').includes(phrase)) return 1;
  if (pageTokens.length === 1 && matches.length === 1) {
    const place = VISUAL_PLACES.some((value) => wikiTitleTokens(value).join(' ') === pageTokens[0]);
    const kind = storyVisualKind({ title:storyTitle });
    if (place) return kind === 'location' ? 0.58 : 0;
    // A single distinctive subject name (for example, a performer known by one
    // name) is acceptable only when the story is clearly in a matching desk.
    return ['politics','sports','entertainment','business'].includes(kind) && pageTokens[0].length >= 4 ? 0.58 : 0;
  }
  // News headlines often mention a public figure by surname alone (Netanyahu,
  // Atiku, Traoré). Accept one distinctive match from a two-word biography
  // page when the headline uses that name as a proper noun. This keeps global
  // political stories eligible without accepting broad topic overlap.
  if (pageTokens.length === 2 && matches.length === 1 && matches[0].length >= 5) {
    const original = String(storyTitle || '');
    const namePattern = new RegExp(`(^|[^\\p{L}])${matches[0]}([^\\p{L}]|$)`, 'iu');
    if (namePattern.test(original.normalize('NFKD').replace(/[\\u0300-\\u036f]/g, ''))) return 0.56;
  }
  // Require more than a loose keyword overlap so a generic Wikipedia result
  // cannot turn into an unrelated story photo.
  return matches.length >= 2 && matches.length / pageTokens.length >= 0.6 ? matches.length / pageTokens.length : 0;
}

async function wikiApi(params) {
  const url = new URL('https://en.wikipedia.org/w/api.php');
  Object.entries({ action:'query', format:'json', origin:'*', ...params }).forEach(([key, value]) => url.searchParams.set(key, value));
  const response = await fetch(url.href, { signal: AbortSignal.timeout(6500), cache:'force-cache' });
  if (!response.ok) throw new Error('Wikipedia lookup failed');
  return response.json();
}

async function commonsFileInfo(fileTitle) {
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  const params = { action:'query', format:'json', origin:'*', titles:`File:${fileTitle}`, prop:'imageinfo', iiprop:'url|extmetadata', iiurlwidth:'1000', iiextmetadatalanguage:'en' };
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  const response = await fetch(url.href, { signal: AbortSignal.timeout(6500), cache:'force-cache' });
  if (!response.ok) throw new Error('Commons lookup failed');
  const data = await response.json();
  const page = Object.values(data.query?.pages || {})[0];
  const info = page?.imageinfo?.[0];
  const metadata = info?.extmetadata || {};
  const imageUrl = safeExternalUrl(info?.thumburl || info?.url || '');
  if (!imageUrl || !['upload.wikimedia.org','thumb.wikimedia.org'].includes(new URL(imageUrl).hostname)) return null;
  const license = commonsPlainText(metadata.LicenseShortName?.value || '');
  const licenseUrl = safeExternalUrl(metadata.LicenseUrl?.value || '');
  const reusable = /^(?:CC0(?:\s|$)|CC BY(?:-SA)?\s|Public domain\b|PDM\b)/i.test(license) && !/non.?commercial|no.?derivatives|\bNC\b|\bND\b/i.test(license);
  if (!reusable) return null;
  const creator = commonsPlainText(metadata.Artist?.value || metadata.Credit?.value || '');
  const description = commonsPlainText(metadata.ImageDescription?.value || metadata.ObjectName?.value || fileTitle.replace(/_/g, ' '));
  const canonicalTitle = page?.title || `File:${fileTitle}`;
  const filePage = `https://commons.wikimedia.org/wiki/${encodeURIComponent(canonicalTitle.replace(/ /g, '_'))}`;
  return { imageUrl, license, licenseUrl, creator, description, filePage };
}

const wikipediaVisualCache = new Map();
const wikipediaVisualPending = new Map();

async function findWikipediaVisual(item) {
  const title = String(item.title || '').replace(/\s+[|–—-]\s+[^|–—-]{2,80}$/,'').trim();
  if (title.length < 5) return null;
  const named = STORY_SUBJECTS.find(([name]) => new RegExp(`(^|[^\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}([^\\p{L}]|$)`,'iu').test(title));
  const mapped = STORY_TOPIC_SUBJECTS.find(([pattern]) => pattern.test(title));
  let subject = named?.[1] || mapped?.[1] || '';
  let score = (named || mapped) ? 1 : 0;
  if (!subject) {
    const search = await wikiApi({ list:'search', srsearch:title, srnamespace:'0', srlimit:'5' });
    const pages = search.query?.search || [];
    const best = pages.map((page) => ({ page, score:wikiPageMatchScore(title, page.title) })).sort((a,b) => b.score - a.score)[0];
    subject = best && best.score >= 0.5 ? best.page.title : '';
    score = best?.score || 0;
  }
  // News headlines often describe a beat or place without a Wikipedia article
  // whose title matches word-for-word. Use a verified topical Wikipedia page
  // as a fallback so cards still show a real, relevant Commons photograph.
  if (!subject) {
    const kind = storyVisualKind(item);
    const place = storyPlace(item);
    const knownPlace = VISUAL_PLACES.some((entry) => entry.toLowerCase() === place.toLowerCase());
    const fallback = ({ sports:'Association football', entertainment:'Film', business:'Economy of Nigeria', incident:knownPlace ? place : '', location:place, world:'Planet Earth', newsroom:knownPlace ? place : '', politics:'Politics of Nigeria' }[kind] || (knownPlace ? place : ''));
    if (!fallback) return null;
    subject = fallback;
    score = 0.25;
  }
  const details = await wikiApi({ prop:'pageimages', piprop:'thumbnail|name', pilicense:'free', pithumbsize:'1000', titles:subject, redirects:'1' });
  const page = Object.values(details.query?.pages || {})[0];
  const imageName = page?.pageimage;
  if (!imageName || !page?.thumbnail?.source) return null;
  const commons = await commonsFileInfo(imageName);
  if (!commons) return null;
  const category = String(item.category || 'News');
  const storyLocation = storyPlace(item);
  const sourcePage = `https://en.wikipedia.org/wiki/${encodeURIComponent(String(subject).replace(/ /g, '_'))}`;
  const alt = commons.description || `${subject} image relevant to the story`;
  return { ...commons, alt, sourcePage, subject, category, place:storyLocation, score };
}

function paintWikipediaVisual(key, image) {
  document.querySelectorAll('.story-visual--graphic[data-story-id]').forEach((figure) => {
    if (figure.dataset.storyId !== key) return;
    const captionParts = [];
    if (image.creator) captionParts.push(escapeHtml(image.creator));
    captionParts.push(escapeHtml(image.license));
    const replacement = document.createElement('figure');
    replacement.className = figure.className.replace('story-visual--graphic','story-visual--commons');
    replacement.setAttribute('role','img');
    replacement.setAttribute('aria-label', image.alt);
    replacement.innerHTML = `<img loading="lazy" decoding="async" src="${escapeHtml(image.imageUrl)}" alt="${escapeHtml(image.alt)}" /><figcaption class="story-photo-credit"><a href="${escapeHtml(image.filePage)}" target="_blank" rel="noopener noreferrer">${captionParts.join(' · ')}</a></figcaption>`;
    replacement.dataset.storyId = key;
    const img = replacement.querySelector('img');
    img.addEventListener('error', () => {
      wikipediaVisualCache.set(key, null);
      replacement.replaceWith(createFallbackVisual(figure));
    }, { once:true });
    figure.replaceWith(replacement);
  });
}

function createFallbackVisual(figure) {
  const item = {
    id:figure.dataset.storyId, title:figure.dataset.storyTitle,
    category:figure.dataset.storyCategory, region:figure.dataset.storyRegion
  };
  const wrapper = document.createElement('div');
  wrapper.innerHTML = storyVisualMarkup(item, [...figure.classList].find((name) => name.startsWith('story-visual--') && !['story-visual--commons','story-visual--graphic','story-visual--photo'].includes(name))?.replace('story-visual--','') || 'card');
  return wrapper.firstElementChild;
}

let wikiStoryObserver = null;

function observeStoryVisuals(root = document) {
  const figures = [...(root.matches?.('.story-visual--graphic[data-story-id]') ? [root] : []), ...root.querySelectorAll('.story-visual--graphic[data-story-id]')];
  if (!figures.length) return;
  if (!('IntersectionObserver' in window)) {
    figures.forEach((figure) => loadWikipediaVisual(figure.dataset.storyId, {
      title:figure.dataset.storyTitle, category:figure.dataset.storyCategory, region:figure.dataset.storyRegion
    }));
    return;
  }
  if (!wikiStoryObserver) wikiStoryObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      wikiStoryObserver.unobserve(entry.target);
      loadWikipediaVisual(entry.target.dataset.storyId, {
        title:entry.target.dataset.storyTitle, category:entry.target.dataset.storyCategory, region:entry.target.dataset.storyRegion
      });
    });
  }, { rootMargin:'240px 0px' });
  figures.forEach((figure) => {
    const bounds = figure.getBoundingClientRect();
    if (bounds.bottom >= -240 && bounds.top <= window.innerHeight + 240) {
      wikiStoryObserver.unobserve(figure);
      loadWikipediaVisual(figure.dataset.storyId, {
        title:figure.dataset.storyTitle, category:figure.dataset.storyCategory, region:figure.dataset.storyRegion
      });
      return;
    }
    wikiStoryObserver.observe(figure);
  });
}

function loadWikipediaVisual(key, item) {
  if (wikipediaVisualCache.has(key)) {
    const cached = wikipediaVisualCache.get(key);
    if (cached) paintWikipediaVisual(key, cached);
    return Promise.resolve(cached);
  }
  if (wikipediaVisualPending.has(key)) return wikipediaVisualPending.get(key);
  if (!window.__wikiPhotoLookupStarted) { window.__wikiPhotoLookupStarted = true; console.info('Wikimedia photo lookup started', item.title); }
  const pending = findWikipediaVisual(item).then((image) => {
    wikipediaVisualCache.set(key, image);
    if (image) paintWikipediaVisual(key, image);
    else if (!window.__wikiPhotoLookupResultLogged) { window.__wikiPhotoLookupResultLogged = true; console.info('No matching Wikimedia photo returned'); }
    return image;
  }).catch((error) => { if (!window.__wikiPhotoErrorLogged) { window.__wikiPhotoErrorLogged = true; console.error('Wikimedia photo lookup failed', error?.message || error); } wikipediaVisualCache.set(key, null); return null; }).finally(() => wikipediaVisualPending.delete(key));
  wikipediaVisualPending.set(key, pending);
  return pending;
}

let activeCategory = 'all';
let cachedNewsItems = [];
let searchTerm = '';

function renderNews(items) {
  const grid = document.querySelector('#news-grid');
  if (!grid) return;
  grid.innerHTML = items.map((item) => {
    const category = escapeHtml(item.category || 'News');
    const title = escapeHtml(item.title || 'Untitled story');
    const summary = annotatedText(storyContext(item));
    const published = escapeHtml(dateLabel(item.published_at));
    const key = storyKey(item);

    // Only display a news photograph when an editor has supplied an approved,
    // organisation-owned or licensed image. RSS thumbnails are not assumed licensed.
    const visual = storyVisualMarkup(item, 'card');

    const fullStory = `<button class="read-full-story" type="button" data-open-story="${escapeHtml(key)}">Read full story <span aria-hidden="true">→</span></button>`;

    return `<article class="news-card has-visual">
      ${visual}
      <div class="news-card-content">
        <div class="news-card-top"><span data-category="${escapeHtml(categoryTone(item.category))}">${category}</span><time datetime="${escapeHtml(item.published_at || '')}">${published}</time></div>
        <h3><a href="#newsroom" data-open-story="${escapeHtml(key)}">${title}</a></h3>
        <p>${summary}</p>
        <div class="story-actions">${fullStory}</div>
      </div>
    </article>`;
  }).join('');
  observeStoryVisuals(grid);
  grid.querySelectorAll('[data-open-story]').forEach((control) => control.addEventListener('click', (event) => {
    event.preventDefault();
    openStory(control.dataset.openStory);
  }));
}

function storyImageCredit(item) {
  const key = storyKey(item);
  const image = wikipediaVisualCache.get(key);
  if (image) {
    const name = [image.creator, image.license].filter(Boolean).join(' · ');
    return name ? `<p class="article-image-credit">Image: <a href="${escapeHtml(image.filePage)}" target="_blank" rel="noopener noreferrer">${escapeHtml(name)}</a></p>` : '';
  }
  const owned = approvedStoryPhoto(item);
  if (!owned?.credit) return '';
  const credit = owned.source ? `<a href="${escapeHtml(owned.source)}" target="_blank" rel="noopener noreferrer">${escapeHtml(owned.credit)}</a>` : escapeHtml(owned.credit);
  return `<p class="article-image-credit">Image: ${credit}</p>`;
}

function ensureStoryDialog() {
  let dialog = document.querySelector('#story-dialog');
  if (dialog) return dialog;
  dialog = document.createElement('dialog');
  dialog.id = 'story-dialog';
  dialog.className = 'story-dialog';
  dialog.setAttribute('aria-labelledby', 'story-dialog-title');
  dialog.innerHTML = `<div class="story-dialog-inner"><button class="story-dialog-close" type="button" aria-label="Close story">×</button><article class="onsite-article"><div class="onsite-article-image"></div><div class="onsite-article-body"><div class="eyebrow"><span></span><span class="onsite-category">Vikis Briefing</span></div><h2 id="story-dialog-title"></h2><div class="onsite-byline">Vikis News Desk <span aria-hidden="true">·</span> <time></time></div><div class="onsite-story-copy"></div><div class="onsite-acronym-slot"></div><div class="onsite-verification-note"><strong>Clear sourcing. Careful context.</strong><p>This short brief is based on the details available in the credited publisher’s feed. Vikis does not add missing facts or present unconfirmed claims as established fact. We will add independently verified context when it is available.</p></div><footer class="onsite-sources"><h3>Reporting credits</h3><p class="onsite-source-credit"></p><div class="onsite-image-credits"></div></footer></div></article></div>`;
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.querySelector('.story-dialog-close').addEventListener('click', () => dialog.close());
  document.body.append(dialog);
  return dialog;
}

async function openStory(key) {
  const item = cachedNewsItems.find((entry) => storyKey(entry) === key);
  if (!item) return;
  const dialog = ensureStoryDialog();
  const sourceName = String(item.source || 'Original publisher');
  const sourceUrl = safeExternalUrl(item.url);
  const published = dateLabel(item.published_at);
  dialog.querySelector('.onsite-article-image').innerHTML = storyVisualMarkup(item, 'hero');
  dialog.querySelector('.onsite-category').textContent = `${item.category || 'News'} · Vikis Media House`;
  dialog.querySelector('#story-dialog-title').innerHTML = annotatedText(item.title || 'Vikis News Briefing');
  dialog.querySelector('.onsite-byline time').textContent = published;
  let text = storyContext(item);
  let articleBody = String(item.article_body || '').trim();
  let sourceRows = [];
  if (item.article_slug) {
    try {
      const response = await fetch(`${API}/article/${encodeURIComponent(item.article_slug)}`, { cache: 'no-store' });
      if (response.ok) {
        const data = await response.json();
        articleBody = String(data.article?.article_body || articleBody).trim();
        sourceRows = Array.isArray(data.sources) ? data.sources : [];
      }
    } catch { /* Feed copy remains readable while the source ledger retries on the next visit. */ }
  }
  const paras = articleBody.split(/\n\s*\n/).map(p => p.trim()).filter(p => p && !/^sources?:\s/i.test(p));
  const isFullArticle = paras.length >= 3;
  if (isFullArticle) {
    dialog.querySelector('.onsite-story-copy').innerHTML = `<h3>Vikis Original Story</h3>${paras.map(p => `<p>${annotatedText(p)}</p>`).join('')}`;
    dialog.querySelector('.onsite-verification-note').hidden = true;
  } else {
    dialog.querySelector('.onsite-story-copy').innerHTML = `<h3>Vikis News Briefing</h3><p>${annotatedText(text)}</p>`;
    dialog.querySelector('.onsite-verification-note').hidden = false;
  }
  dialog.querySelector('.onsite-acronym-slot').innerHTML = acronymNotes(`${item.title || ''} ${text}`);
  const credit = dialog.querySelector('.onsite-source-credit');
  const uniqueSources = sourceRows.length ? sourceRows : [{ publisher: sourceName, source_url: sourceUrl }];
  credit.innerHTML = uniqueSources.filter(row => row.publisher || row.source_url).map(row => {
    const href = safeExternalUrl(row.source_url);
    const label = escapeHtml(compactSourceName(row.publisher || ''));
    return `<span>${href ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${label}</a>` : label}${row.source_note ? ` — ${escapeHtml(row.source_note)}` : ''}</span>`;
  }).join('<br>') + (published ? `<br><span>Published ${escapeHtml(published)}</span>` : '');
  dialog.querySelector('.onsite-image-credits').innerHTML = storyImageCredit(item);
  observeStoryVisuals(dialog);
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('.story-dialog-close').focus();
}

function renderHomeBoard(items) {
  const lead = items[0];
  const titleNode = document.querySelector('#lead-title');
  const summaryNode = document.querySelector('#lead-summary');
  const categoryNode = document.querySelector('#lead-category');
  const sourceNode = document.querySelector('#lead-source');
  const leadLink = document.querySelector('#lead-read');
  const leadVisual = document.querySelector('#lead-visual');
  if (lead && titleNode && summaryNode && leadLink) {
    const url = safeExternalUrl(lead.url);
    titleNode.textContent = lead.title || 'Trusted News. Global Perspective.';
    summaryNode.textContent = storyContext(lead);
    if (categoryNode) categoryNode.textContent = String(lead.category || 'Top story').toUpperCase();
    if (sourceNode) sourceNode.textContent = dateLabel(lead.published_at);
    leadLink.href = '#newsroom';
    leadLink.removeAttribute('target'); leadLink.removeAttribute('rel');
    leadLink.dataset.openStory = storyKey(lead);
    leadLink.onclick = (event) => { event.preventDefault(); openStory(leadLink.dataset.openStory); };
    if (leadVisual) { leadVisual.innerHTML = storyVisualMarkup(lead, 'hero'); observeStoryVisuals(leadVisual); }
  }

  const rail = document.querySelector('#home-headlines');
  if (rail) {
    const railItems = items.slice(1, 5);
    rail.innerHTML = railItems.length ? railItems.map((item) => {
      const url = safeExternalUrl(item.url);
      const title = escapeHtml(item.title || 'Untitled headline');
      const destination = url || '#newsroom';
      return `<li class="rail-story"><div class="rail-story-layout">${storyVisualMarkup(item, 'rail')}<div><div class="rail-story-top"><span>${escapeHtml(item.category || 'News')}</span></div><a class="rail-story-title" href="#newsroom" data-open-story="${escapeHtml(storyKey(item))}">${title}</a><time class="rail-story-time">${escapeHtml(dateLabel(item.published_at))}</time></div></div></li>`;
    }).join('') : '<li class="rail-empty">New headlines will appear as verified publisher feeds update.</li>';
    observeStoryVisuals(rail);
    rail.querySelectorAll('[data-open-story]').forEach((link) => link.addEventListener('click', (event) => { event.preventDefault(); openStory(link.dataset.openStory); }));
  }

  const desks = [
    { key: 'national', category: ['Nigeria', 'Politics'], fallback: 'Nigeria News & Politics' },
    { key: 'sports', category: ['Sports'], fallback: 'NPFL · Nigerian teams · Global sport' },
    { key: 'entertainment', category: ['Entertainment'], fallback: 'Music, movies and culture' }
  ];
  desks.forEach((desk) => {
    const item = items.find((entry) => desk.category.includes(entry.category));
    const title = document.querySelector(`#desk-${desk.key}-title`);
    const meta = document.querySelector(`#desk-${desk.key}-meta`);
    const visual = document.querySelector(`#desk-${desk.key}-visual`);
    if (title) {
      title.textContent = item?.title || desk.fallback;
      title.href = '#newsroom';
      title.removeAttribute('target'); title.removeAttribute('rel');
      title.dataset.openStory = item ? storyKey(item) : '';
      title.onclick = item ? (event) => { event.preventDefault(); openStory(title.dataset.openStory); } : null;
    }
    if (meta) meta.textContent = item ? dateLabel(item.published_at) : 'Fresh headlines from the newsroom';
    if (visual && item) { visual.innerHTML = storyVisualMarkup(item, 'desk'); observeStoryVisuals(visual); }
  });
}

function applySearch() {
  const term = searchTerm;
  const visibleItems = cachedNewsItems.filter((item) => `${item.title || ''} ${item.summary || ''} ${item.category || ''} ${item.source || ''}`.toLowerCase().includes(term));
  renderNews(visibleItems);
  const status = document.querySelector('#news-status');
  if (status) status.textContent = visibleItems.length ? '' : 'No headlines match your search. Try another keyword.';
}

async function loadNews(category = activeCategory) {
  const status = document.querySelector('#news-status');
  const refresh = document.querySelector('#refresh-news');
  if (status) status.textContent = 'Updating headlines…';
  if (refresh) refresh.disabled = true;
  try {
    const response = await fetch(`${API}/news?category=${encodeURIComponent(category)}&limit=100`, { cache: 'no-store' });
    if (!response.ok) throw new Error('News feed unavailable');
    const data = await response.json();
    cachedNewsItems = Array.isArray(data.items) ? data.items : [];
    renderHomeBoard(cachedNewsItems);
    applySearch();
    const requestedStory = new URLSearchParams(location.search).get('story');
    if (requestedStory) {
      const requested = cachedNewsItems.find(item => item.article_slug === requestedStory);
      if (requested) openStory(storyKey(requested));
    }
    const updated = document.querySelector('#news-updated');
    if (updated) updated.textContent = data.lastSyncedAt ? `Feed updated ${dateLabel(data.lastSyncedAt)}` : 'Headlines refresh automatically.';
  } catch {
    if (status) status.textContent = 'Headlines are temporarily unavailable. Please try again shortly.';
  } finally {
    if (refresh) refresh.disabled = false;
  }
}

async function loadVideos() {
  const grid = document.querySelector('#video-grid');
  const status = document.querySelector('#video-status');
  if (!grid || !status) return;
  try {
    const response = await fetch(`${API}/videos?limit=18`, { cache: 'no-store' });
    if (!response.ok) throw new Error('Video feed unavailable');
    const data = await response.json();
    const items = Array.isArray(data.items) ? data.items : [];
    grid.innerHTML = items.map((item) => {
      const id = /^[A-Za-z0-9_-]{6,20}$/.test(item.video_id || '') ? item.video_id : '';
      if (!id) return '';
      const videoUrl = safeExternalUrl(item.thumbnail_url);
      const videoHost = videoUrl ? new URL(videoUrl).hostname : '';
      const useThumbnail = ['i.ytimg.com','img.youtube.com'].includes(videoHost) && new URL(videoUrl).pathname.startsWith(`/vi/${id}/`);
      const media = useThumbnail
        ? `<img class="video-thumbnail" loading="lazy" decoding="async" src="${escapeHtml(videoUrl)}" alt="Video still from ${escapeHtml(item.channel || 'publisher')} for: ${escapeHtml(item.title || 'Vikis TV video')}" />`
        : storyVisualMarkup(item, 'video');
      return `<article class="video-card"><div class="video-media">${media}<button class="video-trigger" type="button" data-video="${escapeHtml(id)}" aria-label="Play ${escapeHtml(item.title || 'video')}"><span class="video-play">▶</span></button></div><div class="video-info"><span>${escapeHtml(item.category || 'Video')}</span><h3><button class="video-title-play" type="button" data-play-video="${escapeHtml(id)}">${escapeHtml(item.title || 'Vikis TV video')}</button></h3><time>${escapeHtml(dateLabel(item.published_at))}</time></div></article>`;
    }).join('');
    observeStoryVisuals(grid);
    status.textContent = items.length ? '' : 'New publisher videos will appear here as feeds update.';
    grid.querySelectorAll('.video-trigger').forEach((button) => button.addEventListener('click', () => {
      const id = button.dataset.video;
      const frame = document.createElement('iframe');
      frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1`;
      frame.title = button.getAttribute('aria-label') || 'Vikis TV video';
      frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      frame.referrerPolicy = 'strict-origin-when-cross-origin'; frame.allowFullscreen = true;
      button.parentElement.replaceWith(frame);
    }));
    grid.querySelectorAll('[data-play-video]').forEach((button) => button.addEventListener('click', () => grid.querySelector(`.video-trigger[data-video="${CSS.escape(button.dataset.playVideo)}"]`)?.click()));
  } catch {
    status.textContent = 'Videos are temporarily unavailable. Please try again shortly.';
  }
}

document.querySelectorAll('.category-row button').forEach((button) => button.addEventListener('click', () => {
  document.querySelectorAll('.category-row button').forEach((item) => { item.classList.remove('active'); item.setAttribute('aria-selected', 'false'); });
  button.classList.add('active'); button.setAttribute('aria-selected', 'true');
  activeCategory = button.dataset.category || 'all';
  loadNews(activeCategory);
}));
const refreshButton = document.querySelector('#refresh-news');
if (refreshButton) refreshButton.addEventListener('click', () => loadNews());
const searchInput = document.querySelector('#news-search');
if (searchInput) {
  searchInput.addEventListener('input', () => { searchTerm = searchInput.value.trim().toLowerCase(); applySearch(); });
  document.addEventListener('keydown', (event) => {
    if (event.key === '/' && !['INPUT','TEXTAREA'].includes(document.activeElement?.tagName)) { event.preventDefault(); searchInput.focus(); }
    if (event.key === 'Escape' && document.activeElement === searchInput) { searchInput.value = ''; searchInput.dispatchEvent(new Event('input')); searchInput.blur(); }
  });
}

loadNews();
loadVideos();
window.setInterval(() => loadNews(), 5 * 60 * 1000);
window.setInterval(loadVideos, 15 * 60 * 1000);

// Public scoreboards use ESPN's published scoreboard feeds.
const scoreFeeds = {
  football: document.querySelector('#football-scores'),
  basketball: document.querySelector('#basketball-scores')
};
const safeText = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function scoreRow(event) {
  const competition = event.competitions?.[0];
  const teams = competition?.competitors || [];
  const home = teams.find(t => t.homeAway === 'home') || teams[0] || {};
  const away = teams.find(t => t.homeAway === 'away') || teams[1] || {};
  const status = competition?.status?.type?.shortDetail || event.status?.type?.shortDetail || 'Scheduled';
  const live = competition?.status?.type?.state === 'in';
  return `<article class="score-row"><div class="score-teams"><span>${safeText(away.team?.displayName || 'Away')}</span><strong>${safeText(away.score ?? '—')} – ${safeText(home.score ?? '—')}</strong><span>${safeText(home.team?.displayName || 'Home')}</span></div><span class="score-status ${live ? 'is-live' : ''}">${live ? '<i></i>' : ''}${safeText(status)}</span></article>`;
}
async function loadScore(url, target, updated) {
  if (!target) return;
  try {
    const response = await fetch(url, {headers:{accept:'application/json'}});
    if (!response.ok) throw new Error('Score feed unavailable');
    const data = await response.json();
    const events = data.events || [];
    target.innerHTML = events.length ? events.slice(0, 8).map(scoreRow).join('') : '<p class="score-empty">No scheduled games found. Check the official scoreboard link below.</p>';
    const date = new Intl.DateTimeFormat('en-NG', {hour:'2-digit', minute:'2-digit', timeZone:'Africa/Lagos'}).format(new Date());
    if (updated) updated.textContent = `Updated ${date} WAT`;
  } catch {
    target.innerHTML = '<p class="score-empty">Scores are temporarily unavailable. Use the official scoreboard link below.</p>';
    if (updated) updated.textContent = 'Feed unavailable';
  }
}
function refreshScores() {
  const league = document.querySelector('#football-league')?.value || 'eng.1';
  loadScore(`https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(league)}/scoreboard`, scoreFeeds.football, document.querySelector('#football-updated'));
  loadScore('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard', scoreFeeds.basketball, document.querySelector('#basketball-updated'));
}
document.querySelector('#football-league')?.addEventListener('change', refreshScores);
refreshScores();
window.setInterval(refreshScores, 60_000);

// Signup prompt stays dismissible and never blocks article reading.
const signupPrompt = document.querySelector('#signup-prompt');
if (signupPrompt && !sessionStorage.getItem('vmhSignupDismissed')) {
  window.setTimeout(() => signupPrompt.classList.add('is-visible'), 9000);
}
document.querySelectorAll('[data-dismiss-signup]').forEach(button => button.addEventListener('click', () => {
  signupPrompt?.classList.remove('is-visible');
  sessionStorage.setItem('vmhSignupDismissed', '1');
}));

// Offer installation as a home-screen app where supported; link to the official app separately.
let installPromptEvent;
const installButton = document.querySelector('#install-app');
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault(); installPromptEvent = event;
  if (installButton) installButton.hidden = false;
});
installButton?.addEventListener('click', async () => {
  if (!installPromptEvent) return;
  installPromptEvent.prompt(); await installPromptEvent.userChoice; installPromptEvent = null;
});
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('/service-worker.js').catch(() => {}));
}
