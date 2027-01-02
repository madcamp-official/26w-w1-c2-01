// One sticker slot per juror. Very large juries fall back to the text count.
export default function JuryStickers({ count, total }: { count: number; total: number }) {
  return <div className="jury-stickers">
    {total <= 10 && <span aria-hidden="true">{Array.from({ length: total }, (_, i) =>
      <i key={i} className={i < count ? 'is-filled' : ''}>{i < count ? '決' : ''}</i>)}</span>}
    <p>배심원 {count} / {total}명 참여</p>
  </div>
}
