import * as tinyld from 'tinyld'
import Kuroshiro from 'kuroshiro'
import KuromojiAnalyzer from 'kuroshiro-analyzer-kuromoji'
import { romanize as hangulRomanize } from 'es-hangul'
import TinyPinyin from 'tiny-pinyin'

const kuroshiro = new Kuroshiro()
let initPromise: Promise<void> | null = null

const KANA_REGEX = /[\u3040-\u30ff\u31f0-\u31ff\uff66-\uff9f]/
const HANGUL_REGEX = /[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/
const CJK_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf]/

type Script = 'ja' | 'ko' | 'zh' | 'none'

function initKuroshiro(): Promise<void> {
  if (initPromise) return initPromise
  const promise: Promise<void> = kuroshiro.init(new KuromojiAnalyzer()).catch((error) => {
    initPromise = null
    throw error
  })
  initPromise = promise
  return promise
}

function detectScript(line: string, textHasKana: boolean): Script {
  if (KANA_REGEX.test(line)) return 'ja'
  if (HANGUL_REGEX.test(line)) return 'ko'
  if (CJK_REGEX.test(line)) {
    if (textHasKana) return 'ja'
    const lang = tinyld.detect(line, { only: ['ja', 'zh'] })
    return lang === 'ja' ? 'ja' : 'zh'
  }
  return 'none'
}

function normalizeSpaces(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

export async function romanizeLine(
  line: string,
  context?: { textHasKana: boolean }
): Promise<string> {
  const textHasKana = context?.textHasKana ?? KANA_REGEX.test(line)

  switch (detectScript(line, textHasKana)) {
    case 'ja': {
      await initKuroshiro()
      const converted = await kuroshiro.convert(line, { to: 'romaji', mode: 'spaced' })
      return normalizeSpaces(converted)
    }
    case 'ko':
      return normalizeSpaces(hangulRomanize(line))
    case 'zh':
      if (TinyPinyin.isSupported()) {
        return normalizeSpaces(TinyPinyin.convertToPinyin(line, ' ', true))
      }
      return line
    default:
      return line
  }
}

export async function romanizeText(text: string): Promise<string> {
  const textHasKana = KANA_REGEX.test(text)
  const lines = text.split(/\r?\n/)
  const result: string[] = []

  for (const line of lines) {
    result.push(await romanizeLine(line, { textHasKana }))
  }

  return result.join('\n')
}
