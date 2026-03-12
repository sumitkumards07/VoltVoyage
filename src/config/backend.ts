const env = (
  globalThis as typeof globalThis & {
    process?: { env?: Record<string, string | undefined> };
  }
).process?.env;

function stripTrailingSlash(value: string) {
  return value.replace(/\/+$/, '');
}

function normalizeHttpUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (/^https?:\/\//.test(trimmed)) {
    return stripTrailingSlash(trimmed);
  }

  return stripTrailingSlash(`https://${trimmed}`);
}

function normalizeWsUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (/^wss?:\/\//.test(trimmed)) {
    return stripTrailingSlash(trimmed);
  }

  return stripTrailingSlash(`wss://${trimmed}`);
}

function getBrowserOrigin() {
  if (typeof window === 'undefined' || !window.location?.origin) {
    return null;
  }

  if (!/^https?:\/\//.test(window.location.origin)) {
    return null;
  }

  return stripTrailingSlash(window.location.origin);
}

function toWebSocketOrigin(httpUrl: string) {
  const url = new URL(httpUrl);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = '';
  url.search = '';
  url.hash = '';
  return stripTrailingSlash(url.toString());
}

export function getApiBaseUrl() {
  const explicitApiUrl = normalizeHttpUrl(env?.EXPO_PUBLIC_API_BASE_URL || '');
  if (explicitApiUrl) {
    return explicitApiUrl;
  }

  const browserOrigin = getBrowserOrigin();
  if (browserOrigin) {
    return `${browserOrigin}/api`;
  }

  return null;
}

export function getChargingSocketCandidates() {
  const candidates: string[] = [];
  const explicitSocketUrl = normalizeWsUrl(env?.EXPO_PUBLIC_CHARGING_WS_URL || '');
  const apiBaseUrl = getApiBaseUrl();
  const browserOrigin = getBrowserOrigin();

  if (explicitSocketUrl) {
    candidates.push(explicitSocketUrl);
  }

  if (apiBaseUrl) {
    candidates.push(toWebSocketOrigin(apiBaseUrl));
  }

  if (browserOrigin) {
    candidates.push(toWebSocketOrigin(browserOrigin));
  }

  // ── Default Local Dev Ports ──
  candidates.push('ws://localhost:3002');
  candidates.push('ws://localhost:3001');
  candidates.push('ws://127.0.0.1:3002');

  return [...new Set(candidates)];
}
