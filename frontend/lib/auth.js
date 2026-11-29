// Auth is verified by the backend. No public credentials or localStorage sessions.
const PREFIX = '/api/admin/auth';

export async function login(username, password) {
  let res;
  try {
    res = await fetch(`${PREFIX}/login`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
      cache: 'no-store',
    });
  } catch { throw new Error('Cannot connect to the backend. Please try again.'); }
  if (!res.ok) {
    if (res.status === 401) {
      throw new Error('Incorrect username or password.');
    }

    if (res.status === 429) {
      throw new Error('Too many attempts. Try again later.');
    }

    if (res.status === 403) {
      throw new Error('Sign-in was blocked by the server. Check the site URL and origin settings.');
    }

    // An API / database failure must not be misreported as bad credentials.
    throw new Error('Sign-in is temporarily unavailable. Please check the backend.');
  }

  const data = await res.json();

  if (!data?.user?.id) {
    throw new Error('Invalid sign-in response from the server.');
  }

  return data.user;
}

export async function getSession() {
  try {
    const res = await fetch(`${PREFIX}/me`, { credentials: 'same-origin', cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()).user;
  } catch { return null; }
}

export async function logout() {
  await fetch(`${PREFIX}/logout`, { method: 'POST', credentials: 'same-origin', cache: 'no-store' });
}
