
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';

export const metadata = {
  title: 'Admin – Aayash E-Mart',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({ children }) {
  const cookieStore = await cookies();

  const raw = cookieStore.get(
    'ayashmart_admin_sid'
  )?.value;

  // Validate session cookie format
  if (!raw || !/^[0-9a-f]{64}$/.test(raw)) {
    redirect('/login');
  }

  let session;

  try {
    const verifySession =
      globalThis[Symbol.for('aayash.admin.session')];

    if (typeof verifySession === 'function') {
      // Single-process production hosting:
      // Verify directly without internal HTTP requests.
      session = await verifySession(raw);

    } else {
      // Separate frontend/backend development mode.
      const backend = (
        process.env.AYASHMART_BACKEND_INTERNAL_URL ||
        'http://127.0.0.1:4000'
      ).replace(/\/$/, '');

      const response = await fetch(
        `${backend}/api/admin/auth/me`,
        {
          headers: {
            Cookie: `ayashmart_admin_sid=${raw}`,
          },
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.timeout(10000),
        }
      );

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        session = null;

      } else if (!response.ok) {
        throw new Error(
          `Session API returned ${response.status}`
        );

      } else {
        const payload = await response.json();
        session = payload?.user;
      }
    }

  } catch (error) {
    console.error(
      'Admin session verification failed:',
      error?.message || error
    );

    // Do not redirect repeatedly when the
    // authentication service is unavailable.
    throw new Error(
      'Admin session verification unavailable.'
    );
  }

  // Reject invalid or expired sessions.
  if (
    !session?.id ||
    !Array.isArray(session.permissions)
  ) {
    redirect('/login');
  }

  return (
    <AdminShell initialSession={session}>
      {children}
    </AdminShell>
  );
}
