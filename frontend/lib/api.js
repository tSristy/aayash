
export const API = '';

function getBackendUrl() {
  return (
    process.env.AYASHMART_PUBLIC_API_ORIGIN ||
    process.env.AYASHMART_BACKEND_INTERNAL_URL ||
    'http://127.0.0.1:4000'
  ).replace(/\/$/, '');
}

// Server-side public API fetching
export async function safe(path, fallback) {
  try {
    if (
      typeof path !== 'string' ||
      !path.startsWith('/api/')
    ) {
      return fallback;
    }

    const response = await fetch(
      `${getBackendUrl()}${path}`,
      {
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!response.ok) {
      console.error(
        'Public API request failed:',
        path.split('?')[0],
        response.status
      );

      return fallback;
    }

    return await response.json();

  } catch (error) {
    console.error(
      'Public API connection failed:',
      error?.message || error
    );

    return fallback;
  }
}
