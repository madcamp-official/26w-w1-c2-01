import Button from '../components/ui/Button'
import Card from '../components/ui/Card'

export default function LoginPage() {
  const handleGoogleLogin = () => {
    window.location.assign('/api/auth/google')
  }

  return (
    <div className="flex min-h-[65vh] items-center justify-center">
      <Card className="w-full max-w-sm text-center">
        <h1 className="text-2xl font-bold">
          로그인
        </h1>

        <p className="mt-3 text-sm text-gray-500">
          로그인하고 고민 등록과 투표에 참여하세요.
        </p>

        <Button
          variant="secondary"
          className="mt-8 w-full"
          onClick={handleGoogleLogin}
        >
          Google 계정으로 로그인
        </Button>

        <p className="mt-5 text-xs leading-relaxed text-gray-500">
          다른 사용자에게는 실명과 이메일이
          공개되지 않아요.
        </p>
      </Card>
    </div>
  )
}