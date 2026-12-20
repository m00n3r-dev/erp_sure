import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api-client';

/**
 * The single QueryClient for the app.
 *
 * Conventions used everywhere in this project:
 * - Queries: `useQuery({ queryKey: ['resource', params], queryFn })` —
 *   keys start with the resource name ('auth', 'users', 'tenants', ...).
 * - Mutations: `useMutation({ mutationFn, onSuccess })`; invalidate the
 *   affected resource keys with `queryClient.invalidateQueries({ queryKey: [...] })`.
 * - Errors surface via the hook's `error` (an ApiError); show them with
 *   antd's `message.error` or `Alert`, never alert().
 * - A 401 means the session is gone: redirect to login (handled centrally
 *   in QueryClientCacheProvider once auth screens exist).
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // data is fresh for 30s: no refetch storms
      retry: (failureCount, error) => {
        // Never retry auth failures or client errors; retry server errors twice.
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
        return failureCount < 2;
      },
      refetchOnWindowFocus: true,
    },
    mutations: {
      retry: false,
    },
  },
});
