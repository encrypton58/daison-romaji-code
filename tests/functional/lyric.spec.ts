import { test } from '@japa/runner'
import Env from '@ioc:Adonis/Core/Env'
import { getMessages } from 'App/Utils/MessageManager'
import { japaneseLyrics, koreanLyrics, mixedLyrics, plainLyrics } from '../fixtures/lyrics'

const URL = 'api/v1/lyrics'
const API_KEY = Env.get('ANDROID_APP_KEY') as string
const KANA = /[\u3040-\u30ff\u31f0-\u31ff\uff66-\uff9f]/
const HANGUL = /[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/
const CJK = /[\u4e00-\u9fff\u3400-\u4dbf]/
const TIMESTAMP = /^\[\d{2}:\d{2}\.\d{2}\]/

function post(client: any, body?: unknown, opts: { key?: string | null; lang?: string } = {}) {
  const request = client.post(URL).header('accept-language', opts.lang ?? 'es')
  const key = opts.key === undefined ? API_KEY : opts.key
  if (key !== null) request.header('x-api-key', key)
  if (body !== undefined) request.json(body)
  return request
}

function timestampedLines(text: string): string[] {
  return text.split(/\r?\n/).filter((line) => TIMESTAMP.test(line))
}

function assertValidation(response: any, assert: any) {
  response.assertStatus(422)
  const body = response.body()
  assert.equal(body.type, 'E_FIELDS_REQUIRED')
  assert.equal(body.status, 422)
  assert.isArray(body.more)
  assert.isAbove(body.more.length, 0)
  for (const item of body.more) {
    assert.isString(item.code)
    assert.isString(item.field)
    assert.isString(item.message)
  }
}

test.group('Lyrics - authentication', () => {
  test('401 without x-api-key (es)', async ({ client }) => {
    const response = await post(client, { isSync: false, lyrics: 'hola' }, { key: null })
    response.assertStatus(401)
    response.assertBodyContains({
      type: 'E_UNAUTHORIZED',
      status: 401,
      title: getMessages('es').unauthorized(),
    })
  })

  test('401 with wrong x-api-key (en)', async ({ client }) => {
    const response = await post(
      client,
      { isSync: false, lyrics: 'hello' },
      { key: 'wrong-key', lang: 'en' }
    )
    response.assertStatus(401)
    response.assertBodyContains({
      type: 'E_UNAUTHORIZED',
      status: 401,
      title: getMessages('en').unauthorized(),
    })
  })
})

test.group('Lyrics - validation', () => {
  test('422 for empty object', async ({ client, assert }) => {
    assertValidation(await post(client, {}), assert)
  })

  test('422 for no body', async ({ client, assert }) => {
    assertValidation(await post(client), assert)
  })

  test('422 for unrelated fields', async ({ client, assert }) => {
    assertValidation(await post(client, { test: true }), assert)
  })

  test('422 when isSync is not boolean', async ({ client, assert }) => {
    assertValidation(await post(client, { isSync: 'yes', lyrics: 'hello' }), assert)
  })

  test('422 when lyrics exceed 20000 chars', async ({ client, assert }) => {
    const response = await post(client, { isSync: false, lyrics: 'a'.repeat(20001) })
    assertValidation(response, assert)
  })
})

test.group('Lyrics - invalid LRC', () => {
  test('400 for isSync true without time tags', async ({ client }) => {
    const response = await post(client, { isSync: true, lyrics: 'lksfijssldaskmidng' })
    response.assertStatus(400)
    response.assertBodyContains({ type: 'E_BAD_REQUEST', status: 400 })
  })

  test('400 when timestamp appears only mid-line', async ({ client }) => {
    const response = await post(client, { isSync: true, lyrics: 'foo [00:01.00] bar' })
    response.assertStatus(400)
    response.assertBodyContains({ type: 'E_BAD_REQUEST', status: 400 })
  })
})

test.group('Lyrics - romanization', () => {
  test('Japanese LRC is romanized line by line', async ({ client, assert }) => {
    const response = await post(client, { isSync: true, lyrics: japaneseLyrics })
    response.assertStatus(200)
    const body = response.body()
    assert.equal(body.statusCode, 0)
    assert.equal(body.message, getMessages('es').success())

    const output: string = body.resultSet.lyrics
    const inputLines = timestampedLines(japaneseLyrics)
    const outputLines = output.split('\n')
    assert.equal(outputLines.length, inputLines.length)
    outputLines.forEach((line, i) => {
      assert.isTrue(line.startsWith(inputLines[i].slice(0, 10)), `timestamp lost: ${line}`)
    })
    assert.isFalse(KANA.test(output))
    assert.include(output, 'Babe I love U')
  }).timeout(180000)

  test('Mixed English and Japanese LRC', async ({ client, assert }) => {
    const response = await post(client, { isSync: true, lyrics: mixedLyrics })
    response.assertStatus(200)
    const output: string = response.body().resultSet.lyrics
    assert.isFalse(KANA.test(output))
    assert.include(output, "[00:01.45] Tonight, we celebrate our love")
    assert.include(output, "[00:05.28] After all this time, we're still together")
    assert.equal(output.split('\n').length, timestampedLines(mixedLyrics).length)
  }).timeout(180000)

  test('Korean LRC', async ({ client, assert }) => {
    const response = await post(client, { isSync: true, lyrics: koreanLyrics })
    response.assertStatus(200)
    const output: string = response.body().resultSet.lyrics
    assert.isFalse(HANGUL.test(output))
    const inputLines = timestampedLines(koreanLyrics)
    const outputLines = output.split('\n')
    assert.equal(outputLines.length, inputLines.length)
    outputLines.forEach((line, i) => {
      assert.isTrue(line.startsWith(inputLines[i].slice(0, 10)))
    })
  }).timeout(60000)

  test('Metadata tags are kept unchanged', async ({ client, assert }) => {
    const lyrics = '[ar:Artist]\n[ti:Title]\n[00:01.00] こんにちは'
    const response = await post(client, { isSync: true, lyrics })
    response.assertStatus(200)
    const lines: string[] = response.body().resultSet.lyrics.split('\n')
    assert.equal(lines.length, 3)
    assert.equal(lines[0], '[ar:Artist]')
    assert.equal(lines[1], '[ti:Title]')
    assert.isTrue(lines[2].startsWith('[00:01.00] '))
    assert.isAbove(lines[2].length, '[00:01.00] '.length)
    assert.isFalse(KANA.test(lines[2]))
  }).timeout(180000)

  test('Multiple timestamps on one line', async ({ client, assert }) => {
    const lyrics = '[00:01.00][00:20.00] こんにちは'
    const response = await post(client, { isSync: true, lyrics })
    response.assertStatus(200)
    const output: string = response.body().resultSet.lyrics
    assert.isTrue(output.startsWith('[00:01.00][00:20.00] '))
    assert.isFalse(output.slice('[00:01.00][00:20.00] '.length).includes('['))
    assert.isFalse(KANA.test(output))
  }).timeout(180000)

  test('CRLF input keeps line count', async ({ client, assert }) => {
    const lyrics = '[00:01.00] Hello\r\n[00:02.00] こんにちは\r\n[00:03.00] World'
    const response = await post(client, { isSync: true, lyrics })
    response.assertStatus(200)
    const output: string = response.body().resultSet.lyrics
    const lines = output.split('\n')
    assert.equal(lines.length, 3)
    assert.isFalse(output.includes('\r'))
    assert.equal(lines[0], '[00:01.00] Hello')
    assert.equal(lines[2], '[00:03.00] World')
    assert.isFalse(KANA.test(output))
  }).timeout(180000)

  test('Empty timestamp line', async ({ client, assert }) => {
    const response = await post(client, { isSync: true, lyrics: '[00:10.00]' })
    response.assertStatus(200)
    assert.equal(response.body().resultSet.lyrics, '[00:10.00] ')
  })

  test('Plain Japanese text keeps line count', async ({ client, assert }) => {
    const response = await post(client, { isSync: false, lyrics: plainLyrics })
    response.assertStatus(200)
    const output: string = response.body().resultSet.lyrics
    assert.isFalse(KANA.test(output))
    assert.equal(output.split('\n').length, plainLyrics.split('\n').length)
  }).timeout(180000)

  test('Plain English text is unchanged', async ({ client, assert }) => {
    const lyrics = 'Hello world\nThis is a test'
    const response = await post(client, { isSync: false, lyrics })
    response.assertStatus(200)
    assert.equal(response.body().resultSet.lyrics, lyrics)
  })

  test('Chinese plain text becomes pinyin', async ({ client, assert }) => {
    const response = await post(client, { isSync: false, lyrics: '你好世界' })
    response.assertStatus(200)
    const output: string = response.body().resultSet.lyrics
    assert.match(output, /[a-zA-Z]/)
    assert.isFalse(CJK.test(output))
  })
})

test.group('Lyrics - message language', () => {
  test('Accept-Language es-MX;q=0.9, en;q=0.8 returns Spanish', async ({ client, assert }) => {
    const response = await post(
      client,
      { isSync: false, lyrics: 'Hello' },
      { lang: 'es-MX;q=0.9, en;q=0.8' }
    )
    response.assertStatus(200)
    assert.equal(response.body().message, getMessages('es').success())
  })

  test('Accept-Language en returns English', async ({ client, assert }) => {
    const response = await post(client, { isSync: false, lyrics: 'Hello' }, { lang: 'en' })
    response.assertStatus(200)
    assert.equal(response.body().message, getMessages('en').success())
  })
})

test.group('Errors - always JSON', () => {
  const BASE = `http://127.0.0.1:${Env.get('PORT')}`

  test('404 for an unknown route returns JSON (es)', async ({ client, assert }) => {
    const response = await client.get('api/v1/no-existe').header('accept-language', 'es')
    response.assertStatus(404)
    response.assertBodyContains({ type: 'E_NOT_FOUND', status: 404, title: getMessages('es').notFound() })
    assert.include(response.header('content-type'), 'application/json')
  })

  test('404 returns JSON even when the client asks for HTML', async ({ client, assert }) => {
    const response = await client.get('nope').header('accept', 'text/html').header('accept-language', 'en')
    response.assertStatus(404)
    assert.include(response.header('content-type'), 'application/json')
    response.assertBodyContains({ type: 'E_NOT_FOUND', status: 404, title: getMessages('en').notFound() })
  })

  test('GET on the lyrics endpoint returns a JSON 404', async ({ client }) => {
    const response = await client.get(URL)
    response.assertStatus(404)
    response.assertBodyContains({ type: 'E_NOT_FOUND', status: 404 })
  })

  test('malformed JSON body returns a JSON 400', async ({ assert }) => {
    const response = await fetch(`${BASE}/${URL}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': API_KEY, 'accept-language': 'es' },
      body: '{roto',
    })
    assert.equal(response.status, 400)
    assert.include(response.headers.get('content-type') ?? '', 'application/json')
    const body = (await response.json()) as Record<string, unknown>
    assert.equal(body.type, 'E_INVALID_JSON')
    assert.equal(body.status, 400)
    assert.equal(body.title, getMessages('es').invalidJson())
  })

  test('body over the JSON limit returns a JSON 413', async ({ client }) => {
    const response = await post(client, { isSync: false, lyrics: 'a'.repeat(300 * 1024) })
    response.assertStatus(413)
    response.assertBodyContains({ type: 'E_PAYLOAD_TOO_LARGE', status: 413 })
  })
})
