import { describe, expect, it } from 'vitest'
import { generate } from 'otplib'
import { generateEmailCode, generateTotpSecret, matchTotpCode, totpUri } from '../src/service/totp.ts'

const SECRET = generateTotpSecret()
const codeAt = (seconds: number) => generate({ secret: SECRET, epoch: seconds })
const now = Math.floor(Date.now() / 1000)

describe('matchTotpCode', () => {
  it('returns the 30-second step of a current code', async () => {
    expect(await matchTotpCode(SECRET, await codeAt(now))).toBe(Math.floor(now / 30))
  })

  it('accepts the codes just before and after, for clocks a little off', async () => {
    expect(await matchTotpCode(SECRET, await codeAt(now - 30))).not.toBeNull()
    expect(await matchTotpCode(SECRET, await codeAt(now + 30))).not.toBeNull()
  })

  it('refuses older codes, wrong codes and anything but 6 digits', async () => {
    expect(await matchTotpCode(SECRET, await codeAt(now - 90))).toBeNull()
    expect(await matchTotpCode(SECRET, '12345')).toBeNull()
    expect(await matchTotpCode(SECRET, '12345a')).toBeNull()
  })

  it('refuses a code whose step was already used', async () => {
    const code = await codeAt(now)
    const step = await matchTotpCode(SECRET, code)
    expect(step).not.toBeNull()
    expect(await matchTotpCode(SECRET, code, step)).toBeNull()
  })
})

describe('other codes', () => {
  it('makes base32 secrets of 160 bits', () => {
    expect(generateTotpSecret()).toMatch(/^[A-Z2-7]{32}$/)
  })

  it('makes 6-digit email codes', () => {
    for (let i = 0; i < 50; i++)
      expect(generateEmailCode()).toMatch(/^\d{6}$/)
  })

  it('builds the otpauth link of the QR code', () => {
    const uri = new URL(totpUri(SECRET, 'ada@peerly.test'))
    expect(uri.protocol).toBe('otpauth:')
    expect(uri.host).toBe('totp')
    expect(decodeURIComponent(uri.pathname)).toBe('/Peerly:ada@peerly.test')
    expect(uri.searchParams.get('secret')).toBe(SECRET)
    expect(uri.searchParams.get('issuer')).toBe('Peerly')
  })
})
