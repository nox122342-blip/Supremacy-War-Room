export type AppUpdate = { version: string; url: string; sha256: string }

function parseVersion(value: string) {
  if (!/^v?\d+\.\d+\.\d+$/i.test(value)) return null
  const parts = value.replace(/^v/i, '').split('.').map(Number)
  return parts.every(Number.isSafeInteger) ? parts : null
}

export function getAndroidUpdate(release: {
  tag_name?: string
  assets?: { name: string; digest?: string }[]
}, currentVersion: string): AppUpdate | null {
  if (!release.tag_name) throw new Error('The latest release has no version.')
  const next = parseVersion(release.tag_name)
  const current = parseVersion(currentVersion)
  if (!next || !current) throw new Error('The update version is invalid.')
  const newer = next.some((part, index) => part > current[index] && next.slice(0, index).every((previous, i) => previous === current[i]))
  if (!newer) return null
  const asset = release.assets?.find((item) => item.name === 'Supremacy-War-Room-Release.apk')
  if (!asset || !asset.digest?.match(/^sha256:[a-f0-9]{64}$/i)) {
    throw new Error('The latest Android release is missing its APK or checksum.')
  }
  const version = release.tag_name.replace(/^v/i, '')
  return {
    version,
    url: `https://github.com/nox122342-blip/Supremacy-War-Room/releases/download/v${version}/Supremacy-War-Room-Release.apk`,
    sha256: asset.digest.slice(7),
  }
}
