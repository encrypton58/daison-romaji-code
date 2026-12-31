export type Language = 'es' | 'en'

export interface Messages {
  fieldsRequired(): string
  fieldsRequiredDetails(): string
  invalidLrcFormat(): string
  invalidLrcFormatDetails(): string
  required(field: string): string
  boolean(field: string): string
  string(field: string): string
  maxLength(field: string, max: number | string): string
  success(): string
  unauthorized(): string
  unauthorizedDetails(): string
  internalError(): string
  internalErrorDetails(): string
  notFound(): string
  notFoundDetails(method: string, url: string): string
  invalidJson(): string
  invalidJsonDetails(): string
  payloadTooLarge(): string
  payloadTooLargeDetails(): string
  badRequest(): string
  badRequestDetails(): string
}

const SUPPORTED: Language[] = ['es', 'en']
const DEFAULT_LANGUAGE: Language = 'en'

export function resolveLanguage(header?: string | null): Language {
  if (!header) return DEFAULT_LANGUAGE

  const candidates = header
    .split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(';')
      let q = 1
      for (const param of params) {
        const [key, value] = param.trim().split('=')
        if (key === 'q') {
          const parsed = parseFloat(value)
          q = Number.isNaN(parsed) ? 0 : parsed
        }
      }
      return { lang: tag.trim().split('-')[0].toLowerCase(), q, index }
    })
    .filter((c) => c.lang && c.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index)

  for (const { lang } of candidates) {
    if ((SUPPORTED as string[]).includes(lang)) return lang as Language
  }
  return DEFAULT_LANGUAGE
}

const messages: Record<Language, Messages> = {
  es: {
    fieldsRequired: () => 'Campos requeridos 😭',
    fieldsRequiredDetails: () =>
      'El formulario está un poco vacío 📄❌. Necesitamos algunos datos para seguir adelante 🏃‍♂️‍➡️',
    invalidLrcFormat: () => 'Formato LRC no válido 🚫',
    invalidLrcFormatDetails: () =>
      'Las letras sincronizadas deben tener líneas con marcas de tiempo como [00:12.34] 📄❌',
    required: (field) => `El campo ${field} es obligatorio`,
    boolean: (field) => `El campo ${field} debe ser verdadero o falso`,
    string: (field) => `El campo ${field} debe ser texto`,
    maxLength: (field, max) => `El campo ${field} no debe superar ${max} caracteres`,
    success: () => 'Se obtuvo la información correctamente 😎',
    unauthorized: () => 'No estás autorizado para acceder a este recurso 🚫',
    unauthorizedDetails: () =>
      'Parece que no tienes los permisos necesarios para acceder a este recurso 🚫',
    internalError: () => 'Error interno del servidor 💥',
    internalErrorDetails: () => 'Algo salió mal de nuestro lado. Inténtalo de nuevo más tarde 🛠️',
    notFound: () => 'Recurso no encontrado 🔍',
    notFoundDetails: (method, url) => `La ruta ${method} ${url} no existe 🚫`,
    invalidJson: () => 'JSON no válido 🚫',
    invalidJsonDetails: () => 'El cuerpo de la petición no es un JSON válido 📄❌',
    payloadTooLarge: () => 'Petición demasiado grande 📦',
    payloadTooLargeDetails: () => 'El cuerpo de la petición supera el tamaño permitido 📄❌',
    badRequest: () => 'Petición no válida 🚫',
    badRequestDetails: () => 'No se pudo procesar la petición 📄❌',
  },
  en: {
    fieldsRequired: () => 'Fields required 😭',
    fieldsRequiredDetails: () => 'Required fields have not been filled 😭',
    invalidLrcFormat: () => 'Invalid LRC format 🚫',
    invalidLrcFormatDetails: () =>
      'Synced lyrics must have lines with timestamps like [00:12.34] 📄❌',
    required: (field) => `The field ${field} is required`,
    boolean: (field) => `The field ${field} must be true or false`,
    string: (field) => `The field ${field} must be text`,
    maxLength: (field, max) => `The field ${field} must not exceed ${max} characters`,
    success: () => 'The information was obtained correctly 😎',
    unauthorized: () => 'You are not authorized to access this resource 🚫',
    unauthorizedDetails: () =>
      "It seems you don't have the necessary permissions to access this resource 🚫",
    internalError: () => 'Internal server error 💥',
    internalErrorDetails: () => 'Something went wrong on our side. Please try again later 🛠️',
    notFound: () => 'Resource not found 🔍',
    notFoundDetails: (method, url) => `The route ${method} ${url} does not exist 🚫`,
    invalidJson: () => 'Invalid JSON 🚫',
    invalidJsonDetails: () => 'The request body is not valid JSON 📄❌',
    payloadTooLarge: () => 'Request too large 📦',
    payloadTooLargeDetails: () => 'The request body exceeds the allowed size 📄❌',
    badRequest: () => 'Bad request 🚫',
    badRequestDetails: () => 'The request could not be processed 📄❌',
  },
}

export function getMessages(language: Language): Messages {
  return messages[language] ?? messages[DEFAULT_LANGUAGE]
}
