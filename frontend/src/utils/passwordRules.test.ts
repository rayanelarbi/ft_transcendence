import { describe, expect, it } from 'vitest'
import { PASSWORD_MIN_LENGTH, validateNewPassword } from './passwordRules'

describe('validateNewPassword', () => {
  it('requires both fields', () => {
    expect(validateNewPassword('', '')).toEqual({
      password: 'validation.required',
      confirmPassword: 'validation.required',
    })
  })

  it('rejects a password under the minimum length', () => {
    const short = 'a'.repeat(PASSWORD_MIN_LENGTH - 1)
    expect(validateNewPassword(short, short)).toEqual({ password: 'validation.password' })
  })

  it('counts an emoji as one character, like the backend', () => {
    // 7 characters but 8 UTF-16 code units
    const password = 'abcdef🍐'
    expect(password.length).toBe(PASSWORD_MIN_LENGTH)
    expect(validateNewPassword(password, password).password).toBe('validation.password')
  })

  it('rejects a confirmation that does not match', () => {
    expect(validateNewPassword('longenough', 'longenougH')).toEqual({
      confirmPassword: 'validation.passwordMatch',
    })
  })

  it('accepts a valid password', () => {
    expect(validateNewPassword('longenough', 'longenough')).toEqual({})
  })
})
