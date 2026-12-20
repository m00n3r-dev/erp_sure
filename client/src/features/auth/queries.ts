import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api-client';

/**
 * Auth feature: queries and mutations.
 * Keys: ['auth', ...] — see lib/query-client.ts for the project convention.
 */

export const authKeys = {
  all: ['auth'] as const,
  me: () => [...authKeys.all, 'me'] as const,
};

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      api.post<{ user: AuthUser }>('/auth/login', input),
    // After a successful login the whole session state may change.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.all });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<void>('/auth/logout'),
    // Session is gone: drop every cached query.
    onSuccess: () => {
      void queryClient.clear();
    },
  });
}

