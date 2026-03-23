const STORAGE_KEY = 'ytw_favorites';

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function save(favs) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(favs));
}

export function getFavorites() {
  return load();
}

export function addFavorite(video) {
  const favs = load();
  if (favs.some(f => f.videoId === video.videoId)) return favs;
  favs.push(video);
  save(favs);
  return favs;
}

export function removeFavorite(videoId) {
  const favs = load().filter(f => f.videoId !== videoId);
  save(favs);
  return favs;
}

export function isFavorite(videoId) {
  return load().some(f => f.videoId === videoId);
}
