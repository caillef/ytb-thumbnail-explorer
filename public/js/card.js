export function createCard(video) {
  const card = document.createElement('div');
  card.className = 'card';
  card.dataset.videoId = video.videoId;
  card.dataset.channelId = video.channelId;

  const img = document.createElement('img');
  img.className = 'card-image';
  img.src = video.thumbnail;
  img.alt = video.title;
  img.onerror = function () {
    this.onerror = null;
    this.src = `https://img.youtube.com/vi/${video.videoId}/hqdefault.jpg`;
  };

  const info = document.createElement('div');
  info.className = 'card-info';

  const title = document.createElement('p');
  title.className = 'card-title';
  title.textContent = video.title;

  const channel = document.createElement('p');
  channel.className = 'card-channel';
  channel.textContent = video.channelTitle;

  const stats = document.createElement('p');
  stats.className = 'card-stats';
  stats.textContent = formatViews(video.viewCount) + ' views';

  info.appendChild(title);
  info.appendChild(channel);
  info.appendChild(stats);

  const swipeIcon = document.createElement('div');
  swipeIcon.className = 'swipe-icon';
  swipeIcon.innerHTML = '<span class="icon-fav">\u2665</span><span class="icon-skip">\u2715</span><span class="icon-channel">\uD83D\uDCFA</span>';

  card.appendChild(img);
  card.appendChild(info);
  card.appendChild(swipeIcon);

  return card;
}

export function preloadImages(videos) {
  videos.slice(0, 5).forEach(v => {
    const img = new Image();
    img.src = v.thumbnail;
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
