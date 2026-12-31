import { createHash, timingSafeEqual } from 'crypto'
import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Env from '@ioc:Adonis/Core/Env'
import ErrorResponse from 'App/Models/ErrorResponse'
import ServerConstants from 'App/Constants/ServerConstants'
import HttpConstants from 'App/Constants/HttpConstants'
import ApiException from 'App/Exceptions/ApiException'
import { getMessages, resolveLanguage } from 'App/Utils/MessageManager'

const sha256 = (value: string) => createHash('sha256').update(value).digest()

export default class ApiKeyMiddleware {
  public async handle(ctx: HttpContextContract, next: () => Promise<void>) {
    const { request } = ctx
    const apiKey = request.header('x-api-key')
    const expected = Env.get('ANDROID_APP_KEY')

    const valid =
      typeof apiKey === 'string' &&
      typeof expected === 'string' &&
      timingSafeEqual(sha256(apiKey), sha256(expected))

    if (!valid) {
      const m = getMessages(ctx.language ?? resolveLanguage(request.header('accept-language')))
      throw new ApiException(
        new ErrorResponse(
          ServerConstants.E_UNAUTHORIZED,
          m.unauthorized(),
          HttpConstants.UNAUTHORIZED_CODE,
          m.unauthorizedDetails()
        )
      )
    }
    await next()
  }
}
