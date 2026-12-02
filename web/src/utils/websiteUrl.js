
/**
 * Normalize an external website value supplied by a place provider.
 *
 * Bare domains are treated as HTTPS URLs.
 * Only HTTP and HTTPS URLs are accepted.
 * Invalid or unsafe values return null.
 */
export function normalizeWebsiteUrl(value) {
    if (typeof value !== 'string') return null;

    const trimmed = value.trim();

    if (
        !trimmed
        || [...trimmed].some((char) => char.charCodeAt(0) <= 31 || char.charCodeAt(0) === 127)
    ) {
        return null;
    }

    // Add HTTPS when the provider supplies a bare domain.
    const candidate = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : `https://${trimmed}`;

    try {
        const url = new URL(candidate);

        if (!['http:', 'https:'].includes(url.protocol)) {
            return null;
        }

        // Avoid URLs containing embedded credentials.
        if (url.username || url.password) {
            return null;
        }

        if (!url.hostname || !url.hostname.includes('.')) {
            return null;
        }

        return url.href;
    } catch {
        return null;
    }
}
