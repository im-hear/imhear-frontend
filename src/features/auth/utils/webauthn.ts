import { stopAudio } from '@/features/accessibility/stores/audio'
import { AppError, record } from '@/lib/http'
import type { Ceremony } from '@/features/auth/api/auth'
function decode(value: unknown): ArrayBuffer {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,16000}$/.test(value))
    throw new AppError('INVALID_RESPONSE')
  let binary: string
  try {
    binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'))
  } catch {
    throw new AppError('INVALID_RESPONSE')
  }
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes.buffer
}
function encode(value: ArrayBuffer): string {
  return btoa(
    Array.from(new Uint8Array(value), (byte) => String.fromCharCode(byte)).join(
      '',
    ),
  )
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '')
}
export function passkeysAvailable(): boolean {
  return (
    window.isSecureContext &&
    typeof window.PublicKeyCredential === 'function' &&
    !!navigator.credentials
  )
}
function serialize(value: Credential | null): unknown {
  if (!(value instanceof PublicKeyCredential))
    throw new AppError('PASSKEY_CANCELLED')
  const response = value.response
  const common = {
    id: value.id,
    rawId: encode(value.rawId),
    type: value.type,
    clientExtensionResults: value.getClientExtensionResults(),
  }
  if (response instanceof AuthenticatorAttestationResponse)
    return {
      ...common,
      response: {
        clientDataJSON: encode(response.clientDataJSON),
        attestationObject: encode(response.attestationObject),
        transports: response.getTransports?.() ?? [],
      },
    }
  if (response instanceof AuthenticatorAssertionResponse)
    return {
      ...common,
      response: {
        clientDataJSON: encode(response.clientDataJSON),
        authenticatorData: encode(response.authenticatorData),
        signature: encode(response.signature),
        userHandle: response.userHandle ? encode(response.userHandle) : null,
      },
    }
  throw new AppError('INVALID_RESPONSE')
}
function failure(error: unknown): never {
  if (error instanceof AppError) throw error
  if (
    error instanceof DOMException &&
    ['NotAllowedError', 'AbortError'].includes(error.name)
  )
    throw new AppError('PASSKEY_CANCELLED')
  if (error instanceof DOMException && error.name === 'InvalidStateError')
    throw new AppError('PASSKEY_ALREADY_REGISTERED')
  if (error instanceof DOMException && error.name === 'SecurityError')
    throw new AppError('PASSKEY_ORIGIN_MISMATCH')
  throw new AppError('PASSKEY_UNAVAILABLE')
}
export async function registerPasskey(options: Ceremony): Promise<unknown> {
  if (!window.isSecureContext) throw new AppError('PASSKEY_INSECURE_CONTEXT')
  if (!passkeysAvailable()) throw new AppError('PASSKEY_UNAVAILABLE')
  const user = record(options.publicKey.user),
    rp = record(options.publicKey.rp)
  if (!user || !rp || rp.id !== location.hostname)
    throw new AppError('PASSKEY_ORIGIN_MISMATCH')
  try {
    stopAudio()
    return serialize(
      await navigator.credentials.create({
        publicKey: {
          ...options.publicKey,
          challenge: decode(options.publicKey.challenge),
          user: { ...user, id: decode(user.id) },
        } as PublicKeyCredentialCreationOptions,
      }),
    )
  } catch (error) {
    return failure(error)
  }
}
export async function authenticatePasskey(
  options: Ceremony,
  signal?: AbortSignal,
): Promise<unknown> {
  if (!window.isSecureContext) throw new AppError('PASSKEY_INSECURE_CONTEXT')
  if (!passkeysAvailable()) throw new AppError('PASSKEY_UNAVAILABLE')
  if (options.publicKey.rpId !== location.hostname)
    throw new AppError('PASSKEY_ORIGIN_MISMATCH')
  try {
    stopAudio()
    return serialize(
      await navigator.credentials.get({
        signal,
        publicKey: {
          ...options.publicKey,
          challenge: decode(options.publicKey.challenge),
          allowCredentials: Array.isArray(options.publicKey.allowCredentials)
            ? options.publicKey.allowCredentials.map((value) => {
                const descriptor = record(value)
                if (!descriptor || descriptor.type !== 'public-key')
                  throw new AppError('INVALID_RESPONSE')
                return {
                  type: 'public-key' as const,
                  id: decode(descriptor.id),
                }
              })
            : [],
        } as PublicKeyCredentialRequestOptions,
      }),
    )
  } catch (error) {
    return failure(error)
  }
}
