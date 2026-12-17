import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  assertAuthReport,
  mailpitPort,
  reusableImage,
  assertImageRevision,
} from './auth-ci-contract.mjs'

const passing = () => ({
  status: 'passed',
  total: 2,
  tests: Array.from({ length: 2 }, () => ({
    status: 'passed',
    expectedStatus: 'passed',
  })),
})
test('gate accepts a complete passing report', () => {
  assert.deepEqual(assertAuthReport(passing(), 2), { total: 2, passed: 2 })
})
test('gate rejects missing tests, skips, expected failures and interrupted runs', () => {
  for (const status of ['skipped', 'failed', 'timedOut', 'interrupted']) {
    const report = passing()
    report.tests[0].status = status
    assert.throws(() => assertAuthReport(report, 2))
  }
  const fewer = passing()
  fewer.tests.pop()
  assert.throws(() => assertAuthReport(fewer, 2))
  assert.throws(() => assertAuthReport(passing(), 3))
  const expectedFailure = passing()
  expectedFailure.tests[0].expectedStatus = 'failed'
  assert.throws(() => assertAuthReport(expectedFailure, 2))
  assert.throws(() =>
    assertAuthReport({ ...passing(), status: 'interrupted' }, 2),
  )
})
test('mail target cannot be configured to an external SMTP/API endpoint', () => {
  assert.equal(mailpitPort(), '18035')
  assert.equal(mailpitPort('18036'), '18036')
  for (const value of ['443', '25', 'example.com', '18035/path'])
    assert.throws(() => mailpitPort(value))
})

test('image reuse rejects option injection and images from another source revision', () => {
  assert.equal(reusableImage(undefined), undefined)
  assert.equal(reusableImage('imhear-frontend:ci'), 'imhear-frontend:ci')
  for (const value of [
    '--format=unsafe',
    'image with spaces',
    '../image',
    'UPPERCASE',
  ])
    assert.throws(() => reusableImage(value))
  const revision = 'a'.repeat(40)
  const metadata = {
    Id: 'sha256:' + 'b'.repeat(64),
    Config: { Labels: { 'org.opencontainers.image.revision': revision } },
  }
  assert.equal(assertImageRevision(metadata, revision), metadata.Id)
  assert.throws(() => assertImageRevision(metadata, 'c'.repeat(40)))
  assert.throws(() => assertImageRevision({}, revision))
  assert.throws(() =>
    assertImageRevision({ ...metadata, Id: 'unverified' }, revision),
  )
})
