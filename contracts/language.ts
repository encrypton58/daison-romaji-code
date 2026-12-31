declare module '@ioc:Adonis/Core/HttpContext' {
  import type { Language } from 'App/Utils/MessageManager'

  interface HttpContextContract {
    language: Language
  }
}
