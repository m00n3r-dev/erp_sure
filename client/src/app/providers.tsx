import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { ConfigProvider, App as AntdApp } from 'antd';
import type { ReactNode } from 'react';
import { queryClient } from '../lib/query-client';

/**
 * Every app-level provider lives here, in order.
 * New global providers (router, theme, auth context) are added here too,
 * so main.tsx stays trivial.
 */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ConfigProvider>
        <AntdApp>{children}</AntdApp>
        <ReactQueryDevtools initialIsOpen={false} />
      </ConfigProvider>
    </QueryClientProvider>
  );
}
