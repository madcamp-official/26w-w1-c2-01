import { Link } from 'react-router'
import { MessageSquarePlus, Vote } from 'lucide-react'
import Card from '../components/ui/Card'

export default function HomePage() {
  return (
    <section>
        <h1 className="text-3xl font-bold leading-tight text-center">
            혼자 결정하기 어려운 고민
        </h1>

        <p className="mt-3 text-gray-500 text-center">
            고민을 나누고, 다른 사람의 선택을 받아보세요.
        </p>
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <MessageSquarePlus size={28} aria-hidden="true" />

          <h2 className="mt-4 text-xl font-bold">
            고민 등록하기
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            다른 사람에게 내 선택을 맡겨보세요.
          </p>

          <Link
            to="/create"
            className="
              mt-6 block rounded-lg bg-gray-900
              px-5 py-3 text-center text-white
              hover:bg-gray-700
            "
          >
            고민 등록
          </Link>
        </Card>

        <Card>
          <Vote size={28} aria-hidden="true" />

          <h2 className="mt-4 text-xl font-bold">
            투표 참여하기
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            다른 사람의 고민을 함께 결정해 주세요.
          </p>

          <Link
            to="/match"
            className="
              mt-6 block rounded-lg bg-gray-900
              px-5 py-3 text-center text-white
              hover:bg-gray-700
            "
          >
            투표 참여
          </Link>
        </Card>
      </div>

      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">
            지난 고민
          </h2>

          <Link
            to="/archive"
            className="text-sm text-gray-500 hover:text-gray-900"
          >
            전체 보기 →
          </Link>
        </div>

        <Card className="mt-4">
          <p className="text-sm text-gray-500">
            아직 표시할 고민이 없습니다.
          </p>
        </Card>
      </section>
    </section>
  )
}