const es = {
  translation: {
    language: {
      selectorLabel: 'Elegir un idioma',
    },
    brand: {
      iconAlt: 'Logotipo de pera de Peerly',
      illustrationAlt: 'Mascota de pera de Peerly',
    },
    validation: {
      required: 'Este campo es obligatorio.',
      email: 'Introduce una dirección de correo válida.',
      password: 'La contraseña debe tener al menos 8 caracteres.',
      passwordMatch: 'Las contraseñas no coinciden.',
    },
    status: {
      loading: 'Espera un momento...',
      mockSuccess: 'Formulario validado. Los datos se han mostrado en la consola.',
      genericError: 'Algo ha salido mal. Inténtalo de nuevo.',
    },
    auth: {
      passwordVisibility: {
        show: 'Mostrar la contraseña',
        hide: 'Ocultar la contraseña',
      },
      login: {
        title: 'Iniciar sesión',
        welcome: 'Te damos la bienvenida de nuevo, pequeña pera',
        emailLabel: 'Correo electrónico',
        emailPlaceholder: 'tu.correo@direccion.es',
        passwordLabel: 'Contraseña',
        passwordPlaceholder: 'Introduce tu contraseña',
        submit: 'Iniciar sesión',
        intra: 'Continuar con 42 Intra',
        forgotPassword: '¿Has olvidado tu contraseña?',
        newToPeerly: '¿Eres nuevo en Peerly?',
        register: 'Crear una cuenta',
        sloganLine1: 'DE',
        sloganLine2: 'PAR',
        sloganLine3: 'A PER<accent>A</accent><accent>.</accent>',
        description: 'Conoce, comparte y crece con tus compañeros.',
      },
      register: {
        title: 'Regístrate',
        welcome: 'Te damos la bienvenida, pequeña pera',
        usernameLabel: 'Nombre de usuario',
        usernamePlaceholder: 'Bad Bunny',
        emailLabel: 'Correo electrónico',
        emailPlaceholder: 'tu.correo@ejemplo.es',
        passwordLabel: 'Contraseña',
        passwordPlaceholder: 'Introduce tu contraseña',
        confirmPasswordLabel: 'Confirmar contraseña',
        confirmPasswordPlaceholder: 'Confirma tu contraseña',
        submit: 'Crear una cuenta',
        alreadyHaveAccount: '¿Ya tienes una cuenta?',
        backToLogin: 'Iniciar sesión',
      },
    },
  },
} as const

export default es
