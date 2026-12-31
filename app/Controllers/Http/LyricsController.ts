import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import { schema, rules, validator } from '@ioc:Adonis/Core/Validator'
import HttpConstants from 'App/Constants/HttpConstants'
import ServerConstants from 'App/Constants/ServerConstants'
import StatusConstants from 'App/Constants/StatusConstants'
import ApiException from 'App/Exceptions/ApiException'
import ErrorResponse from 'App/Models/ErrorResponse'
import { getMessages, Language } from 'App/Utils/MessageManager'
import { romanizeLine, romanizeText } from 'App/Utils/Romaji'

export const MAX_LYRICS_LENGTH = 20000

const LEADING_TAGS_REGEX = /^((?:\[[^\]]*\])+)\s*(.*)$/
const TIME_TAG_REGEX = /^\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]$/
const KANA_REGEX = /[\u3040-\u30ff\u31f0-\u31ff\uff66-\uff9f]/

export default class LyricsController {
  public async romanize(ctx: HttpContextContract) {
    const { request, response } = ctx
    const m = getMessages(ctx.language)

    const payload = await request.validate({
      schema: schema.create({
        isSync: schema.boolean(),
        lyrics: schema.string({ trim: true }, [rules.maxLength(MAX_LYRICS_LENGTH)]),
      }),
      reporter: validator.reporters.api,
      messages: {
        required: m.required('{{ field }}'),
        boolean: m.boolean('{{ field }}'),
        string: m.string('{{ field }}'),
        maxLength: m.maxLength('{{ field }}', '{{ options.maxLength }}' as any),
      },
    })

    const { isSync, lyrics } = payload

    const result = isSync
      ? await this.romanizeLrc(lyrics, ctx.language)
      : await romanizeText(lyrics)

    return response.status(HttpConstants.SUCCESS_CODE).json({
      statusCode: StatusConstants.SUCCESS_STATUS_CODE,
      message: m.success(),
      resultSet: { lyrics: result },
    })
  }

  private async romanizeLrc(lyrics: string, language: Language): Promise<string> {
    const textHasKana = KANA_REGEX.test(lyrics)
    const output: string[] = []
    let hasTimeLine = false

    for (const line of lyrics.split(/\r?\n/)) {
      const match = line.match(LEADING_TAGS_REGEX)
      if (!match) continue

      const tags = match[1]
      const text = match[2]
      const tagList = tags.match(/\[[^\]]*\]/g) ?? []

      if (tagList.every((tag) => TIME_TAG_REGEX.test(tag))) {
        hasTimeLine = true
        const romanized = text ? await romanizeLine(text, { textHasKana }) : ''
        output.push(`${tags} ${romanized}`)
      } else {
        output.push(line)
      }
    }

    if (!hasTimeLine) {
      this.invalidLrc(language)
    }

    return output.join('\n')
  }

  private invalidLrc(language: Language): never {
    const m = getMessages(language)
    throw new ApiException(
      new ErrorResponse(
        ServerConstants.E_BAD_REQUEST,
        m.invalidLrcFormat(),
        HttpConstants.BAD_REQUEST_CODE,
        m.invalidLrcFormatDetails()
      )
    )
  }
}
