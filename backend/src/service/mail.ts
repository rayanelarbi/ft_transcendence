import type { FastifyInstance } from "fastify";
import path from "node:path";
import type { Language } from "../schema/auth.ts";
import { LOGO_CID, renderHtml, renderText, type MailContent } from "./mailTemplate.ts";

// Attached to every email and shown through cid: Gmail and others do not display SVG
// or images from localhost, but they all show attached images
const LOGO_ATTACHMENT = {
    filename: 'peerly-logo.png',
    path: path.join(import.meta.dirname, '../../assets/peerly-logo.png'),
    cid: LOGO_CID,
};

async function send(app: FastifyInstance, to: string, content: MailContent) {
    await app.mailer.sendMail({
        from: app.config.MAIL_FROM,
        to,
        subject: content.subject,
        text: renderText(content),
        html: renderHtml(content),
        attachments: [LOGO_ATTACHMENT],
    });
}

// Email confirmation

const verificationTexts: Record<Language, {
    subject: string; preheader: string; title: string;
    hello: (username: string) => string; intro: string; button: string; expiry: string; ignore: string;
}> = {
    en: {
        subject: 'Confirm your Peerly email address',
        preheader: 'One click to activate your Peerly account.',
        title: 'Confirm your email',
        hello: (username) => `Hi ${username},`,
        intro: 'Thanks for joining Peerly! Confirm that this address is yours to activate your account.',
        button: 'Confirm my email',
        expiry: 'This link works once and expires in 24 hours.',
        ignore: "If you didn't create a Peerly account, you can ignore this email: no account will be activated.",
    },
    fr: {
        subject: 'Confirmez votre adresse e-mail Peerly',
        preheader: 'Un clic pour activer votre compte Peerly.',
        title: 'Confirmez votre adresse',
        hello: (username) => `Bonjour ${username},`,
        intro: 'Merci de rejoindre Peerly ! Confirmez que cette adresse vous appartient pour activer votre compte.',
        button: 'Confirmer mon adresse',
        expiry: "Ce lien ne fonctionne qu'une fois et expire dans 24 heures.",
        ignore: "Si vous n'avez pas créé de compte Peerly, ignorez cet e-mail : aucun compte ne sera activé.",
    },
    es: {
        subject: 'Confirma tu correo de Peerly',
        preheader: 'Un clic para activar tu cuenta de Peerly.',
        title: 'Confirma tu correo',
        hello: (username) => `Hola ${username}:`,
        intro: '¡Gracias por unirte a Peerly! Confirma que esta dirección es tuya para activar tu cuenta.',
        button: 'Confirmar mi correo',
        expiry: 'Este enlace funciona una sola vez y caduca en 24 horas.',
        ignore: 'Si no creaste una cuenta de Peerly, puedes ignorar este correo: no se activará ninguna cuenta.',
    },
};

export async function sendEmailVerification(app: FastifyInstance, to: string, username: string, link: string, language: Language = 'en') {
    const t = verificationTexts[language] ?? verificationTexts.en;
    await send(app, to, {
        language,
        subject: t.subject,
        preheader: t.preheader,
        title: t.title,
        paragraphs: [t.hello(username), t.intro],
        button: { label: t.button, url: link },
        notes: [t.expiry, t.ignore],
    });
}

// Password reset

const resetTexts: Record<Language, {
    subject: string; preheader: string; title: string; intro: string; button: string; expiry: string; ignore: string;
}> = {
    en: {
        subject: 'Reset your Peerly password',
        preheader: 'Choose a new password for your Peerly account.',
        title: 'Reset your password',
        intro: 'Someone asked to reset the password of your Peerly account. Use the button below to choose a new one.',
        button: 'Choose a new password',
        expiry: 'This link works once and expires in 30 minutes. Your other sessions will be signed out.',
        ignore: "If you didn't ask for this, you can ignore this email: your password stays the same.",
    },
    fr: {
        subject: 'Réinitialisez votre mot de passe Peerly',
        preheader: 'Choisissez un nouveau mot de passe pour votre compte Peerly.',
        title: 'Réinitialisez votre mot de passe',
        intro: 'Une demande de réinitialisation du mot de passe de votre compte Peerly a été faite. Utilisez le bouton ci-dessous pour en choisir un nouveau.',
        button: 'Choisir un nouveau mot de passe',
        expiry: "Ce lien ne fonctionne qu'une fois et expire dans 30 minutes. Vos autres sessions seront déconnectées.",
        ignore: "Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe reste le même.",
    },
    es: {
        subject: 'Restablece tu contraseña de Peerly',
        preheader: 'Elige una nueva contraseña para tu cuenta de Peerly.',
        title: 'Restablece tu contraseña',
        intro: 'Alguien pidió restablecer la contraseña de tu cuenta de Peerly. Usa el botón de abajo para elegir una nueva.',
        button: 'Elegir una nueva contraseña',
        expiry: 'Este enlace funciona una sola vez y caduca en 30 minutos. Tus otras sesiones se cerrarán.',
        ignore: 'Si no lo pediste tú, puedes ignorar este correo: tu contraseña no cambia.',
    },
};

export async function sendPasswordResetEmail(app: FastifyInstance, to: string, link: string, language: Language = 'en') {
    const t = resetTexts[language] ?? resetTexts.en;
    await send(app, to, {
        language,
        subject: t.subject,
        preheader: t.preheader,
        title: t.title,
        paragraphs: [t.intro],
        button: { label: t.button, url: link },
        notes: [t.expiry, t.ignore],
    });
}
