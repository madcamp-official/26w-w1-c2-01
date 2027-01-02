import { Link } from 'react-router'

export default function NotFoundPage() {
  return (
    <section className="py-10 text-center text-ivory">
      <h1 className="mb-5 text-2xl font-bold">페이지를 찾을 수 없습니다.</h1>
      <Link className="underline" to="/">메인으로 돌아가기</Link>
    </section>
  )
}