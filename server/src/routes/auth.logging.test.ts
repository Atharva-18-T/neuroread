import { describe, expect, it } from 'vitest';
import { passwordResetLogLine } from './auth.js';

/**
 * A password reset token is a credential — it takes over the account for an
 * hour. These tests exist so it cannot drift back into a production log, which
 * is what an earlier version of this code did by gating on `!== 'test'` and
 * therefore logging in production too.
 */

const ORIGIN = 'https://neuroread.example';
const USER_ID = 'user_abc123';
const TOKEN = 'super-secret-reset-token-value';

describe('passwordResetLogLine', () => {
  it('prints the whole link in development, where there is nowhere else for it to go', () => {
    const line = passwordResetLogLine('development', ORIGIN, USER_ID, TOKEN);

    expect(line).toContain(TOKEN);
    expect(line).toContain(`${ORIGIN}/reset-password`);
  });

  it('never writes the token in production', () => {
    const line = passwordResetLogLine('production', ORIGIN, USER_ID, TOKEN);

    expect(line).not.toBeNull();
    expect(line).not.toContain(TOKEN);
  });

  it('still records that a reset happened in production, for support and abuse', () => {
    const line = passwordResetLogLine('production', ORIGIN, USER_ID, TOKEN);

    expect(line).toContain(USER_ID);
    expect(line).toContain('password reset');
  });

  it('stays silent in tests', () => {
    expect(passwordResetLogLine('test', ORIGIN, USER_ID, TOKEN)).toBeNull();
  });

  it('leaks nothing in any environment other than development', () => {
    // The guard is an allow-list of one, so a new environment name added later
    // cannot accidentally inherit the permissive branch.
    for (const env of ['production', 'test'] as const) {
      expect(passwordResetLogLine(env, ORIGIN, USER_ID, TOKEN) ?? '').not.toContain(TOKEN);
    }
  });
});
