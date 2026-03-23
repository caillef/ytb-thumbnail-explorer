import { fetchTrending, searchVideos, resetSearchPagination } from './api.js';
import { getFavorites, addFavorite, removeFavorite } from './favorites.js';

const PAGE_SIZE = 20;
let videoQueue = [];
let currentPage = [];
let currentQuery = '';

function getLang() {
  return document.getElementById('filter-lang').value;
}

function getMinViews() {
  return parseInt(document.getElementById('filter-views').value) || 0;
}

async function init() {
  document.getElementById('btn-next').addEventListener('click', loadNextPage);
  document.getElementById('btn-favorites').addEventListener('click', toggleFavorites);
  document.getElementById('btn-close-favorites').addEventListener('click', toggleFavorites);

  document.getElementById('search-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    currentQuery = document.getElementById('search-input').value.trim();
    videoQueue = [];
    resetSearchPagination();
    await ensureQueue();
    showPage();
  });

  await ensureQueue();
  showPage();
  renderFavorites();
}

async function ensureQueue() {
  if (videoQueue.length < PAGE_SIZE) {
    const loading = document.getElementById('loading');
    loading.style.display = 'block';
    try {
      const lang = getLang();
      const videos = currentQuery
        ? await searchVideos(currentQuery, lang)
        : await fetchTrending(lang);
      console.log(`Fetched ${videos.length} videos (queue was ${videoQueue.length})`);
      videoQueue.push(...videos);
    } catch (e) {
      console.error('Failed to fetch videos:', e);
    }
    loading.style.display = 'none';
  }
}

function showPage() {
  const minViews = getMinViews();

  // Filter by min views
  if (minViews > 0) {
    videoQueue = videoQueue.filter(v => parseInt(v.viewCount) >= minViews);
  }

  currentPage = videoQueue.splice(0, PAGE_SIZE);
  const grid = document.getElementById('grid');
  grid.innerHTML = '';

  if (currentPage.length === 0) {
    grid.innerHTML = '<p style="color: rgba(255,255,255,0.4); text-align: center; padding: 60px; grid-column: 1/-1;">No videos found. Try different filters.</p>';
    return;
  }

  currentPage.forEach(video => {
    const item = document.createElement('div');
    item.className = 'grid-item';
    item.dataset.videoId = video.videoId;

    const isFav = getFavorites().some(f => f.videoId === video.videoId);
    if (isFav) item.classList.add('selected');

    item.innerHTML = `
      <img src="${video.thumbnail}" alt="${video.title}" onerror="this.src='https://img.youtube.com/vi/${video.videoId}/hqdefault.jpg'">
      <div class="grid-item-info">
        <p class="grid-item-title">${video.title}</p>
        <p class="grid-item-channel">${video.channelTitle}</p>
        <div class="grid-item-bottom">
          <span class="grid-item-stats">${formatViews(video.viewCount)} views</span>
          <a class="grid-item-link" href="https://www.youtube.com/watch?v=${video.videoId}" target="_blank" rel="noopener" title="Watch on YouTube">&#9654;</a>
        </div>
      </div>
    `;

    item.addEventListener('click', (e) => {
      if (e.target.closest('.grid-item-link')) return;
      if (item.classList.contains('selected')) {
        item.classList.remove('selected');
        removeFavorite(video.videoId);
      } else {
        item.classList.add('selected');
        addFavorite(video);
      }
      renderFavorites();
    });

    grid.appendChild(item);
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
  ensureQueue();
}

async function loadNextPage() {
  const btn = document.getElementById('btn-next');
  btn.disabled = true;
  await ensureQueue();
  showPage();
  btn.disabled = false;
}

function toggleFavorites() {
  document.getElementById('favorites-panel').classList.toggle('hidden');
  renderFavorites();
}

function renderFavorites() {
  const grid = document.getElementById('favorites-grid');
  const favs = getFavorites();
  grid.innerHTML = '';
  if (favs.length === 0) {
    grid.innerHTML = '<p style="color: rgba(255,255,255,0.4); grid-column: 1/-1; text-align: center; padding: 40px;">No favorites yet</p>';
    return;
  }
  favs.forEach(fav => {
    const item = document.createElement('div');
    item.className = 'fav-item';
    item.innerHTML = `
      <img src="${fav.thumbnail}" alt="${fav.title}" onerror="this.src='https://img.youtube.com/vi/${fav.videoId}/hqdefault.jpg'">
      <p class="fav-title">${fav.title}</p>
      <button class="fav-remove" title="Remove">&#10005;</button>
    `;
    item.querySelector('img').addEventListener('click', () => {
      window.open(`https://www.youtube.com/watch?v=${fav.videoId}`, '_blank');
    });
    item.querySelector('.fav-remove').addEventListener('click', (e) => {
      e.stopPropagation();
      removeFavorite(fav.videoId);
      renderFavorites();
      const gridItem = document.querySelector(`.grid-item[data-video-id="${fav.videoId}"]`);
      if (gridItem) gridItem.classList.remove('selected');
    });
    grid.appendChild(item);
  });
}

function formatViews(count) {
  const n = parseInt(count);
  if (isNaN(n)) return '0';
  if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return n.toString();
}

document.addEventListener('DOMContentLoaded', init);
