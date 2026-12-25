'use client';

import { useState } from 'react';
import { send } from '@/lib/api';
import { EntryForm } from './EntryForm';
import { PasswordField } from './PasswordField';

export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const signIn = async () => {
    const { error } = await send('POST', 'auth/login', { email, password });
    if (error) return error.replace('Not saved. ', '');
    // A full load, so nothing is left of what someone else opened on this device.
    location.assign(next);
    return new Promise<undefined>(() => {});
  };

  return (
    <div className="entry">
      <EntryForm label="Sign in" submit="Sign in" onSave={signIn}>
        <div>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            value={email}
            required
            autoComplete="username"
            spellCheck={false}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <PasswordField id="password" name="Password" value={password} onChange={setPassword} />
      </EntryForm>
      <p className="hint">Forgot your password, or no account yet? Ask an administrator.</p>
    </div>
  );
}
