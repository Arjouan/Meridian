import { AccountList } from '@/components/AccountList';
import { SiteNav } from '@/components/SiteNav';
import { currentUser, read } from '@/lib/read';
import type { Account } from '@/lib/roles';

export const metadata = { title: 'Accounts | Meridian' };

export default async function UsersPage() {
  const [{ item: accounts, error }, user] = await Promise.all([
    read<Account[]>('users'),
    currentUser(),
  ]);
  return (
    <main className="sheet">
      <SiteNav current="/account" />
      <h1>Accounts</h1>
      <p className="intro">Who can sign in, and what they can do.</p>
      {accounts && user ? (
        <AccountList accounts={accounts} ownId={user.id} />
      ) : (
        <p className="note-card" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
