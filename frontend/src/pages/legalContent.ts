// TODO, this is just a template, not the final version
import type { SupportedLanguage } from '../i18n/config'

export type LegalSection = {
	heading: string
	intro?: string
	items?: string[]
	body?: string
}

export type LegalDocument = {
	meta: string
	notice: string
	sections: LegalSection[]
	contactLabel: string
	contactEmail: string
}

type LegalContent = Record<'privacy' | 'terms', LegalDocument>

const en: LegalContent = {
	privacy: {
		meta: 'Version 0.1 · Last updated November 14, 2026',
		notice: 'Draft — sample content written for the ft_transcendence project.',
		sections: [
			{
				heading: 'Who we are',
				body: 'Peerly is a collaborative platform built by a team of five students as their ft_transcendence project at 42 Nice. The Peerly team is responsible for the personal data processed on the platform.',
			},
			{
				heading: 'Data we collect',
				items: [
					'From your 42 Intra account: login, 42 ID, email address, first and last name, avatar.',
					'Account data: username and password (stored only as a bcrypt hash).',
					'Activity data: profile changes and the date of your last sign-in.',
					'Technical data: IP address and browser type, kept in server logs.',
				],
			},
			{
				heading: 'Why we use it',
				items: [
					'To sign you in and keep your session open.',
					'To display your profile to other Peerly members.',
					'To protect your account (abuse detection, password reset).',
					'To send service emails, such as password reset links.',
				],
				body: 'We do not use your data for advertising or profiling.',
			},
			{
				heading: 'Cookies and local storage',
				body: 'Peerly uses a single essential cookie, Cookie_Dough: a signed, httpOnly session token that expires after one hour. Your language choice is saved in your browser (peerly-language). We do not use analytics or advertising cookies.',
			},
			{
				heading: 'Sharing',
				body: 'Your data is never sold. It is only handled by the services Peerly needs to run: the 42 API for sign-in, our hosting on the school’s servers, and an email provider for service emails.',
			},
			{
				heading: 'How long we keep it',
				items: [
					'Account data: as long as your account is active, then deleted 12 months after your last sign-in.',
					'Server logs: 30 days.',
					'Password reset links: expire after 30 minutes and are deleted once used.',
				],
			},
			{
				heading: 'Security',
				body: 'Passwords are hashed with bcrypt, traffic is encrypted with HTTPS, and every session can be revoked. Only members of the Peerly team can access the database.',
			},
			{
				heading: 'Your rights',
				body: 'Under the GDPR you can access, correct, export or delete your data, and object to its use. Write to us and we will answer within 30 days. You can also file a complaint with the CNIL (cnil.fr).',
			},
			{
				heading: 'Changes to this policy',
				body: 'If this policy changes, a notice will be shown the next time you sign in. The date at the top of this page shows the latest version.',
			},
		],
		contactLabel: 'Questions about your data?',
		contactEmail: 'privacy@peerly.example',
	},
	terms: {
		meta: 'Version 0.1 · Effective November 14, 2026',
		notice: 'Draft — sample content written for the ft_transcendence project.',
		sections: [
			{
				heading: 'Acceptance',
				body: 'By creating an account or signing in with 42 Intra, you agree to these terms. If you do not agree, please do not use Peerly.',
			},
			{
				heading: 'Who can use Peerly',
				body: 'Peerly is open to 42 students and staff. Each person may hold only one account, and the information you give must be accurate.',
			},
			{
				heading: 'Your account',
				items: [
					'Keep your password secret and do not share your account.',
					'You are responsible for what happens under your account.',
					'Tell us right away if you think your account has been compromised.',
				],
			},
			{
				heading: 'Acceptable use',
				intro: 'When using Peerly, you agree not to:',
				items: [
					'harass, threaten or discriminate against other members;',
					'share solutions in a way that breaks 42’s rules on plagiarism;',
					'attack, overload or scrape the platform, or upload malicious code;',
					'impersonate another student or staff member.',
				],
			},
			{
				heading: 'Your content',
				body: 'You keep ownership of everything you post. You allow Peerly to display it to other members inside the platform, and you can delete it at any time.',
			},
			{
				heading: 'Moderation and suspension',
				body: 'We may remove content or suspend an account that breaks these terms or 42’s IT charter. You can contest a decision by writing to us.',
			},
			{
				heading: 'Availability',
				body: 'Peerly is a student project provided “as is”. The service may be interrupted, and data may be reset between evaluations.',
			},
			{
				heading: 'Liability',
				body: 'To the extent permitted by law, the Peerly team is not liable for indirect damage, data loss or service interruptions.',
			},
			{
				heading: 'Changes and governing law',
				body: 'We may update these terms; the version and date above show the latest one. These terms are governed by French law.',
			},
		],
		contactLabel: 'Questions about these terms?',
		contactEmail: 'legal@peerly.example',
	},
}

const fr: LegalContent = {
	privacy: {
		meta: 'Version 0.1 · Dernière mise à jour le 14 novembre 2026',
		notice: 'Brouillon — contenu d’exemple rédigé pour le projet ft_transcendence.',
		sections: [
			{
				heading: 'Qui sommes-nous',
				body: 'Peerly est une plateforme collaborative développée par une équipe de cinq étudiants dans le cadre du projet ft_transcendence à 42 Nice. L’équipe Peerly est responsable des données personnelles traitées sur la plateforme.',
			},
			{
				heading: 'Données collectées',
				items: [
					'Depuis votre compte 42 Intra : login, identifiant 42, adresse e-mail, prénom et nom, avatar.',
					'Données de compte : nom d’utilisateur et mot de passe (stocké uniquement sous forme de hash bcrypt).',
					'Données d’activité : modifications du profil et date de dernière connexion.',
					'Données techniques : adresse IP et type de navigateur, conservés dans les journaux du serveur.',
				],
			},
			{
				heading: 'Finalités',
				items: [
					'Vous connecter et maintenir votre session.',
					'Afficher votre profil aux autres membres de Peerly.',
					'Protéger votre compte (détection d’abus, réinitialisation du mot de passe).',
					'Envoyer des e-mails de service, comme les liens de réinitialisation.',
				],
				body: 'Vos données ne sont jamais utilisées à des fins publicitaires ou de profilage.',
			},
			{
				heading: 'Cookies et stockage local',
				body: 'Peerly utilise un seul cookie essentiel, Cookie_Dough : un jeton de session signé et httpOnly qui expire au bout d’une heure. Votre choix de langue est enregistré dans votre navigateur (peerly-language). Aucun cookie de mesure d’audience ou publicitaire n’est utilisé.',
			},
			{
				heading: 'Partage',
				body: 'Vos données ne sont jamais vendues. Elles sont uniquement traitées par les services nécessaires au fonctionnement de Peerly : l’API 42 pour la connexion, l’hébergement sur les serveurs de l’école et un prestataire d’envoi d’e-mails.',
			},
			{
				heading: 'Durée de conservation',
				items: [
					'Données de compte : tant que votre compte est actif, puis supprimées 12 mois après votre dernière connexion.',
					'Journaux du serveur : 30 jours.',
					'Liens de réinitialisation : expirent au bout de 30 minutes et sont supprimés après usage.',
				],
			},
			{
				heading: 'Sécurité',
				body: 'Les mots de passe sont hachés avec bcrypt, les échanges sont chiffrés en HTTPS et chaque session peut être révoquée. Seuls les membres de l’équipe Peerly ont accès à la base de données.',
			},
			{
				heading: 'Vos droits',
				body: 'Conformément au RGPD, vous pouvez accéder à vos données, les rectifier, les exporter, les supprimer ou vous opposer à leur traitement. Écrivez-nous : nous répondons sous 30 jours. Vous pouvez aussi adresser une réclamation à la CNIL (cnil.fr).',
			},
			{
				heading: 'Modifications',
				body: 'En cas de modification de cette politique, un message s’affichera à votre prochaine connexion. La date en haut de cette page indique la dernière version.',
			},
		],
		contactLabel: 'Une question sur vos données ?',
		contactEmail: 'privacy@peerly.example',
	},
	terms: {
		meta: 'Version 0.1 · En vigueur au 14 novembre 2026',
		notice: 'Brouillon — contenu d’exemple rédigé pour le projet ft_transcendence.',
		sections: [
			{
				heading: 'Acceptation',
				body: 'En créant un compte ou en vous connectant avec 42 Intra, vous acceptez ces conditions. Si vous ne les acceptez pas, merci de ne pas utiliser Peerly.',
			},
			{
				heading: 'Accès au service',
				body: 'Peerly est ouvert aux étudiants et au personnel de 42. Chaque personne ne peut détenir qu’un seul compte, et les informations fournies doivent être exactes.',
			},
			{
				heading: 'Votre compte',
				items: [
					'Gardez votre mot de passe secret et ne partagez pas votre compte.',
					'Vous êtes responsable de l’activité réalisée depuis votre compte.',
					'Prévenez-nous immédiatement si vous pensez que votre compte a été compromis.',
				],
			},
			{
				heading: 'Usage acceptable',
				intro: 'En utilisant Peerly, vous vous engagez à ne pas :',
				items: [
					'harceler, menacer ou discriminer d’autres membres ;',
					'partager des solutions en violation des règles de 42 sur le plagiat ;',
					'attaquer, surcharger ou aspirer la plateforme, ni y déposer de code malveillant ;',
					'usurper l’identité d’un étudiant ou d’un membre du personnel.',
				],
			},
			{
				heading: 'Vos contenus',
				body: 'Vous restez propriétaire de tout ce que vous publiez. Vous autorisez Peerly à l’afficher aux autres membres au sein de la plateforme, et vous pouvez le supprimer à tout moment.',
			},
			{
				heading: 'Modération et suspension',
				body: 'Nous pouvons retirer un contenu ou suspendre un compte qui enfreint ces conditions ou la charte informatique de 42. Vous pouvez contester une décision en nous écrivant.',
			},
			{
				heading: 'Disponibilité',
				body: 'Peerly est un projet étudiant fourni « en l’état ». Le service peut être interrompu et les données peuvent être réinitialisées entre deux évaluations.',
			},
			{
				heading: 'Responsabilité',
				body: 'Dans les limites permises par la loi, l’équipe Peerly n’est pas responsable des dommages indirects, pertes de données ou interruptions de service.',
			},
			{
				heading: 'Modifications et droit applicable',
				body: 'Ces conditions peuvent évoluer ; la version et la date ci-dessus indiquent la plus récente. Elles sont régies par le droit français.',
			},
		],
		contactLabel: 'Une question sur ces conditions ?',
		contactEmail: 'legal@peerly.example',
	},
}

const es: LegalContent = {
	privacy: {
		meta: 'Versión 0.1 · Última actualización: 14 de noviembre de 2026',
		notice: 'Borrador — contenido de ejemplo redactado para el proyecto ft_transcendence.',
		sections: [
			{
				heading: 'Quiénes somos',
				body: 'Peerly es una plataforma colaborativa desarrollada por un equipo de cinco estudiantes como proyecto ft_transcendence en 42 Nice. El equipo de Peerly es responsable de los datos personales tratados en la plataforma.',
			},
			{
				heading: 'Datos que recopilamos',
				items: [
					'De tu cuenta de 42 Intra: login, ID de 42, correo electrónico, nombre y apellidos, avatar.',
					'Datos de cuenta: nombre de usuario y contraseña (guardada solo como hash bcrypt).',
					'Datos de actividad: cambios de perfil y fecha del último inicio de sesión.',
					'Datos técnicos: dirección IP y tipo de navegador, guardados en los registros del servidor.',
				],
			},
			{
				heading: 'Para qué los usamos',
				items: [
					'Para iniciar tu sesión y mantenerla abierta.',
					'Para mostrar tu perfil a otros miembros de Peerly.',
					'Para proteger tu cuenta (detección de abusos, restablecimiento de contraseña).',
					'Para enviar correos del servicio, como los enlaces de restablecimiento.',
				],
				body: 'No usamos tus datos con fines publicitarios ni para crear perfiles.',
			},
			{
				heading: 'Cookies y almacenamiento local',
				body: 'Peerly usa una única cookie esencial, Cookie_Dough: un token de sesión firmado y httpOnly que caduca al cabo de una hora. Tu idioma se guarda en tu navegador (peerly-language). No usamos cookies de analítica ni de publicidad.',
			},
			{
				heading: 'Compartición',
				body: 'Tus datos nunca se venden. Solo los tratan los servicios que Peerly necesita para funcionar: la API de 42 para el inicio de sesión, el alojamiento en los servidores de la escuela y un proveedor de correo electrónico.',
			},
			{
				heading: 'Cuánto tiempo los conservamos',
				items: [
					'Datos de cuenta: mientras tu cuenta esté activa; se eliminan 12 meses después de tu último inicio de sesión.',
					'Registros del servidor: 30 días.',
					'Enlaces de restablecimiento: caducan a los 30 minutos y se eliminan tras usarse.',
				],
			},
			{
				heading: 'Seguridad',
				body: 'Las contraseñas se cifran con bcrypt, el tráfico va por HTTPS y cada sesión puede revocarse. Solo los miembros del equipo de Peerly tienen acceso a la base de datos.',
			},
			{
				heading: 'Tus derechos',
				body: 'Según el RGPD, puedes acceder a tus datos, corregirlos, exportarlos, eliminarlos u oponerte a su uso. Escríbenos y te responderemos en 30 días. También puedes presentar una reclamación ante la CNIL (cnil.fr).',
			},
			{
				heading: 'Cambios en esta política',
				body: 'Si esta política cambia, verás un aviso la próxima vez que inicies sesión. La fecha al principio de esta página indica la última versión.',
			},
		],
		contactLabel: '¿Preguntas sobre tus datos?',
		contactEmail: 'privacy@peerly.example',
	},
	terms: {
		meta: 'Versión 0.1 · En vigor desde el 14 de noviembre de 2026',
		notice: 'Borrador — contenido de ejemplo redactado para el proyecto ft_transcendence.',
		sections: [
			{
				heading: 'Aceptación',
				body: 'Al crear una cuenta o iniciar sesión con 42 Intra, aceptas estas condiciones. Si no estás de acuerdo, no uses Peerly.',
			},
			{
				heading: 'Quién puede usar Peerly',
				body: 'Peerly está abierto a estudiantes y personal de 42. Cada persona puede tener una sola cuenta, y la información que facilites debe ser exacta.',
			},
			{
				heading: 'Tu cuenta',
				items: [
					'Mantén tu contraseña en secreto y no compartas tu cuenta.',
					'Eres responsable de lo que ocurra desde tu cuenta.',
					'Avísanos de inmediato si crees que tu cuenta ha sido comprometida.',
				],
			},
			{
				heading: 'Uso aceptable',
				intro: 'Al usar Peerly, te comprometes a no:',
				items: [
					'acosar, amenazar o discriminar a otros miembros;',
					'compartir soluciones incumpliendo las normas de 42 sobre plagio;',
					'atacar, saturar o extraer datos de la plataforma, ni subir código malicioso;',
					'suplantar a otro estudiante o miembro del personal.',
				],
			},
			{
				heading: 'Tu contenido',
				body: 'Sigues siendo propietario de todo lo que publicas. Autorizas a Peerly a mostrarlo a otros miembros dentro de la plataforma, y puedes eliminarlo cuando quieras.',
			},
			{
				heading: 'Moderación y suspensión',
				body: 'Podemos retirar contenido o suspender una cuenta que incumpla estas condiciones o la carta informática de 42. Puedes recurrir una decisión escribiéndonos.',
			},
			{
				heading: 'Disponibilidad',
				body: 'Peerly es un proyecto estudiantil que se ofrece «tal cual». El servicio puede interrumpirse y los datos pueden restablecerse entre evaluaciones.',
			},
			{
				heading: 'Responsabilidad',
				body: 'En la medida permitida por la ley, el equipo de Peerly no se hace responsable de daños indirectos, pérdidas de datos ni interrupciones del servicio.',
			},
			{
				heading: 'Cambios y legislación aplicable',
				body: 'Podemos actualizar estas condiciones; la versión y la fecha de arriba indican la más reciente. Se rigen por la legislación francesa.',
			},
		],
		contactLabel: '¿Preguntas sobre estas condiciones?',
		contactEmail: 'legal@peerly.example',
	},
}

export const legalContent: Record<SupportedLanguage, LegalContent> = { en, fr, es }
