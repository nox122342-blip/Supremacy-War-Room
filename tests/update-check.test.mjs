import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { getAndroidUpdate } from '../src/updateCheck.ts'

const digest = 'a'.repeat(64)
const release = {
  tag_name: 'v1.2.0',
  assets: [{ name: 'Supremacy-War-Room-Release.apk', digest: `sha256:${digest}` }],
}

test('only newer releases produce a verified Android update', () => {
  assert.deepEqual(getAndroidUpdate(release, '1.1.99'), {
    version: '1.2.0',
    url: 'https://github.com/nox122342-blip/Supremacy-War-Room/releases/download/v1.2.0/Supremacy-War-Room-Release.apk',
    sha256: digest,
  })
  assert.equal(getAndroidUpdate(release, '1.2.0'), null)
  assert.equal(getAndroidUpdate(release, '2.0.0'), null)
})

test('rejects invalid versions and missing or malformed APK checksums', () => {
  assert.throws(() => getAndroidUpdate({ ...release, tag_name: 'v1.2.0-beta' }, '1.0.0'))
  assert.throws(() => getAndroidUpdate({ ...release, assets: [] }, '1.0.0'))
  assert.throws(() => getAndroidUpdate({ ...release, assets: [{ ...release.assets[0], digest: 'sha256:wrong' }] }, '1.0.0'))
})
