import type { SupportedLanguage } from './config'

export type LegalSection = {
  heading: string
  intro?: string
  items?: string[]
  body?: string
}

export type LegalKind = 'privacy' | 'terms'

export type LegalText = {
  meta: string
  notice: string
  sections: LegalSection[]
  contactLabel: string
  contactText: string
}

type LegalContent = Record<LegalKind, LegalText>

const en: LegalContent = {
  privacy: {
    meta: 'Version 1.0 · Last updated December 1, 2026',
    notice:
      'Official information for this non-commercial academic project. Peerly is not a company or a production service.',
    sections: [
      {
        heading: 'Publisher and data controller',
        body: 'Peerly is a non-commercial academic project published by the 42 students rlarbi, boschwie, eperrier and sben-has for ft_transcendence at 42 Nice. This team jointly determines how data is processed in the evaluation instance. There is no separate company or commercial publisher.',
      },
      {
        heading: 'Data we collect',
        items: [
          'From your 42 Intra account: login, 42 ID, email address, first and last name, avatar, campus, cursus, level, wallet, correction points, skills and projects.',
          'Account data: username and password (stored only as a bcrypt hash).',
          'Application data: avatar, friend requests, friendships, planner lists and tasks.',
          'Usage and analytics data: daily time spent online on Peerly, number of sign-ins, completed tasks, friends added and messages sent.',
          '42 activity data: Logtime information, correction point history and project statistics (passed, failed and in progress), synchronized from the 42 API.',
          'Security data: session identifiers, email-verification and password-reset token hashes, and last activity time.',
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
        body: 'Peerly uses two essential httpOnly cookies: a signed access-session cookie lasting 15 minutes and a refresh cookie lasting up to 7 days. Your language choice is saved in your browser as peerly-language. We do not use analytics or advertising cookies.',
      },
      {
        heading: 'Sharing',
        body: 'Your data is not sold or used for advertising. It is exchanged only with the 42 API during 42 authentication and profile synchronization, and with the SMTP service configured by the team for transactional emails. The application and database run in the Docker environment chosen for development or evaluation.',
      },
      {
        heading: 'How long we keep it',
        items: [
          'Account, friendship, planner and synchronized 42 data remain in the evaluation database until the account or database is removed.',
          'Password-reset links expire after 30 minutes and verification links after 24 hours; only token hashes are stored.',
          'Container logs follow the retention settings of the machine running Docker.',
        ],
      },
      {
        heading: 'Security',
        body: 'Passwords are hashed with bcrypt, sensitive email tokens are stored as hashes, cookies are httpOnly and sessions can be revoked. The containerized application uses HTTPS; the optional Vite hot-reload server may use HTTP for local development only. Access to the database and deployment environment is restricted to the project team and evaluators.',
      },
      {
        heading: 'Your rights',
        body: 'You may ask the team to access, correct or delete your data, or object to its processing, by contacting one of the listed 42 logins. Do not post private information in a public GitHub issue. You may also contact the French data-protection authority, the CNIL (cnil.fr).',
      },
      {
        heading: 'Changes to this policy',
        body: 'The version and date at the top of this page identify the applicable text. Material changes are recorded in the project Git history.',
      },
    ],
    contactLabel: 'Contact the project team',
    contactText: '42 Intra: rlarbi, boschwie, eperrier, sben-has',
  },
  terms: {
    meta: 'Version 1.0 · Effective December 1, 2026',
    notice: 'Terms for the non-commercial Peerly academic project and its evaluation instances.',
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
    contactLabel: 'Contact the project team',
    contactText: '42 Intra: rlarbi, boschwie, eperrier, sben-has',
  },
}

const fr: LegalContent = {
  privacy: {
    meta: 'Version 1.0 · Dernière mise à jour le 1er décembre 2026',
    notice:
      'Informations officielles de ce projet étudiant non commercial. Peerly n’est ni une société ni un service de production.',
    sections: [
      {
        heading: 'Éditeur et responsable du traitement',
        body: 'Peerly est un projet étudiant non commercial édité par les étudiants 42 rlarbi, boschwie, eperrier et sben-has dans le cadre de ft_transcendence à 42 Nice. Cette équipe détermine conjointement le traitement des données de l’instance d’évaluation. Il n’existe aucune société ni aucun éditeur commercial distinct.',
      },
      {
        heading: 'Données collectées',
        items: [
          'Depuis votre compte 42 Intra : login, identifiant 42, adresse e-mail, prénom et nom, avatar, campus, cursus, niveau, wallet, points de correction, compétences et projets.',
          'Données de compte : nom d’utilisateur et mot de passe (stocké uniquement sous forme de hash bcrypt).',
          'Données de l’application : avatar, demandes d’amis, relations, listes et tâches du planner.',
          'Données d’utilisation et statistiques : temps quotidien passé en ligne sur Peerly, nombre de connexions, tâches terminées, amis ajoutés et messages envoyés.',
          'Données d’activité 42 : informations de Logtime, historique des points de correction et statistiques des projets (réussis, échoués et en cours), synchronisés depuis l’API 42.',
          'Données de sécurité : identifiants de session, empreintes des jetons de vérification et de réinitialisation, et date de dernière activité.',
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
        body: 'Peerly utilise deux cookies httpOnly essentiels : un cookie de session signé valable 15 minutes et un cookie de renouvellement valable jusqu’à 7 jours. Votre langue est enregistrée dans le navigateur sous le nom peerly-language. Aucun cookie publicitaire ou de mesure d’audience n’est utilisé.',
      },
      {
        heading: 'Partage',
        body: 'Vos données ne sont ni vendues ni utilisées à des fins publicitaires. Elles sont échangées uniquement avec l’API 42 pendant l’authentification et la synchronisation du profil, ainsi qu’avec le service SMTP configuré par l’équipe pour les e-mails transactionnels. L’application et la base de données s’exécutent dans l’environnement Docker choisi pour le développement ou l’évaluation.',
      },
      {
        heading: 'Durée de conservation',
        items: [
          'Les données de compte, d’amitié, du planner et les données 42 synchronisées restent dans la base d’évaluation jusqu’à la suppression du compte ou de la base.',
          'Les liens de réinitialisation expirent après 30 minutes et ceux de vérification après 24 heures ; seules leurs empreintes sont conservées.',
          'La conservation des journaux des conteneurs dépend de la configuration de la machine exécutant Docker.',
        ],
      },
      {
        heading: 'Sécurité',
        body: 'Les mots de passe sont hachés avec bcrypt, les jetons sensibles envoyés par e-mail sont stockés sous forme d’empreintes, les cookies sont httpOnly et les sessions peuvent être révoquées. L’application conteneurisée utilise HTTPS ; seul le serveur Vite optionnel avec rechargement à chaud peut utiliser HTTP en développement local. L’accès à la base et au déploiement est limité à l’équipe et aux évaluateurs.',
      },
      {
        heading: 'Vos droits',
        body: 'Vous pouvez demander l’accès, la rectification ou la suppression de vos données, ou vous opposer à leur traitement, en contactant l’un des identifiants 42 indiqués ci-dessous. Ne publiez aucune donnée privée dans une issue GitHub publique. Vous pouvez aussi adresser une réclamation à la CNIL (cnil.fr).',
      },
      {
        heading: 'Modifications',
        body: 'La version et la date en haut de cette page identifient le texte applicable. Les modifications importantes sont enregistrées dans l’historique Git du projet.',
      },
    ],
    contactLabel: 'Contacter l’équipe du projet',
    contactText: 'Intra 42 : rlarbi, boschwie, eperrier, sben-has',
  },
  terms: {
    meta: 'Version 1.0 · En vigueur au 1er décembre 2026',
    notice:
      'Conditions applicables au projet étudiant non commercial Peerly et à ses instances d’évaluation.',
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
    contactLabel: 'Contacter l’équipe du projet',
    contactText: 'Intra 42 : rlarbi, boschwie, eperrier, sben-has',
  },
}

const es: LegalContent = {
  privacy: {
    meta: 'Versión 1.0 · Última actualización: 1 de diciembre de 2026',
    notice:
      'Información oficial de este proyecto académico no comercial. Peerly no es una empresa ni un servicio de producción.',
    sections: [
      {
        heading: 'Editor y responsable del tratamiento',
        body: 'Peerly es un proyecto académico no comercial publicado por los estudiantes de 42 rlarbi, boschwie, eperrier y sben-has para ft_transcendence en 42 Nice. El equipo determina conjuntamente cómo se tratan los datos en la instancia de evaluación. No existe una empresa ni un editor comercial independiente.',
      },
      {
        heading: 'Datos que recopilamos',
        items: [
          'De tu cuenta de 42 Intra: nombre de usuario, ID de 42, correo electrónico, nombre, apellidos, avatar, campus, cursus, nivel, wallet, puntos de corrección, competencias y proyectos.',
          'Datos de la cuenta: nombre de usuario y contraseña (almacenada únicamente como hash bcrypt).',
          'Datos de la aplicación: avatar, solicitudes de amistad, amistades, listas y tareas del planner.',
          'Datos de uso y estadísticas: tiempo diario pasado en línea en Peerly, número de inicios de sesión, tareas completadas, amigos añadidos y mensajes enviados.',
          'Datos de actividad de 42: información de Logtime, historial de puntos de corrección y estadísticas de proyectos (aprobados, suspendidos y en curso), sincronizados desde la API de 42.',
          'Datos de seguridad: identificadores de sesión, hashes de los tokens de verificación de correo electrónico y restablecimiento de contraseña, y fecha de la última actividad.',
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
        body: 'Peerly usa dos cookies httpOnly esenciales: una cookie de sesión firmada válida durante 15 minutos y una cookie de renovación válida hasta 7 días. El idioma se guarda en el navegador como peerly-language. No usamos cookies de analítica ni publicidad.',
      },
      {
        heading: 'Compartición',
        body: 'Tus datos no se venden ni se usan para publicidad. Solo se intercambian con la API de 42 durante la autenticación y sincronización del perfil, y con el servicio SMTP configurado por el equipo para correos transaccionales. La aplicación y la base de datos se ejecutan en el entorno Docker elegido para el desarrollo o la evaluación.',
      },
      {
        heading: 'Cuánto tiempo los conservamos',
        items: [
          'Los datos de cuenta, amistad, planner y los datos de 42 sincronizados permanecen en la base de evaluación hasta que se elimina la cuenta o la base.',
          'Los enlaces de restablecimiento caducan en 30 minutos y los de verificación en 24 horas; solo se almacenan sus hashes.',
          'La conservación de los registros de los contenedores depende de la configuración de la máquina que ejecuta Docker.',
        ],
      },
      {
        heading: 'Seguridad',
        body: 'Las contraseñas se procesan con bcrypt, los tokens sensibles enviados por correo se almacenan como hashes, las cookies son httpOnly y las sesiones pueden revocarse. La aplicación en contenedores usa HTTPS; solo el servidor Vite opcional con recarga en caliente puede usar HTTP durante el desarrollo local. El acceso a la base y al despliegue se limita al equipo y a los evaluadores.',
      },
      {
        heading: 'Tus derechos',
        body: 'Puedes solicitar acceso, rectificación o eliminación de tus datos, u oponerte a su tratamiento, contactando con uno de los identificadores de 42 indicados abajo. No publiques información privada en una issue pública de GitHub. También puedes presentar una reclamación ante la CNIL francesa (cnil.fr).',
      },
      {
        heading: 'Cambios en esta política',
        body: 'La versión y la fecha al principio de esta página identifican el texto aplicable. Los cambios importantes quedan registrados en el historial Git del proyecto.',
      },
    ],
    contactLabel: 'Contactar con el equipo del proyecto',
    contactText: 'Intra 42: rlarbi, boschwie, eperrier, sben-has',
  },
  terms: {
    meta: 'Versión 1.0 · En vigor desde el 1 de diciembre de 2026',
    notice:
      'Condiciones del proyecto académico no comercial Peerly y de sus instancias de evaluación.',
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
    contactLabel: 'Contactar con el equipo del proyecto',
    contactText: 'Intra 42: rlarbi, boschwie, eperrier, sben-has',
  },
}

const legalContent: Record<SupportedLanguage, LegalContent> = { en, fr, es }

// The privacy policy or the terms in the given language ('fr-FR' reads as 'fr'), English by default
export function legalText(kind: LegalKind, language = 'en'): LegalText {
  const code = language.split('-')[0]
  return (Object.hasOwn(legalContent, code) ? legalContent[code as SupportedLanguage] : en)[kind]
}
