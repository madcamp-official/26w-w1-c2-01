import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, CSSProperties, FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  ArrowLeft,
  Plus,
  Trash2,
} from 'lucide-react'

import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import { categories, type Category } from '../types/category'
import { PixelBook } from '../components/PixelBook'
import { createDecision } from '../api/decisions'

const deadlines = [
  { label: '10분', minutes: 10 },
  { label: '30분', minutes: 30 },
  { label: '1시간', minutes: 60 },
  { label: '3시간', minutes: 180 },
  { label: '6시간', minutes: 360 },
  { label: '12시간', minutes: 720 },
  { label: '24시간', minutes: 1440 },
]

export default function CreatePage() {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<Category | ''>('')

  const [image, setImage] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState('')

  const [options, setOptions] = useState([
    { id: 1, content: '' },
    { id: 2, content: '' },
  ])


  const [deadlineIndex, setDeadlineIndex] = useState(deadlines.length - 1)

  const [error, setError] = useState('')
  const navigate = useNavigate()

  const nextOptionId = useRef(3)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 이미지 미리보기 URL 정리
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  // 선택지 추가
  const addOption = () => {
    if (options.length >= 5) return

    const id = nextOptionId.current++

    setOptions((prev) => [
      ...prev,
      { id, content: '' },
    ])
  }

  // 선택지 삭제
  const removeOption = (id: number) => {
    if (options.length <= 2) return

    setOptions((prev) =>
      prev.filter((option) => option.id !== id)
    )
  }

  // 선택지 내용 변경
  const updateOption = (id: number, content: string) => {
    setOptions((prev) =>
      prev.map((option) =>
        option.id === id
          ? { ...option, content }
          : option
      )
    )
  }

  // 이미지 첨부
  const handleImageChange = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]

    if (!file) return

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ]

    if (!allowedTypes.includes(file.type)) {
      setError('JPG, PNG, WEBP 이미지만 첨부할 수 있습니다.')
      event.target.value = ''
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('이미지는 최대 5MB까지 첨부할 수 있습니다.')
      event.target.value = ''
      return
    }

    setImage(file)
    setPreviewUrl(URL.createObjectURL(file))
    setError('')
  }

  // 이미지 삭제
  const removeImage = () => {
    setImage(null)
    setPreviewUrl('')

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  // 고민 등록
  const [busy, setBusy] = useState(false)
  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()
    if (busy) return
    setError('')

    const cleanedOptions = options.map(
      (option) => option.content.trim()
    )

    if (!title.trim() || !description.trim()) {
      setError('고민 제목과 상황 설명을 입력해주세요.')
      return
    }

    if (!category) {
      setError('카테고리를 선택해주세요.')
      return
    }

    if (cleanedOptions.some((option) => !option)) {
      setError('모든 선택지를 입력해주세요.')
      return
    }

    const normalizedOptions = cleanedOptions.map(
      (option) => option.toLowerCase()
    )

    if (
      new Set(normalizedOptions).size !== cleanedOptions.length
    ) {
      setError('중복된 선택지가 있습니다.')
      return
    }

    const deadline = new Date(
      Date.now() + deadlines[deadlineIndex].minutes * 60 * 1000
    ).toISOString()

    setBusy(true)
    try {
      const decision = await createDecision({
        category, title: title.trim(), description: description.trim(), image, options: cleanedOptions,
        deadline,
      })
      navigate('/archive', { replace: true, state: { submitted: decision.id } })
    } catch (e) {
      setError(e instanceof Error ? e.message : '고민을 등록하지 못했습니다.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="pixel-book intake-document mx-auto max-w-3xl"><PixelBook />
      <Link
        to="/archive"
        className="
          mb-6 inline-flex items-center gap-2
          text-sm text-gray-500
        "
      >
        <ArrowLeft size={16} />
        사건 기록실로 돌아가기
      </Link>

      <h1 className="text-3xl font-bold">
        고민 접수
      </h1>

      <p className="mt-2 text-gray-500">
        결정하기 어려운 고민을 다른 사람에게 맡겨보세요.
      </p>
      <p className="mt-2 text-sm text-burgundy">
        판정이 완료되면 고민 내용, 사진, 투표 결과와 추천 사유가 모두에게 공개됩니다. 개인정보는 적지 마세요.
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-8 flex flex-col gap-5"
      >
        {/* 고민 내용 */}
        <section className="space-y-5 border-t border-gold/60 pt-5">
          <h2 className="text-lg font-bold">
            고민 내용
          </h2>

          <Input
            label="고민 제목 *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="앞머리를 자를까 말까?"
            maxLength={60}
            required
          />

          <div>
            <label htmlFor="category" className="text-sm font-medium">카테고리 *</label>
            <select
              id="category"
              value={category}
              onChange={(e) => setCategory(e.target.value as Category)}
              required
              className="mt-2 w-full border px-4 py-3"
            >
              <option value="" disabled>카테고리를 선택해주세요.</option>
              {Object.entries(categories).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </div>

          <div>
            <label
              htmlFor="description"
              className="text-sm font-medium"
            >
              상황 설명 *
            </label>

            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="고민하게 된 이유나 상황을 알려주세요."
              maxLength={500}
              rows={4}
              required
              className="
                mt-2 w-full resize-y rounded-lg
                border border-gray-300 px-4 py-3
                focus:outline-2 focus:outline-gray-700
              "
            />

            <p className="text-right text-xs text-gray-400">
              {description.length}/500
            </p>
          </div>

          {/* 이미지 첨부 */}
          <div>
            <label
              htmlFor="decision-image"
              className="text-sm font-medium"
            >
              이미지 첨부 (선택)
            </label>

            <input
              ref={fileInputRef}
              id="decision-image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageChange}
              className="
                mt-2 block w-full rounded-lg border
                border-gray-300 p-3 text-sm
                file:mr-3 file:rounded-md file:border-0
                file:bg-gray-100 file:px-3 file:py-2
              "
            />

            <p className="mt-2 text-xs text-gray-500">
              JPG, PNG, WEBP / 최대 5MB
            </p>

            {previewUrl && (
              <div className="mt-4">
                <img
                  src={previewUrl}
                  alt="첨부 이미지 미리보기"
                  className="
                    max-h-60 w-full rounded-lg
                    bg-gray-100 object-contain
                  "
                />

                <Button
                  variant="secondary"
                  onClick={removeImage}
                  className="mt-3 text-sm"
                >
                  이미지 삭제
                </Button>
              </div>
            )}
          </div>
        </section>

        {/* 선택지 */}
        <section className="space-y-5 border-t border-gold/60 pt-5">
          <div>
            <h2 className="text-lg font-bold">
              선택지
            </h2>
          </div>

          {options.map((option, index) => (
            <div
              key={option.id}
              className="flex items-end gap-3"
            >
              <div className="min-w-0 flex-1">
                <Input
                  label={`선택지 ${index + 1}`}
                  value={option.content}
                  onChange={(e) =>
                    updateOption(option.id, e.target.value)
                  }
                  placeholder="선택지를 입력해주세요."
                  maxLength={80}
                  required
                />
              </div>

              <Button
                variant="secondary"
                disabled={options.length <= 2}
                onClick={() => removeOption(option.id)}
                aria-label={`선택지 ${index + 1} 삭제`}
              >
                <Trash2 size={18} />
              </Button>
            </div>
          ))}

          <Button
            variant="secondary"
            className="flex w-full items-center justify-center gap-2"
            onClick={addOption}
            disabled={options.length >= 5}
          >
            <Plus size={18} />
            선택지 추가
          </Button>
        </section>

        {/* 투표 설정 */}
        <section className="space-y-5 border-t border-gold/60 pt-5">
          <h2 className="text-lg font-bold">
            투표 설정
          </h2>

          <div>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor="deadline" className="text-sm font-medium">투표 마감 시간</label>
              <output htmlFor="deadline" className="text-xl font-bold text-burgundy">{deadlines[deadlineIndex].label} 뒤</output>
            </div>
            <input
              id="deadline"
              type="range"
              className="deadline-bar"
              min={0}
              max={deadlines.length - 1}
              step={1}
              value={deadlineIndex}
              aria-valuetext={`${deadlines[deadlineIndex].label} 뒤 마감`}
              onChange={(e) => setDeadlineIndex(Number(e.target.value))}
              style={{ '--filled': `${100 * deadlineIndex / (deadlines.length - 1)}%` } as CSSProperties}
            />
            <div aria-hidden="true" className="deadline-steps">
              {deadlines.map((item, index) => <span key={item.minutes} className={index === deadlineIndex ? 'is-selected' : ''}>{item.label}</span>)}
            </div>
          </div>
        </section>

        {/* 오류 메시지 */}
        {error && (
          <p
            role="alert"
            className="
              rounded-lg border border-red-200
              bg-red-50 p-4 text-sm text-red-600
            "
          >
            {error}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? '접수 중…' : '고민 접수하기'}
        </Button>
      </form>
    </section>
  )
}
