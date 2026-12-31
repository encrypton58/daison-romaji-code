import { test } from '@japa/runner'
import { romanizeLine, romanizeText } from 'App/Utils/Romaji'

const KANA = /[\u3040-\u30ff\u31f0-\u31ff\uff66-\uff9f]/
const HANGUL = /[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/
const CJK = /[\u4e00-\u9fff\u3400-\u4dbf]/

test.group('Romaji', () => {
  test('romanizeLine: Japanese', async ({ assert }) => {
    const out = await romanizeLine('こんにちは')
    assert.isAbove(out.length, 0)
    assert.isFalse(KANA.test(out))
  }).timeout(180000)

  test('romanizeLine: Korean', async ({ assert }) => {
    const out = await romanizeLine('사랑해')
    assert.isAbove(out.length, 0)
    assert.isFalse(HANGUL.test(out))
  })

  test('romanizeLine: Chinese', async ({ assert }) => {
    const out = await romanizeLine('你好世界')
    assert.match(out, /[a-zA-Z]/)
    assert.isFalse(CJK.test(out))
  })

  test('romanizeLine: English passthrough', async ({ assert }) => {
    assert.equal(await romanizeLine('Hello world'), 'Hello world')
  })

  test('romanizeText: kanji-only line inside Japanese text is treated as Japanese', async ({
    assert,
  }) => {
    const out = await romanizeText('こんにちは\n未来')
    const lines = out.split('\n')
    assert.equal(lines.length, 2)
    assert.isFalse(CJK.test(out))
    assert.isFalse(KANA.test(out))
    assert.include(lines[1].toLowerCase(), 'mirai')
  }).timeout(180000)

  test('romanizeText: preserves line count and English lines', async ({ assert }) => {
    const out = await romanizeText('Hello\n\n안녕하세요')
    const lines = out.split('\n')
    assert.equal(lines.length, 3)
    assert.equal(lines[0], 'Hello')
    assert.equal(lines[1], '')
    assert.isFalse(HANGUL.test(lines[2]))
  })

  test('concurrent first calls both succeed', async ({ assert }) => {
    const [a, b] = await Promise.all([romanizeLine('こんにちは'), romanizeLine('ありがとう')])
    assert.isFalse(KANA.test(a))
    assert.isFalse(KANA.test(b))
    assert.isAbove(a.length, 0)
    assert.isAbove(b.length, 0)
  }).timeout(180000)
})
