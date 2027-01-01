const SITE_ORIGIN = 'https://review.vikis-media-house-upgrade-preview.pages.dev';
const MAX_NEWS = 100;
const MAX_VIDEOS = 24;

const NEWS_FEEDS = [
  { q: 'Nigeria business economy', category: 'Business', region: 'Nigeria' },
  { q: 'Nigeria entertainment Nollywood', category: 'Entertainment', region: 'Nigeria' },
  { q: 'Nigeria news', source: 'Punch Newspapers', url: 'https://rss.punchng.com/v1/category/latest_news', category: 'Nigeria', region: 'Nigeria' },
  { q: 'Nigeria politics', source: 'Premium Times', url: 'https://www.premiumtimesng.com/category/news/politics/feed', category: 'Politics', region: 'Nigeria' },
  { q: 'Africa news', source: 'BBC News Africa', url: 'https://feeds.bbci.co.uk/news/world/africa/rss.xml', category: 'Africa', region: 'Africa' },
  { q: 'world news', category: 'World', region: 'World' },
  { q: 'Nigeria sports', source: 'Complete Sports', url: 'https://www.completesports.com/feed/', category: 'Sports', region: 'Nigeria' },
  { q: 'Nigeria technology', source: 'Technext24', url: 'https://technext24.com/feed/', category: 'Technology', region: 'Nigeria' },
  { q: 'World politics business sports', source: 'Al Jazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml', category: 'World', region: 'World' },
  { q: 'World sports', source: 'BBC Sport', url: 'https://feeds.bbci.co.uk/sport/rss.xml', category: 'Sports', region: 'World' },
  { q: 'Nigeria sports', source: 'Premium Times', url: 'https://www.premiumtimesng.com/category/sports/feed', category: 'Sports', region: 'Nigeria' },
  { q: 'Africa technology', source: 'TechCabal', url: 'https://techcabal.com/feed/', category: 'Technology', region: 'Africa' },

];

const VIDEO_FEEDS = [
  { channelId: 'UC16niRr50-MSBwiO3YDb3RA', channel: 'BBC News', category: 'World' },
  { channelId: 'UCNye-wNBqNL5ZzHSJj3l8Bg', channel: 'Al Jazeera English', category: 'Africa & World' },
  { channelId: 'UCupvZG-5ko_eiXAupbDfxWw', channel: 'CNN', category: 'World' },
  { channelId: 'UCW6-BQWFA70Dyyc7ZpZ9Xlg', channel: 'BBC Sport', category: 'Sports' },
  { channelId: 'UCf9Yjk23lTr48WcUqXTIFrQ', channel: 'Africa Magic', category: 'Entertainment' },
  { channelId: 'UCtaPTPWV07v_SQ4qcs_aAUw', channel: 'FilmOne NG', category: 'Entertainment' },
  { channelId: 'UC_FJtrv0AfN7GQV-sZrlX9g', channel: 'HipTV', category: 'Entertainment' },
  { username: 'channelsweb', channel: 'Channels Television', category: 'Nigeria' },
];

function response(data, status = 200, origin = SITE_ORIGIN) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      'Cache-Control': 'public, max-age=60, s-maxage=60',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Frame-Options': 'DENY',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', 
    },
  });
}

function decodeXml(value = '') {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'");
}

function cleanText(value = '', max = 260) {
  return decodeXml(value).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function tag(block, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return block.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i'))?.[1] || '';
}

function articleImage(block) {
  const candidates = [];
  const mediaTags = /<(?:media:thumbnail|media:content|enclosure)\b[^>]*\burl\s*=\s*["']([^"']+)["'][^>]*>/gi;
  for (const match of block.matchAll(mediaTags)) candidates.push(match[1]);
  const html = decodeXml(tag(block, 'description') || tag(block, 'content:encoded'));
  const imageTag = html.match(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i);
  if (imageTag) candidates.push(imageTag[1]);
  for (const candidate of candidates) {
    try {
      const image = new URL(candidate.trim());
      if (image.protocol === 'https:' && !image.username && !image.password) return image.href;
    } catch { /* ignore malformed feed image URLs */ }
  }
  return '';
}

function safeDate(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

async function idFor(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function fetchXml(url) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'VikisMediaHouseNewsroom/1.0 (+https://vikis-media-house-2cf.pages.dev)',
          'Accept': 'application/rss+xml, application/xml, text/xml, */*',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) throw new Error('Feed returned ' + res.status);
      const xml = await res.text();
      if (!xml.trim()) throw new Error('Feed returned an empty response');
      return xml;
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw lastError || new Error('Feed fetch failed');
}

function googleNewsUrl(query) {
  const url = new URL('https://news.google.com/rss/search');
  url.searchParams.set('q', query);
  url.searchParams.set('hl', 'en-NG');
  url.searchParams.set('gl', 'NG');
  url.searchParams.set('ceid', 'NG:en');
  return url.toString();
}

async function upsertNews(db, feed, xml, now) {
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, 14);
  const statements = [];
  for (const match of items) {
    const block = match[1];
    const title = cleanText(tag(block, 'title'), 240);
    const link = decodeXml(tag(block, 'link')).trim();
    if (!title || !link || !/^https:\/\//i.test(link)) continue;
    const source = cleanText(tag(block, 'source'), 100) || feed.source || 'Google News';
    const summary = cleanText(tag(block, 'description'), 320);
    // Publisher thumbnails are retained for social previews with source attribution.
    // They are not treated as owned/licensed article photography.
    const imageUrl = articleImage(block);
    const publishedAt = safeDate(tag(block, 'pubDate'));
    const id = await idFor(`${feed.category}|${link}`);
    statements.push(db.prepare(`
      INSERT INTO news_items (id, category, region, title, summary, source, url, published_at, fetched_at, image_url, image_credit, image_rights)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'publisher_preview')
      ON CONFLICT(id) DO UPDATE SET
        title=CASE WHEN news_items.article_status='published' AND TRIM(news_items.article_body)<>'' THEN news_items.title ELSE excluded.title END,
        summary=CASE WHEN news_items.article_status='published' AND TRIM(news_items.article_body)<>'' THEN news_items.summary ELSE excluded.summary END,
        source=CASE WHEN news_items.article_status='published' AND TRIM(news_items.article_body)<>'' THEN news_items.source ELSE excluded.source END,
        published_at=CASE WHEN news_items.article_status='published' AND TRIM(news_items.article_body)<>'' THEN news_items.published_at ELSE excluded.published_at END,
        fetched_at=excluded.fetched_at,
        image_url=CASE WHEN news_items.article_status='published' AND TRIM(news_items.article_body)<>'' THEN news_items.image_url WHEN excluded.image_url<>'' THEN excluded.image_url ELSE news_items.image_url END,
        image_credit=CASE WHEN news_items.article_status='published' AND TRIM(news_items.article_body)<>'' THEN news_items.image_credit WHEN excluded.image_url<>'' THEN excluded.image_credit ELSE news_items.image_credit END,
        image_rights=CASE WHEN news_items.article_status='published' AND TRIM(news_items.article_body)<>'' THEN news_items.image_rights WHEN excluded.image_url<>'' THEN 'publisher_preview' ELSE news_items.image_rights END
    `).bind(id, feed.category, feed.region, title, summary, source, link, publishedAt, now, imageUrl, source));
  }
  return statements;
}

async function upsertVideos(db, feed, xml, now) {
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)].slice(0, 8);
  const statements = [];
  for (const match of entries) {
    const block = match[1];
    const videoId = cleanText(tag(block, 'yt:videoId'), 32);
    const title = cleanText(tag(block, 'title'), 220);
    if (!videoId || !title || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) continue;
    const channel = cleanText(tag(block, 'name'), 100) || feed.channel;
    const publishedAt = safeDate(tag(block, 'published'));
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const thumbnail = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    statements.push(db.prepare(`
      INSERT INTO videos (video_id, category, title, channel, published_at, video_url, thumbnail_url, fetched_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(video_id) DO UPDATE SET title=excluded.title, channel=excluded.channel,
        published_at=excluded.published_at, thumbnail_url=excluded.thumbnail_url, fetched_at=excluded.fetched_at
    `).bind(videoId, feed.category, title, channel, publishedAt, watchUrl, thumbnail, now));
  }
  return statements;
}

async function batch(db, statements) {
  if (!statements || !statements.length) return;
  for (let i = 0; i < statements.length; i += 40) await db.batch(statements.slice(i, i + 40));
}

function getFeedJobs() {
  const news = NEWS_FEEDS.map((feed) => ({ kind: 'news', feed, url: feed.url || googleNewsUrl(feed.q) }));
  const videos = VIDEO_FEEDS.map((feed) => ({
    kind: 'video', feed,
    url: feed.channelId
      ? `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(feed.channelId)}`
      : `https://www.youtube.com/feeds/videos.xml?user=${encodeURIComponent(feed.username)}`,
  }));
  const jobs = [];
  const count = Math.max(news.length, videos.length);
  for (let i = 0; i < count; i++) {
    if (news[i]) jobs.push(news[i]);
    if (videos[i]) jobs.push(videos[i]);
  }
  return jobs;
}

async function syncBatch(env, slot) {
  const now = new Date().toISOString();
  const writes = [];
  const jobs = getFeedJobs();
  const batchSize = 4;
  const batchCount = Math.ceil(jobs.length / batchSize);
  const batchIndex = slot % batchCount;
  const sources = jobs.slice(batchIndex * batchSize, batchIndex * batchSize + batchSize);
  let fetched = 0;
  let failed = 0;
  const failures = [];
  const results = await Promise.allSettled(sources.map(async (source) => {
    const xml = await fetchXml(source.url);
    const queries = source.kind === 'news'
      ? await upsertNews(env.DB, source.feed, xml, now)
      : await upsertVideos(env.DB, source.feed, xml, now);
    return queries;
  }));
  for (let index = 0; index < results.length; index++) {
    const result = results[index];
    const source = sources[index];
    if (result.status === 'fulfilled') {
      fetched++;
      writes.push(...result.value);
    } else {
      failed++;
      const sourceName = source.kind === 'news'
        ? source.feed.q
        : (source.feed.channel || source.feed.username || source.feed.channelId || 'YouTube channel');
      failures.push({
        kind: source.kind,
        source: String(sourceName).slice(0, 120),
        error: String(result.reason?.message || result.reason || 'Feed failed').slice(0, 180),
      });
    }
  }
  await batch(env.DB, writes);
  const status = { fetched, failed, stored: writes.length, failures, batch: batchIndex, batchSize, totalFeeds: jobs.length };
  await env.DB.prepare("INSERT INTO sync_state (key, value) VALUES ('last_synced_at', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(now).run();
  await env.DB.prepare("INSERT INTO sync_state (key, value) VALUES ('last_sync_status', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(JSON.stringify(status)).run();
  // Keep original Vikis articles and editorial drafts when old feed rows are pruned.
  await env.DB.prepare("DELETE FROM news_items WHERE published_at < datetime('now', '-10 days') AND (article_body IS NULL OR TRIM(article_body) = '')").run();
  await env.DB.prepare("DELETE FROM videos WHERE published_at < datetime('now', '-30 days')").run();
  if (failures.length) console.error('Vikis feed sync failures', JSON.stringify(failures));
  return { ...status, syncedAt: now };
}

function localArticleLinks(rows) {
  return (rows || []).map((row) => {
    if (row.article_status === 'published' && row.article_body && row.article_slug) {
      return { ...row, image_url: row.image_url || ('https://vikis-news-api.donmediagroup39.workers.dev/share-image/' + row.article_slug), original_source_url: row.url || null, url: SITE_ORIGIN + '/?story=' + encodeURIComponent(row.article_slug) };
    }
    return row;
  });
}

async function getSyncState(db) {
  const rows = await db.prepare("SELECT key, value FROM sync_state WHERE key IN ('last_synced_at','last_sync_status')").all();
  const state = Object.fromEntries((rows.results || []).map((row) => [row.key, row.value]));
  let status = null;
  try { status = state.last_sync_status ? JSON.parse(state.last_sync_status) : null; } catch { /* keep status null */ }
  return { lastSyncedAt: state.last_synced_at || null, status };
}


const FOOTBALL_LEAGUES = {
  'npfl': {name:'Nigeria Premier Football League',region:'Nigeria',espn:null},
  'premier-league': {name:'English Premier League',region:'Europe',espn:'eng.1'},
  'la-liga': {name:'La Liga',region:'Europe',espn:'esp.1'},
  'serie-a': {name:'Serie A',region:'Europe',espn:'ita.1'},
  'bundesliga': {name:'Bundesliga',region:'Europe',espn:'ger.1'},
  'ligue-1': {name:'Ligue 1',region:'Europe',espn:'fra.1'},
  'champions-league': {name:'UEFA Champions League',region:'Europe',espn:'uefa.champions'},
  'caf-champions-league': {name:'CAF Champions League',region:'Africa',espn:'caf.champions'},
  'caf-confederation-cup': {name:'CAF Confederation Cup',region:'Africa',espn:null},
  'south-african-psl': {name:'South African PSL',region:'Africa',espn:'rsa.1'},
  'saudi-pro-league': {name:'Saudi Pro League',region:'Middle East',espn:'ksa.1'},
  'egyptian-premier-league': {name:'Egyptian Premier League',region:'Africa',espn:null},
  'moroccan-botola': {name:'Moroccan Botola',region:'Africa',espn:null},
  'europa-league': {name:'UEFA Europa League',region:'Europe',espn:'uefa.europa'},
  'world-cup': {name:'FIFA World Cup',region:'International',espn:'fifa.world'}
};
async function getFootball(env, key, date) {
  const league=FOOTBALL_LEAGUES[key]; if(!league) return {error:'Unknown league'};
  const cacheKey=key+':'+date; const now=Date.now();
  const cached=await env.DB.prepare('SELECT payload,expires_at FROM football_cache WHERE cache_key=?').bind(cacheKey).first();
  if(cached && cached.expires_at>now) return JSON.parse(cached.payload);
  if(key==='npfl') return {league:league.name,slug:key,region:league.region,date,season:NPFL_DATA.season,events:date==='20261228'?NPFL_DATA.fixtures:[],upcomingFixtures:NPFL_DATA.fixtures,standings:NPFL_DATA.standings,recentResults:NPFL_DATA.recentResults,updatedAt:NPFL_DATA.updatedAt,source:NPFL_DATA.source,notes:'Times are West Africa Time. Standings are after Matchday 18; fixtures are Matchday 19 on 28 December 2026.'};
  if(!league.espn) return {league:league.name,slug:key,date,events:[],unavailable:true,message:'Verified live provider coverage is not currently available for this competition.'};
  const endpoint='https://site.api.espn.com/apis/site/v2/sports/soccer/'+league.espn+'/scoreboard?dates='+date+'&limit=100';
  const upstream=await fetch(endpoint,{headers:{'Accept':'application/json','User-Agent':'VikisMediaHouseFootball/1.0'},signal:AbortSignal.timeout(9000)});
  if(!upstream.ok) throw new Error('Football data provider returned '+upstream.status);
  const data=await upstream.json();
  const events=(data.events||[]).map(event=>{const comp=event.competitions?.[0]||{};const teams=comp.competitors||[];const home=teams.find(t=>t.homeAway==='home')||teams[0]||{};const away=teams.find(t=>t.homeAway==='away')||teams[1]||{};const st=comp.status||event.status||{};return {id:event.id,name:event.name,date:event.date,status:st.type?.description||st.type?.shortDetail||'Scheduled',state:st.type?.state||'pre',clock:st.displayClock||'',home:{name:home.team?.displayName||home.team?.name||'Home',abbreviation:home.team?.abbreviation||'',logo:home.team?.logo||'',score:home.score??null},away:{name:away.team?.displayName||away.team?.name||'Away',abbreviation:away.team?.abbreviation||'',logo:away.team?.logo||'',score:away.score??null},venue:comp.venue?.fullName||'',competition:league.name};});
  let standings=[];
  try { const sr=await fetch('https://site.api.espn.com/apis/v2/sports/soccer/'+league.espn+'/standings',{headers:{'Accept':'application/json'},signal:AbortSignal.timeout(7000)}); if(sr.ok){const sd=await sr.json();const entries=(sd.children||[]).flatMap(g=>g.standings?.entries||[]);standings=entries.map((entry,index)=>{const stats=entry.stats||[];const val=(...names)=>{const x=stats.find(s=>names.includes(s.name));return x?.displayValue??x?.value??null};return {teamId:String(entry.team?.id||''),position:Number(val('rank')||index+1),club:entry.team?.displayName||entry.team?.name||'Club',played:Number(val('gamesPlayed')||0),won:Number(val('wins')||0),drawn:Number(val('ties')||val('draws')||0),lost:Number(val('losses')||0),goalsFor:Number(val('pointsFor')||0),goalsAgainst:Number(val('pointsAgainst')||0),goalDifference:Number(val('pointDifferential')||0),points:Number(val('points')||0),form:val('streak')||''};});}} catch { standings=[]; }
  if(standings.length){
    const forms=await Promise.all(standings.map(async row=>{
      if(!row.teamId)return [row.teamId,''];
      try{
        const sr=await fetch('https://site.api.espn.com/apis/site/v2/sports/soccer/'+league.espn+'/teams/'+row.teamId+'/schedule?season=2026',{headers:{'Accept':'application/json'},signal:AbortSignal.timeout(4500),cf:{cacheTtl:900,cacheEverything:true}});
        if(!sr.ok)return [row.teamId,''];
        const sd=await sr.json();
        const recent=(sd.events||[]).filter(e=>e.competitions?.[0]?.status?.type?.state==='post').sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,5).map(e=>{
          const teams=e.competitions?.[0]?.competitors||[];
          const mine=teams.find(t=>String(t.team?.id||t.id)===String(row.teamId));
          const other=teams.find(t=>String(t.team?.id||t.id)!==String(row.teamId));
          const own=Number(mine?.score?.value??mine?.score?.displayValue??mine?.score),opp=Number(other?.score?.value??other?.score?.displayValue??other?.score);
          if(!Number.isFinite(own)||!Number.isFinite(opp))return '';
          return own>opp?'W':own<opp?'L':'D';
        }).filter(Boolean).reverse().join('');
        return [row.teamId,recent];
      }catch{return [row.teamId,''];}
    }));
    const formMap=new Map(forms);
    standings=standings.map(row=>({...row,form:formMap.get(row.teamId)||row.form||''}));
  }
  const result={league:league.name,slug:key,region:league.region,date,events,standings,provider:'ESPN public scoreboard feed',updatedAt:new Date().toISOString()};
  await env.DB.prepare('INSERT INTO football_cache(cache_key,payload,fetched_at,expires_at) VALUES(?,?,?,?) ON CONFLICT(cache_key) DO UPDATE SET payload=excluded.payload,fetched_at=excluded.fetched_at,expires_at=excluded.expires_at').bind(cacheKey,JSON.stringify(result),new Date().toISOString(),now+45000).run();
  return result;
}


const NPFL_DATA = {"updatedAt":"2026-12-27T13:30:00+01:00","season":"2026/27","source":"Kick54 standings checked 27 Dec 2026; NPFL fixture listing checked 27 Dec 2026","standings":[{"position":1,"club":"Rivers United","played":18,"won":9,"drawn":8,"lost":1,"goalsFor":30,"goalsAgainst":10,"goalDifference":20,"points":35,"form":"DWWWW"},{"position":2,"club":"Enugu Rangers","played":18,"won":10,"drawn":5,"lost":3,"goalsFor":24,"goalsAgainst":14,"goalDifference":10,"points":35,"form":"LWDWL"},{"position":3,"club":"Kano Pillars","played":18,"won":8,"drawn":9,"lost":1,"goalsFor":19,"goalsAgainst":12,"goalDifference":7,"points":33,"form":"WDWDW"},{"position":4,"club":"Bendel Insurance","played":18,"won":9,"drawn":2,"lost":7,"goalsFor":25,"goalsAgainst":21,"goalDifference":4,"points":29,"form":"LWWDD"},{"position":5,"club":"Barau FC","played":18,"won":6,"drawn":10,"lost":2,"goalsFor":23,"goalsAgainst":14,"goalDifference":9,"points":28,"form":"WDLWD"},{"position":6,"club":"Nasarawa United","played":18,"won":8,"drawn":4,"lost":6,"goalsFor":25,"goalsAgainst":18,"goalDifference":7,"points":28,"form":"WDDWL"},{"position":7,"club":"Ikorodu City","played":18,"won":7,"drawn":6,"lost":5,"goalsFor":25,"goalsAgainst":22,"goalDifference":3,"points":27,"form":"LWWLW"},{"position":8,"club":"Katsina United","played":18,"won":7,"drawn":6,"lost":5,"goalsFor":23,"goalsAgainst":23,"goalDifference":0,"points":27,"form":"LWLWD"},{"position":9,"club":"Doma United","played":18,"won":6,"drawn":7,"lost":5,"goalsFor":21,"goalsAgainst":21,"goalDifference":0,"points":25,"form":"WWLDD"},{"position":10,"club":"Shooting Stars","played":18,"won":6,"drawn":6,"lost":6,"goalsFor":21,"goalsAgainst":21,"goalDifference":0,"points":24,"form":"LDDWD"},{"position":11,"club":"Kun Khalifat","played":18,"won":6,"drawn":5,"lost":7,"goalsFor":18,"goalsAgainst":26,"goalDifference":-8,"points":23,"form":"WWDWL"},{"position":12,"club":"Ranchers Bees","played":18,"won":6,"drawn":4,"lost":8,"goalsFor":23,"goalsAgainst":26,"goalDifference":-3,"points":22,"form":"DLWLW"},{"position":13,"club":"Niger Tornadoes","played":18,"won":5,"drawn":7,"lost":6,"goalsFor":14,"goalsAgainst":20,"goalDifference":-6,"points":22,"form":"LDWLD"},{"position":14,"club":"Plateau United","played":18,"won":5,"drawn":6,"lost":7,"goalsFor":27,"goalsAgainst":26,"goalDifference":1,"points":21,"form":"DLLLD"},{"position":15,"club":"Kwara United","played":18,"won":4,"drawn":8,"lost":6,"goalsFor":17,"goalsAgainst":18,"goalDifference":-1,"points":20,"form":"DDDDW"},{"position":16,"club":"Sporting Lagos","played":18,"won":4,"drawn":7,"lost":7,"goalsFor":22,"goalsAgainst":25,"goalDifference":-3,"points":19,"form":"LLDLD"},{"position":17,"club":"Abia Warriors","played":18,"won":4,"drawn":7,"lost":7,"goalsFor":18,"goalsAgainst":25,"goalDifference":-7,"points":19,"form":"DDWLW"},{"position":18,"club":"Warri Wolves","played":18,"won":5,"drawn":5,"lost":8,"goalsFor":12,"goalsAgainst":19,"goalDifference":-7,"points":17,"form":"LLLWL"},{"position":19,"club":"Enyimba","played":18,"won":3,"drawn":4,"lost":11,"goalsFor":13,"goalsAgainst":22,"goalDifference":-9,"points":13,"form":"DDLLL"},{"position":20,"club":"Inter Lagos","played":18,"won":2,"drawn":4,"lost":12,"goalsFor":11,"goalsAgainst":34,"goalDifference":-23,"points":7,"form":"LLLLL"}],"fixtures":[{"id":"npfl-md19-1","name":"Doma United vs Shooting Stars","date":"2026-12-28T14:00:00Z","status":"Scheduled","state":"pre","clock":"","home":{"name":"Doma United","score":null},"away":{"name":"Shooting Stars","score":null},"venue":"","competition":"Nigeria Premier Football League"},{"id":"npfl-md19-2","name":"Katsina United vs Bendel Insurance","date":"2026-12-28T14:30:00Z","status":"Scheduled","state":"pre","clock":"","home":{"name":"Katsina United","score":null},"away":{"name":"Bendel Insurance","score":null},"venue":"","competition":"Nigeria Premier Football League"},{"id":"npfl-md19-3","name":"Enyimba vs Kwara United","date":"2026-12-28T15:00:00Z","status":"Scheduled","state":"pre","clock":"","home":{"name":"Enyimba","score":null},"away":{"name":"Kwara United","score":null},"venue":"","competition":"Nigeria Premier Football League"},{"id":"npfl-md19-4","name":"Inter Lagos vs Niger Tornadoes","date":"2026-12-28T15:00:00Z","status":"Scheduled","state":"pre","clock":"","home":{"name":"Inter Lagos","score":null},"away":{"name":"Niger Tornadoes","score":null},"venue":"","competition":"Nigeria Premier Football League"},{"id":"npfl-md19-5","name":"Kano Pillars vs Rivers United","date":"2026-12-28T15:00:00Z","status":"Scheduled","state":"pre","clock":"","home":{"name":"Kano Pillars","score":null},"away":{"name":"Rivers United","score":null},"venue":"","competition":"Nigeria Premier Football League"},{"id":"npfl-md19-6","name":"Kun Khalifat vs Ikorodu City","date":"2026-12-28T15:00:00Z","status":"Scheduled","state":"pre","clock":"","home":{"name":"Kun Khalifat","score":null},"away":{"name":"Ikorodu City","score":null},"venue":"","competition":"Nigeria Premier Football League"},{"id":"npfl-md19-7","name":"Nasarawa United vs Abia Warriors","date":"2026-12-28T15:00:00Z","status":"Scheduled","state":"pre","clock":"","home":{"name":"Nasarawa United","score":null},"away":{"name":"Abia Warriors","score":null},"venue":"","competition":"Nigeria Premier Football League"},{"id":"npfl-md19-8","name":"Plateau United vs Enugu Rangers","date":"2026-12-28T15:00:00Z","status":"Scheduled","state":"pre","clock":"","home":{"name":"Plateau United","score":null},"away":{"name":"Enugu Rangers","score":null},"venue":"","competition":"Nigeria Premier Football League"},{"id":"npfl-md19-9","name":"Ranchers Bees vs Sporting Lagos","date":"2026-12-28T15:00:00Z","status":"Scheduled","state":"pre","clock":"","home":{"name":"Ranchers Bees","score":null},"away":{"name":"Sporting Lagos","score":null},"venue":"","competition":"Nigeria Premier Football League"},{"id":"npfl-md19-10","name":"Warri Wolves vs Barau FC","date":"2026-12-28T15:00:00Z","status":"Scheduled","state":"pre","clock":"","home":{"name":"Warri Wolves","score":null},"away":{"name":"Barau FC","score":null},"venue":"","competition":"Nigeria Premier Football League"}],"recentResults":[{"id":"npfl-md18-1","home":"Ikorodu City","homeScore":1,"awayScore":0,"away":"Nasarawa United","status":"Full Time"},{"id":"npfl-md18-2","home":"Enugu Rangers","homeScore":0,"awayScore":1,"away":"Kano Pillars","status":"Full Time"},{"id":"npfl-md18-3","home":"Rivers United","homeScore":1,"awayScore":0,"away":"Enyimba","status":"Full Time"},{"id":"npfl-md18-4","home":"Niger Tornadoes","homeScore":1,"awayScore":1,"away":"Doma United","status":"Full Time"},{"id":"npfl-md18-5","home":"Abia Warriors","homeScore":1,"awayScore":0,"away":"Warri Wolves","status":"Full Time"},{"id":"npfl-md18-6","home":"Kwara United","homeScore":1,"awayScore":0,"away":"Inter Lagos","status":"Full Time"},{"id":"npfl-md18-7","home":"Barau FC","homeScore":1,"awayScore":1,"away":"Katsina United","status":"Full Time"},{"id":"npfl-md18-8","home":"Bendel Insurance","homeScore":0,"awayScore":0,"away":"Plateau United","status":"Full Time"},{"id":"npfl-md18-9","home":"Sporting Lagos","homeScore":1,"awayScore":1,"away":"Shooting Stars","status":"Full Time"}]};

const originalWorker = {
  async fetch(request, env, ctx) {
    const requestUrl = new URL(request.url);
    const path = requestUrl.pathname;
    const cacheable = request.method === 'GET' && (path === '/api/news' || path === '/api/videos' || path === '/api/football' || path === '/api/football/leagues' || path.startsWith('/api/article/') || path.startsWith('/story/') || path.startsWith('/share-image/'));
    const ttl = path === '/api/videos' ? 300 : path === '/api/football' || path === '/api/football/leagues' ? 60 : path.startsWith('/share-image/') ? 3600 : 120;
    const cache = caches.default;
    const cacheKey = new Request(requestUrl.toString(), { method: 'GET' });
    let stale = null;
    if (cacheable) {
      stale = await cache.match(cacheKey);
      if (stale) {
        const storedAt = Number(stale.headers.get('X-VMH-Cache-Stored-At') || 0);
        const freshFor = Number(stale.headers.get('X-VMH-Cache-TTL') || ttl * 1000);
        if (storedAt && Date.now() - storedAt <= freshFor) {
          const headers = new Headers(stale.headers); headers.set('X-VMH-Cache', 'HIT');
          return new Response(stale.body, { status: stale.status, statusText: stale.statusText, headers });
        }
      }
    }
    const run = async () => {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);
    const isAdminPath = url.pathname === '/admin' || url.pathname.startsWith('/admin/');
    if (origin && origin !== SITE_ORIGIN && !(isAdminPath && origin === url.origin)) return new Response('Forbidden', { status: 403 });
    if (request.method === 'OPTIONS') return new Response(null, {
      headers: { 'Access-Control-Allow-Origin': isAdminPath ? url.origin : SITE_ORIGIN, 'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin' },
    });
    try {
      if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) {
        let identity = null;
        try { identity = await ctx?.access?.getIdentity?.(); } catch { /* Access is not configured or request is unauthenticated. */ }
        if (!identity || !env.EDITOR_EMAIL || String(identity.email || '').toLowerCase() !== String(env.EDITOR_EMAIL).toLowerCase()) {
          return new Response('Editorial sign-in is required.', { status: 401, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
        }
        if (url.pathname === '/admin' || url.pathname === '/admin/') {
          const page = await fetch(SITE_ORIGIN + '/editorial-admin.html');
          if (!page.ok) return new Response('Editorial desk is temporarily unavailable.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
          return new Response(await page.text(), { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY' } });
        }
        const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': url.origin, 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
        const body = async () => { try { return await request.json(); } catch { return null; } };
        const slugify = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 150);
        const route = url.pathname.replace(/\/$/, '');
        if (route === '/admin/api/firecrawl/search' && request.method === 'POST') {
          if (!env.FIRECRAWL_API_KEY) return json({ error: 'Firecrawl is not configured on this Worker.' }, 503);
          const input = await body();
          const query = String(input?.query || '').trim().slice(0, 500);
          if (query.length < 4) return json({ error: 'Enter a research topic of at least four characters.' }, 400);
          const limit = Math.max(1, Math.min(8, Number(input?.limit) || 5));
          try {
            const fc = await fetch('https://api.firecrawl.dev/v2/search', { method: 'POST', headers: { 'Authorization': 'Bearer ' + env.FIRECRAWL_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, limit, sources: ['web'], scrapeOptions: { formats: ['markdown'], onlyMainContent: true } }), signal: AbortSignal.timeout(25000) });
            const payload = await fc.json().catch(() => ({}));
            if (!fc.ok || payload.success === false) return json({ error: 'Firecrawl research request failed.', status: fc.status, detail: String(payload.error || payload.message || 'Provider error').slice(0, 300) }, 502);
            const results = (Array.isArray(payload.data) ? payload.data : []).filter(x => { try { return new URL(x.url).protocol === 'https:'; } catch { return false; } }).slice(0, limit).map(x => ({ title: String(x.title || '').slice(0, 300), url: String(x.url), description: String(x.description || '').slice(0, 1200), content: String(x.markdown || x.content || '').slice(0, 14000), publisher: (() => { try { return new URL(x.url).hostname.replace(/^www\./, ''); } catch { return 'Source'; } })() }));
            return json({ ok: true, query, count: results.length, results, editorialStatus: 'research_only', note: 'Research results are not verified or published. Editors must independently verify facts, write the full story, and clear image rights before publication.' });
          } catch (error) { return json({ error: 'Unable to reach Firecrawl.', detail: String(error?.message || error).slice(0, 250) }, 502); }
        }
        if (route === '/admin/api/articles' && request.method === 'GET') {
          const result = await env.DB.prepare("SELECT id,category,region,title,summary,published_at,article_status,article_slug,article_updated_at,source_verified_at,article_body,image_url,image_rights,image_credit FROM news_items WHERE article_status IN ('draft','needs_review','published','archived') OR article_body IS NOT NULL ORDER BY COALESCE(article_updated_at,published_at) DESC LIMIT 500").all();
          return json({ articles: result.results || [] });
        }
        if (route === '/admin/api/articles' && request.method === 'POST') {
          const input = await body();
          if (!input || typeof input.title !== 'string' || !input.title.trim()) return json({ error: 'A headline is required.' }, 400);
          const now = new Date().toISOString(); const id = 'editorial-' + crypto.randomUUID(); const slug = slugify(input.title) + '-' + id.slice(-8);
          await env.DB.prepare("INSERT INTO news_items (id,category,region,title,summary,source,url,published_at,fetched_at,article_body,article_status,article_updated_at,article_slug,image_url,image_rights,image_credit) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id, input.category || 'Nigeria', input.region || 'Nigeria', input.title.trim().slice(0,240), input.summary || '', 'Vikis Media House', '', now, now, '', 'draft', now, slug, '', 'unverified', '').run();
          return json({ id, slug }, 201);
        }
        const itemMatch = route.match(/^\/admin\/api\/articles\/([a-zA-Z0-9_-]+)(?:\/(publish|archive))?$/);
        if (itemMatch && request.method === 'GET') {
          const row = await env.DB.prepare('SELECT * FROM news_items WHERE id = ? LIMIT 1').bind(itemMatch[1]).first();
          if (!row) return json({ error: 'Article not found.' }, 404);
          const sources = await env.DB.prepare('SELECT id,publisher,source_url,source_note,accessed_at FROM article_sources WHERE article_id = ? ORDER BY created_at').bind(row.id).all();
          return json({ article: row, sources: sources.results || [] });
        }
        if (itemMatch && request.method === 'PUT' && !itemMatch[2]) {
          const input = await body();
          if (!input || !input.title?.trim()) return json({ error: 'A headline is required.' }, 400);
          const sources = Array.isArray(input.sources) ? [...new Map(input.sources.filter(s => s && /^https:\/\//i.test(s.url || '') && s.publisher?.trim()).map(s => [s.url, s])).values()].slice(0,12) : [];
          const now = new Date().toISOString(); const source = sources[0];
          await env.DB.prepare("UPDATE news_items SET category=?,region=?,title=?,summary=?,article_body=?,article_status=?,article_updated_at=?,source=?,url=?,article_slug=?,image_url=?,image_rights=?,image_credit=? WHERE id=?").bind(input.category || 'Nigeria', input.region || 'Nigeria', input.title.trim().slice(0,240), String(input.summary || '').slice(0,700), String(input.body || '').trim().slice(0,40000), input.status === 'needs_review' ? 'needs_review' : 'draft', now, source?.publisher || 'Vikis Media House', source?.url || '', slugify(input.title) + '-' + itemMatch[1].slice(-8), /^https:\/\//i.test(input.image_url || '') ? input.image_url : '', ['owned','licensed'].includes(input.image_rights) ? input.image_rights : 'unverified', String(input.image_credit || '').slice(0,240), itemMatch[1]).run();
          await env.DB.prepare('DELETE FROM article_sources WHERE article_id = ?').bind(itemMatch[1]).run();
          for (const s of sources) await env.DB.prepare('INSERT INTO article_sources (id,article_id,publisher,source_url,source_note,accessed_at,created_at) VALUES (?,?,?,?,?,?,?)').bind(crypto.randomUUID(), itemMatch[1], s.publisher.trim().slice(0,160), s.url, String(s.note || '').slice(0,500), s.accessed_at || now, now).run();
          return json({ ok: true });
        }
        if (itemMatch && request.method === 'POST' && itemMatch[2] === 'publish') {
          const input = await body();
          if (input?.verified !== true) return json({ error: 'Confirm that the story and its sources were checked before publication.' }, 400);
          const row = await env.DB.prepare('SELECT title,summary,article_body,image_url,image_rights,image_credit FROM news_items WHERE id=?').bind(itemMatch[1]).first();
          const sources = await env.DB.prepare('SELECT COUNT(*) AS n FROM article_sources WHERE article_id=?').bind(itemMatch[1]).first();
          if (!row || String(row.article_body || '').trim().length < 500 || String(row.article_body || '').split(/\n\s*\n/).filter(p=>p.trim()).length < 3 || !String(row.summary || '').trim() || !sources?.n) return json({ error: 'Add a clear summary, a developed story of at least three paragraphs, and at least one verified source.' }, 400);
          if (row.image_url && (!['owned','licensed'].includes(row.image_rights) || !String(row.image_credit || '').trim())) return json({ error: 'Clear the image rights and add the photographer or image credit before publishing.' }, 400);
          const now = new Date().toISOString();
          await env.DB.prepare("UPDATE news_items SET article_status='published',published_at=?,article_updated_at=?,source_verified_at=? WHERE id=?").bind(now, now, now, itemMatch[1]).run();
          return json({ ok: true });
        }
        if (itemMatch && request.method === 'POST' && itemMatch[2] === 'archive') {
          await env.DB.prepare("UPDATE news_items SET article_status='archived',article_updated_at=? WHERE id=?").bind(new Date().toISOString(), itemMatch[1]).run();
          return json({ ok: true });
        }
        return json({ error: 'Not found' }, 404);
      }
      if (request.method !== 'GET') return response({ error: 'Method not allowed' }, 405);
      if (url.pathname === '/api/health') return response({ ok: true, service: 'Vikis Media House newsroom' });


      const shareMatch = url.pathname.match(/^\/share-image\/([a-z0-9-]{3,180})\/?$/i);
      if (shareMatch) {
        const row = await env.DB.prepare("SELECT title, summary, category, url, image_url FROM news_items WHERE article_slug = ? AND article_status = 'published' LIMIT 1").bind(shareMatch[1].toLowerCase()).first();
        if (!row) return new Response('Not found', {status:404});
        // Prefer the publisher thumbnail for social cards; otherwise discover the article's public OG image.
        const ownShareImage = 'https://vikis-news-api.donmediagroup39.workers.dev/share-image/' + shareMatch[1].toLowerCase();
        if (row.image_url && /^https:\/\//i.test(row.image_url) && !row.image_url.startsWith(ownShareImage)) return new Response(null,{status:302,headers:{'Location':row.image_url,'Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});
        if (row.url && !String(row.image_url || '').startsWith(ownShareImage)) {
          try {
            const sourcePage = await fetch(row.url,{redirect:'follow',headers:{'User-Agent':'VikisMediaHousePreview/1.0'},signal:AbortSignal.timeout(4500)});
            if (sourcePage.ok) {
              const page = (await sourcePage.text()).slice(0,1000000);
              const imageMeta = (() => {
                for (const tag of page.matchAll(/<meta\b[^>]*>/gi)) {
                  const attrs = Object.fromEntries([...tag[0].matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map(m => [m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? '']));
                  const key = (attrs.property || attrs.name || '').toLowerCase();
                  if ((key === 'og:image' || key === 'twitter:image') && attrs.content) return [null, attrs.content];
                }
                return null;
              })();
              if (imageMeta) { const imageUrl = new URL(imageMeta[1],sourcePage.url); if (imageUrl.protocol === 'https:') return new Response(null,{status:302,headers:{'Location':imageUrl.href,'Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}}); }
            }
          } catch { /* use Vikis branded fallback if source preview is unavailable */ }
        }
        const xml = value => String(value || '').replace(/[&<>\"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&apos;'}[c]));
        const words = String(row.title || 'Latest News').split(/\s+/); const lines=[]; let line='';
        for (const word of words) { if ((line+' '+word).trim().length>27 && line) { lines.push(line); line=word; } else line=(line+' '+word).trim(); } if (line) lines.push(line);
        const titleLines=lines.slice(0,4).map((v,i)=>'<text x="88" y="'+(315+i*66)+'" font-size="54" font-weight="700">'+xml(v)+'</text>').join('');
        const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#0f3529"/><rect width="1200" height="16" fill="#c29d4c"/><path d="M850 16H1200V630H1050Z" fill="#164434"/><circle cx="1060" cy="315" r="220" fill="none" stroke="#37654e" stroke-width="3"/><image x="990" y="65" width="140" height="140" href="'+SITE_ORIGIN+'/brand/vikis-mark.svg"/><text x="88" y="120" font-family="Arial,sans-serif" font-size="56" font-weight="700" fill="#fff">VIKIS</text><text x="90" y="166" font-family="Arial,sans-serif" font-size="25" font-weight="700" fill="#e0be70">MEDIA HOUSE</text><path d="M90 205H370" stroke="#c29d4c" stroke-width="4"/><text x="90" y="270" font-family="Arial,sans-serif" font-size="20" font-weight="700" letter-spacing="4" fill="#e0be70">'+xml(row.category || 'NEWS')+'</text><g font-family="Arial,sans-serif" fill="#fff">'+titleLines+'</g><text x="90" y="570" font-family="Arial,sans-serif" font-size="24" fill="#d2ded6">TRUSTED NEWS. GLOBAL PERSPECTIVE.</text></svg>' ;
        return new Response(svg,{headers:{'Content-Type':'image/svg+xml; charset=utf-8','Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});
      }

      // Full article endpoint: stories are readable on Vikis without sending readers to the source.

      if (url.pathname === '/api/football/leagues') return response({leagues:Object.entries(FOOTBALL_LEAGUES).map(([slug,v])=>({slug,...v}))});
      if (url.pathname === '/api/football') {
        const key=(url.searchParams.get('league')||'premier-league').toLowerCase();
        const rawDate=url.searchParams.get('date')||new Date().toISOString().slice(0,10).replace(/-/g,'');
        const date=/^\d{8}$/.test(rawDate)?rawDate:new Date().toISOString().slice(0,10).replace(/-/g,'');
        const data=await getFootball(env,key,date);
        return response(data,data.error?404:200);
      }
      const storyMatch = url.pathname.match(/^\/story\/([a-z0-9-]{3,180})\/?$/i);
      if (storyMatch) {
        const slug = storyMatch[1].toLowerCase();
        const row = await env.DB.prepare("SELECT * FROM news_items WHERE article_slug = ? AND article_status = 'published' LIMIT 1").bind(slug).first();
        if (!row || !row.article_body) return new Response('<!doctype html><title>Story unavailable | Vikis Media House</title><main style="font:16px system-ui;max-width:760px;margin:12vh auto;padding:24px"><a href="https://vikis-media-house-2cf.pages.dev">VIKIS MEDIA HOUSE</a><h1>Story not available</h1><p>This article has not been published or may have been updated.</p></main>', {status:404,headers:{'Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff'}});
        const esc = value => String(value || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
        const paragraphHtml = String(row.article_body).split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean).map(p=>{
          const videoUrl=p.startsWith('Related video:') ? p.slice('Related video:'.length).trim() : ''; let videoId='';
          try { const video=new URL(videoUrl); const id=video.searchParams.get('v')||''; if(video.protocol==='https:'&&video.hostname==='www.youtube.com'&&video.pathname==='/watch'&&/^[A-Za-z0-9_-]{6,20}$/.test(id)) videoId=id; } catch { /* keep ordinary paragraph text */ }
          if(videoId) return '<div class=\"related-video\" style=\"position:relative;aspect-ratio:16/9;margin:24px 0\"><iframe src=\"https://www.youtube-nocookie.com/embed/'+videoId+'\" title=\"Related video\" loading=\"lazy\" style=\"position:absolute;inset:0;width:100%;height:100%;border:0\" allow=\"accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share\" referrerpolicy=\"strict-origin-when-cross-origin\" allowfullscreen></iframe></div>';
          return '<p>'+esc(p).replace(/\n/g,'<br>')+'</p>';
        });
        const imageApproved = !!(row.image_url && ['owned','licensed'].includes(row.image_rights) && String(row.image_credit || '').trim() && (row.image_rights !== 'licensed' || /^https:\/\//i.test(String(row.image_source_url || ''))));
        const image = imageApproved ? '<figure class="story-image"><img src="'+esc(row.image_url)+'" alt="'+esc(row.image_alt || row.title)+'"><figcaption>'+esc(row.image_credit)+(row.image_source_url && /^https:\/\//i.test(String(row.image_source_url)) ? ' · <a href="'+esc(row.image_source_url)+'" target="_blank" rel="noopener noreferrer">Image source ↗</a>' : '')+'</figcaption></figure>' : '<figure class="story-image editorial-art"><img src="https://vikis-news-api.donmediagroup39.workers.dev/share-image/'+esc(row.article_slug)+'" alt="Vikis Media House editorial illustration for '+esc(row.title)+'"><figcaption>Vikis Media House editorial illustration</figcaption></figure>'; 
        const storyBody = paragraphHtml.length > 2 ? [...paragraphHtml.slice(0,2), image, ...paragraphHtml.slice(2)].join('') : [...paragraphHtml.slice(0,1), image, ...paragraphHtml.slice(1)].join('');
        const published = row.published_at ? new Date(row.published_at).toLocaleDateString('en-NG',{day:'numeric',month:'long',year:'numeric'}) : '';
        const sourceRows = await env.DB.prepare('SELECT publisher,source_url,source_note FROM article_sources WHERE article_id = ? ORDER BY created_at').bind(row.id).all();
        const sourceNames = { 'associated press':'AP','the associated press':'AP','bbc news':'BBC','bbc':'BBC','bbc sport':'BBC Sport','the punch':'Punch','premium times':'PT','channels television':'Channels TV','daily trust':'DT','al jazeera english':'AJ','al jazeera':'AJ','wikimedia commons':'Wikimedia Commons' };
        const shortSource = value => { const name=String(value||'').trim(); return sourceNames[name.toLowerCase()] || (name.split(/\s+/).length>1 ? name.split(/\s+/).filter(word=>!['the','of','and'].includes(word.toLowerCase())).map(word=>word[0].toUpperCase()).join('') : name); };
        const reportCredits = sourceRows.results?.length ? sourceRows.results : (row.source ? [{publisher:row.source,source_url:row.url || '',source_note:''}] : []);
        const source = reportCredits.length ? '<footer class="reporting-credits"><h2>Reporting credits</h2>'+reportCredits.map(item=>{const sourceUrl=String(item.source_url||'');const sourceLink=/^https:\/\//i.test(sourceUrl)?' · <a href="'+esc(sourceUrl)+'" target="_blank" rel="noopener noreferrer">Original source ↗</a>':'';return '<p>'+esc(item.publisher)+(item.source_note?' · '+esc(item.source_note):'')+sourceLink+'</p>';}).join('')+'</footer>' : ''; 
        const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="'+esc(row.summary || row.title)+'"><link rel="canonical" href="https://vikis-news-api.donmediagroup39.workers.dev/story/'+esc(row.article_slug)+'"><meta property="og:type" content="article"><meta property="og:site_name" content="Vikis Media House"><meta property="og:title" content="'+esc(row.title)+' | Vikis Media House"><meta property="og:description" content="'+esc(row.summary || row.title)+'"><meta property="og:url" content="https://vikis-news-api.donmediagroup39.workers.dev/story/'+esc(row.article_slug)+'"><meta property="og:image" content="'+esc(row.image_url && /^https:\/\//i.test(row.image_url) ? row.image_url : 'https://vikis-news-api.donmediagroup39.workers.dev/share-image/'+esc(row.article_slug))+'"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+esc(row.title)+' | Vikis Media House"><meta name="twitter:description" content="'+esc(row.summary || row.title)+'"><meta name="twitter:image" content="'+esc(row.image_url && /^https:\/\//i.test(row.image_url) ? row.image_url : 'https://vikis-news-api.donmediagroup39.workers.dev/share-image/'+esc(row.article_slug))+'"><title>'+esc(row.title)+' | Vikis Media House</title><style>*{box-sizing:border-box}body{margin:0;background:#f6f5ef;color:#20251f;font:17px/1.8 Georgia,serif}.top{background:#123c2d;color:#fff;padding:22px max(22px,calc((100% - 900px)/2));font:700 17px system-ui;letter-spacing:.08em}.top a{color:#fff;text-decoration:none}.wrap{max-width:820px;margin:42px auto;padding:0 22px}.tag{font:700 12px system-ui;letter-spacing:.13em;text-transform:uppercase;color:#a27a27}h1{font:700 clamp(32px,5vw,52px)/1.12 system-ui;margin:14px 0 16px;color:#173d2e}.meta{font:14px system-ui;color:#657067;margin-bottom:28px}.dek{font:20px/1.55 system-ui;color:#505c52;border-left:4px solid #c39b45;padding-left:18px;margin:0 0 30px}article p{margin:0 0 22px}figure{margin:30px 0}.story-image img{display:block;width:100%;height:auto;max-height:460px;object-fit:cover;border-radius:14px;box-shadow:0 10px 28px rgba(20,45,32,.12)}.story-image figcaption{font:13px/1.5 system-ui;color:#687269;padding:9px 2px 0}.editorial-art img{background:#143d2d}figcaption{font:13px/1.5 system-ui;color:#687269}a{color:#8a6724}.reporting-credits{border-top:1px solid #ddd8c8;margin-top:42px;padding-top:16px;font:13px system-ui;color:#6d756b}.reporting-credits h2{margin:0 0 8px;font-size:14px;color:#173d2e}.reporting-credits p{margin:4px 0}.foot{border-top:1px solid #ddd8c8;margin-top:26px;padding-top:20px;font:13px system-ui;color:#6d756b}@media(max-width:600px){.wrap{margin:28px auto}.top{padding:18px 22px}}</style></head><body><header class="top"><a href="https://vikis-media-house-2cf.pages.dev">VIKIS MEDIA HOUSE</a></header><main class="wrap"><div class="tag">'+esc(row.category)+' · '+esc(row.region)+'</div><h1>'+esc(row.title)+'</h1><div class="meta">'+esc(published)+' · Trusted News. Global Perspective.</div>'+(row.summary?'<div class="dek">'+esc(row.summary)+'</div>':'')+'<article>'+storyBody+'</article>'+source+'<div class="foot">Inform. Educate. Entertain. · Vikis Media House</div></main></body></html>';
        return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'public, max-age=60','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'}});
      }
      if (url.pathname.startsWith('/api/article/')) {
        const slug = decodeURIComponent(url.pathname.slice('/api/article/'.length)).toLowerCase();
        const row = await env.DB.prepare("SELECT id,category,region,title,summary,source,url,published_at,image_url,image_rights,image_credit,image_source_url,image_alt,image_kind,article_body,article_slug FROM news_items WHERE article_slug = ? AND article_status = 'published' LIMIT 1").bind(slug).first();
        if (!row) return response({error:'Article not found'},404);
        const sources = await env.DB.prepare('SELECT publisher,source_url,source_note,accessed_at FROM article_sources WHERE article_id = ? ORDER BY created_at').bind(row.id).all();
        return response({article:row,sources:sources.results?.length ? sources.results : (row.source ? [{publisher:row.source,source_url:row.url || '',source_note:'Original reporting'}] : [])});
      }
      if (url.pathname === '/api/news' || url.pathname === '/api/videos') {
        const sync = await getSyncState(env.DB);
        const category = url.searchParams.get('category') || 'all';
        const limit = Math.min(120, Math.max(1, Number(url.searchParams.get('limit')) || 36));
        const isNews = url.pathname === '/api/news';
        const table = isNews ? 'news_items' : 'videos';
        const fullStoryFilter = "article_status = 'published' AND article_body IS NOT NULL AND TRIM(article_body) <> ''";
        const key = category.toLowerCase();
        const isAll = key === 'all';
        const filter = isNews
          ? (isAll ? 'WHERE ' + fullStoryFilter
            : key === 'nigeria'
              ? "WHERE (LOWER(category)=LOWER(?) OR LOWER(region) IN ('nigeria','abia','abia state','lagos','cross river')) AND " + fullStoryFilter
              : key === 'africa'
                ? "WHERE (LOWER(category)=LOWER(?) OR LOWER(region) IN ('africa','democratic republic of the congo')) AND " + fullStoryFilter
                : key === 'world'
                  ? "WHERE (LOWER(category)=LOWER(?) OR LOWER(region) IN ('world','international')) AND " + fullStoryFilter
                  : key === 'sports'
                    ? "WHERE LOWER(category) IN ('sports','football','basketball','soccer','tennis','athletics','cricket','rugby','boxing','motorsport','formula 1','f1','golf','swimming','wrestling','mma','baseball','volleyball','badminton','table tennis','olympics') AND " + fullStoryFilter
                    : 'WHERE LOWER(category)=LOWER(?) AND ' + fullStoryFilter)
          : (isAll ? '' : 'WHERE LOWER(category)=LOWER(?)');
        const query = "SELECT * FROM " + table + " " + filter + " ORDER BY published_at DESC LIMIT ?";
        const bindings = isAll || (isNews && key === 'sports') ? [limit] : [category, limit];
        const result = await env.DB.prepare(query).bind(...bindings).all();
        if ((!result.results || result.results.length === 0) && !sync.lastSyncedAt) {
          const initialSync = await syncBatch(env, 0);
          const fresh = await env.DB.prepare(query).bind(...bindings).all();
          return response({ items: isNews ? localArticleLinks(fresh.results) : (fresh.results || []), lastSyncedAt: initialSync.syncedAt, syncStatus: initialSync });
        }
        return response({ items: isNews ? localArticleLinks(result.results) : (result.results || []), lastSyncedAt: sync.lastSyncedAt, syncStatus: sync.status });
      }
      return response({ error: 'Not found' }, 404);
    } catch (error) {
      return response({ error: 'News service temporarily unavailable' }, 503);
    }
    };
    const result = await run();
    if (cacheable && result.status === 200) {
      const headers = new Headers(result.headers);
      headers.set('Cache-Control', 'public, max-age=86400');
      headers.set('X-VMH-Cache-Stored-At', String(Date.now()));
      headers.set('X-VMH-Cache-TTL', String(ttl * 1000));
      const cached = new Response(result.clone().body, { status: result.status, statusText: result.statusText, headers });
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(cache.put(cacheKey, cached)); else await cache.put(cacheKey, cached);
      const clientHeaders = new Headers(result.headers); clientHeaders.set('X-VMH-Cache', 'MISS');
      return new Response(result.body, { status: result.status, statusText: result.statusText, headers: clientHeaders });
    }
    if (cacheable && stale && result.status >= 500) {
      const headers = new Headers(stale.headers); headers.set('X-VMH-Cache', 'STALE'); headers.set('Warning', '110 - \"Response is stale\"');
      return new Response(stale.body, { status: stale.status, statusText: stale.statusText, headers });
    }
    return result;
  },

  async scheduled(event, env, ctx) {
    const scheduledAt = Number(event.scheduledTime) || Date.now();
    const slot = Math.floor(scheduledAt / 300000) % 5;
    ctx.waitUntil(syncBatch(env, slot).catch((error) => {
      console.error('Vikis scheduled sync failed', error?.stack || error);
    }));
  },
};


// Appended to the existing Worker as a separate preview deployment.
const previewTitle = 'Amina Mohammed reflects on a decade at the UN as she calls for an end to atrocities in Sudan';
const previewParagraphs = [
  'Amina J. Mohammed used her farewell at United Nations headquarters to reflect on a decade of service and draw attention to conflicts that remain unresolved. The outgoing deputy secretary-general spoke about the institution’s work on sustainable development and the responsibility of countries to act together.',
  'A video reported by Punch showed Mohammed dancing during the farewell. The moment offered a lighter glimpse of the gathering. In her remarks, however, she turned to the human cost of the fighting in Sudan, describing the continuing atrocities as deeply distressing and calling for them to stop.',
  'Mohammed also spoke about the war in Ukraine and the unresolved crisis in the Middle East, including the plight of people in Gaza. She recalled the challenges the UN faced during the COVID-19 pandemic and said the organisation’s ability to bring countries together remained important.',
  'For Nigerian readers, her departure closes a prominent chapter in the international public service career of a former minister of environment. Before becoming deputy secretary-general, Mohammed worked on the development agenda that led to the Sustainable Development Goals, the global framework covering issues such as poverty, health and education.',
  'Her farewell pointed to a challenge that will outlast her tenure. The UN can bring governments and civil society into the same conversation, but progress on development and conflict also depends on the decisions and resources of member states.'
];
const previewSources = [
  ['United Nations farewell transcript', 'https://transcripts.un.org/en/asset/k1f/k1fc0gjlsf'],
  ['Punch Newspapers, video report', 'https://punchng.com/video-amina-mohammed-dances-at-un-farewell-condemns-sudan-atrocities/'],
  ['United Nations biography', 'https://www.un.org/sg/en/dsg/amina-mohammed-biography']
];
const previewArt = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 600" role="img" aria-label="Vikis editorial illustration of a conference hall">
<rect width="1200" height="600" fill="#102f24"/><rect x="0" y="0" width="1200" height="12" fill="#d9b25e"/>
<g stroke="#52816a" fill="none" stroke-width="4"><path d="M665 410 Q875 150 1125 410 M665 450 Q875 190 1125 450 M665 490 Q875 230 1125 490"/><path d="M720 404v110m55-161v161m55-194v194m55-210v210m55-194v194m55-161v161m55-110v110"/></g>
<g fill="#e6c77d" font-family="Arial,sans-serif"><text x="65" y="90" font-size="28" font-weight="700" letter-spacing="4">VIKIS MEDIA HOUSE</text><text x="65" y="165" font-size="20" letter-spacing="4">WORLD AFFAIRS</text></g>
<g fill="#fff" font-family="Georgia,serif" font-size="53"><text x="65" y="250">Amina Mohammed</text><text x="65" y="315">at the UN farewell</text></g>
<text x="65" y="540" fill="#c9d7cd" font-family="Arial,sans-serif" font-size="20">Vikis editorial illustration</text></svg>`;
function previewEscape(v) { return String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function previewPage(title, body) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${previewEscape(title)} | Vikis Media House</title>
  <style>*{box-sizing:border-box}body{margin:0;background:#f6f5ef;color:#23332a;font:16px/1.65 system-ui}header{background:#103628;color:#fff;padding:18px max(20px,calc((100% - 940px)/2));font-weight:750}main{max-width:940px;margin:30px auto;padding:0 20px}h1,h2{color:#123d2c;line-height:1.18}h1{font:700 clamp(32px,5vw,54px)/1.12 Georgia,serif}a{color:#73550c}header a{color:white;text-decoration:none}.tag{color:#775815;font-size:12px;letter-spacing:.12em;font-weight:800}article p{font-size:18px;line-height:1.8}figure{margin:24px 0}figure img{width:100%;border-radius:12px}figcaption,small{color:#58675d}footer,.box{border-top:1px solid #d7d8ca;margin-top:25px;padding:18px 0}button,select,input{font:inherit;padding:8px;border:1px solid #b4bbae;border-radius:6px;background:white;color:#173a29}button{cursor:pointer}button[aria-selected=true]{background:#164a34;color:white}.controls{display:flex;gap:10px;flex-wrap:wrap}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}.card{background:white;border:1px solid #d7d8ca;border-radius:10px;padding:16px}.score{font-size:21px;font-weight:800}table{border-collapse:collapse;width:100%;background:white}th,td{padding:9px;text-align:left;border-bottom:1px solid #ddd}th{background:#164a34;color:white}.scroll{overflow:auto}</style></head><body><header>VIKIS MEDIA HOUSE · Preview</header><main>${body}</main></body></html>`, {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
function articlePreview() {
  return previewPage(previewTitle, `<p class="tag">EDITORIAL DRAFT · WORLD AFFAIRS</p><h1>${previewTitle}</h1><small>Vikis News Desk · Draft for editorial review</small>
  <figure><img src="/editorial-preview/amina-mohammed-farewell.svg" alt="Vikis illustration of a conference hall"><figcaption>Vikis editorial illustration. No photograph is represented.</figcaption></figure>
  <article>${previewParagraphs.map(p=>'<p>'+previewEscape(p)+'</p>').join('')}</article><footer><h2>Reporting sources</h2><ul>${previewSources.map(([name,url])=>'<li><a href="'+url+'" rel="noopener noreferrer">'+previewEscape(name)+'</a></li>').join('')}</ul></footer>`);
}
const sportsPreviewHtml = `<p class="tag">VIKIS SPORTS DESK · PREVIEW</p><h1>Sports Hub</h1><p>Follow fixtures and standings. All times are shown in West Africa Time.</p>
<div class="controls"><label>Competition <select id="league"><option value="premierleague">Premier League</option><option value="laliga">La Liga</option><option value="seriea">Serie A</option><option value="bundesliga">Bundesliga</option><option value="ligue1">Ligue 1</option><option value="southafrica">South African league</option><option value="saudi">Saudi league</option></select></label>
<label>Date <input type="date" id="date"></label><button id="refresh">Refresh</button></div>
<div class="controls" style="margin-top:16px" role="tablist" aria-label="Sports views"><button role="tab" aria-selected="true" id="scores">Scores & fixtures</button><button role="tab" aria-selected="false" id="table">League table</button></div>
<p id="status" role="status">Loading…</p><div id="result"></div><footer>Source: ESPN public sports feeds. Availability depends on the competition.</footer>
<script>
const $=id=>document.getElementById(id), base='https://vikis-sports-api.donmediagroup39.workers.dev/api/sports/football/';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>{const d=new Date(v);return isNaN(d)?'Time unavailable':d.toLocaleString('en-NG',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'})+' WAT'};
const dateParts=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
$('date').value=['year','month','day'].map(k=>dateParts.find(p=>p.type===k).value).join('-');
let view='scores',seq=0;
function rows(node){if(!node||typeof node!=='object')return [];let out=Array.isArray(node.entries)?node.entries:[];if(node.standings&&Array.isArray(node.standings.entries))out=out.concat(node.standings.entries);for(const child of node.children||[])out=out.concat(rows(child));return out}
function stat(r,n){const s=(r.stats||[]).find(x=>x.name===n||x.abbreviation===n);return s?.displayValue??s?.value??'–'}
async function load(){const id=++seq;$('status').textContent='Loading sports data…';$('result').innerHTML='';$('scores').setAttribute('aria-selected',view==='scores');$('table').setAttribute('aria-selected',view==='table');
try{const path=$('league').value+'/'+(view==='scores'?'scoreboard?date='+$('date').value:'standings');const r=await fetch(base+path,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error();const data=await r.json();if(id!==seq)return;
if(view==='scores'){const events=data.events||[];$('result').className='cards';$('result').innerHTML=events.map(e=>{const c=e.competitions?.[0]||{},teams=c.competitors||[],state=(c.status||e.status||{}).type||{},label=state.description||'Scheduled';return '<article class="card"><small>'+esc(fmt(e.date))+' · '+esc(label)+'</small>'+teams.map(t=>'<p><b>'+esc(t.team?.displayName||t.team?.name||'Team')+'</b> <span class="score">'+esc(state.state==='pre'?'–':(t.score??'–'))+'</span></p>').join('')+'</article>'}).join('')||'<p class="card">No fixtures returned for this date.</p>'}
else{const list=rows(data);$('result').className='scroll';$('result').innerHTML=list.length?'<table><thead><tr><th>Club</th><th>Played</th><th>Wins</th><th>Draws</th><th>Losses</th><th>Points</th></tr></thead><tbody>'+list.map(r=>'<tr><td>'+esc(r.team?.displayName||r.team?.name)+'</td>'+['gamesPlayed','wins','ties','losses','points'].map(n=>'<td>'+esc(stat(r,n))+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'<p class="card">Standings are unavailable for this competition.</p>'}
$('status').textContent='Feed checked '+fmt(new Date());}catch(e){if(id===seq)$('status').textContent='Sports feed unavailable. Please try Refresh.'}}
for(const v of ['scores','table'])$(v).onclick=()=>{view=v;load()};for(const v of ['league','date'])$(v).onchange=load;$('refresh').onclick=load;load();setInterval(()=>{if(!document.hidden)load()},60000);
</script>`;
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/editorial-preview/amina-mohammed-farewell') return articlePreview();
    if (request.method === 'GET' && url.pathname === '/editorial-preview/amina-mohammed-farewell.svg') return new Response(previewArt,{headers:{'Content-Type':'image/svg+xml','X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=3600'}});
    if (request.method === 'GET' && url.pathname === '/sports-preview') return previewPage('Sports Hub', sportsPreviewHtml);
    return originalWorker.fetch(request, env, ctx);
  },
  scheduled(event, env, ctx) { return originalWorker.scheduled(event, env, ctx); }
};
