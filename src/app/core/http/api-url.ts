const ABSOLUTE_OR_PROTOCOL_RELATIVE_URL = /^(?:[a-zA-Z][a-zA-Z\d+\-.]*:|\/\/)/;

/**
 * Resolves a relative endpoint path against a configured base URL without
 * duplicating slashes or allowing callers to bypass the configured origin.
 */
export function resolveApiUrl(baseUrl: string, path: string): string {
  const normalizedBase = baseUrl.trim().replace(/\/+$/, '');
  const normalizedPath = path.trim();

  if (ABSOLUTE_OR_PROTOCOL_RELATIVE_URL.test(normalizedPath)) {
    throw new Error(
      `API request path must be relative to the configured base URL. Received: "${path}".`,
    );
  }

  if (!normalizedPath || normalizedPath === '/') {
    return normalizedBase || '/';
  }

  const relativePath = normalizedPath.startsWith('/') ? normalizedPath : `/${normalizedPath}`;
  return `${normalizedBase}${relativePath}`;
}
