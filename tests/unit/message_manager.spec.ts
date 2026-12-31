import { test } from '@japa/runner'
import { getMessages, resolveLanguage } from 'App/Utils/MessageManager'

test.group('MessageManager.resolveLanguage', () => {
  const cases: Array<[string | undefined, 'es' | 'en']> = [
    [undefined, 'en'],
    ['es', 'es'],
    ['es-MX', 'es'],
    ['fr', 'en'],
    ['fr, es;q=0.5', 'es'],
    ['en;q=0.1, es;q=0.9', 'es'],
    ['es;q=0', 'en'],
  ]

  for (const [header, expected] of cases) {
    test(`${JSON.stringify(header)} -> ${expected}`, ({ assert }) => {
      assert.equal(resolveLanguage(header), expected)
    })
  }
})

test.group('MessageManager.getMessages', () => {
  test('returns different texts for es and en', ({ assert }) => {
    const es = getMessages('es')
    const en = getMessages('en')
    assert.notEqual(es.success(), en.success())
    assert.notEqual(es.unauthorized(), en.unauthorized())
    assert.notEqual(es.required('x'), en.required('x'))
  })
})
