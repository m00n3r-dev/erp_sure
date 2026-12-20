import { Alert, Button, Card, Space, Spin, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from './lib/api-client';
import { authKeys } from './features/ping/queries';

/**
 * Temporary demonstration of the standard data-fetching pattern.
 * Replace with real screens (login, layout) once they exist.
 */
function App() {
  // Example: hitting a protected endpoint. 401 here means the session
  // pattern works end-to-end and the login screen is the next step.
  const me = useQuery({
    queryKey: authKeys.me(),
    queryFn: () => api.get<{ user: unknown }>('/auth/me'),
    retry: false,
  });

  return (
    <Space direction="vertical" size="large" style={{ maxWidth: 480, margin: '48px auto', display: 'flex' }}>
      <Card title="TanStack Query foundation">
        <Typography.Paragraph>
          Providers, query client and API client are wired. This card shows the standard pattern:
          a <code>useQuery</code> hook with a resource-scoped key, loading and error states.
        </Typography.Paragraph>
        {me.isPending && <Spin />}
        {me.error instanceof ApiError && me.error.status === 401 && (
          <Alert type="info" showIcon message="Not signed in" description="Login screen comes next." />
        )}
        {me.error instanceof ApiError && me.error.status !== 401 && (
          <Alert type="error" showIcon message="API unreachable" description={me.error.message} />
        )}
        {me.data && <Alert type="success" showIcon message={`Signed in as ${JSON.stringify(me.data.user)}`} />}
        <Button
          type="primary"
          style={{ marginTop: 16 }}
          onClick={() => me.refetch()}
        >
          Refetch
        </Button>
      </Card>
    </Space>
  );
}

export default App;
