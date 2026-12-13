// The password rules of every page that sets one: sign-up, reset and the 42 password page.
// The backend checks the same minimum length (PASSWORD_MIN_LENGTH in backend/src/schema/auth.ts).

export const PASSWORD_MIN_LENGTH = 8

export type PasswordErrorKey =
  'validation.required' | 'validation.password' | 'validation.passwordMatch'

export type NewPasswordErrors = {
  password?: PasswordErrorKey
  confirmPassword?: PasswordErrorKey
}

export function validateNewPassword(password: string, confirmPassword: string): NewPasswordErrors {
  const errors: NewPasswordErrors = {}
  if (!password) errors.password = 'validation.required'
  // Counted in characters like the backend: .length would count an emoji as two
  else if ([...password].length < PASSWORD_MIN_LENGTH) errors.password = 'validation.password'
  if (!confirmPassword) errors.confirmPassword = 'validation.required'
  else if (password !== confirmPassword) errors.confirmPassword = 'validation.passwordMatch'
  return errors
}
