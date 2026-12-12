import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';

export const metadata = {
  title: 'Admin – Aayash E-Mart',
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }) {
  const raw = cookies().get('ayashmart_admin_sid')?.value;

  if (!raw || !/^[0-9a-f]{64}$/.test(raw)) {
    redirect('/login');
  }

  const backend = (
    process.env.AYASHMART_BACKEND_INTERNAL_URL || 'http://127.0.0.1:4000'
  ).replace(/\/$/, '');

  let session;

  try {
    // One authoritative session check for this server-rendered admin layout.
    // No shared caching: each request uses the incoming session cookie.
    const response = await fetch(`${backend}/api/admin/auth/me`, {
      headers: { Cookie: `ayashmart_admin_sid=${raw}` },
      cache: 'no-store',
    });

    if (!response.ok) {
      redirect('/login');
    }

    const payload = await response.json();
    session = payload?.user;

    if (!session?.id || !Array.isArray(session.permissions)) {
      redirect('/login');
    }
  } catch (error) {
    // Next.js redirects throw internally; never absorb those exceptions.
    if (error?.digest?.startsWith('NEXT_REDIRECT')) {
      throw error;
    }

    console.error('Admin session verification failed:', error?.message || error);
    redirect('/login');
  }

  // Client shell must not race with this check by repeating /auth/me after mount.
  return <AdminShell initialSession={session}>{children}</AdminShell>;
}
