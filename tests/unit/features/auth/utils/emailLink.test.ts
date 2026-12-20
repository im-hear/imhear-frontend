import { describe, expect, it, vi } from 'vitest'
import { readEmailProof } from '@/features/auth/utils/emailLink'
describe('email confirmation fragment', () => {
  it('moves the proof to memory and removes it before routing', () => {
    const history = { state: { position: 1 }, replaceState: vi.fn() }
    expect(
      readEmailProof(
        { pathname: '/auth/confirm', hash: '#token=' + 'A'.repeat(43) },
        history,
      ),
    ).toEqual({ token: 'A'.repeat(43) })
    expect(history.replaceState).toHaveBeenCalledWith(
      history.state,
      '',
      '/auth/confirm',
    )
  })
  it('does not accept arbitrary links or treat a query as a proof', () => {
    const history = { state: null, replaceState: vi.fn() }
    expect(
      readEmailProof(
        {
          pathname: '/auth/confirm',
          hash: '#token=bad&redirect=https://evil.example',
        },
        history,
      ),
    ).toEqual({})
    expect(history.replaceState).toHaveBeenCalledWith(null, '', '/auth/confirm')
    history.replaceState.mockClear()
    expect(
      readEmailProof(
        { pathname: '/home', hash: '#token=' + 'A'.repeat(43) },
        history,
      ),
    ).toEqual({})
    expect(history.replaceState).not.toHaveBeenCalled()
  })
})
