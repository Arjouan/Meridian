import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/LoginForm';
import { Mark } from '@/components/SiteNav';
import { currentUser } from '@/lib/read';
import { safePath } from '@/lib/roles';

export const metadata = { title: 'Sign in | Meridian' };

export default async function LoginPage({ searchParams }: { searchParams: { next?: string } }) {
  const next = safePath(searchParams.next);
  if (await currentUser()) redirect(next);
  return (
    <main className="sheet">
      <header className="bar">
        <Mark />
      </header>
      <h1>Sign in</h1>
      <LoginForm next={next} />
    </main>
  );
}
