import Link from 'next/link';
import { ChangePassword, SignOut } from '@/components/AccountForms';
import { SiteNav } from '@/components/SiteNav';
import { read } from '@/lib/read';
import { permissionsOf, ROLES, type User } from '@/lib/roles';

export const metadata = { title: 'Your account | Meridian' };

export default async function AccountPage() {
  const { item: user, error } = await read<User>('auth/me');
  if (!user) {
    return (
      <main className="sheet">
        <SiteNav current="/account" />
        <h1>Your account</h1>
        <p className="note-card" role="alert">
          {error}
        </p>
      </main>
    );
  }
  if (user.mustChangePassword) {
    return (
      <main className="sheet">
        <h1>Choose your password</h1>
        <p className="intro">
          Welcome, {user.name}. Replace the temporary password with one that only you know.
        </p>
        <ChangePassword email={user.email} isForced />
        <SignOut />
      </main>
    );
  }
  const role = ROLES[user.role];
  return (
    <main className="sheet">
      <SiteNav current="/account" />
      <h1>{user.name}</h1>
      <dl className="facts">
        <div>
          <dt>Email</dt>
          <dd>{user.email}</dd>
        </div>
        <div>
          <dt>Role</dt>
          <dd>{role.name}</dd>
        </div>
      </dl>
      {permissionsOf(user.role).manageAccounts && (
        <p className="intro">
          <Link className="text-link" href="/users">
            Manage accounts
          </Link>
        </p>
      )}
      <ChangePassword email={user.email} isForced={false} />
      <SignOut />
      <p className="intro">
        <a className="text-link" href="/api/docs">
          API docs
        </a>
      </p>
    </main>
  );
}
