import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import { resolveLanguage } from 'App/Utils/MessageManager'

export default class Language {
  public async handle(ctx: HttpContextContract, next: () => Promise<void>) {
    ctx.language = resolveLanguage(ctx.request.header('accept-language'))
    await next()
  }
}
