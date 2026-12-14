type Props = {
  items: { key: string; label: string; color: string; value?: string | number }[]
  hidden?: Record<string, boolean>
  onToggle?: (key: string) => void // if set, clicking an item hides / shows the line
}

function ChartLegend({ items, hidden = {}, onToggle }: Props) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map(({ key, label, color, value }) => {
        const content = (
          <>
            <span
              className="size-2.5 shrink-0 rounded-sm"
              style={{ background: color }}
              aria-hidden="true"
            />
            {label}
            {value !== undefined && <span className="text-base-content/55">{value}</span>}
          </>
        )
        return (
          <li key={key}>
            {onToggle ? (
              <button
                type="button"
                aria-pressed={!hidden[key]}
                className={`btn btn-xs btn-ghost gap-2 border-base-content/15 font-normal ${hidden[key] ? 'opacity-45' : ''}`}
                onClick={() => onToggle(key)}
              >
                {content}
              </button>
            ) : (
              <span className="flex items-center gap-2 px-1 text-xs">{content}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export default ChartLegend
