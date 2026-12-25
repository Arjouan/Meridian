'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { send } from '@/lib/api';
import { EntryForm, useFocusBack } from './EntryForm';
import { PasswordField } from './PasswordField';

export function ChangePassword({ email, isForced }: { email: string; isForced: boolean }) {
  const router = useRouter();
  const [isOpen, setOpen] = useState(isForced);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [saved, setSaved] = useState('');
  const opener = useRef<HTMLButtonElement>(null);
  useFocusBack(isOpen, opener);

  const close = () => {
    setCurrent('');
    setNext('');
    setOpen(false);
  };
  const save = async () => {
    const { error } = await send('POST', 'auth/password', {
      currentPassword: current,
      newPassword: next,
    });
    if (error) return error;
    if (isForced) {
      location.assign('/');
      return new Promise<undefined>(() => {});
    }
    close();
    setSaved('Password changed. Your other devices are signed out.');
    router.refresh();
  };

  return (
    <div className="entry">
      {isOpen ? (
        <EntryForm
          label="Change password"
          submit="Change password"
          onSave={save}
          onCancel={isForced ? undefined : close}
        >
          {/* Tells password managers which account the new password is for. */}
          <input type="email" name="email" value={email} autoComplete="username" readOnly hidden />
          <PasswordField
            id="current-password"
            name={isForced ? 'Temporary password' : 'Current password'}
            value={current}
            onChange={setCurrent}
          />
          <PasswordField
            id="new-password"
            name="New password"
            value={next}
            onChange={setNext}
            isNew
            hint="At least 12 characters. A few unrelated words work well."
          />
        </EntryForm>
      ) : (
        <button
          type="button"
          ref={opener}
          onClick={() => {
            setSaved('');
            setOpen(true);
          }}
        >
          Change password
        </button>
      )}
      <p className="saved" role="status">
        {saved}
      </p>
    </div>
  );
}

export function SignOut() {
  const [error, setError] = useState('');
  const signOut = async () => {
    const { error: problem } = await send('POST', 'auth/logout');
    if (problem) setError(problem.replace('Not saved', 'Still signed in'));
    else location.assign('/login');
  };
  return (
    <div className="entry">
      <button type="button" className="primary" onClick={signOut}>
        Sign out
      </button>
      <p className="missing" role="alert">
        {error}
      </p>
    </div>
  );
}
