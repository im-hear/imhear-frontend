import { AppError } from '@/lib/http'
export function authMessage(error: unknown): string {
  if (!(error instanceof AppError))
    return '진행하지 못했어요. 잠시 후 다시 시도해 주세요.'
  switch (error.code) {
    case 'LOGIN_INPUT_REQUIRED':
      return '이메일과 비밀번호를 입력해 주세요.'
    case 'AUTHENTICATION_FAILED':
      return '이메일 또는 비밀번호를 확인해 주세요.'
    case 'PASSWORD_REAUTHENTICATION_FAILED':
      return '현재 비밀번호를 다시 확인해 주세요.'
    case 'PASSKEY_REQUIRED':
      return '계좌·주문을 이용하려면 간편인증을 먼저 등록해 주세요.'
    case 'PASSKEY_INSECURE_CONTEXT':
      return '기기 인증은 보안 연결에서 사용할 수 있어요. HTTPS 주소로 접속해 주세요.'
    case 'EMAIL_VERIFICATION_INVALID':
      return '확인 링크를 사용할 수 없어요. 가장 최근 메일을 열거나 새 메일을 받아 주세요.'
    case 'AUTHENTICATION_REQUIRED':
    case 'SESSION_EXPIRED':
    case 'ACCESS_TOKEN_INVALID':
    case 'REFRESH_TOKEN_INVALID':
    case 'REFRESH_TOKEN_REUSED':
      return '로그인 시간이 끝났어요. 다시 로그인해 주세요.'
    case 'AUTH_REQUEST_TOO_LARGE':
      return '입력한 내용이 너무 길어요. 내용을 줄여 다시 시도해 주세요.'
    case 'ACCESS_DENIED':
      return '이 작업을 이용할 권한이 없어요.'
    case 'INVALID_RESPONSE':
      return '서버 응답을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.'
    case 'MEMBER_INPUT_INVALID':
      return '입력한 항목을 확인해 주세요.'
    case 'PASSKEY_CANCELLED':
      return '기기 인증이 완료되지 않았어요. 준비되면 다시 눌러 주세요.'
    case 'PASSKEY_UNAVAILABLE':
      return '이 환경에서는 패스키를 사용할 수 없어요. 지원하는 브라우저나 다른 기기로 접속해 주세요.'
    case 'PASSKEY_ORIGIN_MISMATCH':
      return '패스키를 등록한 서비스 주소로 접속해 주세요. 로컬 테스트에서는 localhost 주소를 사용해 주세요.'
    case 'PASSKEY_ALREADY_REGISTERED':
      return '이미 간편인증이 등록돼 있어요. 등록한 기기로 인증해 주세요.'
    case 'ACCOUNT_ALREADY_REGISTERED':
      return '이미 가입한 이메일이에요. 로그인하거나 비밀번호 찾기를 이용해 주세요.'
    case 'EMAIL_VERIFICATION_CONTEXT_MISMATCH':
      return '다른 탭에서 이메일 확인 대상이 바뀌었어요. 사용할 이메일을 다시 확인해 주세요.'
    case 'ACCOUNT_NOT_FOUND':
      return '가입한 계정이 없어요. 이메일 주소를 확인하거나 회원가입해 주세요.'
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
    case 'REQUEST_TIMEOUT':
      return '응답이 늦어지고 있어요. 처리 결과를 확인한 뒤 다시 시도해 주세요.'
    case 'AUTH_NOT_ENABLED':
    case 'AUTH_SERVICE_UNAVAILABLE':
      return '인증 서비스에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.'
    default:
      return '진행하지 못했어요. 잠시 후 다시 시도해 주세요.'
  }
}
