// Language → region mapping for trending
const LANG_REGIONS = {
  '': ['US', 'FR', 'GB', 'JP', 'BR', 'DE', 'CA', 'AU', 'KR', 'MX'],
  'en': ['US', 'GB', 'CA', 'AU'],
  'fr': ['FR', 'CA'],
  'es': ['ES', 'MX', 'AR'],
  'de': ['DE', 'AT'],
  'pt': ['BR', 'PT'],
  'ja': ['JP'],
  'ko': ['KR'],
  'hi': ['IN'],
  'ru': ['RU'],
};

const CATEGORIES = ['0', '20', '22', '23', '24', '26', '27', '28'];

// Track next page token for search pagination
let searchNextPageToken = '';

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickRandom(arr, n) {
  return shuffle([...arr]).slice(0, n);
}

function parseItems(data) {
  const videos = [];
  for (const item of (data.items || [])) {
    const videoId = typeof item.id === 'string' ? item.id : item.id?.videoId || item.id;
    if (!videoId) continue;

    const snippet = item.snippet || {};
    const statistics = item.statistics || {};
    const categoryId = snippet.categoryId;
    if (categoryId === '10' || categoryId === '25' || categoryId === '44') continue;

    // Filter out videos older than 3 years (for trending API which doesn't support publishedAfter)
    const publishedAt = snippet.publishedAt ? new Date(snippet.publishedAt) : null;
    const threeYearsAgo = new Date(Date.now() - 3 * 365.25 * 24 * 60 * 60 * 1000);
    if (publishedAt && publishedAt < threeYearsAgo) continue;

    videos.push({
      videoId,
      title: snippet.title || '',
      channelTitle: snippet.channelTitle || '',
      channelId: snippet.channelId || '',
      thumbnail: `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`,
      viewCount: statistics.viewCount || '0',
      publishedAt: snippet.publishedAt || '',
    });
  }
  return videos;
}

function dedup(videos) {
  const seen = new Set();
  return videos.filter(v => {
    if (seen.has(v.videoId)) return false;
    seen.add(v.videoId);
    return true;
  });
}

export async function fetchTrending(lang = '') {
  const regions = LANG_REGIONS[lang] || LANG_REGIONS[''];
  const picks = pickRandom(regions, Math.min(5, regions.length));
  const combos = picks.map(region => ({
    region,
    category: CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)],
  }));

  const responses = await Promise.all(
    combos.map(({ region, category }) =>
      fetch(`/api/trending?region=${region}&category=${category}`)
        .then(res => res.ok ? res.json() : { items: [] })
        .catch(() => ({ items: [] }))
    )
  );

  const videos = responses.flatMap(data => parseItems(data));
  return shuffle(dedup(videos));
}

export function resetSearchPagination() {
  searchNextPageToken = '';
}

export async function searchVideos(query, lang = '') {
  const params = new URLSearchParams({ q: query });
  if (lang) params.set('lang', lang);
  if (searchNextPageToken) params.set('pageToken', searchNextPageToken);

  const res = await fetch(`/api/search?${params}`);
  if (!res.ok) throw new Error(`Search failed: ${res.status}`);
  const data = await res.json();

  // Store next page token for pagination
  searchNextPageToken = data.nextPageToken || '';

  return dedup(parseItems(data));
}

export async function fetchChannel(channelId) {
  const res = await fetch(`/api/channel/${channelId}`);
  if (!res.ok) throw new Error(`Failed to fetch channel: ${res.status}`);
  return res.json();
}
