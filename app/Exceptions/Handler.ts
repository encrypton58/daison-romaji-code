/*
|--------------------------------------------------------------------------
| Http Exception Handler
|--------------------------------------------------------------------------
|
| AdonisJs will forward all exceptions occurred during an HTTP request to
| the following class. You can learn more about exception handling by
| reading docs.
|
*/

import Logger from '@ioc:Adonis/Core/Logger'
import HttpExceptionHandler from '@ioc:Adonis/Core/HttpExceptionHandler'
import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import HttpConstants from 'App/Constants/HttpConstants'
import ServerConstants from 'App/Constants/ServerConstants'
import ApiException from 'App/Exceptions/ApiException'
import ErrorResponse from 'App/Models/ErrorResponse'
import ErrorDetailModel from 'App/Models/ErrorDetailModel'
import { getMessages, resolveLanguage } from 'App/Utils/MessageManager'

const asString = (value: unknown): string => (typeof value === 'string' ? value : String(value ?? ''))

function mapValidationMessages(messages: unknown): ErrorDetailModel[] {
  const details: ErrorDetailModel[] = []

  // API reporter: { errors: [{ rule, field, message }] }
  const errors = (messages as { errors?: unknown } | null | undefined)?.errors
  if (Array.isArray(errors)) {
    for (const item of errors) {
      const e = (item ?? {}) as Record<string, unknown>
      details.push(new ErrorDetailModel(asString(e.rule), asString(e.field), asString(e.message)))
    }
    return details
  }

  // Vanilla reporter: { [field]: string[] }
  if (messages && typeof messages === 'object') {
    for (const [field, list] of Object.entries(messages as Record<string, unknown>)) {
      const items = Array.isArray(list) ? list : [list]
      for (const message of items) {
        details.push(new ErrorDetailModel('validation', field, asString(message)))
      }
    }
  }
  return details
}

export default class ExceptionHandler extends HttpExceptionHandler {
  constructor() {
    super(Logger)
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async handle(error: any, ctx: HttpContextContract) {
    const language = ctx.language ?? resolveLanguage(ctx.request.header('accept-language'))
    const m = getMessages(language)

    if (error instanceof ApiException) {
      return ctx.response.status(error.errorResponse.status).json(error.errorResponse)
    }

    if (error?.code === 'E_VALIDATION_FAILURE') {
      const errorResponse = new ErrorResponse(
        ServerConstants.E_FIELDS_REQUIRED,
        m.fieldsRequired(),
        HttpConstants.UNPROCESSABLE_ENTITY_CODE_HTTP,
        m.fieldsRequiredDetails()
      )
      errorResponse.setMore(mapValidationMessages(error.messages))
      return ctx.response.status(HttpConstants.UNPROCESSABLE_ENTITY_CODE_HTTP).json(errorResponse)
    }

    const status = error?.status
    if (typeof status !== 'number' || status >= 500) {
      this.logger.error(error)
      const errorResponse = new ErrorResponse(
        ServerConstants.E_INTERNAL_ERROR,
        m.internalError(),
        HttpConstants.INTERNAL_SERVER_ERROR_CODE,
        m.internalErrorDetails()
      )
      return ctx.response.status(HttpConstants.INTERNAL_SERVER_ERROR_CODE).json(errorResponse)
    }

    // Cualquier otro error 4xx (ruta inexistente, JSON mal formado, body muy grande...)
    // se responde siempre en JSON con el formato ErrorResponse, nunca en HTML.
    return ctx.response.status(status).json(this.clientError(error, status, ctx))
  }

  private clientError(error: any, status: number, ctx: HttpContextContract): ErrorResponse {
    const m = getMessages(ctx.language ?? resolveLanguage(ctx.request.header('accept-language')))

    if (error?.code === 'E_ROUTE_NOT_FOUND') {
      return new ErrorResponse(
        ServerConstants.E_NOT_FOUND,
        m.notFound(),
        HttpConstants.NOT_FOUND_CODE,
        m.notFoundDetails(ctx.request.method(), ctx.request.url())
      )
    }

    if (error instanceof SyntaxError || error?.type === 'entity.parse.failed') {
      return new ErrorResponse(
        ServerConstants.E_INVALID_JSON,
        m.invalidJson(),
        status,
        m.invalidJsonDetails()
      )
    }

    if (error?.code === 'E_REQUEST_ENTITY_TOO_LARGE') {
      return new ErrorResponse(
        ServerConstants.E_PAYLOAD_TOO_LARGE,
        m.payloadTooLarge(),
        status,
        m.payloadTooLargeDetails()
      )
    }

    if (status === HttpConstants.NOT_FOUND_CODE) {
      return new ErrorResponse(
        ServerConstants.E_NOT_FOUND,
        m.notFound(),
        status,
        m.notFoundDetails(ctx.request.method(), ctx.request.url())
      )
    }

    return new ErrorResponse(ServerConstants.E_BAD_REQUEST, m.badRequest(), status, m.badRequestDetails())
  }
}
