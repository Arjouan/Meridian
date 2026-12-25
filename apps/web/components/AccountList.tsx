'use client';

import type { Role } from '@app/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { send } from '@/lib/api';
import { changed } from '@/lib/container-rules';
import { moment } from '@/lib/format';
import { ROLES, type Account } from '@/lib/roles';
import { EntryForm } from './EntryForm';
import { TextField } from './RecordForms';
import { Register } from './Register';

type Draft = { name: string; email: string; role: Role };
type Open =
  | { form: 'add'; draft: Draft }
  | { form: 'edit'; account: Account; draft: Draft }
  | { form: 'reset' | 'switch'; account: Account };
type Issued = { name: string; email: string; password: string };

const NEW: Draft = { name: '', email: '', role: 'VIEWER' };
const body = ({ name, email, role }: Draft) => ({
  name: name.trim(),
  email: email.trim().toLowerCase(),
  role,
});

function Fields({
  draft,
  onChange,
  isOwn,
}: {
  draft: Draft;
  onChange: (draft: Draft) => void;
  isOwn?: boolean;
}) {
  return (
    <>
      <TextField
        id="account-name"
        name="Full name"
        value={draft.name}
        problem={draft.name.trim() ? '' : 'Enter a name.'}
        onChange={(name) => onChange({ ...draft, name })}
      />
      <div>
        <label htmlFor="account-email">Email</label>
        <input
          id="account-email"
          type="email"
          value={draft.email}
          required
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => onChange({ ...draft, email: e.target.value })}
        />
      </div>
      {isOwn ? (
        <p className="hint">Only another administrator can change your role.</p>
      ) : (
        <fieldset>
          <legend>Role</legend>
          <div className="choices roles">
            {(Object.keys(ROLES) as Role[]).map((role) => (
              <label key={role}>
                <input
                  type="radio"
                  name="role"
                  checked={draft.role === role}
                  onChange={() => onChange({ ...draft, role })}
                />
                <span>
                  <b>{ROLES[role].name}</b> {ROLES[role].can}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}

export function AccountList({ accounts, ownId }: { accounts: Account[]; ownId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState<Open | null>(null);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [saved, setSaved] = useState('');
  const top = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  // The forms open above the list, which may be off the screen on a phone.
  useEffect(() => {
    if (open || issued) top.current?.scrollIntoView({ block: 'nearest' });
  }, [open, issued]);

  const start = (next: Open) => {
    opener.current = document.activeElement as HTMLElement;
    setSaved('');
    setIssued(null);
    setOpen(next);
  };
  const close = () => {
    setOpen(null);
    requestAnimationFrame(() => opener.current?.focus());
  };
  const done = (message: string) => {
    setSaved(message);
    close();
    router.refresh();
  };
  const issue = async (path: string, data?: object) => {
    const { item, error } = await send<{ user: Account; temporaryPassword: string }>(
      'POST',
      path,
      data,
    );
    if (error || !item) return error;
    setIssued({ name: item.user.name, email: item.user.email, password: item.temporaryPassword });
    setOpen(null);
    router.refresh();
  };
  const update = async (account: Account, changes: object, message: string) => {
    if (Object.keys(changes).length === 0) {
      done('Nothing to change.');
      return;
    }
    const { error } = await send('PATCH', `users/${account.id}`, changes);
    if (error) return error;
    done(message);
  };

  return (
    <>
      <div className="entry" ref={top}>
        {open?.form === 'add' && (
          <EntryForm
            label="Add an account"
            submit="Add account"
            onSave={() => issue('users', body(open.draft))}
            onCancel={close}
          >
            <Fields draft={open.draft} onChange={(draft) => setOpen({ ...open, draft })} />
          </EntryForm>
        )}
        {open?.form === 'edit' && (
          <EntryForm
            key={open.account.id}
            label={`Edit ${open.account.name}`}
            submit="Save account"
            onSave={() =>
              update(
                open.account,
                changed(body(open.account), body(open.draft)),
                `Saved ${open.draft.name}.`,
              )
            }
            onCancel={close}
          >
            <Fields
              draft={open.draft}
              onChange={(draft) => setOpen({ ...open, draft })}
              isOwn={open.account.id === ownId}
            />
            {open.account.id !== ownId && (
              <div className="buttons">
                <button
                  type="button"
                  onClick={() => setOpen({ form: 'reset', account: open.account })}
                >
                  Reset password
                </button>
                <button
                  type="button"
                  onClick={() => setOpen({ form: 'switch', account: open.account })}
                >
                  {open.account.isActive ? 'Switch off' : 'Switch on'}
                </button>
              </div>
            )}
          </EntryForm>
        )}
        {open?.form === 'reset' && (
          <EntryForm
            label={`Reset the password of ${open.account.name}`}
            submit="Reset password"
            danger
            onSave={() => issue(`users/${open.account.id}/reset-password`)}
            onCancel={close}
          >
            <p>
              <b>Reset the password of {open.account.name}?</b> They are signed out everywhere, and
              need the temporary password you get next.
            </p>
          </EntryForm>
        )}
        {open?.form === 'switch' && (
          <EntryForm
            label={`${open.account.isActive ? 'Switch off' : 'Switch on'} ${open.account.name}`}
            submit={open.account.isActive ? 'Switch off' : 'Switch on'}
            danger
            onSave={() =>
              update(
                open.account,
                { isActive: !open.account.isActive },
                `${open.account.name} ${open.account.isActive ? 'can no longer sign in' : 'can sign in again'}.`,
              )
            }
            onCancel={close}
          >
            <p>
              {open.account.isActive ? (
                <>
                  <b>Switch off {open.account.name}?</b> They are signed out at once and cannot sign
                  in. You can switch the account on again later.
                </>
              ) : (
                <>
                  <b>Switch on {open.account.name}?</b> They can sign in again with the password
                  they had.
                </>
              )}
            </p>
          </EntryForm>
        )}
        {issued && <TemporaryPassword {...issued} onClose={() => setIssued(null)} />}
        {!open && !issued && (
          <button
            type="button"
            className="primary"
            onClick={() => start({ form: 'add', draft: NEW })}
          >
            Add account
          </button>
        )}
        <p className="saved" role="status">
          {saved}
        </p>
      </div>
      <Register
        name="Accounts"
        rows={accounts}
        columns={[
          { name: 'Name', value: (a) => a.name + (a.id === ownId ? ' (you)' : '') },
          { name: 'Email', value: (a) => a.email },
          { name: 'Role', value: (a) => ROLES[a.role].name },
          { name: 'Access', value: (a) => (a.isActive ? 'On' : <b className="missing">Off</b>) },
          {
            name: 'Last sign-in (UTC)',
            value: (a) => (a.lastSignInAt ? moment(a.lastSignInAt) : 'Never'),
            code: true,
          },
          {
            name: 'Change',
            value: (account) => (
              <button
                type="button"
                className="row-button"
                aria-label={`Edit ${account.name}`}
                onClick={() =>
                  start({
                    form: 'edit',
                    account,
                    draft: { name: account.name, email: account.email, role: account.role },
                  })
                }
              >
                Edit
              </button>
            ),
          },
        ]}
      />
    </>
  );
}

function TemporaryPassword({ name, email, password, onClose }: Issued & { onClose: () => void }) {
  const [copied, setCopied] = useState('');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied('Copied.');
    } catch {
      setCopied('Could not copy: select the password and copy it yourself.');
    }
  };
  return (
    <div className="note-card" role="alert">
      <p>
        <b>Temporary password for {name}</b>
      </p>
      <p className="secret">{password}</p>
      <p>
        It is shown only once. Give it to them in person or by phone. They sign in with {email},
        then choose their own.
      </p>
      <div className="buttons">
        <button type="button" className="primary" autoFocus onClick={copy}>
          Copy password
        </button>
        <button type="button" onClick={onClose}>
          Done
        </button>
      </div>
      <p className="saved" role="status">
        {copied}
      </p>
    </div>
  );
}
