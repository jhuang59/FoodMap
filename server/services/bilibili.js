const axios = require('axios');
const md5 = require('md5');

const BILIBILI_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Referer': 'https://www.bilibili.com',
  'Origin': 'https://www.bilibili.com',
};

// WBI key permutation table (fixed by Bilibili)
const MIXIN_KEY_ENC_TAB = [
  46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35,
  27, 43, 5, 49, 33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13,
  37, 48, 7, 16, 24, 55, 40, 61, 26, 17, 0, 1, 60, 51, 30, 4,
  22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11, 36, 20, 34, 44, 52,
];

let wbiKeysCache = null;
let wbiKeysCacheTime = 0;
const WBI_CACHE_TTL = 10 * 60 * 1000; // 10 minutes

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function getWbiKeys() {
  const now = Date.now();
  if (wbiKeysCache && now - wbiKeysCacheTime < WBI_CACHE_TTL) {
    return wbiKeysCache;
  }

  const res = await axios.get('https://api.bilibili.com/x/web-interface/nav', {
    headers: BILIBILI_HEADERS,
    timeout: 10000,
  });

  const { img_url, sub_url } = res.data.data.wbi_img;
  const imgKey = img_url.split('/').pop().replace('.png', '');
  const subKey = sub_url.split('/').pop().replace('.png', '');

  const rawKey = imgKey + subKey;
  const mixinKey = MIXIN_KEY_ENC_TAB
    .map(i => rawKey[i])
    .join('')
    .slice(0, 32);

  wbiKeysCache = mixinKey;
  wbiKeysCacheTime = now;
  return mixinKey;
}

function encodeWbiParam(str) {
  // URL-encode but keep certain chars un-encoded per Bilibili spec
  return encodeURIComponent(str).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

async function signWithWbi(params) {
  const mixinKey = await getWbiKeys();
  const wts = Math.floor(Date.now() / 1000);
  const allParams = { ...params, wts };

  const query = Object.keys(allParams)
    .sort()
    .map(k => `${encodeWbiParam(k)}=${encodeWbiParam(allParams[k])}`)
    .join('&');

  const wRid = md5(query + mixinKey);
  return `${query}&w_rid=${wRid}`;
}

async function fetchWithRetry(url, options = {}, retries = 3) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await axios.get(url, { headers: BILIBILI_HEADERS, timeout: 10000, ...options });
      const code = res.data?.code;
      if (code === -412) {
        // Rate limited
        if (attempt < retries) {
          await sleep(5000);
          continue;
        }
      }
      return res;
    } catch (err) {
      if (attempt === retries) throw err;
      await sleep(Math.pow(2, attempt) * 1000);
    }
  }
}

/**
 * Extract UID from a Bilibili UID string or space.bilibili.com URL.
 */
function parseUid(input) {
  const match = /bilibili\.com\/(\d+)/.exec(input);
  if (match) return match[1];
  const numericMatch = /^\d+$/.exec(input.trim());
  if (numericMatch) return numericMatch[0];
  throw new Error(`Cannot parse Bilibili UID from input: "${input}"`);
}

/**
 * Fetch vlogger's basic info (name, avatar).
 */
async function fetchVloggerInfo(uid) {
  const res = await fetchWithRetry(
    `https://api.bilibili.com/x/space/acc/info?mid=${uid}`
  );
  const data = res.data?.data;
  if (!data) throw new Error(`Bilibili UID ${uid} not found`);
  return {
    name: data.name,
    avatar_url: data.face,
  };
}

/**
 * Fetch all videos for a vlogger, stopping early when hitting already-known bvids.
 * @param {string} uid - Bilibili UID
 * @param {Set<string>} knownBvids - bvids already in DB (for incremental sync)
 */
async function fetchVloggerVideos(uid, knownBvids = new Set()) {
  const videos = [];
  let page = 1;
  const pageSize = 30;

  while (true) {
    const query = await signWithWbi({ mid: uid, ps: pageSize, pn: page, order: 'pubdate', tid: 0 });
    const url = `https://api.bilibili.com/x/space/wbi/arc/search?${query}`;
    const res = await fetchWithRetry(url);

    const list = res.data?.data?.list?.vlist ?? [];
    if (list.length === 0) break;

    let allKnown = true;
    for (const v of list) {
      if (!knownBvids.has(v.bvid)) {
        allKnown = false;
        videos.push({
          bvid: v.bvid,
          title: v.title,
          description: v.description || '',
          url: `https://www.bilibili.com/video/${v.bvid}`,
          published_at: new Date(v.created * 1000).toISOString(),
        });
      }
    }

    // All items on this page already exist — no need to paginate further
    if (allKnown && knownBvids.size > 0) break;

    page++;
    await sleep(600); // Respect Bilibili rate limits
  }

  return videos;
}

module.exports = { parseUid, fetchVloggerInfo, fetchVloggerVideos };
