import { Typography } from 'antd';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from './lib/api-client';
import { authKeys } from './features/auth/queries';
import { LoginPage } from './features/auth/LoginPage';

/**
 * Temporary app shell: shows the login page until signed in.
 * Replace with the real layout + routing once screens exist.
 */
function App() {
  const [loggedInEmail, setLoggedInEmail] = useState<string | null>(null);

  // Confirm the session on load: if the cookie is valid we skip the login page.
  const me = useQuery({
    queryKey: authKeys.me(),
    queryFn: () => api.get<{ user: { email: string } | null }>('/auth/me'),
    retry: false,
    enabled: !loggedInEmail,
  });

  if (loggedInEmail || me.data?.user) {
    return (
      <div style={{ maxWidth: 480, margin: '48px auto' }}>
        <Typography.Title level={4}>Signed in</Typography.Title>
        <Typography.Paragraph>
          Welcome, {loggedInEmail ?? me.data?.user?.email}. The app layout comes next.
        </Typography.Paragraph>
      </div>
    );
  }

  return <LoginPage onLoggedIn={(user) => setLoggedInEmail(user.email)} />;
}

export default App;
