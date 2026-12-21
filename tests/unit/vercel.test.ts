import { describe, expect, it } from 'vitest'
import { routes } from '@/app/router'
import config from '../../vercel.json'

describe('Vercel 배포 경로', () => {
  const [api, spa] = config.rewrites

  it('API 요청은 경로를 유지하며 고정된 HTTPS 원본으로만 전달한다', () => {
    expect(config.rewrites).toHaveLength(2)
    expect(api.source).toBe('/api/v1/:path*')
    const target = new URL(api.destination)
    expect(target.protocol).toBe('https:')
    expect(target.host).toMatch(/^\d+\.\d+\.\d+\.\d+$/)
    expect(api.destination).toBe(target.origin + api.source)
    expect(config.headers).toContainEqual({
      source: api.source,
      headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
    })
  })

  // The SPA rule is a single regex group, without Vercel parameter tokens.
  const shell = new RegExp('^' + spa.source + '$')
  it('Vue 화면의 직접 접근과 새로고침을 지원한다', () => {
    expect(spa.destination).toBe('/index.html')
    for (const { path } of routes) {
      if (path === '/' || path.includes(':pathMatch')) continue
      const example = path.replace(/:\w+/g, '005930')
      expect(example).toMatch(shell)
    }
  })

  it.each([
    '/api',
    '/api/v1/auth/csrf',
    '/api/v1/quotes/005930/stream',
    '/api/v2/unknown',
    '/assets/missing.js',
    '/sw.js',
    '/manifest.webmanifest',
    '/actuator/health',
  ])('%s 요청에 SPA 문서를 반환하지 않는다', (path) => {
    expect(path).not.toMatch(shell)
  })
})
