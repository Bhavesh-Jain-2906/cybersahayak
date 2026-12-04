/**
 * Connor Safe Pre-Click Indicator & Scam Analyzer
 *
 * Performs deterministic offline lexical, homoglyph, typosquatting, and scam-pattern
 * analysis on text, URLs, bare domains, UPI handles, SMS headers, and phone numbers.
 * Strictly never executes links or fetches attacker-controlled pages.
 */

const urlModule = require('url');

const OFFICIAL_BRAND_DOMAINS = {
  // Global payment, commerce, tech & courier targets
  paypal: ['paypal.com', 'paypal.me', 'paypalobjects.com'],
  amazon: ['amazon.in', 'amazon.com', 'amzn.to', 'amzn.in', 'aws.amazon.com'],
  google: ['google.com', 'google.co.in', 'accounts.google.com', 'pay.google.com', 'gmail.com', 'youtube.com'],
  microsoft: ['microsoft.com', 'live.com', 'outlook.com', 'office.com', 'microsoftonline.com', 'azure.com'],
  apple: ['apple.com', 'icloud.com'],
  netflix: ['netflix.com'],
  whatsapp: ['whatsapp.com', 'wa.me'],
  instagram: ['instagram.com'],
  facebook: ['facebook.com', 'fb.com', 'meta.com'],
  linkedin: ['linkedin.com'],
  fedex: ['fedex.com'],
  dhl: ['dhl.com', 'dhl.co.in'],

  // Indian banking, UPI, fintech, govt & utilities
  sbi: ['sbi.co.in', 'onlinesbi.sbi', 'sbicard.com', 'sbilife.co.in'],
  onlinesbi: ['onlinesbi.sbi', 'sbi.co.in'],
  hdfcbank: ['hdfcbank.com', 'hdfcbank.net', 'hdfcsec.com'],
  hdfc: ['hdfcbank.com', 'hdfcbank.net', 'hdfcsec.com', 'hdfc.com'],
  icicibank: ['icicibank.com', 'icicidirect.com'],
  icici: ['icicibank.com', 'icicidirect.com'],
  axisbank: ['axisbank.com', 'axisdirect.in'],
  axis: ['axisbank.com', 'axisdirect.in'],
  kotakbank: ['kotak.com', 'kotakbank.com', 'kotaksecurities.com'],
  kotak: ['kotak.com', 'kotakbank.com', 'kotaksecurities.com'],
  pnb: ['pnbindia.in', 'netpnb.com'],
  canarabank: ['canarabank.com'],
  bankofbaroda: ['bankofbaroda.in'],
  unionbank: ['unionbankofindia.co.in'],
  indusind: ['indusind.com'],
  idfcfirst: ['idfcfirstbank.com'],
  paytm: ['paytm.com', 'paytmbank.com'],
  phonepe: ['phonepe.com'],
  googlepay: ['pay.google.com', 'google.com'],
  gpay: ['pay.google.com', 'google.com'],
  bhim: ['bhimupi.org.in', 'npci.org.in'],
  npci: ['npci.org.in'],
  razorpay: ['razorpay.com'],
  zerodha: ['zerodha.com'],
  groww: ['groww.in'],
  flipkart: ['flipkart.com'],
  meesho: ['meesho.com'],
  delhivery: ['delhivery.com'],
  bluedart: ['bluedart.com'],
  uidai: ['uidai.gov.in'],
  aadhaar: ['uidai.gov.in'],
  aadhar: ['uidai.gov.in'],
  incometax: ['incometax.gov.in', 'incometaxindia.gov.in'],
  cybercrime: ['cybercrime.gov.in', 'i4c.mha.gov.in'],
  sanchar: ['sancharsaathi.gov.in'],
  digilocker: ['digilocker.gov.in'],
  parivahan: ['parivahan.gov.in'],
  indiapost: ['indiapost.gov.in'],
  epfo: ['epfindia.gov.in'],
  irctc: ['irctc.co.in'],
  trai: ['trai.gov.in'],
  rbi: ['rbi.org.in', 'sachet.rbi.org.in'],
  bescom: ['bescom.karnataka.gov.in'],
  msedcl: ['mahadiscom.in'],
  mahadiscom: ['mahadiscom.in'],
  tatapower: ['tatapower.com'],
  bses: ['bsesdelhi.com'],
  airtel: ['airtel.in', 'airtel.com'],
  jio: ['jio.com'],
  bsnl: ['bsnl.co.in'],
};

const KNOWN_SAFE_ROOTS = Array.from(
  new Set([
    'gov.in',
    'nic.in',
    ...Object.values(OFFICIAL_BRAND_DOMAINS).flat(),
  ])
);

// Protected brand tokens used for typosquatting & homoglyph comparison
const PROTECTED_BRAND_ENTRIES = Object.entries(OFFICIAL_BRAND_DOMAINS).map(([brand, domains]) => {
  const slds = domains.map((d) => {
    const parts = d.split('.');
    return parts.length >= 3 && ['co', 'gov', 'org', 'nic', 'ac'].includes(parts[parts.length - 2])
      ? parts[parts.length - 3]
      : parts[parts.length - 2] || parts[0];
  });
  return {
    brand,
    officialDomains: domains,
    matchTokens: Array.from(new Set([brand, ...slds])).filter((t) => t.length >= 3),
  };
});

const MULTI_PART_PUBLIC_SUFFIXES = new Set([
  'co.in', 'org.in', 'net.in', 'gov.in', 'nic.in', 'ac.in', 'edu.in', 'res.in', 'gen.in', 'firm.in', 'ind.in',
  'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'me.uk', 'net.uk',
  'com.au', 'net.au', 'org.au', 'edu.au', 'gov.au',
  'co.jp', 'ne.jp', 'or.jp', 'go.jp',
  'com.sg', 'edu.sg', 'gov.sg',
  'com.br', 'com.mx', 'com.cn', 'com.hk', 'com.tw', 'co.nz', 'co.za', 'co.kr',
]);

const VALID_BARE_TLDS = new Set([
  'com', 'org', 'net', 'edu', 'gov', 'mil', 'int', 'info', 'biz', 'co', 'io', 'ai', 'app', 'dev', 'me', 'tv', 'cc',
  'us', 'uk', 'in', 'au', 'ca', 'de', 'fr', 'jp', 'cn', 'ru', 'br', 'sg', 'ae', 'sa', 'pk', 'bd', 'np', 'lk',
  'sbi', 'bank', 'pay', 'shop', 'store', 'online', 'site', 'website', 'tech', 'cloud', 'club', 'live', 'life',
  'pro', 'vip', 'xyz', 'top', 'click', 'buzz', 'cfd', 'tk', 'ml', 'ga', 'cf', 'gq', 'icu', 'work', 'support',
  'loan', 'rest', 'link', 'mobi', 'name', 'page', 'fit', 'fun', 'space', 'one', 'today', 'world', 'zone', 'email',
  'services', 'solutions', 'center', 'agency', 'digital', 'network', 'systems', 'security', 'verify', 'login',
  'finance', 'money', 'cash', 'credit', 'insure', 'tax', 'legal', 'law', 'news', 'media', 'pw', 'ws', 'to', 'ly',
  'gd', 'at', 'gl', 'so', 'sh', 'gg', 'vc', 'fm', 'am', 'is', 'it', 'es', 'nl', 'ch', 'se', 'no', 'pl', 'cz',
  'kr', 'tw', 'hk', 'id', 'my', 'th', 'vn', 'ph', 'za', 'mx', 'eu', 'asia', 'inc', 'ltd', 'group',
]);

const NON_URL_FILE_EXTENSIONS = new Set([
  'pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'ico', 'txt', 'eml', 'csv', 'log', 'md', 'json',
  'xml', 'yaml', 'yml', 'html', 'htm', 'css', 'js', 'jsx', 'ts', 'tsx', 'doc', 'docx', 'xls', 'xlsx', 'ppt',
  'pptx', 'zip', 'rar', '7z', 'tar', 'gz', 'mp3', 'wav', 'mp4', 'mov', 'avi', 'iso', 'apk', 'exe', 'bat', 'cmd',
  'msi', 'dmg',
]);

const URL_SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 'cutt.ly', 'rb.gy', 't.co', 'is.gd', 'shorturl.at', 'tiny.cc', 'ow.ly', 'surl.li',
  'rebrand.ly', 'v.gd', 'short.io', 'goo.gl', 'tiny.one', 't.ly', 'lnkd.in',
]);

const FREE_TUNNEL_OR_STATIC_HOSTS = new Set([
  'ngrok-free.app', 'ngrok.io', 'ngrok.app', 'trycloudflare.com', 'serveo.net', 'loca.lt', 'duckdns.org',
  'no-ip.com', 'ddns.net', 'hopto.org', 'zapto.org', 'workers.dev', 'pages.dev', 'netlify.app', 'vercel.app',
  'web.app', 'firebaseapp.com', 'herokuapp.com', 'blogspot.com', 'weebly.com', 'wixsite.com', 'github.io',
  'glitch.me', 'repl.co',
]);

const HIGH_ABUSE_TLDS = new Set([
  'xyz', 'top', 'click', 'buzz', 'cfd', 'tk', 'ml', 'ga', 'cf', 'gq', 'icu', 'vip', 'work', 'support', 'loan',
  'rest', 'shop', 'online', 'site', 'pw',
]);

const KNOWN_UPI_HANDLES = new Set([
  'ybl', 'ibl', 'axl', 'okaxis', 'okhdfcbank', 'okicici', 'oksbi', 'paytm', 'ptyes', 'ptaxis', 'pthdfc',
  'ptsbi', 'apl', 'rapl', 'upi', 'icici', 'sbi', 'hdfcbank', 'axisbank', 'kotak', 'barodampay', 'pnb', 'cnrb',
  'unionbank', 'indus', 'federal', 'idbi', 'freecharge', 'postbank', 'jio', 'airtel', 'abfspay', 'naviaxis',
  'pingpay', 'sliceaxis', 'jupiteraxis', 'ikwik', 'hsbc', 'citi', 'sc',
]);

const PHISH_PATH_OR_HOST_KEYWORDS = [
  'kyc', 'ekyc', 'verify', 'verification', 'update', 'unblock', 'reactivate', 'suspend', 'reward', 'cashback',
  'prize', 'lottery', 'refund', 'claim', 'challan', 'disconnect', 'bill-pay', 'pan-card', 'panupdate', 'signin',
  'login', 'secure-account', 'billing', 'resolution', 'restore', 'confirm',
];

// Common Cyrillic, Greek, Turkish, and Unicode homoglyph lookalikes -> Latin ASCII equivalent
const UNICODE_CONFUSABLE_MAP = {
  '\u0430': 'a', '\u0410': 'a', // Cyrillic а/А
  '\u0432': 'b', '\u0412': 'b', // Cyrillic в/В
  '\u0441': 'c', '\u0421': 'c', // Cyrillic с/С
  '\u0435': 'e', '\u0415': 'e', // Cyrillic е/Е
  '\u0455': 's', '\u0405': 's', // Cyrillic ѕ/Ѕ
  '\u0456': 'i', '\u0406': 'i', // Cyrillic і/І
  '\u0458': 'j', '\u0408': 'j', // Cyrillic ј/Ј
  '\u043A': 'k', '\u041A': 'k', // Cyrillic к/К
  '\u043C': 'm', '\u041C': 'm', // Cyrillic м/М
  '\u043D': 'h', '\u041D': 'h', // Cyrillic н/Н
  '\u043E': 'o', '\u041E': 'o', // Cyrillic о/О
  '\u0440': 'p', '\u0420': 'p', // Cyrillic р/Р
  '\u0442': 't', '\u0422': 't', // Cyrillic т/Т
  '\u0443': 'y', '\u0423': 'y', // Cyrillic у/У
  '\u0445': 'x', '\u0425': 'x', // Cyrillic х/Х
  '\u03B1': 'a', '\u0391': 'a', // Greek α/Α
  '\u03B2': 'b', '\u0392': 'b', // Greek β/Β
  '\u03B5': 'e', '\u0395': 'e', // Greek ε/Ε
  '\u03B9': 'i', '\u0399': 'i', // Greek ι/Ι
  '\u03BA': 'k', '\u039A': 'k', // Greek κ/Κ
  '\u03BC': 'm', '\u039C': 'm', // Greek μ/Μ
  '\u03BD': 'v', '\u039D': 'n', // Greek ν/Ν
  '\u03BF': 'o', '\u039F': 'o', // Greek ο/Ο
  '\u03C1': 'p', '\u03A1': 'p', // Greek ρ/Ρ
  '\u03C4': 't', '\u03A4': 't', // Greek τ/Τ
  '\u03C7': 'x', '\u03A7': 'x', // Greek χ/Χ
  '\u0131': 'i', // Turkish dotless ı
  '\u2113': 'l', // Script small l (ℓ)
  '\u01C0': 'l', // Latin letter dental click (ǀ)
};

const SEVERITY_ORDER = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
  info: 0,
};

function matchesRootDomain(host, domainList) {
  const lowerHost = host.toLowerCase();
  return domainList.some((root) => lowerHost === root || lowerHost.endsWith(`.${root}`));
}

/**
 * Extracts publicSuffix, registrableDomain (eTLD+1), primary SLD label, and subdomains.
 */
function extractRegistrableDomain(host, preserveCase = false) {
  const raw = host || '';
  const working = preserveCase ? raw : raw.toLowerCase();
  const lower = raw.toLowerCase();
  if (!working || /^\d{1,3}(\.\d{1,3}){3}$/.test(lower) || lower.includes(':')) {
    return {
      registrableDomain: working,
      publicSuffix: '',
      sld: working,
      subdomains: [],
    };
  }

  const labels = working.split('.').filter(Boolean);
  const lowerLabels = lower.split('.').filter(Boolean);
  if (labels.length < 2) {
    return {
      registrableDomain: working,
      publicSuffix: working,
      sld: working,
      subdomains: [],
    };
  }

  const lastTwoLower = lowerLabels.slice(-2).join('.');
  if (labels.length >= 3 && MULTI_PART_PUBLIC_SUFFIXES.has(lastTwoLower)) {
    return {
      registrableDomain: labels.slice(-3).join('.'),
      publicSuffix: labels.slice(-2).join('.'),
      sld: labels[labels.length - 3],
      subdomains: labels.slice(0, -3),
    };
  }

  return {
    registrableDomain: labels.slice(-2).join('.'),
    publicSuffix: labels[labels.length - 1],
    sld: labels[labels.length - 2],
    subdomains: labels.slice(0, -2),
  };
}

/**
 * Computes Damerau-Levenshtein distance (including adjacent transpositions).
 */
function damerauLevenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

/**
 * Normalizes Unicode confusable glyphs and fullwidth characters to Latin equivalents.
 */
function normalizeUnicodeConfusables(str) {
  let out = '';
  let mappedConfusable = false;
  for (const ch of (str || '').normalize('NFKC')) {
    if (UNICODE_CONFUSABLE_MAP[ch]) {
      out += UNICODE_CONFUSABLE_MAP[ch];
      mappedConfusable = true;
    } else {
      out += ch;
    }
  }
  return { asciiApprox: out.toLowerCase(), mappedConfusable };
}

/**
 * Generates visual-homoglyph and leetspeak skeletons for a domain label.
 */
function buildVisualSkeletons(rawLabel) {
  const caseNormalizedToL = rawLabel.replace(/([a-z])I|I([a-z])/g, (m, a, b) =>
    a ? `${a}l` : `l${b}`
  );
  const baseLower = rawLabel.toLowerCase();
  const baseL = caseNormalizedToL.toLowerCase();

  const applyLeet = (s, oneAs) =>
    s
      .replace(/rn/g, 'm')
      .replace(/vv/g, 'w')
      .replace(/0/g, 'o')
      .replace(/1/g, oneAs)
      .replace(/3/g, 'e')
      .replace(/4/g, 'a')
      .replace(/5/g, 's')
      .replace(/7/g, 't')
      .replace(/8/g, 'b')
      .replace(/\|/g, 'l');

  return Array.from(
    new Set([
      baseL,
      applyLeet(baseLower, 'l'),
      applyLeet(baseLower, 'i'),
      applyLeet(baseL, 'l'),
      baseLower.replace(/i/g, 'l'),
      baseLower.replace(/l/g, 'i'),
    ])
  );
}

/**
 * Refangs common defensive URL obfuscations (hxxp://, [.], [:]).
 */
function refangUrlCandidate(rawCandidate) {
  const cleaned = rawCandidate.replace(/[),.;!?]+$/, '').trim();
  const refanged = cleaned
    .replace(/^hxxps?/i, (m) => (m.toLowerCase() === 'hxxps' ? 'https' : 'http'))
    .replace(/\[\.\]/g, '.')
    .replace(/\(\.\)/g, '.')
    .replace(/\[:\]/g, ':');
  const wasDefanged = refanged !== cleaned;
  return { original: cleaned, refanged, wasDefanged };
}

/**
 * Extracts raw case-preserving host slice before URL lowercases/punycodes it.
 */
function extractRawHostFromUrl(refangedUrl) {
  const withoutScheme = refangedUrl.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//, '');
  const authority = withoutScheme.split(/[/?#]/)[0] || '';
  const afterAt = authority.includes('@') ? authority.split('@').pop() : authority;
  if (afterAt.startsWith('[')) {
    const closeIdx = afterAt.indexOf(']');
    return closeIdx !== -1 ? afterAt.slice(0, closeIdx + 1) : afterAt;
  }
  return afterAt.replace(/:\d+$/, '');
}

/**
 * Checks whether a bare host (without http:// or /) is likely a real domain rather than a filename or typoed period.
 */
function isPlausibleBareDomain(rawHost, canonicalHost) {
  if (!rawHost || !canonicalHost || !canonicalHost.includes('.')) return false;
  if (/^\d+(?:\.\d+)*$/.test(rawHost)) {
    return /^\d{1,3}(\.\d{1,3}){3}$/.test(rawHost) &&
      rawHost.split('.').every((oct) => Number(oct) >= 0 && Number(oct) <= 255);
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(canonicalHost)) return true;

  const labels = canonicalHost.split('.');
  if (labels.some((l) => !l || l.length > 63)) return false;

  const tld = labels[labels.length - 1];
  const lastTwo = labels.slice(-2).join('.');

  if (/^\d+$/.test(tld)) return false;
  if (NON_URL_FILE_EXTENSIONS.has(tld)) return false;

  // Reject single-letter-prefix abbreviations like e.g or i.e
  if (labels.length === 2 && labels[0].length <= 1 && tld.length <= 2) return false;

  // Require real TLD or Punycode label for scheme-less domains without path
  return (
    VALID_BARE_TLDS.has(tld) ||
    MULTI_PART_PUBLIC_SUFFIXES.has(lastTwo) ||
    labels.some((l) => l.startsWith('xn--'))
  );
}

/**
 * Extracts explicit URLs and bare domains from arbitrary text safely.
 */
function extractUrlCandidates(text) {
  const candidates = [];
  const seenNormalized = new Set();

  // Pattern covers explicit scheme (including hxxp/[:]), www., and bare Unicode/ASCII domains with optional port/path
  const urlPattern =
    /(?:https?|hxxps?|ftp)(?::|\[:\])\/\/[^\s<>"'`]+|\bwww(?:\.|\[\.\]|\(\.\))[^\s<>"'`]+|(?<![\p{L}\p{N}@._-])[\p{L}\p{N}-]{1,63}(?:(?:\.|\[\.\]|\(\.\))[\p{L}\p{N}-]{1,63})+(?::\d{2,5})?(?:\/[^\s<>"'`]*)?/gu;

  let match;
  while ((match = urlPattern.exec(text)) !== null) {
    const raw = match[0];
    const startIdx = match.index;
    const endIdx = startIdx + raw.length;
    const nextChar = text[endIdx] || '';

    const hasExplicitPrefix = /^(?:https?|hxxps?|ftp)(?::|\[:\])\/\/|^www(?:\.|\[\.\]|\(\.\))/i.test(raw);
    const hasPathSlash = raw.replace(/^(?:https?|hxxps?|ftp)(?::|\[:\])\/\//i, '').includes('/');

    // Skip email addresses / UPI VPAs when matching bare domains
    if (!hasExplicitPrefix && (nextChar === '@' || (!hasPathSlash && raw.includes('@')))) {
      continue;
    }
    if (raw.includes('@') && !hasExplicitPrefix) {
      continue;
    }

    const { original, refanged, wasDefanged } = refangUrlCandidate(raw);
    const normalized = /^(?:https?|ftp):\/\//i.test(refanged) ? refanged : `http://${refanged}`;

    let parsed;
    try {
      parsed = new URL(normalized);
    } catch {
      continue;
    }

    const host = (parsed.hostname || '').toLowerCase();
    const rawHost = extractRawHostFromUrl(refanged) || host;

    if (!hasExplicitPrefix && !hasPathSlash && !isPlausibleBareDomain(rawHost, host)) {
      continue;
    }

    const dedupeKey = `${host}${parsed.pathname}${parsed.search}`.toLowerCase();
    if (seenNormalized.has(dedupeKey)) continue;
    seenNormalized.add(dedupeKey);

    candidates.push({
      original,
      refanged,
      normalized,
      parsed,
      host,
      rawHost,
      hasExplicitScheme: /^(?:https?|hxxps?|ftp)(?::|\[:\])\/\//i.test(raw),
      wasDefanged,
    });
  }

  return candidates;
}

/**
 * Redacts obvious sensitive user secrets (OTPs, PINs, CVVs, passwords, card numbers)
 * before LLM submission or database metadata logging.
 */
function redactSensitiveSecrets(text = '') {
  if (!text || typeof text !== 'string') {
    return { sanitizedText: '', redactionCount: 0, detectedTypes: [] };
  }

  let out = text;
  let redactionCount = 0;
  const detectedTypes = new Set();

  out = out.replace(
    /\b(otp|one[- ]time[- ]password|upi\s*pin|atm\s*pin|mpin|tpin|pin|cvv|cvc|password|passcode)\b(\s*(?:is|=|:|-)?\s*)([A-Za-z0-9@#$%*._-]{3,16})/gi,
    (full, label, sep, value) => {
      if (!/\d/.test(value) && !['password', 'passcode'].includes(label.toLowerCase())) {
        return full;
      }
      if (/^(reset|change|changed|stolen|leak|safe|safety|rules|check|required|help|enter|never|share)$/i.test(value)) {
        return full;
      }
      redactionCount += 1;
      detectedTypes.add(label.toUpperCase());
      return `${label}${sep}[REDACTED]`;
    }
  );

  out = out.replace(/\b(?:\d{4}[-\s]){3}\d{4}\b/g, () => {
    redactionCount += 1;
    detectedTypes.add('CARD_NUMBER');
    return '[REDACTED CARD]';
  });

  return {
    sanitizedText: out,
    redactionCount,
    detectedTypes: Array.from(detectedTypes),
  };
}

/**
 * Checks host & subdomains for brand impersonation, visual lookalikes (I/l, 1/0/rn/vv),
 * Unicode homographs, and Damerau-Levenshtein typosquatting.
 */
function detectBrandSpoofAndHomoglyphs({ rawHost, host, unicodeHost, domainInfo }) {
  const findings = [];
  let score = 0;
  const { registrableDomain, sld } = domainInfo;
  const { asciiApprox: unicodeToLatin, mappedConfusable } = normalizeUnicodeConfusables(unicodeHost);
  const rawRegistrable = extractRegistrableDomain(rawHost, true);
  const rawSld = rawRegistrable.sld || sld;

  // 1. Unicode IDN / Punycode / Mixed-script homograph attack
  const hasMixedOrNonAscii = host.includes('xn--') || /[^\x00-\x7F]/.test(unicodeHost);
  if (hasMixedOrNonAscii) {
    const matchedBrandFromUnicode = PROTECTED_BRAND_ENTRIES.find((entry) =>
      unicodeToLatin.includes(entry.brand) && !matchesRootDomain(registrableDomain, entry.officialDomains)
    );
    score += matchedBrandFromUnicode ? 75 : 55;
    findings.push({
      severity: 'critical',
      title: matchedBrandFromUnicode
        ? `Unicode Homograph Spoofing ${matchedBrandFromUnicode.brand.toUpperCase()}`
        : 'Punycode / Homoglyph Domain Spoofing',
      detail: `Domain "${rawHost}" resolves via Punycode (${host}) using non-Latin lookalike glyphs${
        mappedConfusable ? ` mimicking "${unicodeToLatin}"` : ''
      } — a classic phishing impersonation attack.`,
      indicator: rawHost,
    });
  }

  // 2. Ambiguous uppercase 'I' disguised inside lowercase domain label (e.g. PayPaI.com)
  const hasStealthUpperI = /([a-z]I)|(I[a-z]{2,})/g.test(rawSld) && /[a-z]I/.test(rawHost);
  const skeletons = buildVisualSkeletons(rawSld);

  let spoofMatched = false;

  // 3. Exact brand containment outside official registrable root (e.g. paypal.com.verify.xyz, sbi-kyc.com)
  for (const entry of PROTECTED_BRAND_ENTRIES) {
    if (matchesRootDomain(registrableDomain, entry.officialDomains)) {
      continue;
    }

    const hostTokens = host.split(/[.-]/).filter(Boolean);
    const matchesHostToken =
      hostTokens.includes(entry.brand) ||
      (entry.brand.length >= 4 && host.includes(entry.brand));

    if (matchesHostToken) {
      score += 65;
      spoofMatched = true;
      findings.push({
        severity: 'critical',
        title: `Possible ${entry.brand.toUpperCase()} Impersonation Domain`,
        detail: `True destination root "${registrableDomain}" references "${entry.brand}" but does NOT belong to its official domains (${entry.officialDomains.join(', ')}).`,
        indicator: rawHost,
      });
      break;
    }
  }

  // 4. Visual lookalike skeleton + Damerau-Levenshtein typosquatting on registrable SLD
  if (!spoofMatched && sld && !matchesRootDomain(registrableDomain, KNOWN_SAFE_ROOTS)) {
    const cleanSld = sld.replace(/-/g, '');
    for (const entry of PROTECTED_BRAND_ENTRIES) {
      for (const token of entry.matchTokens) {
        if (token.length < 4) continue;

        const skeletonMatch = skeletons.some((sk) => sk === token || sk.replace(/-/g, '') === token);
        const editDist = damerauLevenshtein(cleanSld, token);
        const isTypoDistance =
          (token.length >= 5 && editDist === 1) ||
          (token.length >= 8 && editDist <= 2);

        if (skeletonMatch || isTypoDistance) {
          const isCaseLookalike = hasStealthUpperI && skeletonMatch;
          score += isCaseLookalike || skeletonMatch ? 75 : 65;
          spoofMatched = true;
          findings.push({
            severity: 'critical',
            title: isCaseLookalike
              ? `Deceptive "I" / "l" Homoglyph Spoofing ${entry.brand.toUpperCase()}`
              : `Typosquatting / Visual Lookalike Impersonating ${entry.brand.toUpperCase()}`,
            detail: `"${rawHost}" closely mimics "${token}" (official: ${entry.officialDomains.slice(0, 2).join(', ')})${
              isCaseLookalike ? ' using a disguised capital "I" in place of lowercase "l"' : ''
            }. Do not enter passwords, OTPs, or payment details.`,
            indicator: rawHost,
          });
          break;
        }
      }
      if (spoofMatched) break;
    }
  }

  // Fallback for unrecognized domain names still using disguised uppercase 'I' inside lowercase text
  if (!spoofMatched && /[a-z]I/.test(rawHost)) {
    score += 45;
    findings.push({
      severity: 'high',
      title: 'Suspicious Mixed-Case "I" / "l" Homoglyph Pattern',
      detail: `Domain "${rawHost}" places an uppercase "I" immediately after lowercase letters, a visual trick used to imitate lowercase "l" in brand names.`,
      indicator: rawHost,
    });
  }

  return { findings, score, spoofMatched };
}

/**
 * Analyzes a single URL or bare domain without making any HTTP request to it.
 */
function analyzeSingleUrl(candidate) {
  const {
    original,
    refanged,
    parsed,
    host,
    rawHost,
    hasExplicitScheme,
    wasDefanged,
  } = candidate;

  if (!host || !host.includes('.')) return null;

  const unicodeHost = (urlModule.domainToUnicode ? urlModule.domainToUnicode(host) : host) || host;
  const domainInfo = extractRegistrableDomain(host);
  const { registrableDomain, publicSuffix } = domainInfo;
  const pathAndQuery = `${parsed.pathname}${parsed.search}`.toLowerCase();
  const tld = publicSuffix.includes('.') ? publicSuffix.split('.').pop() : publicSuffix || '';
  const labels = host.split('.');
  const isOfficial = matchesRootDomain(registrableDomain, KNOWN_SAFE_ROOTS);
  const findings = [];
  let score = 0;

  // Executable payload downloads
  if (/\.(apk|exe|bat|cmd|msi|scr|vbs|dmg)(\b|\?|$)/i.test(pathAndQuery)) {
    score += 75;
    findings.push({
      severity: 'critical',
      title: 'Executable / APK Download Link Detected',
      detail: 'Links ending in .apk or .exe in SMS/WhatsApp are a primary vector for remote-access and banking OTP-stealing malware.',
      indicator: rawHost,
    });
  }

  // Raw numeric IP address URLs
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    score += 55;
    findings.push({
      severity: 'high',
      title: 'Raw IP Address URL',
      detail: 'Legitimate banks, payment providers, and portals do not direct customers to raw numeric IP addresses.',
      indicator: host,
    });
  }

  // Credential '@' userinfo deception
  if (parsed.username || parsed.password || refanged.split(/[/?#]/)[0].includes('@')) {
    score += 65;
    findings.push({
      severity: 'critical',
      title: 'Deceptive "@" Credential Redirect Pattern',
      detail: `URLs containing "@" hide the true destination host ("${host}") after the "@" symbol.`,
      indicator: original,
    });
  }

  // URL shorteners masking destination
  if (URL_SHORTENERS.has(registrableDomain) || URL_SHORTENERS.has(host)) {
    score += 35;
    findings.push({
      severity: 'medium',
      title: 'URL Shortener Hides Real Destination',
      detail: `"${registrableDomain}" masks the final website. Never open shortened links from unsolicited KYC, bill, refund, or account alerts.`,
      indicator: original,
    });
  }

  // Brand spoofing, lookalikes & homoglyphs
  const spoofCheck = detectBrandSpoofAndHomoglyphs({
    rawHost,
    host,
    unicodeHost,
    domainInfo,
  });
  score += spoofCheck.score;
  findings.push(...spoofCheck.findings);

  // Non-official domain structural & behavioral heuristics
  if (!isOfficial) {
    if (FREE_TUNNEL_OR_STATIC_HOSTS.has(registrableDomain) || FREE_TUNNEL_OR_STATIC_HOSTS.has(host)) {
      score += 25;
      findings.push({
        severity: 'medium',
        title: `Free Tunnel / Static Host (${registrableDomain})`,
        detail: `This link relies on free/ephemeral hosting ("${registrableDomain}"). Attackers frequently deploy disposable phishing pages here to bypass domain checks.`,
        indicator: rawHost,
      });
    }

    const matchedKeywords = PHISH_PATH_OR_HOST_KEYWORDS.filter(
      (kw) => host.includes(kw) || pathAndQuery.includes(kw)
    );
    if (matchedKeywords.length > 0) {
      score += 30;
      findings.push({
        severity: 'high',
        title: 'Urgency / Login Keywords on Unverified Domain',
        detail: `Unverified domain uses credential/lure keyword(s) (${matchedKeywords.slice(0, 3).join(', ')}).`,
        indicator: original,
      });
    }

    if (HIGH_ABUSE_TLDS.has(tld)) {
      score += 25;
      findings.push({
        severity: 'medium',
        title: `High-Abuse Top-Level Domain (.${tld})`,
        detail: `Unverified links on ".${tld}" are heavily abused in temporary phishing campaigns.`,
        indicator: rawHost,
      });
    }

    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(host) && labels.length >= 4 && !MULTI_PART_PUBLIC_SUFFIXES.has(publicSuffix)) {
      score += 20;
      findings.push({
        severity: 'medium',
        title: 'Nested Subdomain Spoofing Pattern',
        detail: `Deep subdomain nesting places misleading names ahead of the real owner domain ("${registrableDomain}").`,
        indicator: rawHost,
      });
    }
  }

  // Suspicious open-redirect query parameters
  if (/[?&](?:redirect|next|url|return_?url|continue|dest|target)=https?(?:%3A|:)/i.test(parsed.search || '')) {
    score += 25;
    findings.push({
      severity: 'medium',
      title: 'External Redirect Query Parameter Detected',
      detail: 'The URL embeds another web address inside a redirect parameter, a technique used in open-redirect phishing chains.',
      indicator: original,
    });
  }

  // Plain unencrypted HTTP scheme explicitly provided
  if (hasExplicitScheme && /^http:\/\//i.test(refanged) && !isOfficial) {
    score += 20;
    findings.push({
      severity: 'medium',
      title: 'Unencrypted HTTP Link',
      detail: 'Uses plain HTTP instead of HTTPS; never enter credentials, Aadhaar, or card numbers on unencrypted pages.',
      indicator: original,
    });
  }

  if (wasDefanged) {
    findings.push({
      severity: 'info',
      title: 'Defanged Link Automatically Refanged for Inspection',
      detail: `Normalized obfuscated notation ("${original}") safely without visiting it.`,
      indicator: rawHost,
    });
  }

  // Official verified domain vs unverified external domain
  const onlyBenignOfficialFindings =
    isOfficial && findings.every((f) => f.severity === 'info');

  if (onlyBenignOfficialFindings) {
    findings.push({
      severity: 'info',
      title: 'Recognized Official Domain Syntax',
      detail: `"${registrableDomain}" matches a known official institution root. Always confirm the exact spelling and full URL in your browser bar.`,
      indicator: host,
    });
  } else if (!isOfficial && findings.length === 0) {
    score += 10;
    findings.push({
      severity: 'low',
      title: 'Unverified External Domain — Proceed with Caution',
      detail: `"${registrableDomain}" is NOT on Connor’s verified official bank/govt/platform registry. Absence of offline red flags does not verify safety.`,
      indicator: rawHost,
    });
  }

  return {
    url: original,
    normalizedUrl: hasExplicitScheme ? parsed.href : `https://${host}${parsed.pathname}${parsed.search}`,
    host,
    rawHost,
    unicodeHost,
    registrableDomain,
    protocol: hasExplicitScheme ? parsed.protocol.replace(':', '') : 'unspecified',
    isOfficial,
    onlyBenignOfficialFindings,
    score: Math.min(100, score),
    findings,
  };
}

/**
 * Extracts and analyzes UPI VPA IDs (without dots in handle) and suspicious spoofed sender emails.
 */
function analyzeIdentifiers(text) {
  const upiIds = [];
  const findings = [];
  let score = 0;

  const matches = text.match(/\b[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,48}\b/g) || [];
  const seen = new Set();

  for (const rawToken of matches) {
    const token = rawToken.toLowerCase();
    if (seen.has(token)) continue;
    seen.add(token);

    const [localPart, domainOrHandle] = token.split('@');
    if (!localPart || !domainOrHandle) continue;

    if (!domainOrHandle.includes('.')) {
      const isKnownHandle = KNOWN_UPI_HANDLES.has(domainOrHandle);
      const suspiciousUserWord = PHISH_PATH_OR_HOST_KEYWORDS.concat([
        'care', 'helpline', 'service', 'officer', 'customs', 'police', 'cashback', 'bonus', 'winner',
      ]).find((w) => localPart.includes(w));

      const itemFindings = [];
      let itemScore = 0;

      if (suspiciousUserWord) {
        itemScore += 45;
        itemFindings.push({
          severity: 'high',
          title: `Deceptive UPI Handle Name ("${suspiciousUserWord}")`,
          detail: `Fraudsters frequently register personal UPI IDs containing "${suspiciousUserWord}" to pose as official support or refund desks.`,
          indicator: token,
        });
      }

      if (!isKnownHandle) {
        itemScore += 20;
        itemFindings.push({
          severity: 'medium',
          title: 'Unrecognized UPI PSP Handle',
          detail: `"@${domainOrHandle}" is not among standard major Indian PSP handles. You NEVER enter a UPI PIN to receive money.`,
          indicator: token,
        });
      } else if (itemFindings.length === 0) {
        itemFindings.push({
          severity: 'low',
          title: 'Standard UPI Handle Structure — Verify Before Paying',
          detail: `"@${domainOrHandle}" uses a real UPI PSP handle, which anyone can register. Confirm identity independently and never enter a PIN to "receive" a refund.`,
          indicator: token,
        });
      }

      score += itemScore;
      findings.push(...itemFindings);
      upiIds.push({
        vpa: token,
        handle: domainOrHandle,
        isKnownHandle,
        score: Math.min(100, itemScore),
      });
    } else {
      const isFreeWebmail = /^(gmail\.com|yahoo\.com|yahoo\.co\.in|hotmail\.com|outlook\.com|rediffmail\.com|proton\.me|protonmail\.com)$/i.test(
        domainOrHandle
      );
      const claimsOfficialRole = /(sbi|hdfc|icici|axis|rbi|uidai|police|cbi|cyber|customs|trai|court|tax|notice|kyc|support|legal|paypal|amazon|apple|microsoft)/i.test(
        localPart
      );
      if (isFreeWebmail && claimsOfficialRole) {
        score += 45;
        findings.push({
          severity: 'high',
          title: 'Public Webmail Claiming Official Authority',
          detail: `Email "${token}" uses public webmail (${domainOrHandle}) while referencing a bank, company, or authority — genuine institutions use official domains.`,
          indicator: token,
        });
      }
    }
  }

  return { upiIds, findings, score };
}

/**
 * Extracts DLT SMS headers, phone numbers, and urgent social-engineering lures in text.
 */
function analyzeMessagesAndSenders(text) {
  const smsHeaders = [];
  const phones = [];
  const findings = [];
  let score = 0;

  const headerMatches = text.match(/\b[A-Z]{2}-[A-Z0-9]{4,9}(?:-[SGPT])?\b/g) || [];
  const headerSet = new Set();
  for (const h of headerMatches) {
    if (headerSet.has(h)) continue;
    headerSet.add(h);
    const suffix = h.split('-')[2] || null;
    const categoryLabel =
      suffix === 'S'
        ? 'Service'
        : suffix === 'T'
        ? 'Transactional'
        : suffix === 'G'
        ? 'Government'
        : suffix === 'P'
        ? 'Promotional'
        : 'DLT Header';

    smsHeaders.push({ header: h, category: categoryLabel });
    findings.push({
      severity: 'info',
      title: `DLT SMS Sender Header Detected (${h})`,
      detail: `"${h}" follows India's TRAI DLT alphanumeric sender format (${categoryLabel}). Even with real-looking headers, always verify links independently.`,
      indicator: h,
    });
  }

  const phoneMatches = text.match(/(?:\+\d{1,3}[-\s]?)?\b(?:[6-9]\d{9}|\d{5}[-\s]\d{5})\b/g) || [];
  const seenPhones = new Set();
  const hasInstitutionLure =
    /\b(bank|kyc|sbi|hdfc|icici|axis|electricity|power|disconnect|police|cbi|trai|customs|parcel|courier|aadhaar|pan|blocked|suspended|refund|lottery|prize|paypal|amazon)\b/i.test(
      text
    );

  for (const rawPhone of phoneMatches) {
    const normalized = rawPhone.replace(/\s+/g, ' ').trim();
    if (seenPhones.has(normalized)) continue;
    seenPhones.add(normalized);
    phones.push(normalized);

    if (hasInstitutionLure) {
      score += 30;
      findings.push({
        severity: 'high',
        title: 'Personal/Mobile Phone Number Used in Official/Urgent Claim',
        detail: `Number "${normalized}" appears alongside an urgent bank, utility, parcel, or authority claim. Official institutions do not use personal 10-digit numbers.`,
        indicator: normalized,
      });
    }
  }

  const intlPhones = text.match(/\+(?!91\b)\d{1,3}[-\s]?\d{6,12}\b/g) || [];
  for (const intl of intlPhones) {
    if (!seenPhones.has(intl)) {
      seenPhones.add(intl);
      phones.push(intl);
      if (hasInstitutionLure) {
        score += 45;
        findings.push({
          severity: 'critical',
          title: 'Foreign Country Code Used in Indian Authority / Scam Context',
          detail: `"${intl}" is outside India (+91) while referencing banking/law-enforcement terms — a classic hallmark of "Digital Arrest" and parcel scams.`,
          indicator: intl,
        });
      }
    }
  }

  const scamPatterns = [
    {
      re: /\b(anydesk|teamviewer|quicksupport|rustdesk|ammyy|screen\s*share)\b/i,
      severity: 'critical',
      weight: 50,
      title: 'Remote Screen-Sharing App Coercion Indicator',
      detail: 'Mention of AnyDesk/TeamViewer/QuickSupport alongside support or KYC requests allows scammers to view OTPs and hijack banking apps.',
    },
    {
      re: /\b(digital\s*arrest|narcotics|customs\s*seiz|skype\s*investigation|video\s*interrogation|fedex.*parcel|dhl.*parcel)\b/i,
      severity: 'critical',
      weight: 50,
      title: '"Digital Arrest" / Fake Law-Enforcement Coercion Indicator',
      detail: 'Indian police, CBI, Customs, and TRAI NEVER conduct "digital arrests" on video calls or demand money for "verification".',
    },
    {
      re: /\b(enter\s*(your\s*)?(upi\s*)?pin\s*to\s*receive|scan\s*(the\s*)?qr\s*to\s*receive|accept\s*collect\s*request\s*to\s*get)\b/i,
      severity: 'critical',
      weight: 50,
      title: 'UPI Collect / QR "Receive Money" Trap',
      detail: 'Entering a UPI PIN or scanning a QR code ONLY sends money out of your account — you never enter a PIN to receive money or refunds.',
    },
    {
      re: /\b(electricity.*disconnect|power\s*(will\s*be\s*)?cut|sim\s*(will\s*be\s*)?(deactivat|block)|kyc\s*(expir|suspend|updat)|account\s*(will\s*be\s*)?(suspend|limit|lock))\b/i,
      severity: 'high',
      weight: 35,
      title: 'Artificial Panic / Account Suspension Urgency',
      detail: 'Threats of tonight’s utility disconnection, SIM shutdown, or account lock within hours are signature phishing urgency tactics.',
    },
  ];

  for (const pat of scamPatterns) {
    if (pat.re.test(text)) {
      score += pat.weight;
      findings.push({
        severity: pat.severity,
        title: pat.title,
        detail: pat.detail,
        indicator: 'Behavioral Trap',
      });
    }
  }

  return { smsHeaders, phones, findings, score };
}

/**
 * Computes fail-closed riskLevel, riskLabel, combinedScore, and LLM summary lines from
 * deduplicated findings and extracted indicators.
 */
function buildFinalVerdict({
  urls,
  upiIds,
  smsHeaders,
  phones,
  rawFindings,
  baseScores,
  sensitiveWarning,
  redactedTypes,
  sanitizedText,
  intel = null,
}) {
  const dedupMap = new Map();
  for (const f of rawFindings) {
    const key = `${f.title}::${f.indicator || ''}`;
    if (!dedupMap.has(key)) {
      dedupMap.set(key, f);
    }
  }

  const findings = Array.from(dedupMap.values()).sort(
    (a, b) => (SEVERITY_ORDER[b.severity] || 0) - (SEVERITY_ORDER[a.severity] || 0)
  );

  const primaryUrlOrIntel = Math.max(baseScores.urlScore, baseScores.intelScore || 0);
  const secondaryIntelBoost =
    baseScores.urlScore > 0 && (baseScores.intelScore || 0) > 0
      ? Math.round(Math.min(baseScores.urlScore, baseScores.intelScore) * 0.5)
      : 0;

  const combinedScore = Math.min(
    100,
    Math.max(primaryUrlOrIntel + secondaryIntelBoost, baseScores.idScore, baseScores.msgScore) +
      Math.round((Math.min(baseScores.idScore, 40) + Math.min(baseScores.msgScore, 40)) * 0.25)
  );

  // Strict fail-closed policy: GREEN ("safe_known") only when every parsed URL is on KNOWN_SAFE_ROOTS and no risk findings exist
  const onlyOfficialVerified =
    urls.length > 0 &&
    urls.every((u) => u.isOfficial) &&
    findings.length > 0 &&
    findings.every((f) => f.severity === 'info');

  let riskLevel = 'low';
  let riskLabel = 'Informational Indicators';

  if (onlyOfficialVerified) {
    riskLevel = 'safe_known';
    riskLabel = 'Verified Official Domain';
  } else if (combinedScore >= 70 || findings.some((f) => f.severity === 'critical')) {
    riskLevel = 'critical';
    riskLabel = 'Critical Phishing / Scam Risk';
  } else if (combinedScore >= 40 || findings.some((f) => f.severity === 'high')) {
    riskLevel = 'high';
    riskLabel = 'High Phishing / Fraud Risk';
  } else if (combinedScore >= 20 || findings.some((f) => f.severity === 'medium')) {
    riskLevel = 'medium';
    riskLabel = 'Medium Risk — Proceed with Caution';
  } else if (urls.length > 0) {
    riskLevel = 'unverified';
    riskLabel = 'Unverified External Domain — Exercise Caution';
  }

  const hasIndicators =
    urls.length > 0 ||
    upiIds.length > 0 ||
    smsHeaders.length > 0 ||
    phones.length > 0 ||
    findings.length > 0;

  const summaryLines = [];
  if (hasIndicators) {
    summaryLines.push(`Pre-Click Verdict: ${riskLabel} (Score ${combinedScore}/100)`);
    if (urls.length > 0) {
      summaryLines.push(
        `Detected Domains/URLs: ${urls
          .map((u) => `${u.url} [root=${u.registrableDomain}, official=${u.isOfficial}]`)
          .join('; ')}`
      );
    }
    if (upiIds.length > 0) {
      summaryLines.push(
        `Detected UPI VPAs: ${upiIds.map((u) => `${u.vpa} (knownHandle=${u.isKnownHandle})`).join(', ')}`
      );
    }
    if (smsHeaders.length > 0) {
      summaryLines.push(
        `Detected SMS DLT Headers: ${smsHeaders.map((s) => `${s.header} (${s.category})`).join(', ')}`
      );
    }
    if (phones.length > 0) {
      summaryLines.push(`Detected Phone Numbers: ${phones.join(', ')}`);
    }
    for (const f of findings.slice(0, 7)) {
      summaryLines.push(`- [${f.severity.toUpperCase()}] ${f.title}: ${f.detail}`);
    }
  }

  return {
    hasIndicators,
    riskScore: combinedScore,
    riskLevel,
    riskLabel,
    urls,
    upiIds,
    smsHeaders,
    phones,
    findings: findings.slice(0, 12),
    sensitiveWarning,
    redactedTypes,
    sanitizedText,
    intel,
    componentScores: {
      urlScore: baseScores.urlScore,
      idScore: baseScores.idScore,
      msgScore: baseScores.msgScore,
      intelScore: baseScores.intelScore || 0,
    },
    summaryPromptText: summaryLines.join('\n'),
  };
}

/**
 * Runs complete synchronous offline pre-click analysis across arbitrary pasted text or extracted file contents.
 */
function analyzeSuspiciousContent(rawText = '') {
  const text = typeof rawText === 'string' ? rawText.trim() : '';
  if (!text) {
    return {
      hasIndicators: false,
      riskScore: 0,
      riskLevel: 'none',
      riskLabel: 'No Input Provided',
      urls: [],
      upiIds: [],
      smsHeaders: [],
      phones: [],
      findings: [],
      sensitiveWarning: false,
      redactedTypes: [],
      sanitizedText: '',
      intel: null,
      summaryPromptText: '',
    };
  }

  const redaction = redactSensitiveSecrets(text);
  const safeText = redaction.sanitizedText;
  const rawUrlCandidates = extractUrlCandidates(safeText);

  const urls = [];
  let urlScore = 0;
  const allFindings = [];

  for (const candidate of rawUrlCandidates) {
    const analysis = analyzeSingleUrl(candidate);
    if (!analysis) continue;
    urls.push({
      url: analysis.url,
      normalizedUrl: analysis.normalizedUrl,
      host: analysis.host,
      rawHost: analysis.rawHost,
      unicodeHost: analysis.unicodeHost,
      registrableDomain: analysis.registrableDomain,
      protocol: analysis.protocol,
      isOfficial: analysis.isOfficial,
      score: analysis.score,
    });
    urlScore = Math.max(urlScore, analysis.score);
    allFindings.push(...analysis.findings);
  }

  const idResult = analyzeIdentifiers(safeText);
  const msgResult = analyzeMessagesAndSenders(safeText);
  allFindings.push(...idResult.findings, ...msgResult.findings);

  if (redaction.redactionCount > 0) {
    allFindings.unshift({
      severity: 'high',
      title: 'Sensitive Credential Pattern Automatically Masked',
      detail: `Detected and redacted sensitive field(s) (${redaction.detectedTypes.join(', ')}). Never share OTPs, PINs, CVVs, or card numbers anywhere.`,
      indicator: redaction.detectedTypes.join(', '),
    });
  }

  return buildFinalVerdict({
    urls,
    upiIds: idResult.upiIds,
    smsHeaders: msgResult.smsHeaders,
    phones: msgResult.phones,
    rawFindings: allFindings,
    baseScores: { urlScore, idScore: idResult.score, msgScore: msgResult.score, intelScore: 0 },
    sensitiveWarning: redaction.redactionCount > 0,
    redactedTypes: redaction.detectedTypes,
    sanitizedText: safeText,
  });
}

module.exports = {
  analyzeSuspiciousContent,
  buildFinalVerdict,
  redactSensitiveSecrets,
  extractRegistrableDomain,
  KNOWN_SAFE_ROOTS,
  FREE_TUNNEL_OR_STATIC_HOSTS,
};
