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

// Password changed from the settings page

const passwordChangedTexts: Record<Language, {
    subject: string; preheader: string; title: string; intro: string; sessions: string; button: string; ignore: string;
}> = {
    en: {
        subject: 'Your Peerly password was changed',
        preheader: 'The password of your Peerly account was just changed.',
        title: 'Password changed',
        intro: 'The password of your Peerly account was just changed from the settings page.',
        sessions: 'Your other devices were signed out.',
        button: 'Reset my password',
        ignore: "If this was you, there is nothing else to do. If it wasn't, reset your password right away.",
    },
    fr: {
        subject: 'Votre mot de passe Peerly a été modifié',
        preheader: 'Le mot de passe de votre compte Peerly vient d’être modifié.',
        title: 'Mot de passe modifié',
        intro: 'Le mot de passe de votre compte Peerly vient d’être modifié depuis la page des paramètres.',
        sessions: 'Vos autres appareils ont été déconnectés.',
        button: 'Réinitialiser mon mot de passe',
        ignore: "Si c'était vous, vous n'avez rien d'autre à faire. Sinon, réinitialisez votre mot de passe tout de suite.",
    },
    es: {
        subject: 'Se ha cambiado tu contraseña de Peerly',
        preheader: 'Se acaba de cambiar la contraseña de tu cuenta de Peerly.',
        title: 'Contraseña cambiada',
        intro: 'Se acaba de cambiar la contraseña de tu cuenta de Peerly desde la página de ajustes.',
        sessions: 'Se ha cerrado la sesión en tus otros dispositivos.',
        button: 'Restablecer mi contraseña',
        ignore: 'Si fuiste tú, no tienes que hacer nada más. Si no, restablece tu contraseña ahora mismo.',
    },
};

// The button leads to the forgot-password page, in case someone else changed it
export async function sendPasswordChangedEmail(app: FastifyInstance, to: string, link: string, language: Language = 'en') {
    const t = passwordChangedTexts[language] ?? passwordChangedTexts.en;
    await send(app, to, {
        language,
        subject: t.subject,
        preheader: t.preheader,
        title: t.title,
        paragraphs: [t.intro, t.sessions],
        button: { label: t.button, url: link },
        notes: [t.ignore],
    });
}

// Email change: confirmation link to the new address

const emailChangeTexts: Record<Language, {
    subject: string; preheader: string; title: string;
    hello: (username: string) => string; intro: string; button: string; expiry: string; ignore: string;
}> = {
    en: {
        subject: 'Confirm your new Peerly email address',
        preheader: 'One click to use this address for your Peerly account.',
        title: 'Confirm your new email',
        hello: (username) => `Hi ${username},`,
        intro: 'You asked to use this address for your Peerly account. Confirm that it is yours to finish the change.',
        button: 'Confirm my new email',
        expiry: 'This link works once and expires in 24 hours. Until then, your account keeps its current address.',
        ignore: "If you didn't ask for this, you can ignore this email: nothing will change.",
    },
    fr: {
        subject: 'Confirmez votre nouvelle adresse e-mail Peerly',
        preheader: 'Un clic pour utiliser cette adresse avec votre compte Peerly.',
        title: 'Confirmez votre nouvelle adresse',
        hello: (username) => `Bonjour ${username},`,
        intro: 'Vous avez demandé à utiliser cette adresse pour votre compte Peerly. Confirmez qu’elle vous appartient pour terminer le changement.',
        button: 'Confirmer ma nouvelle adresse',
        expiry: "Ce lien ne fonctionne qu'une fois et expire dans 24 heures. D'ici là, votre compte garde son adresse actuelle.",
        ignore: "Si vous n'avez rien demandé, ignorez cet e-mail : rien ne changera.",
    },
    es: {
        subject: 'Confirma tu nuevo correo de Peerly',
        preheader: 'Un clic para usar esta dirección en tu cuenta de Peerly.',
        title: 'Confirma tu nuevo correo',
        hello: (username) => `Hola ${username}:`,
        intro: 'Pediste usar esta dirección en tu cuenta de Peerly. Confirma que es tuya para terminar el cambio.',
        button: 'Confirmar mi nuevo correo',
        expiry: 'Este enlace funciona una sola vez y caduca en 24 horas. Hasta entonces, tu cuenta mantiene su dirección actual.',
        ignore: 'Si no lo pediste tú, puedes ignorar este correo: no cambiará nada.',
    },
};

export async function sendEmailChangeConfirmation(app: FastifyInstance, to: string, username: string, link: string, language: Language = 'en') {
    const t = emailChangeTexts[language] ?? emailChangeTexts.en;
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

// Email change: alert to the previous address once the change is done

const emailChangedTexts: Record<Language, {
    subject: string; preheader: string; title: string; intro: (newEmail: string) => string; button: string; ignore: string;
}> = {
    en: {
        subject: 'Your Peerly email address was changed',
        preheader: 'Your Peerly account uses a new email address.',
        title: 'Email address changed',
        intro: (newEmail) => `Your Peerly account now uses ${newEmail}. This address will no longer receive its emails.`,
        button: 'Open Peerly',
        ignore: "If this was you, there is nothing else to do. If it wasn't, contact the Peerly team: whoever made the change knew your password.",
    },
    fr: {
        subject: 'Votre adresse e-mail Peerly a été modifiée',
        preheader: 'Votre compte Peerly utilise une nouvelle adresse e-mail.',
        title: 'Adresse e-mail modifiée',
        intro: (newEmail) => `Votre compte Peerly utilise désormais ${newEmail}. Cette adresse ne recevra plus ses e-mails.`,
        button: 'Ouvrir Peerly',
        ignore: "Si c'était vous, vous n'avez rien d'autre à faire. Sinon, contactez l'équipe Peerly : l'auteur du changement connaissait votre mot de passe.",
    },
    es: {
        subject: 'Se ha cambiado tu correo de Peerly',
        preheader: 'Tu cuenta de Peerly usa un nuevo correo.',
        title: 'Correo cambiado',
        intro: (newEmail) => `Tu cuenta de Peerly ahora usa ${newEmail}. Esta dirección ya no recibirá sus correos.`,
        button: 'Abrir Peerly',
        ignore: 'Si fuiste tú, no tienes que hacer nada más. Si no, contacta con el equipo de Peerly: quien hizo el cambio conocía tu contraseña.',
    },
};

export async function sendEmailChangedAlert(app: FastifyInstance, to: string, newEmail: string, link: string, language: Language = 'en') {
    const t = emailChangedTexts[language] ?? emailChangedTexts.en;
    await send(app, to, {
        language,
        subject: t.subject,
        preheader: t.preheader,
        title: t.title,
        paragraphs: [t.intro(newEmail)],
        button: { label: t.button, url: link },
        notes: [t.ignore],
    });
}

// Account deleted

const accountDeletedTexts: Record<Language, {
    subject: string; preheader: string; title: string;
    hello: (username: string) => string; intro: string; button: string; ignore: string;
}> = {
    en: {
        subject: 'Your Peerly account was deleted',
        preheader: 'Your account and its data are gone.',
        title: 'Account deleted',
        hello: (username) => `Hi ${username},`,
        intro: 'Your Peerly account was deleted, together with your profile, friends, messages and planners. Thanks for having been part of Peerly.',
        button: 'Visit Peerly',
        ignore: "If you didn't delete your account, contact the Peerly team: whoever did it knew your password.",
    },
    fr: {
        subject: 'Votre compte Peerly a été supprimé',
        preheader: 'Votre compte et ses données ont été effacés.',
        title: 'Compte supprimé',
        hello: (username) => `Bonjour ${username},`,
        intro: "Votre compte Peerly a été supprimé, avec votre profil, vos amis, vos messages et vos plannings. Merci d'avoir fait partie de Peerly.",
        button: 'Aller sur Peerly',
        ignore: "Si vous n'avez pas supprimé votre compte, contactez l'équipe Peerly : l'auteur de la suppression connaissait votre mot de passe.",
    },
    es: {
        subject: 'Se ha eliminado tu cuenta de Peerly',
        preheader: 'Tu cuenta y sus datos se han borrado.',
        title: 'Cuenta eliminada',
        hello: (username) => `Hola ${username}:`,
        intro: 'Tu cuenta de Peerly se ha eliminado, junto con tu perfil, tus amigos, tus mensajes y tus planificadores. Gracias por haber formado parte de Peerly.',
        button: 'Ir a Peerly',
        ignore: 'Si no eliminaste tu cuenta, contacta con el equipo de Peerly: quien lo hizo conocía tu contraseña.',
    },
};

export async function sendAccountDeletedEmail(app: FastifyInstance, to: string, username: string, link: string, language: Language = 'en') {
    const t = accountDeletedTexts[language] ?? accountDeletedTexts.en;
    await send(app, to, {
        language,
        subject: t.subject,
        preheader: t.preheader,
        title: t.title,
        paragraphs: [t.hello(username), t.intro],
        button: { label: t.button, url: link },
        notes: [t.ignore],
    });
}

// Two-factor authentication: sign-in code

const twoFactorCodeTexts: Record<Language, {
    subject: string; preheader: string; title: string;
    hello: (username: string) => string; intro: string; expiry: (minutes: number) => string; ignore: string;
}> = {
    en: {
        subject: 'Your Peerly sign-in code',
        preheader: 'Enter this code to finish signing in.',
        title: 'Your sign-in code',
        hello: (username) => `Hi ${username},`,
        intro: 'Enter this code on Peerly to finish signing in:',
        expiry: (minutes) => `This code works once and expires in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}. Never share it with anyone.`,
        ignore: "If you aren't signing in, someone knows your password: change it in your settings.",
    },
    fr: {
        subject: 'Votre code de connexion Peerly',
        preheader: 'Saisissez ce code pour terminer la connexion.',
        title: 'Votre code de connexion',
        hello: (username) => `Bonjour ${username},`,
        intro: 'Saisissez ce code sur Peerly pour terminer la connexion :',
        expiry: (minutes) => `Ce code ne fonctionne qu'une fois et expire dans ${minutes} minute${minutes === 1 ? '' : 's'}. Ne le communiquez à personne.`,
        ignore: "Si ce n'est pas vous qui vous connectez, quelqu'un connaît votre mot de passe : changez-le dans vos paramètres.",
    },
    es: {
        subject: 'Tu código de inicio de sesión de Peerly',
        preheader: 'Introduce este código para terminar de iniciar sesión.',
        title: 'Tu código de inicio de sesión',
        hello: (username) => `Hola ${username}:`,
        intro: 'Introduce este código en Peerly para terminar de iniciar sesión:',
        expiry: (minutes) => `Este código funciona una sola vez y caduca en ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}. No lo compartas con nadie.`,
        ignore: 'Si no eres tú quien inicia sesión, alguien conoce tu contraseña: cámbiala en tus ajustes.',
    },
};

export async function sendTwoFactorCode(app: FastifyInstance, to: string, username: string, code: string, minutesLeft: number, language: Language = 'en') {
    const t = twoFactorCodeTexts[language] ?? twoFactorCodeTexts.en;
    await send(app, to, {
        language,
        subject: t.subject,
        preheader: t.preheader,
        title: t.title,
        paragraphs: [t.hello(username), t.intro],
        code,
        notes: [t.expiry(minutesLeft), t.ignore],
    });
}

// Two-factor authentication turned off

const twoFactorDisabledTexts: Record<Language, {
    subject: string; preheader: string; title: string;
    hello: (username: string) => string; intro: string; button: string; notYou: string;
}> = {
    en: {
        subject: 'Two-factor authentication is off',
        preheader: 'Your Peerly account now signs in with the password only.',
        title: 'Two-factor authentication is off',
        hello: (username) => `Hi ${username},`,
        intro: 'Two-factor authentication was just turned off on your Peerly account: signing in now only needs your password.',
        button: 'Open my settings',
        notYou: "If you didn't do this, change your password and turn two-factor authentication back on.",
    },
    fr: {
        subject: 'La double authentification est désactivée',
        preheader: 'Votre compte Peerly se connecte désormais avec le mot de passe seul.',
        title: 'Double authentification désactivée',
        hello: (username) => `Bonjour ${username},`,
        intro: 'La double authentification vient d\'être désactivée sur votre compte Peerly : la connexion ne demande plus que votre mot de passe.',
        button: 'Ouvrir mes paramètres',
        notYou: "Si ce n'est pas vous, changez votre mot de passe et réactivez la double authentification.",
    },
    es: {
        subject: 'La verificación en dos pasos está desactivada',
        preheader: 'Tu cuenta de Peerly ahora inicia sesión solo con la contraseña.',
        title: 'Verificación en dos pasos desactivada',
        hello: (username) => `Hola ${username}:`,
        intro: 'Se acaba de desactivar la verificación en dos pasos de tu cuenta de Peerly: ahora solo hace falta tu contraseña para iniciar sesión.',
        button: 'Abrir mis ajustes',
        notYou: 'Si no fuiste tú, cambia tu contraseña y vuelve a activar la verificación en dos pasos.',
    },
};

export async function sendTwoFactorDisabledEmail(app: FastifyInstance, to: string, username: string, settingsLink: string, language: Language = 'en') {
    const t = twoFactorDisabledTexts[language] ?? twoFactorDisabledTexts.en;
    await send(app, to, {
        language,
        subject: t.subject,
        preheader: t.preheader,
        title: t.title,
        paragraphs: [t.hello(username), t.intro],
        button: { label: t.button, url: settingsLink },
        notes: [t.notYou],
    });
}
