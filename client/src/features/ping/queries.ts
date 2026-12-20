import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api-client';

/**
 * REFERENCE EXAMPLE of the project's query convention.
 *
 * One file per feature holds its query keys and hooks:
 * - keys: ['resource', ...params] — export a factory so keys stay consistent
 * - hook wraps useQuery and returns it as-is
 * Components consume the hook; they never call api.get directly.
 */

const authKeys = {
  all: ['auth'] as const,
  me: () => [...authKeys.all, 'me'] as const,
};

export function useMe() {
  return useQuery({
    queryKey: authKeys.me(),
    queryFn: () => api.get<{ user: { id: string; email: string; name: string } | null }>('/auth/me'),
    // Not logged in is an expected state, not a crash: don't retry.
    retry: false,
  });
}

export { authKeys };
