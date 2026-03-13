interface TileProps {
  high: number
  low: number
  selected?: boolean
  playable?: boolean
  onClick?: () => void
  horizontal?: boolean
  small?: boolean
}

function PipGrid({ value }: { value: number }) {
  const positions: Record<number, string[]> = {
    0: [],
    1: ['pip-1'],
    2: ['pip-2-a', 'pip-2-b'],
    3: ['pip-3-a', 'pip-3-b', 'pip-3-c'],
    4: ['pip-4-a', 'pip-4-b', 'pip-4-c', 'pip-4-d'],
    5: ['pip-5-a', 'pip-5-b', 'pip-5-c', 'pip-5-d', 'pip-5-e'],
    6: ['pip-6-a', 'pip-6-b', 'pip-6-c', 'pip-6-d', 'pip-6-e', 'pip-6-f'],
  }
  return (
    <div className="relative w-full h-full">
      {(positions[value] || []).map((cls, i) => (
        <span key={i} className={`pip ${cls}`} />
      ))}
    </div>
  )
}

export default function DominoTile({ high, low, selected, playable, onClick, horizontal, small }: TileProps) {
  const sizeClass = small ? 'w-8 h-16' : 'w-12 h-24'
  const halfClass = small ? 'h-7 w-full' : 'h-11 w-full'

  return (
    <div
      className={`domino-tile ${sizeClass} ${horizontal ? 'rotate-90' : ''} ${selected ? 'selected' : ''} ${playable && !selected ? 'playable' : ''}`}
      onClick={onClick}
    >
      <div className={`${halfClass} relative p-1 border-b border-gray-300`}>
        <PipGrid value={high} />
      </div>
      <div className={`${halfClass} relative p-1`}>
        <PipGrid value={low} />
      </div>
    </div>
  )
}
