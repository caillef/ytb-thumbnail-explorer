# YTB Thumbnail Explorer

Browse YouTube through thumbnails. Search for creators, filter by language and view count, save favorites, and discover trending videos — all in a clean grid layout.

## Features

- **Search** — Find YouTube videos by keyword
- **Language filter** — Narrow results by language (English, French, Spanish, etc.)
- **Minimum views** — Only show videos above a view count threshold
- **Favorites** — Save videos locally for quick access
- **Trending** — Browse what's popular right now
- **Recent only** — Automatically filters out videos older than 3 years

## Setup

1. Get a [YouTube Data API v3](https://console.cloud.google.com/apis/api/youtube.googleapis.com) key
2. Copy the env file and add your key:
   ```bash
   cp .env.example .env
   # edit .env with your API key
   ```
3. Install and run:
   ```bash
   npm start
   ```
4. Open `http://localhost:3000`

## Requirements

- Node.js >= 18
- YouTube Data API v3 key
