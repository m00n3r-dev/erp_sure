import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import type { FormProps } from 'antd';
import { ApiError } from '../../lib/api-client';
import { useLogin } from './queries';

interface LoginForm {
  email: string;
  password: string;
}

export function LoginPage({ onLoggedIn }: { onLoggedIn?: (user: { email: string }) => void }) {
  const login = useLogin();

  const onFinish: FormProps<LoginForm>['onFinish'] = (values) => {
    login.mutate(values, {
      onSuccess: (data) => onLoggedIn?.(data.user),
    });
  };

  const isInvalidCredentials = login.error instanceof ApiError && login.error.status === 401;

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <Card style={{ width: 360 }}>
        <Typography.Title level={4} style={{ marginTop: 0, textAlign: 'center' }}>
          Sign in
        </Typography.Title>
        <Typography.Paragraph type="secondary" style={{ textAlign: 'center' }}>
          Use your company account
        </Typography.Paragraph>

        {login.isError && !isInvalidCredentials && (
          <Alert type="error" showIcon style={{ marginBottom: 16 }} message={login.error.message} />
        )}

        <Form<LoginForm>
          layout="vertical"
          onFinish={onFinish}
          requiredMark={false}
          autoComplete="on"
        >
          <Form.Item
            name="email"
            label="Email"
            rules={[
              { required: true, message: 'Please enter your email' },
              { type: 'email', message: 'Not a valid email address' },
            ]}
          >
            <Input placeholder="you@company.com" autoComplete="email" autoFocus />
          </Form.Item>

          <Form.Item
            name="password"
            label="Password"
            rules={[{ required: true, message: 'Please enter your password' }]}
          >
            <Input.Password placeholder="Password" autoComplete="current-password" />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0 }}>
            <Button type="primary" htmlType="submit" block loading={login.isPending}>
              Sign in
            </Button>
          </Form.Item>
        </Form>

        {/* Wrong credentials: shown after submit, attached to the form area.
            Deliberately vague, matching the API's response. */}
        <div aria-live="polite">
          {isInvalidCredentials && (
            <Typography.Text type="danger" style={{ display: 'block', marginTop: 12, textAlign: 'center' }}>
              Invalid email or password.
            </Typography.Text>
          )}
        </div>
      </Card>
    </div>
  );
}
