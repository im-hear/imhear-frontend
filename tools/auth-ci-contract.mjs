export function assertAuthReport(report, minimum) {
  if (
    report.status !== 'passed' ||
    !Number.isInteger(report.total) ||
    report.total < minimum ||
    !Array.isArray(report.tests) ||
    report.tests.length !== report.total ||
    report.tests.some(
      (test) => test.status !== 'passed' || test.expectedStatus !== 'passed',
    )
  ) {
    throw new Error(
      'Authentication gate requires every selected test to pass without skips or expected failures',
    )
  }
  return { total: report.total, passed: report.tests.length }
}

export function mailpitPort(value = '18035') {
  if (!['18035', '18036'].includes(value))
    throw new Error('Only isolated Mailpit ports 18035/18036 are allowed')
  return value
}

export function reusableImage(value) {
  if (value === undefined || value === '') return undefined
  if (!/^[a-z0-9][a-z0-9._/:@-]{0,199}$/.test(value))
    throw new Error('Invalid reusable authentication image reference')
  return value
}

export function assertImageRevision(metadata, revision) {
  if (
    !/^sha256:[0-9a-f]{64}$/.test(metadata?.Id ?? '') ||
    metadata?.Config?.Labels?.['org.opencontainers.image.revision'] !== revision
  )
    throw new Error('Reusable image must match the tested source revision')
  return metadata.Id
}
