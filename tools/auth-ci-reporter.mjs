import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

// Network traces and DOM snapshots can contain authentication proofs. Export counts only.
export default class AuthCiReporter {
  onBegin(_config, suite) {
    this.total = suite.allTests().length
    this.tests = []
  }

  onTestEnd(test, result) {
    this.tests.push({
      title: test.title,
      status: result.status,
      expectedStatus: test.expectedStatus,
      durationMs: result.duration,
    })
  }

  onEnd(result) {
    const file = process.env.AUTH_CI_REPORT
    if (!file) throw new Error('AUTH_CI_REPORT is required')
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(
      file,
      JSON.stringify({
        status: result.status,
        total: this.total,
        tests: this.tests,
      }),
    )
  }
}
