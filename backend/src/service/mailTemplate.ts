// HTML layout shared by every email, styled like the Peerly auth pages.
// Email clients ignore most CSS: the layout uses tables and inline styles only,
// and Titan One / DM Sans fall back to system fonts where web fonts are not loaded.

import type { Language } from "../schema/auth.ts";

// Content ID of the logo attached to every email (see LOGO_ATTACHMENT in mail.ts)
export const LOGO_CID = 'peerly-logo';

const colors = {
    page: '#090C0A',        // --color-base-100
    card: '#0D120F',        // --color-base-200
    hairline: '#1F2621',    // --peerly-hairline on the card
    brand: '#123A26',       // --peerly-brand-surface (right pane of the auth pages)
    brandInk: '#F5F6E8',    // --peerly-brand-ink
    accent: '#4FD37B',      // --peerly-brand-accent
    text: '#EAF2EB',        // --color-base-content
    muted: '#9AA39C',
    faint: '#6F7871',
    button: '#3DAE63',      // --color-primary
    buttonText: '#0B1F13',  // --color-primary-content
};

const titleFont = `'Titan One', 'Arial Rounded MT Bold', 'Arial Black', Arial, sans-serif`;
const bodyFont = `'DM Sans', 'Segoe UI', Helvetica, Arial, sans-serif`;

// The same slogan as the auth pages, the accent letters in green
const slogans: Record<Language, string> = {
    en: `From peer to pe<span style="color:${colors.accent}">a</span>r<span style="color:${colors.accent}">.</span>`,
    fr: `De pair à po<span style="color:${colors.accent}">i</span>re<span style="color:${colors.accent}">.</span>`,
    es: `De par a per<span style="color:${colors.accent}">a</span><span style="color:${colors.accent}">.</span>`,
};

const commonTexts: Record<Language, { fallback: string; footer: string }> = {
    en: {
        fallback: 'Button not working? Copy this link into your browser:',
        footer: 'Sent by Peerly, the ft_transcendence project.',
    },
    fr: {
        fallback: 'Le bouton ne fonctionne pas ? Copiez ce lien dans votre navigateur :',
        footer: 'Envoyé par Peerly, le projet ft_transcendence.',
    },
    es: {
        fallback: '¿El botón no funciona? Copia este enlace en tu navegador:',
        footer: 'Enviado por Peerly, el proyecto ft_transcendence.',
    },
};

export type MailContent = {
    language: Language
    subject: string
    // Preview line shown next to the subject in most inboxes
    preheader: string
    title: string
    // Paragraphs of plain text; they are escaped here
    paragraphs: string[]
    // A one-time code shown in large type, for emails that have one instead of a link
    code?: string
    button?: { label: string; url: string }
    // Smaller lines under the button (expiry, "ignore this email if...")
    notes: string[]
};

export function escapeHtml(text: string) {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Plain-text version, for clients that do not show HTML
export function renderText(content: MailContent) {
    return [
        content.title,
        '',
        ...content.paragraphs.flatMap((p) => [p, '']),
        ...(content.code ? [content.code, ''] : []),
        ...(content.button ? [`${content.button.label}: ${content.button.url}`, ''] : []),
        ...content.notes,
        '',
        '-- ',
        commonTexts[content.language].footer,
    ].join('\n');
}

export function renderHtml(content: MailContent) {
    const { fallback, footer } = commonTexts[content.language];
    const url = content.button ? escapeHtml(content.button.url) : '';
    const year = new Date().getFullYear();

    const paragraphs = content.paragraphs
        .map((p) => `<p style="margin:0 0 16px;font-family:${bodyFont};font-size:15px;line-height:1.6;color:${colors.text};">${escapeHtml(p)}</p>`)
        .join('');
    const code = content.code
        ? `<p style="margin:28px 0;text-align:center;font-family:${bodyFont};font-size:34px;font-weight:600;letter-spacing:0.3em;color:${colors.text};">${escapeHtml(content.code)}</p>`
        : '';
    const button = content.button ? `            <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:28px auto;">
              <tr>
                <td style="background:${colors.button};border-radius:8px;">
                  <a href="${url}" style="display:inline-block;padding:15px 26px;font-family:${bodyFont};font-size:15px;font-weight:600;letter-spacing:0.01em;color:${colors.buttonText};text-decoration:none;border-radius:8px;">${escapeHtml(content.button.label)}</a>
                </td>
              </tr>
            </table>` : '';
    const fallbackLink = content.button ? `            <p style="margin:24px 0 0;padding-top:20px;border-top:1px solid ${colors.hairline};font-family:${bodyFont};font-size:12px;line-height:1.5;color:${colors.faint};">
              ${escapeHtml(fallback)}<br>
              <a href="${url}" style="color:${colors.accent};word-break:break-all;">${url}</a>
            </p>` : '';
    const notes = content.notes
        .map((n) => `<p style="margin:0 0 8px;font-family:${bodyFont};font-size:13px;line-height:1.55;color:${colors.muted};">${escapeHtml(n)}</p>`)
        .join('');

    return `<!DOCTYPE html>
<html lang="${content.language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${escapeHtml(content.subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600&family=Titan+One&display=swap" rel="stylesheet">
<style>
  body { margin: 0; padding: 0; background: ${colors.page}; }
  a { color: ${colors.accent}; }
  @media (max-width: 600px) {
    .card { padding: 28px 22px !important; }
    .title { font-size: 24px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${colors.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${colors.page};">${escapeHtml(content.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${colors.page};">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">

        <!-- Header: logo and wordmark on the brand green -->
        <tr>
          <td style="background:${colors.brand};border-radius:8px 8px 0 0;padding:20px 28px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="vertical-align:middle;padding-right:12px;">
                  <img src="cid:${LOGO_CID}" width="40" height="38" alt="" style="display:block;border:0;">
                </td>
                <td style="vertical-align:middle;font-family:${titleFont};font-size:22px;letter-spacing:0.03em;color:${colors.brandInk};">Peerly</td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Card: same surface and hairline border as the forms -->
        <tr>
          <td class="card" style="background:${colors.card};border:1px solid ${colors.hairline};border-top:0;border-radius:0 0 8px 8px;padding:40px 36px;">
            <h1 class="title" style="margin:0 0 20px;font-family:${titleFont};font-weight:400;font-size:28px;line-height:1.15;color:${colors.text};">${escapeHtml(content.title)}</h1>
            ${paragraphs}
${code}${button}
            ${notes}
${fallbackLink}
          </td>
        </tr>

        <!-- Footer: the slogan of the auth pages -->
        <tr>
          <td align="center" style="padding:28px 16px 0;">
            <p style="margin:0 0 8px;font-family:${titleFont};font-size:18px;color:${colors.text};">${slogans[content.language]}</p>
            <p style="margin:0;font-family:${bodyFont};font-size:12px;line-height:1.5;color:${colors.faint};">${escapeHtml(footer)}<br>&copy; ${year} Peerly</p>
          </td>
        </tr>

      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}
