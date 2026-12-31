const PRIVATE_PREFIXES = [
  '/auth',
  '/account',
  '/orders',
  '/owner',
  '/staff',
  '/connect',
  '/onboarding',
  '/settings',
  '/api',
];

export function isPrivatePwaPath(pathname: string): boolean {
  return PRIVATE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
