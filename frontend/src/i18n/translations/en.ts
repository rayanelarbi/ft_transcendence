const en = {
  translation: {
    language: {
      selectorLabel: 'Choose a language',
    },
    brand: {
      iconAlt: 'Peerly pear logo',
      illustrationAlt: 'Peerly pear mascot',
    },
    validation: {
      required: 'This field is required.',
      email: 'Enter a valid email address.',
      password: 'Password must be at least 8 characters.',
      passwordMatch: 'Passwords do not match.',
    },
    status: {
      loading: 'Please wait...',
      mockSuccess: 'Form validated. The payload was logged to the console.',
      genericError: 'Something went wrong. Please try again.',
    },
    auth: {
      passwordVisibility: {
        show: 'Show password',
        hide: 'Hide password',
      },
      login: {
        title: 'Sign in',
        welcome: 'Welcome back, my little pear',
        emailLabel: 'Email address',
        emailPlaceholder: 'your.email@address.com',
        passwordLabel: 'Password',
        passwordPlaceholder: 'Enter your password',
        submit: 'Sign in',
        intra: 'Continue with 42 Intra',
        forgotPassword: 'Forgot your password?',
        newToPeerly: 'New to Peerly?',
        register: 'Create an account',
        sloganLine1: 'FROM',
        sloganLine2: 'PEER',
        sloganLine3: 'TO PE<accent>A</accent>R<accent>.</accent>',
        description: 'Meet, share and grow with your peers.',
      },
      register: {
        title: 'Sign up',
        welcome: 'Welcome, my little pear',
        usernameLabel: 'Username',
        usernamePlaceholder: 'Ariana Grande',
        emailLabel: 'Email address',
        emailPlaceholder: 'your.email@example.com',
        passwordLabel: 'Password',
        passwordPlaceholder: 'Enter your password',
        confirmPasswordLabel: 'Confirm password',
        confirmPasswordPlaceholder: 'Confirm your password',
        submit: 'Create account',
        alreadyHaveAccount: 'Already have an account?',
        backToLogin: 'Sign in',
      },
    },
  },
} as const

export default en
