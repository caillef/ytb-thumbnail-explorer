const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const url = require('node:url');

// Read .env file manually
function loadEnv() {
  try {
    const envPath = path.join(__dirname, '.env');
    const content = fs.readFileSync(envPath, 'utf-8');
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx === -1) continue;
      const key = trimmed.slice(0, idx).trim();
      const value = trimmed.slice(idx + 1).trim();
      process.env[key] = value;
    }
  } catch {
    console.warn('No .env file found, using existing environment variables');
  }
}

loadEnv();

const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;
console.log(`[boot] YOUTUBE_API_KEY is ${YOUTUBE_API_KEY ? 'set (' + YOUTUBE_API_KEY.substring(0, 5) + '...)' : 'MISSING'}`);
if (!YOUTUBE_API_KEY) {
  console.error('YOUTUBE_API_KEY is not set. Create a .env file with your key.');
  process.exit(1);
}

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function httpsGet(reqUrl) {
  return new Promise((resolve, reject) => {
    https.get(reqUrl, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => resolve({ statusCode: res.statusCode, data }));
      res.on('error', reject);
    }).on('error', reject);
  });
}

function parseRssFeed(xml) {
  const entries = [];
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  let match;
  while ((match = entryRegex.exec(xml)) !== null) {
    const block = match[1];
    const videoIdMatch = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
    const titleMatch = block.match(/<title>([^<]+)<\/title>/);
    const publishedMatch = block.match(/<published>([^<]+)<\/published>/);
    if (videoIdMatch && titleMatch) {
      const videoId = videoIdMatch[1].trim();
      entries.push({
        videoId,
        title: titleMatch[1].trim(),
        published: publishedMatch ? publishedMatch[1].trim() : null,
        thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      });
    }
  }
  return entries;
}

function serveStaticFile(filePath, res) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    res.writeHead(200, { 'Content-Type': mime });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname;
  console.log(`[req] ${req.method} ${pathname}`);

  // Filter Shorts: duration < 3min OR title/description contains #shorts
  function filterShorts(items) {
    return (items || []).filter(item => {
      const dur = item.contentDetails?.duration || '';
      const h = (dur.match(/(\d+)H/) || [])[1] || 0;
      const m = (dur.match(/(\d+)M/) || [])[1] || 0;
      const s = (dur.match(/(\d+)S/) || [])[1] || 0;
      const totalSec = Number(h) * 3600 + Number(m) * 60 + Number(s);
      if (totalSec < 180) return false; // < 3 min = likely Short

      const title = (item.snippet?.title || '').toLowerCase();
      const desc = (item.snippet?.description || '').toLowerCase();
      if (title.includes('#short') || desc.includes('#short')) return false;

      return true;
    });
  }

  // API: trending videos
  if (pathname === '/api/trending' && req.method === 'GET') {
    const region = parsed.query.region || 'US';
    const category = parsed.query.category || '0';
    const apiUrl = `https://www.googleapis.com/youtube/v3/videos?chart=mostPopular&part=snippet,statistics,contentDetails&maxResults=50&regionCode=${encodeURIComponent(region)}&videoCategoryId=${encodeURIComponent(category)}&key=${YOUTUBE_API_KEY}`;

    try {
      const { statusCode, data } = await httpsGet(apiUrl);
      console.log(`[trending] region=${region} cat=${category} status=${statusCode} items=${statusCode === 200 ? JSON.parse(data).items?.length : 'N/A'}`);
      if (statusCode === 200) {
        const json = JSON.parse(data);
        const before = json.items?.length || 0;
        json.items = filterShorts(json.items);
        console.log(`[trending] after filter: ${json.items.length}/${before}`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(json));
      } else {
        console.error(`[trending] YouTube API error: ${data.substring(0, 200)}`);
        res.writeHead(statusCode, { 'Content-Type': 'application/json' });
        res.end(data);
      }
    } catch (err) {
      console.error(`[trending] error: ${err.message}`);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // API: search videos
  if (pathname === '/api/search' && req.method === 'GET') {
    const q = parsed.query.q || '';
    if (!q) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Missing q parameter' }));
      return;
    }

    try {
      // Step 1: search for video IDs (costs 100 units)
      const lang = parsed.query.lang || '';
      const pageToken = parsed.query.pageToken || '';
      const threeYearsAgo = new Date(Date.now() - 3 * 365.25 * 24 * 60 * 60 * 1000).toISOString();
      let searchUrl = `https://www.googleapis.com/youtube/v3/search?part=id&type=video&maxResults=50&videoDuration=medium&q=${encodeURIComponent(q)}&publishedAfter=${threeYearsAgo}&key=${YOUTUBE_API_KEY}`;
      if (lang) searchUrl += `&relevanceLanguage=${encodeURIComponent(lang)}`;
      if (pageToken) searchUrl += `&pageToken=${encodeURIComponent(pageToken)}`;
      const searchRes = await httpsGet(searchUrl);
      if (searchRes.statusCode !== 200) {
        res.writeHead(searchRes.statusCode, { 'Content-Type': 'application/json' });
        res.end(searchRes.data);
        return;
      }
      const searchJson = JSON.parse(searchRes.data);
      const nextPageToken = searchJson.nextPageToken || '';
      const ids = (searchJson.items || []).map(i => i.id?.videoId).filter(Boolean).join(',');
      if (!ids) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ items: [], nextPageToken }));
        return;
      }

      // Step 2: get full video details with contentDetails for duration filtering
      const detailsUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=${ids}&key=${YOUTUBE_API_KEY}`;
      const detailsRes = await httpsGet(detailsUrl);
      if (detailsRes.statusCode === 200) {
        const json = JSON.parse(detailsRes.data);
        json.items = filterShorts(json.items);
        json.nextPageToken = nextPageToken;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(json));
      } else {
        res.writeHead(detailsRes.statusCode, { 'Content-Type': 'application/json' });
        res.end(detailsRes.data);
      }
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // API: channel RSS feed
  const channelMatch = pathname.match(/^\/api\/channel\/([a-zA-Z0-9_-]+)$/);
  if (channelMatch && req.method === 'GET') {
    const channelId = channelMatch[1];
    const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;

    try {
      const { statusCode, data } = await httpsGet(feedUrl);
      if (statusCode !== 200) {
        res.writeHead(statusCode, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `YouTube RSS returned ${statusCode}` }));
        return;
      }
      const entries = parseRssFeed(data);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(entries));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // Don't serve HTML for unknown API routes
  if (pathname.startsWith('/api/')) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unknown API route' }));
    return;
  }

  // Static files
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = path.join(__dirname, 'public', path.normalize(filePath).replace(/^(\.\.[\/\\])+/, ''));
  serveStaticFile(filePath, res);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`YouTube Watcher server running at http://localhost:${PORT}`);
});
