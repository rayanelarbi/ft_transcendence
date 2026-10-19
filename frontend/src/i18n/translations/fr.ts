const fr = {
  translation: {
    language: {
      selectorLabel: 'Choisir une langue',
    },
    brand: {
      iconAlt: 'Logo poire de Peerly',
      illustrationAlt: 'Mascotte poire de Peerly',
    },
    validation: {
      required: 'Ce champ est obligatoire.',
      email: 'Saisissez une adresse e-mail valide.',
      password: 'Le mot de passe doit contenir au moins 8 caractères.',
      passwordMatch: 'Les mots de passe ne correspondent pas.',
    },
    status: {
      loading: 'Veuillez patienter...',
      mockSuccess: 'Formulaire validé. Les données ont été affichées dans la console.',
      genericError: 'Une erreur est survenue. Veuillez réessayer.',
    },
    auth: {
      passwordVisibility: {
        show: 'Afficher le mot de passe',
        hide: 'Masquer le mot de passe',
      },
      login: {
        title: 'Connexion',
        welcome: 'Bon retour parmi nous, petite poire',
        emailLabel: 'Adresse e-mail',
        emailPlaceholder: 'votre.email@adresse.fr',
        passwordLabel: 'Mot de passe',
        passwordPlaceholder: 'Saisissez votre mot de passe',
        submit: 'Se connecter',
        intra: "Continuer avec l’Intra 42",
        forgotPassword: 'Mot de passe oublié ?',
        newToPeerly: 'Nouveau sur Peerly ?',
        register: 'Créer un compte',
        sloganLine1: 'DE',
        sloganLine2: 'PAIR',
        sloganLine3: 'À PO<accent>I</accent>RE<accent>.</accent>',
        description: 'Rencontrez, partagez et évoluez avec vos pairs.',
      },
      register: {
        title: 'Inscription',
        welcome: 'Bienvenue, petite poire',
        usernameLabel: "Nom d’utilisateur",
        usernamePlaceholder: 'Eren Jäger',
        emailLabel: 'Adresse e-mail',
        emailPlaceholder: 'votre.email@exemple.fr',
        passwordLabel: 'Mot de passe',
        passwordPlaceholder: 'Saisissez votre mot de passe',
        confirmPasswordLabel: 'Confirmer le mot de passe',
        confirmPasswordPlaceholder: 'Confirmez votre mot de passe',
        submit: 'Créer mon compte',
        alreadyHaveAccount: 'Vous avez déjà un compte ?',
        backToLogin: 'Se connecter',
      },
    },
  },
} as const

export default fr
