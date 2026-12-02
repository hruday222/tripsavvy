
import { describe, expect, it } from 'vitest';
import { normalizeWebsiteUrl } from './websiteUrl';

describe('normalizeWebsiteUrl', () => {
  it('adds HTTPS to a bare domain', () => {
    expect(normalizeWebsiteUrl('www.example.com'))
      .toBe('https://www.example.com/');
  });

  it('preserves a domain with a path', () => {
    expect(normalizeWebsiteUrl('example.com/visit'))
      .toBe('https://example.com/visit');
  });

  it('preserves an existing HTTPS URL', () => {
    expect(normalizeWebsiteUrl('https://example.com'))
      .toBe('https://example.com/');
  });

  it('preserves an existing HTTP URL', () => {
    expect(normalizeWebsiteUrl('http://example.com'))
      .toBe('http://example.com/');
  });

  it('trims whitespace', () => {
    expect(normalizeWebsiteUrl('  example.com  '))
      .toBe('https://example.com/');
  });

  it('rejects JavaScript URLs', () => {
    expect(normalizeWebsiteUrl('javascript:alert(1)')).toBeNull();
  });

  it('rejects data URLs', () => {
    expect(normalizeWebsiteUrl('data:text/html,test')).toBeNull();
  });

  it('rejects malformed URLs', () => {
    expect(normalizeWebsiteUrl('https://')).toBeNull();
    expect(normalizeWebsiteUrl('')).toBeNull();
    expect(normalizeWebsiteUrl(null)).toBeNull();
    expect(normalizeWebsiteUrl(undefined)).toBeNull();
  });

  it('rejects URLs containing credentials', () => {
    expect(normalizeWebsiteUrl('https://user:password@example.com'))
      .toBeNull();
  });

  it('rejects values containing control characters', () => {
    expect(normalizeWebsiteUrl('example.com\njavascript:alert(1)'))
      .toBeNull();
  });
});
