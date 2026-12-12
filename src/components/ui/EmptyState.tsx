export function EmptyState({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-warm-line bg-cream-paper/60 px-6 py-16 text-center">
      <svg width="56" height="56" viewBox="0 0 100 100" fill="none" aria-hidden>
        <path
          d="M50 12 L58 40 L79 31 L71 55 L94 58 L71 72 L86 92 L58 82 L54 96 L50 84 L46 96 L42 82 L14 92 L29 72 L6 58 L29 55 L21 31 L42 40 Z"
          fill="#E3EBE1"
          stroke="#3E6B4A"
          strokeOpacity="0.35"
          strokeWidth="2"
        />
        <line x1="50" y1="84" x2="50" y2="98" stroke="#3E6B4A" strokeOpacity="0.35" strokeWidth="2" />
      </svg>
      <h3 className="mt-4 text-lg text-forest">{title}</h3>
      {description && <p className="mt-2 max-w-sm text-sm text-ink-soft">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
