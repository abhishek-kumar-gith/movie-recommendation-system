import assert from 'node:assert/strict';
import test from 'node:test';
import { getPostAuthPath, getProtectedRedirect } from '../src/utils/authState.js';

test('protects account routes while allowing guests to browse public pages', () => {
  assert.equal(getProtectedRedirect({ loading: true, user: null }), 'loading');
  assert.equal(getProtectedRedirect({ loading: false, user: null }), '/login');
  assert.equal(
    getProtectedRedirect({
      loading: false,
      user: { onboardingCompleted: false },
    }),
    '/onboarding',
  );
  assert.equal(
    getProtectedRedirect({
      loading: false,
      user: { onboardingCompleted: false },
      allowIncompleteOnboarding: true,
    }),
    null,
  );
  assert.equal(
    getProtectedRedirect({
      loading: false,
      user: { onboardingCompleted: true },
    }),
    null,
  );
});

test('sends registered users to onboarding and returning users to their requested page', () => {
  assert.equal(getPostAuthPath({ onboardingCompleted: false }, '/watchlist'), '/onboarding');
  assert.equal(getPostAuthPath({ onboardingCompleted: true }, '/watchlist'), '/watchlist');
  assert.equal(getPostAuthPath({ onboardingCompleted: true }, undefined), '/');
});
