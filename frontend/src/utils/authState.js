export function getProtectedRedirect({
  loading,
  user,
  allowIncompleteOnboarding = false,
}) {
  if (loading) {
    return 'loading';
  }
  if (!user) {
    return '/login';
  }
  if (!allowIncompleteOnboarding && !user.onboardingCompleted) {
    return '/onboarding';
  }
  return null;
}

export function getPostAuthPath(user, requestedPath) {
  if (!user?.onboardingCompleted) {
    return '/onboarding';
  }
  return requestedPath || '/';
}
