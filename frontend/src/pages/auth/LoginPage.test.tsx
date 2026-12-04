import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { LoginPage, validateLogin } from './LoginPage';

const loginMock = vi.fn();

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ login: loginMock, user: null, isLoading: false }),
}));

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <LoginPage />
    </MemoryRouter>,
  );
}

describe('validateLogin', () => {
  it('requires an email and a password', () => {
    expect(validateLogin('', '')).toEqual({
      email: 'Enter your email address.',
      password: 'Enter your password.',
    });
  });

  it('rejects malformed emails', () => {
    expect(validateLogin('not-an-email', 'secret').email).toBe('Enter a valid email address.');
  });

  it('accepts valid input', () => {
    expect(validateLogin('alex@example.com', 'secret')).toEqual({});
  });
});

describe('LoginPage', () => {
  beforeEach(() => {
    loginMock.mockReset();
  });

  it('shows validation errors and does not submit when fields are empty', async () => {
    renderLogin();
    await userEvent.click(screen.getByRole('button', { name: /sign in to jobpilot/i }));

    expect(await screen.findByText('Enter your email address.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('submits trimmed credentials when the form is valid', async () => {
    loginMock.mockResolvedValue(undefined);
    renderLogin();

    await userEvent.type(screen.getByLabelText(/work or personal email/i), '  alex@example.com ');
    await userEvent.type(screen.getByLabelText(/password/i), 'StrongPass123');
    await userEvent.click(screen.getByRole('button', { name: /sign in to jobpilot/i }));

    await waitFor(() => expect(loginMock).toHaveBeenCalledWith('alex@example.com', 'StrongPass123'));
  });

  it('shows the server error message when sign in fails', async () => {
    loginMock.mockRejectedValue(new Error('Email or password is incorrect.'));
    renderLogin();

    await userEvent.type(screen.getByLabelText(/work or personal email/i), 'alex@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'WrongPass999');
    await userEvent.click(screen.getByRole('button', { name: /sign in to jobpilot/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
  });
});
