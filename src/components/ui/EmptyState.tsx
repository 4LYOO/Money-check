/** État vide soigné : icône, titre, explication. */
import type { LucideIcon } from 'lucide-react'

interface Props {
  icon: LucideIcon
  title: string
  text: string
}

export function EmptyState({ icon: Icon, title, text }: Props) {
  return (
    <div className="glass card empty">
      <div className="empty-icon">
        <Icon size={28} strokeWidth={1.6} />
      </div>
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  )
}
