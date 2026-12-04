export interface ProfileValues {
  name: string;
  targetRole: string;
  location: string;
}

export interface PasswordValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export function validateProfile(values: ProfileValues): Partial<Record<keyof ProfileValues, string>> {
  const errors: Partial<Record<keyof ProfileValues, string>> = {};
  const name = values.name.trim();
  if (name.length < 2) errors.name = 'Enter your name (at least 2 characters).';
  else if (name.length > 100) errors.name = 'Keep your name under 100 characters.';
  if (values.targetRole.trim().length > 120) errors.targetRole = 'Keep this under 120 characters.';
  if (values.location.trim().length > 120) errors.location = 'Keep this under 120 characters.';
  return errors;
}

/** Mirrors the backend rules: 8 to 72 characters, with at least one letter and one number. */
export function validatePasswordChange(values: PasswordValues): Partial<Record<keyof PasswordValues, string>> {
  const errors: Partial<Record<keyof PasswordValues, string>> = {};
  if (!values.currentPassword) errors.currentPassword = 'Enter your current password.';
  if (values.newPassword.length < 8) errors.newPassword = 'Use at least 8 characters.';
  else if (values.newPassword.length > 72) errors.newPassword = 'Use 72 characters or fewer.';
  else if (!/[A-Za-z]/.test(values.newPassword) || !/\d/.test(values.newPassword)) {
    errors.newPassword = 'Include at least one letter and one number.';
  }
  if (values.confirmPassword !== values.newPassword) errors.confirmPassword = 'The passwords do not match.';
  if (values.newPassword && values.newPassword === values.currentPassword) {
    errors.newPassword = 'Choose a password different from your current one.';
  }
  return errors;
}
