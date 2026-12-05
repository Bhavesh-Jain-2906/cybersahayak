/**
 * Shared Privacy-Safe Tavily Web Search Helper
 *
 * Used by both pre-click domain threat intelligence and LangGraph chat
 * live web retrieval when users ask about recent scams, advisories,
 * app/company legitimacy, or request an online lookup.
 */

const { redactSensitiveSecrets } = require('./indicatorAnalyzer');

const TAVILY_ENDPOINT = 'https://api.tavily.com/search';
const CHAT_SEARCH_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_SIZE = 150;

const searchCache = new Map();

function getCachedSearch(key) {
  const hit = searchCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    searchCache.delete(key);
    return null;
  }
  return hit.value;
}

function setCachedSearch(key, value) {
  if (searchCache.size >= MAX_CACHE_SIZE) {
    const oldest = searchCache.keys().next().value;
    if (oldest) searchCache.delete(oldest);
  }
  searchCache.set(key, { value, expiresAt: Date.now() + CHAT_SEARCH_TTL_MS });
}

/**
 * Strips potentially sensitive tokens & normalizes a user chat query before external web search.
 */
function sanitizeWebQuery(rawQuery = '') {
  if (!rawQuery || typeof rawQuery !== 'string') return '';
  const { sanitizedText } = redactSensitiveSecrets(rawQuery);
  return sanitizedText
    .replace(/\[REDACTED(?:\s+CARD)?\]/gi, '')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '')
    .replace(/https?:\/\/\S+/gi, (url) => {
      try {
        return new URL(url).hostname;
      } catch {
        return '';
      }
    })
    .replace(
      /\b(?:please|can\s+you|could\s+you|kindly|do\s+a\s+|run\s+a\s+|perform\s+a\s+)?(?:web\s*-?\s*search|search\s+(?:the\s+web|online|google)|look\s*up)\s*(?:on|for|about)?\b/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
}

/**
 * Low-level Tavily Search API wrapper shared across security & chat modules.
 */
async function fetchTavilyRaw(query, options = {}) {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey || !query || !query.trim()) {
    return { status: apiKey ? 'empty_query' : 'not_configured', results: [] };
  }

  const maxResults = Number(options.maxResults) > 0 ? Number(options.maxResults) : 5;
  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 7000;
  const topic = options.topic || 'general';

  try {
    const res = await fetch(TAVILY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        query: query.trim(),
        topic,
        search_depth: 'basic',
        max_results: maxResults,
        include_answer: false,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      return { status: 'unavailable', results: [] };
    }

    const data = await res.json();
    return {
      status: 'ok',
      results: Array.isArray(data.results) ? data.results : [],
    };
  } catch {
    return { status: 'unavailable', results: [] };
  }
}

/**
 * Performs live Tavily search for Connor's conversational AI responses and returns
 * sanitized, bounded web sources ready for prompt injection defense and UI rendering.
 */
async function searchCyberWebIntel(rawQuery = '', options = {}) {
  const cleaned = sanitizeWebQuery(rawQuery);
  if (!cleaned) {
    return { status: 'empty_query', query: '', sources: [] };
  }

  const isNewsLike = /\b(today|todays|today's|current\s*affairs|latest\s*news|headlines|breaking|news)\b/i.test(
    cleaned
  );
  // Prevent bare "current affairs" from matching only CurrentAffairs.org opinion articles
  const searchQuery = /^current\s*affairs$/i.test(cleaned)
    ? 'latest daily current affairs news headlines'
    : cleaned;
  const topic = options.topic || (isNewsLike ? 'news' : 'general');

  const cacheKey = `${topic}:${searchQuery.toLowerCase()}`;
  const cached = getCachedSearch(cacheKey);
  if (cached) return cached;

  const { status, results } = await fetchTavilyRaw(searchQuery, {
    maxResults: Number(options.maxResults) || 4,
    timeoutMs: Number(options.timeoutMs) || 7000,
    topic,
  });

  if (status !== 'ok') {
    return { status, query: searchQuery, sources: [] };
  }

  const seenUrls = new Set();
  const sources = [];

  for (const item of results) {
    if (!item?.url || !item?.title || seenUrls.has(item.url)) continue;
    let sourceHost = '';
    try {
      const parsed = new URL(item.url);
      if (!/^https?:$/i.test(parsed.protocol)) continue;
      sourceHost = parsed.hostname.replace(/^www\./, '').toLowerCase();
    } catch {
      continue;
    }

    seenUrls.add(item.url);
    sources.push({
      title: String(item.title).replace(/\s+/g, ' ').trim().slice(0, 120),
      url: item.url,
      sourceHost,
      snippet: String(item.content || '')
        .replace(/[\r\n\t]+/g, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim()
        .slice(0, 320),
      score: typeof item.score === 'number' ? Number(item.score.toFixed(2)) : null,
    });
  }

  const output = {
    status: 'ok',
    query: searchQuery,
    sources,
  };
  setCachedSearch(cacheKey, output);
  return output;
}

module.exports = {
  fetchTavilyRaw,
  searchCyberWebIntel,
  sanitizeWebQuery,
};
