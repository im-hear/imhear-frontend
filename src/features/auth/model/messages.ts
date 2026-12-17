import { AppError } from '../../../shared/api/http'
export function authMessage(error: unknown): string {
  if (!(error instanceof AppError))
    return '진행하지 못했어요. 잠시 후 다시 시도해 주세요.'
  switch (error.code) {
    case 'PASSKEY_CANCELLED':
      return '기기 인증이 완료되지 않았어요. 준비되면 다시 눌러 주세요.'
    case 'PASSKEY_UNAVAILABLE':
      return '이 환경에서는 패스키를 사용할 수 없어요. 지원하는 브라우저나 다른 기기로 접속해 주세요.'
    case 'PASSKEY_ORIGIN_MISMATCH':
      return '패스키를 등록한 서비스 주소로 접속해 주세요. 로컬 테스트에서는 localhost 주소를 사용해 주세요.'
    case 'PASSKEY_ALREADY_REGISTERED':
      return '이미 등록된 패스키예요. 로그인하거나 다른 패스키를 사용해 주세요.'
    case 'ACCOUNT_ALREADY_REGISTERED':
      return '이미 가입한 이메일이에요. 패스키로 로그인하거나 계정을 복구해 주세요.'
    case 'RECOVERY_PROOF_INVALID':
      return '복구 코드를 확인해 주세요. 저장한 코드를 복사해 붙여넣을 수 있어요.'
    case 'PASSKEY_FLOW_EXPIRED':
      return '확인 시간이 만료되었어요. 이메일 확인 또는 기기 인증을 다시 시작해 주세요.'
    case 'PASSKEY_VERIFICATION_FAILED':
      return '패스키를 확인하지 못했어요. 다시 시도하거나 계정을 복구해 주세요.'
    case 'AUTH_RATE_LIMITED':
      return '요청이 많아요. 잠시 후 다시 시도해 주세요.'
    case 'CSRF_REJECTED':
      return '보안 확인 시간이 만료되었어요. 화면을 새로고침한 뒤 다시 진행해 주세요.'
    case 'NETWORK_ERROR':
    case 'REQUEST_CANCELLED':
      return '연결을 확인하고 다시 시도해 주세요.'
    case 'AUTH_NOT_ENABLED':
    case 'AUTH_SERVICE_UNAVAILABLE':
      return '인증 서비스에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.'
    default:
      return '진행하지 못했어요. 잠시 후 다시 시도해 주세요.'
  }
}
