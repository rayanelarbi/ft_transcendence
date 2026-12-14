import { describe, expect, it } from 'vitest'
import {
  escapeHtml,
  renderHtml,
  renderText,
  type MailContent,
} from '../src/service/mailTemplate.ts'
import type { Language } from '../src/schema/auth.ts'

const content = (language: Language, overrides: Partial<MailContent> = {}): MailContent => ({
  language,
  subject: 'Confirm your email',
  preheader: 'One click left',
  title: 'Welcome',
  paragraphs: ['Hello <b>pear</b> & co'],
  button: { label: 'Confirm', url: 'https://peerly.test/verify-email#token=a&b' },
  notes: ['This link expires in 24 hours.'],
  ...overrides,
})

describe('escapeHtml', () => {
  it('escapes the five HTML special characters', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
    )
  })
})

describe('renderText', () => {
  it('contains the title, paragraphs, link and notes', () => {
    const text = renderText(content('en'))
    expect(text).toContain('Welcome')
    expect(text).toContain('Hello <b>pear</b> & co')
    expect(text).toContain('Confirm: https://peerly.test/verify-email#token=a&b')
    expect(text).toContain('This link expires in 24 hours.')
    expect(text).toContain('Sent by Peerly')
  })

  it.each([
    ['fr', 'Envoyé par Peerly'],
    ['es', 'Enviado por Peerly'],
  ] as const)('uses the %s footer', (language, footer) => {
    expect(renderText(content(language))).toContain(footer)
  })
})

describe('renderHtml', () => {
  it('escapes user text and the link', () => {
    const html = renderHtml(content('en', { title: '<script>alert(1)</script>' }))
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('Hello &lt;b&gt;pear&lt;/b&gt; &amp; co')
    expect(html).toContain('href="https://peerly.test/verify-email#token=a&amp;b"')
  })

  it.each([
    ['en', 'Sent by Peerly', 'From peer to pe'],
    ['fr', 'Envoyé par Peerly', 'De pair à po'],
    ['es', 'Enviado por Peerly', 'De par a per'],
  ] as const)('renders the %s texts', (language, footer, slogan) => {
    const html = renderHtml(content(language))
    expect(html).toContain(`<html lang="${language}">`)
    expect(html).toContain(footer)
    expect(html).toContain(slogan)
  })
})
