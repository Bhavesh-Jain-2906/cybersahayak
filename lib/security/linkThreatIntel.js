/**
 * Connor Safe Passive Threat Intelligence & Tavily Web Reputation Layer
 *
 * Enriches offline URL/domain analysis WITHOUT ever connecting to or fetching
 * user-submitted URLs. Queries only trusted passive metadata and threat feeds:
 * - DNS-over-HTTPS (Google DoH / Cloudflare DoH)
 * - IETF RDAP Domain Registration Age
 * - OpenPhish Active Phishing Feed (cached)
 * - Tavily Web Reputation Search (domain-only queries, never PII)
 * - Optional Google Safe Browsing (when GOOGLE_SAFE_BROWSING_API_KEY is set)
 */

const {
  analyzeSuspiciousContent,
  buildFinalVerdict,
  FREE_TUNNEL_OR_STATIC_HOSTS,
} = require('./indicatorAnalyzer');
const { fetchTavilyRaw } = require('./webSearch');

const CACHE_TTL = {
  dns: 5 * 60 * 1000,
  rdap: 30 * 60 * 1000,
  tavily: 5 * 60 * 1000,
  openphish: 15 * 60 * 1000,
};

const MAX_CACHE_ENTRIES = 250;
const intelCache = new Map();

let openPhishCache = {
  fetchedAt: 0,
  urls: new Set(),
  hosts: new Set(),
  inflight: null,
};

function getCached(key) {
  const entry = intelCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    intelCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key, value, ttlMs) {
  if (intelCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = intelCache.keys().next().value;
    if (oldestKey) intelCache.delete(oldestKey);
  }
  intelCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

/**
 * SSRF & local network host guard — never send private/loopback hosts to external lookups.
 */
function isPrivateOrLocalHost(host) {
  const lower = (host || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!lower) return true;
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  // IPv4 private, loopback, link-local, carrier-grade NAT, unspecified
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(lower)) {
    const [a, b] = lower.split('.').map(Number);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }

  // IPv6 loopback, ULA, link-local
  if (
    lower === '::1' ||
    lower === '::' ||
    lower.startsWith('fe80:') ||
    lower.startsWith('fc') ||
    lower.startsWith('fd')
  ) {
    return true;
  }

  return false;
}

function isSinkholeIp(ip) {
  return isPrivateOrLocalHost(ip);
}

/**
 * Passive DNS lookup via Google DoH with Cloudflare DoH fallback (never connects to target IP).
 */
async function queryDnsPassive(host, timeoutMs = 2000) {
  if (!host || isPrivateOrLocalHost(host)) {
    return { status: 'skipped_private', resolves: false, ips: [], cnames: [] };
  }

  const cacheKey = `dns:${host}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const endpoints = [
    {
      url: `https://dns.google/resolve?name=${encodeURIComponent(host)}&type=A`,
      headers: { Accept: 'application/dns-json' },
    },
    {
      url: `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=A`,
      headers: { Accept: 'application/dns-json' },
    },
  ];

  for (const ep of endpoints) {
    try {
      const res = await fetch(ep.url, {
        headers: ep.headers,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const answers = Array.isArray(data.Answer) ? data.Answer : [];
      const ips = answers.filter((a) => a.type === 1 || a.type === 28).map((a) => a.data);
      const cnames = answers
        .filter((a) => a.type === 5)
        .map((a) => String(a.data || '').replace(/\.$/, '').toLowerCase());

      const result = {
        status: data.Status === 3 ? 'nxdomain' : data.Status === 0 ? 'resolved' : `status_${data.Status}`,
        resolves: data.Status === 0 && (ips.length > 0 || cnames.length > 0),
        ips,
        cnames,
      };
      setCached(cacheKey, result, CACHE_TTL.dns);
      return result;
    } catch {
      // Fall through to secondary DoH resolver
    }
  }

  return { status: 'unavailable', resolves: false, ips: [], cnames: [] };
}

/**
 * Passive RDAP domain registration age and registrar lookup.
 */
async function queryRdapDomainAge(registrableDomain, timeoutMs = 2500) {
  if (!registrableDomain || isPrivateOrLocalHost(registrableDomain) || /^\d{1,3}(\.\d{1,3}){3}$/.test(registrableDomain)) {
    return { status: 'skipped', registrationDate: null, ageDays: null, registrar: null };
  }

  const cacheKey = `rdap:${registrableDomain}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(registrableDomain)}`, {
      headers: {
        Accept: 'application/rdap+json, application/json',
        'User-Agent': 'ConnorSecurityScanner/1.0',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.status === 404) {
      const notFound = { status: 'unregistered', registrationDate: null, ageDays: null, registrar: null };
      setCached(cacheKey, notFound, CACHE_TTL.rdap);
      return notFound;
    }
    if (!res.ok) {
      return { status: 'unavailable', registrationDate: null, ageDays: null, registrar: null };
    }

    const data = await res.json();
    const events = Array.isArray(data.events) ? data.events : [];
    const regEvent = events.find((ev) => ev.eventAction === 'registration' && ev.eventDate);
    const registrationDate = regEvent ? String(regEvent.eventDate).slice(0, 10) : null;
    let ageDays = null;
    if (regEvent?.eventDate) {
      const regMs = Date.parse(regEvent.eventDate);
      if (!Number.isNaN(regMs)) {
        ageDays = Math.max(0, Math.floor((Date.now() - regMs) / (1000 * 60 * 60 * 24)));
      }
    }

    let registrar = null;
    const entities = Array.isArray(data.entities) ? data.entities : [];
    const registrarEnt = entities.find((e) => Array.isArray(e.roles) && e.roles.includes('registrar'));
    if (registrarEnt?.vcardArray && Array.isArray(registrarEnt.vcardArray[1])) {
      const fnField = registrarEnt.vcardArray[1].find((f) => Array.isArray(f) && f[0] === 'fn');
      if (fnField && typeof fnField[3] === 'string') {
        registrar = fnField[3].trim();
      }
    }

    const result = { status: 'ok', registrationDate, ageDays, registrar };
    setCached(cacheKey, result, CACHE_TTL.rdap);
    return result;
  } catch {
    return { status: 'unavailable', registrationDate: null, ageDays: null, registrar: null };
  }
}

/**
 * Loads and caches the public OpenPhish community feed for zero-key active phishing checks.
 */
async function getOpenPhishFeed(timeoutMs = 2500) {
  const now = Date.now();
  if (now - openPhishCache.fetchedAt < CACHE_TTL.openphish && openPhishCache.urls.size > 0) {
    return openPhishCache;
  }

  if (openPhishCache.inflight) {
    return openPhishCache.inflight;
  }

  openPhishCache.inflight = (async () => {
    try {
      const res = await fetch('https://openphish.com/feed.txt', {
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) return openPhishCache;
      const text = await res.text();
      const urls = new Set();
      const hosts = new Set();
      for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line) continue;
        try {
          const parsed = new URL(line);
          const cleanHost = parsed.hostname.toLowerCase();
          urls.add(`${cleanHost}${parsed.pathname}${parsed.search}`.toLowerCase());
          hosts.add(cleanHost);
        } catch {
          // Ignore malformed feed entry
        }
      }
      if (urls.size > 0) {
        openPhishCache.fetchedAt = Date.now();
        openPhishCache.urls = urls;
        openPhishCache.hosts = hosts;
      }
    } catch {
      // Fail silently on upstream timeout
    } finally {
      openPhishCache.inflight = null;
    }
    return openPhishCache;
  })();

  return openPhishCache.inflight;
}

/**
 * Optional Google Safe Browsing Threat Matches API v4 check when GOOGLE_SAFE_BROWSING_API_KEY is configured.
 */
async function checkGoogleSafeBrowsing(urls, timeoutMs = 2500) {
  const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY;
  if (!apiKey || !Array.isArray(urls) || urls.length === 0) {
    return { status: 'not_configured', matches: [] };
  }

  try {
    const res = await fetch(
      `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client: { clientId: 'connor-safety-scanner', clientVersion: '1.0.0' },
          threatInfo: {
            threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'],
            platformTypes: ['ANY_PLATFORM'],
            threatEntryTypes: ['URL'],
            threatEntries: urls.map((u) => ({ url: u.normalizedUrl })),
          },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      }
    );

    if (!res.ok) return { status: 'unavailable', matches: [] };
    const data = await res.json();
    return {
      status: 'ok',
      matches: Array.isArray(data.matches) ? data.matches : [],
    };
  } catch {
    return { status: 'unavailable', matches: [] };
  }
}

/**
 * Queries Tavily Web Search strictly using the extracted domain name (never user PII/SMS)
 * to look for scam/phishing warnings or verify independent domain existence.
 */
async function queryTavilyDomainIntel(urlEntry, timeoutMs = 3500) {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) {
    return { status: 'not_configured', signal: 'none', references: [] };
  }

  const targetDomain = urlEntry.registrableDomain || urlEntry.host;
  if (!targetDomain || isPrivateOrLocalHost(targetDomain)) {
    return { status: 'skipped', signal: 'none', references: [] };
  }

  const cacheKey = `tavily:${targetDomain}:${urlEntry.rawHost}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const queryParts = [`"${targetDomain}"`];
  if (urlEntry.rawHost && urlEntry.rawHost.toLowerCase() !== urlEntry.rawHost && /[a-z]I/.test(urlEntry.rawHost)) {
    const rawSld = urlEntry.rawHost.split('.')[0];
    if (rawSld && rawSld.length >= 4) {
      queryParts.push(`OR "${rawSld}"`);
    }
  }
  const query = `${queryParts.join(' ')} ("phishing" OR "scam" OR "lookalike" OR "typosquat" OR "malware" OR "fraud alert" OR "official website")`;

  const tavilyResp = await fetchTavilyRaw(query, { maxResults: 5, timeoutMs });
  if (tavilyResp.status !== 'ok') {
    return { status: tavilyResp.status, signal: 'none', references: [] };
  }

  const rawResults = tavilyResp.results;
  const sld = targetDomain.split('.')[0] || targetDomain;
    const escapedTarget = targetDomain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const escapedSld = sld.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    // Remove neutral "is it a scam or legit?" SEO boilerplate before judging warning language
    const stripReviewBoilerplate = (txt) =>
      (txt || '')
        .replace(/check if (?:the )?(?:site|website) is (?:a )?scam or legit/gi, ' ')
        .replace(/is (?:this|it) (?:a )?scam or legit/gi, ' ')
        .replace(/is it legit or (?:a )?scam/gi, ' ')
        .replace(/scam or (?:not|legit|real)\b/gi, ' ')
        .replace(/scam,?\s*legit or safe\b/gi, ' ');

    const seoReviewHosts = new Set([
      'scamadviser.com', 'scam-detector.com', 'scamvsreal.com', 'de-reviews.com', 'gridinsoft.com',
    ]);
    const positiveTrustRe = /\b(?:score:\s*(?:7\d|8\d|9\d|100)\/100|trust\s*score[^0-9]{0,15}(?:7\d|8\d|9\d|100)|very likely safe|legit and reliable|high trust rating)\b/i;
    const negativeTrustRe = /\b(?:score:\s*(?:[0-3]?\d)\/100|very low trust|high risk|likely a scam|phishing threat|malicious site|avoid this website)\b/i;

    const strongWarningRe = new RegExp(
      `(?:\\b${escapedTarget}\\b[\\s\\S]{0,65}\\b(?:is a scam|phishing (?:site|website|attack|scam)|fake website|typosquat|lookalike|homoglyph|copies web site|malicious)\\b|\\b(?:beware|warning|alert|fake|phishing|scam|lookalike|typosquat|copies web site)[\\s\\S]{0,65}\\b(?:${escapedTarget}|'${escapedSld}'|"${escapedSld}"|\\b${escapedSld}\\b scam)\\b)`,
      'i'
    );

    const references = [];
    let warningCount = 0;
    let independentMatchCount = 0;

    for (const item of rawResults) {
      if (!item?.url || !item?.title) continue;
      let sourceHost = '';
      try {
        sourceHost = new URL(item.url).hostname.replace(/^www\./, '').toLowerCase();
      } catch {
        continue;
      }

      const isSelfHosted =
        sourceHost === targetDomain || sourceHost.endsWith(`.${targetDomain}`);
      const isSecondLevelParent =
        sourceHost.endsWith(`.${sld}.org`) || sourceHost.endsWith(`.${sld}.com`);
      if (isSelfHosted || isSecondLevelParent) continue;

      const rawText = `${item.title} ${item.content || ''}`;
      const cleanedText = stripReviewBoilerplate(rawText);
      const combinedLower = `${rawText} ${item.url}`.toLowerCase();

      // Match exact domain OR exact quoted/standalone SLD (ignoring unrelated TLDs like github-io)
      const mentionsExactDomain = combinedLower.includes(targetDomain.toLowerCase());
      const mentionsDifferentTldVariant = new RegExp(`\\b${escapedSld}[-.](?!${targetDomain.split('.').slice(1).join('[-.]').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})[a-z]{2,6}\\b`, 'i').test(combinedLower);
      const mentionsStandaloneSld =
        sld.length >= 5 &&
        !mentionsDifferentTldVariant &&
        new RegExp(`\\b${escapedSld}\\b`, 'i').test(combinedLower);

      if (!mentionsExactDomain && !mentionsStandaloneSld) continue;
      independentMatchCount += 1;

      const isSeoReviewHost = Array.from(seoReviewHosts).some(
        (rh) => sourceHost === rh || sourceHost.endsWith(`.${rh}`)
      );

      let isWarning = false;
      if (isSeoReviewHost) {
        isWarning = !positiveTrustRe.test(rawText) && negativeTrustRe.test(cleanedText);
      } else {
        isWarning =
          strongWarningRe.test(cleanedText) ||
          /\b(copies web site|phishing website|typosquat(?:ting)?|homoglyph attack|lookalike domain)\b/i.test(cleanedText);
      }

      if (isWarning) warningCount += 1;

      if (references.length < 3) {
        references.push({
          title: String(item.title).replace(/\s+/g, ' ').trim().slice(0, 110),
          url: item.url,
          sourceHost,
          verdictTag: isWarning ? 'warning' : 'context',
        });
      }
    }

    let signal = 'context_found';
    if (warningCount > 0) {
      signal = 'scam_warnings_found';
    } else if (independentMatchCount === 0) {
      signal = 'zero_web_footprint';
    }

  const result = { status: 'ok', signal, warningCount, independentMatchCount, references };
  setCached(cacheKey, result, CACHE_TTL.tavily);
  return result;
}

/**
 * Performs multi-layer pre-click inspection: offline lexical/homoglyph analysis followed by
 * safe passive DNS, RDAP domain age, OpenPhish feed, and Tavily web reputation checks.
 */
async function analyzeSuspiciousContentDeep(rawText = '', options = {}) {
  const baseReport = analyzeSuspiciousContent(rawText);
  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 4500;

  if (!baseReport.urls || baseReport.urls.length === 0) {
    return {
      ...baseReport,
      intel: {
        checksPerformed: ['Offline Lexical & Homoglyph Analysis'],
        domains: [],
      },
    };
  }

  const targetUrls = baseReport.urls.slice(0, 3);
  const checksPerformed = ['Offline Lexical, Homoglyph & Typosquatting Analysis'];
  const extraFindings = [];
  let intelScore = 0;

  const [openPhishResult, safeBrowsingResult, perDomainResults] = await Promise.all([
    getOpenPhishFeed(Math.min(2500, timeoutMs)),
    checkGoogleSafeBrowsing(targetUrls, Math.min(2500, timeoutMs)),
    Promise.all(
      targetUrls.map(async (u, idx) => {
        const dnsPromise = queryDnsPassive(u.host, Math.min(2000, timeoutMs));
        const rdapPromise = queryRdapDomainAge(u.registrableDomain, Math.min(2500, timeoutMs));
        // Run Tavily on non-official or suspicious links (and at most 2 domains per scan)
        const shouldRunTavily =
          idx < 2 && process.env.TAVILY_API_KEY && (!u.isOfficial || u.score > 0);
        const tavilyPromise = shouldRunTavily
          ? queryTavilyDomainIntel(u, Math.min(3500, timeoutMs))
          : Promise.resolve({ status: 'skipped_official', signal: 'none', references: [] });

        const [dns, rdap, tavily] = await Promise.all([dnsPromise, rdapPromise, tavilyPromise]);
        return { urlEntry: u, dns, rdap, tavily };
      })
    ),
  ]);

  if (openPhishResult.urls.size > 0) checksPerformed.push('OpenPhish Active Threat Feed');
  if (safeBrowsingResult.status === 'ok') checksPerformed.push('Google Safe Browsing v4');
  if (perDomainResults.some((d) => d.dns.status !== 'unavailable' && d.dns.status !== 'skipped_private')) {
    checksPerformed.push('Passive DoH DNS Lookup');
  }
  if (perDomainResults.some((d) => d.rdap.status === 'ok' || d.rdap.status === 'unregistered')) {
    checksPerformed.push('RDAP Domain Registration Age');
  }
  if (perDomainResults.some((d) => d.tavily.status === 'ok')) {
    checksPerformed.push('Tavily Web Reputation Search');
  }

  // Score OpenPhish matches
  if (openPhishResult.urls.size > 0) {
    for (const u of targetUrls) {
      let urlKey = u.host;
      try {
        const parsed = new URL(u.normalizedUrl);
        urlKey = `${parsed.hostname.toLowerCase()}${parsed.pathname}${parsed.search}`.toLowerCase();
      } catch {
        // fallback to host
      }
      if (openPhishResult.urls.has(urlKey)) {
        intelScore = Math.max(intelScore, 90);
        extraFindings.push({
          severity: 'critical',
          title: 'Active Phishing URL Confirmed in OpenPhish Feed',
          detail: `"${u.url}" matches a live verified phishing entry reported to OpenPhish.`,
          indicator: u.rawHost,
        });
      } else if (openPhishResult.hosts.has(u.host)) {
        intelScore = Math.max(intelScore, 65);
        extraFindings.push({
          severity: 'high',
          title: 'Host Flagged in Active OpenPhish Phishing Feed',
          detail: `Host "${u.host}" has active phishing URLs listed in OpenPhish.`,
          indicator: u.rawHost,
        });
      }
    }
  }

  // Score Google Safe Browsing matches (when configured)
  for (const match of safeBrowsingResult.matches || []) {
    intelScore = Math.max(intelScore, 90);
    extraFindings.push({
      severity: 'critical',
      title: `Google Safe Browsing Alert (${match.threatType || 'SOCIAL_ENGINEERING'})`,
      detail: 'Google Safe Browsing flagged this URL as unsafe social engineering or malware.',
      indicator: match.threat?.url || targetUrls[0].rawHost,
    });
  }

  const domainSummaries = [];

  for (const item of perDomainResults) {
    const { urlEntry, dns, rdap, tavily } = item;

    if (dns.status === 'nxdomain') {
      intelScore = Math.max(intelScore, 20);
      extraFindings.push({
        severity: 'medium',
        title: 'Domain Does Not Resolve on Public DNS (NXDOMAIN)',
        detail: `"${urlEntry.host}" failed DNS resolution — often a typo, dead phishing kit, or lookalike domain.`,
        indicator: urlEntry.rawHost,
      });
    } else if (dns.ips.some(isSinkholeIp)) {
      intelScore = Math.max(intelScore, 50);
      extraFindings.push({
        severity: 'high',
        title: 'DNS Resolves to Local / Sinkholed IP Address',
        detail: `"${urlEntry.host}" points to a private or loopback IP address (${dns.ips.join(', ')}).`,
        indicator: urlEntry.rawHost,
      });
    } else if (
      dns.cnames.some((c) => Array.from(FREE_TUNNEL_OR_STATIC_HOSTS).some((h) => c === h || c.endsWith(`.${h}`)))
    ) {
      intelScore = Math.max(intelScore, 25);
      extraFindings.push({
        severity: 'medium',
        title: 'DNS CNAME Points to Ephemeral Tunnel / Static Hosting',
        detail: `"${urlEntry.host}" aliases to "${dns.cnames.join(', ')}", masking the true backend operator.`,
        indicator: urlEntry.rawHost,
      });
    }

    if (rdap.status === 'unregistered') {
      intelScore = Math.max(intelScore, 30);
      extraFindings.push({
        severity: 'medium',
        title: 'Domain Appears Unregistered in RDAP',
        detail: `"${urlEntry.registrableDomain}" returned no active RDAP registration record.`,
        indicator: urlEntry.rawHost,
      });
    } else if (rdap.status === 'ok' && typeof rdap.ageDays === 'number') {
      if (rdap.ageDays < 30 && !urlEntry.isOfficial) {
        intelScore = Math.max(intelScore, 55);
        extraFindings.push({
          severity: 'high',
          title: `Newly Registered Domain (${rdap.ageDays} Days Old)`,
          detail: `Registered on ${rdap.registrationDate}${rdap.registrar ? ` via ${rdap.registrar}` : ''}. Newly created domains are heavily favored by disposable phishing campaigns.`,
          indicator: urlEntry.rawHost,
        });
      } else if (rdap.ageDays < 90 && !urlEntry.isOfficial) {
        intelScore = Math.max(intelScore, 30);
        extraFindings.push({
          severity: 'medium',
          title: `Recently Registered Domain (${rdap.ageDays} Days Old)`,
          detail: `Registered on ${rdap.registrationDate}. Treat unsolicited login or payment requests from recent domains with caution.`,
          indicator: urlEntry.rawHost,
        });
      } else if (rdap.ageDays >= 365) {
        extraFindings.push({
          severity: 'info',
          title: `Domain Registration History (${rdap.registrationDate})`,
          detail: `"${urlEntry.registrableDomain}" was registered ~${Math.floor(rdap.ageDays / 365)} year(s) ago${
            rdap.registrar ? ` (${rdap.registrar})` : ''
          }. Older domains can still be lookalikes or compromised, so verify identity separately.`,
          indicator: urlEntry.rawHost,
        });
      }
    }

    if (tavily.status === 'ok') {
      if (tavily.signal === 'scam_warnings_found') {
        intelScore = Math.max(intelScore, 60);
        extraFindings.push({
          severity: 'high',
          title: 'Web Intelligence Found Scam / Phishing Reports',
          detail: `Public web sources returned ${tavily.warningCount} phishing, lookalike, or scam report(s) mentioning "${urlEntry.registrableDomain}".`,
          indicator: urlEntry.rawHost,
        });
      } else if (tavily.signal === 'zero_web_footprint' && !urlEntry.isOfficial) {
        intelScore = Math.max(intelScore, 25);
        extraFindings.push({
          severity: 'medium',
          title: 'Zero Independent Web Footprint Found',
          detail: `Tavily web search found no independent public mentions of "${urlEntry.registrableDomain}" — unusual for legitimate banks, payment services, or portals.`,
          indicator: urlEntry.rawHost,
        });
      }
    }

    domainSummaries.push({
      host: urlEntry.rawHost,
      registrableDomain: urlEntry.registrableDomain,
      dnsStatus: dns.status,
      registrationDate: rdap.registrationDate,
      ageDays: rdap.ageDays,
      registrar: rdap.registrar,
      tavilySignal: tavily.signal,
      references: tavily.references || [],
    });
  }

  // Merge offline findings + deep threat intel findings, removing generic "Unverified" placeholder if deeper warnings took over
  const mergedRawFindings = [...baseReport.findings];
  if (extraFindings.some((f) => ['critical', 'high', 'medium'].includes(f.severity))) {
    for (let i = mergedRawFindings.length - 1; i >= 0; i--) {
      if (mergedRawFindings[i].title === 'Unverified External Domain — Proceed with Caution') {
        mergedRawFindings.splice(i, 1);
      }
    }
  }
  mergedRawFindings.push(...extraFindings);

  const scores = baseReport.componentScores || { urlScore: 0, idScore: 0, msgScore: 0 };

  const finalReport = buildFinalVerdict({
    urls: baseReport.urls,
    upiIds: baseReport.upiIds,
    smsHeaders: baseReport.smsHeaders,
    phones: baseReport.phones,
    rawFindings: mergedRawFindings,
    baseScores: {
      urlScore: scores.urlScore,
      idScore: scores.idScore,
      msgScore: scores.msgScore,
      intelScore,
    },
    sensitiveWarning: baseReport.sensitiveWarning,
    redactedTypes: baseReport.redactedTypes,
    sanitizedText: baseReport.sanitizedText,
    intel: {
      checksPerformed,
      domains: domainSummaries,
    },
  });

  if (finalReport.intel?.checksPerformed?.length > 0) {
    finalReport.summaryPromptText = `${finalReport.summaryPromptText}\nChecks Executed: ${finalReport.intel.checksPerformed.join(', ')}`;
  }

  return finalReport;
}

module.exports = {
  analyzeSuspiciousContentDeep,
  isPrivateOrLocalHost,
};
