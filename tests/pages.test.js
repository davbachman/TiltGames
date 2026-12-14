import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {renderPage} from '../pages.js'

for (const name of ['index','bowl','drive','boat','bubble']) {
  test(name + ' includes its layout without separate stylesheet requests', () => {
    const page = renderPage(name + '.html','test-release')
    const entry = name === 'index' ? 'menu' : name
    const sheets = name === 'boat' ? ['common','drive','boat'] : ['common',entry]
    const styles = [...page.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1].trim())
    assert.deepEqual(styles,sheets.map(css => readFileSync(css + '.css','utf8').trim()))
    assert.doesNotMatch(page,/<link[^>]+stylesheet|@import/i)
    assert.ok(page.includes('src="assets/' + entry + '.js?v=test-release"'))
    if (name === 'index') {
      for (const game of ['bowl','drive','boat','bubble']) {
        assert.ok(page.includes('href="' + game + '.html?v=test-release"'))
      }
    }
  })
}
