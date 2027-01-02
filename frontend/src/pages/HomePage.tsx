import AccountButton from '../components/AccountButton'
import { Link } from 'react-router'

import { useAuth } from '../components/auth'

export default function HomePage() {
  const { open } = useAuth()
  return <section className="decision-cover">
    <div className="absolute top-4 right-5 z-10"><AccountButton /></div>
    <div className="w-full px-5 text-center">
      <h1 className="font-display text-[clamp(3.5rem,7vw,6.125rem)] leading-[1.45] font-bold">결정청</h1>
      <p className="mt-4 text-balance text-lg leading-[1.45] sm:text-2xl sm:leading-[1.45]">사소한 고민, 익명의 배심원에게 맡겨보세요.</p>
      <nav aria-label="주요 서비스" className="mx-auto mt-12 sm:mt-[50px] grid w-full max-w-[350px] gap-[17px]">
        <Link className="decision-primary grid min-h-[66px] place-items-center rounded px-5 text-lg font-bold" to="/archive">사건 기록실 입장</Link>
        <button className="decision-secondary grid min-h-[59px] place-items-center rounded px-5 text-lg font-bold" onClick={() => open('/match')}>배심원으로 참여하기</button>
      </nav>
    </div>
  </section>
}
