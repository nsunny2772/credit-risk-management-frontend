import { useState } from "react";
import { Alert, Button, Card, Form, Input, Typography } from "antd";
import { useMutation } from "@tanstack/react-query";

import { getAuthClient } from "@src/services/auth.service";

export const SignIn = ({ onSignedIn }: { onSignedIn: () => void }) => {
  const [register, setRegister] = useState(false);
  const signIn = useMutation({
    mutationFn: async (values: {
      email: string;
      password: string;
      name?: string;
    }) => {
      const client = getAuthClient();
      const result = register
        ? await client.signUp.email({
            email: values.email,
            password: values.password,
            name: values.name!,
          })
        : await client.signIn.email({
            email: values.email,
            password: values.password,
          });
      if (result.error)
        throw new Error(result.error.message || "Sign-in failed");
      const session = await client.getSession();
      if (!session.data?.user)
        throw new Error("Check your email to verify the account, then sign in");
    },
    onSuccess: onSignedIn,
  });
  return (
    <Card
      title={
        register
          ? "Create your analyst account"
          : "Sign in to your organization"
      }
      style={{ maxWidth: 480, margin: "48px auto" }}
    >
      <Typography.Paragraph type="secondary">
        Credit risk assessment for financial institutions
      </Typography.Paragraph>
      {signIn.isError && (
        <Alert type="error" role="alert" message={signIn.error.message} />
      )}
      <Form layout="vertical" onFinish={(values) => signIn.mutate(values)}>
        {register && (
          <Form.Item
            label="Full name"
            name="name"
            rules={[{ required: true, max: 200 }]}
          >
            <Input autoComplete="name" />
          </Form.Item>
        )}
        <Form.Item
          label="Email"
          name="email"
          rules={[{ required: true, type: "email" }]}
        >
          <Input autoComplete="email" />
        </Form.Item>
        <Form.Item
          label="Password"
          name="password"
          rules={[{ required: true, min: 8 }]}
        >
          <Input.Password
            autoComplete={register ? "new-password" : "current-password"}
          />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={signIn.isPending}>
          {register ? "Create account" : "Sign in"}
        </Button>
      </Form>
      <Button
        type="link"
        onClick={() => {
          setRegister(!register);
          signIn.reset();
        }}
      >
        {register ? "Already have an account? Sign in" : "Create an account"}
      </Button>
    </Card>
  );
};
