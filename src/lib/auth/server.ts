/**
 * Fail-closed legacy authentication boundary.
 * The previous branch returned the same synthetic user for EVERY request.
 * The new Release Assurance beta needs no identity, database or server actions.
 * Do not re-enable the legacy application until real authentication, ownership,
 * quotas, and transaction recovery have passed a separately staged review.
 */
export type Session = {
  user: { id: string; email?: string; name?: string };
  session: { id: string; userId: string };
};
type AuthResult = { data: Session | null; error: string | null };
const unavailable = async (): Promise<AuthResult> => ({
  data: null,
  error: 'Legacy authenticated workspace is disabled in the Release Assurance beta.',
});
export const auth = { getSession: unavailable, getUser: unavailable } as const;
