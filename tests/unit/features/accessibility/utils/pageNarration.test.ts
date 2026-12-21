import { afterEach, describe, expect, it } from 'vitest'
import {
  collectPageNarration,
  splitPageNarration,
} from '@/features/accessibility/utils/pageNarration'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('explicit whole-page narration snapshot', () => {
  it('keeps body order and bottom content while omitting hidden content and private form values', () => {
    document.body.innerHTML = `<main><h1>내 모의자산</h1><p>1,000,000원 · 기준 10:30</p><p hidden>숨김 데이터</p><p style="display:none">안 보이는 내용</p><p aria-hidden="true">장식 내용</p><span class="sr-only">중복 안내</span><div data-read-exclude>내부 상태</div><label>비밀번호<input type="password" value="PrivatePassword"></label><input value="PrivateEmail"><textarea>작성 중 비공개 질문</textarea><details><summary>접힌 내역</summary><p>아직 펼치지 않은 내역</p></details><p style="margin-top:3000px">마지막 주문 내역</p></main>`
    const text = collectPageNarration(document.querySelector('main')!).join(' ')
    expect(text).toContain('내 모의자산')
    expect(text.indexOf('1,000,000원')).toBeLessThan(
      text.indexOf('마지막 주문 내역'),
    )
    for (const excluded of [
      '숨김 데이터',
      '안 보이는 내용',
      '장식 내용',
      '중복 안내',
      '내부 상태',
      'PrivatePassword',
      'PrivateEmail',
      '작성 중 비공개 질문',
      '아직 펼치지 않은 내역',
    ])
      expect(text).not.toContain(excluded)
    expect(text).toContain('접힌 내역')
  })
  it('includes opened details and readable image descriptions', () => {
    document.body.innerHTML =
      '<main><details open><summary>자료</summary><p>펼친 자료</p></details><img alt="위험 설명"><svg aria-label="가격 차트"></svg></main>'
    expect(
      collectPageNarration(document.querySelector('main')!).join(' '),
    ).toContain('펼친 자료')
    expect(
      collectPageNarration(document.querySelector('main')!).join(' '),
    ).toContain('위험 설명')
  })
  it('splits a long snapshot without discarding the end or changing source characters', () => {
    const text =
      '시세 기준과 위험을 확인해주세요. '.repeat(80) + '마지막 안내입니다.'
    const chunks = splitPageNarration([text])
    expect(chunks.length).toBeGreaterThan(5)
    expect(chunks.every((chunk) => chunk.length <= 220)).toBe(true)
    expect(chunks.join('').replace(/\s/g, '')).toBe(text.replace(/\s/g, ''))
    expect(chunks.at(-1)).toContain('마지막 안내입니다.')
  })
})
