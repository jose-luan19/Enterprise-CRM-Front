import { resolveApiUrl } from '@core/http/api-url';

describe('resolveApiUrl', () => {
  it('joins an HTTPS base URL and relative path with a single slash', () => {
    expect(resolveApiUrl('https://localhost:8080', '/Customers')).toBe(
      'https://localhost:8080/Customers',
    );
    expect(resolveApiUrl('https://localhost:8080/', 'Customers')).toBe(
      'https://localhost:8080/Customers',
    );
    expect(resolveApiUrl('https://localhost:8080///', '/Authentication/antiforgery')).toBe(
      'https://localhost:8080/Authentication/antiforgery',
    );
  });

  it('normalizes generic relative base URLs and empty base URLs', () => {
    expect(resolveApiUrl('/v1/', '/items')).toBe('/v1/items');
    expect(resolveApiUrl('/v1', 'items')).toBe('/v1/items');
    expect(resolveApiUrl('', '/Authentication/login')).toBe('/Authentication/login');
    expect(resolveApiUrl('', 'connect/token')).toBe('/connect/token');
  });

  it('returns the normalized base URL when path is empty or root slash', () => {
    expect(resolveApiUrl('https://localhost:8080/', '')).toBe('https://localhost:8080');
    expect(resolveApiUrl('https://localhost:8080', '/')).toBe('https://localhost:8080');
    expect(resolveApiUrl('', '')).toBe('/');
  });

  it('rejects absolute and protocol-relative request paths', () => {
    expect(() => resolveApiUrl('https://localhost:8080', 'https://evil.example/data')).toThrowError();
    expect(() => resolveApiUrl('https://localhost:8080', 'http://evil.example/data')).toThrowError();
    expect(() => resolveApiUrl('https://localhost:8080', '//evil.example/data')).toThrowError();
  });
});
