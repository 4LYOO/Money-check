/** Grand titre de page, avec un sur-titre facultatif (ex. le mois en cours). */
export function PageHeader({ title, eyebrow }: { title: string; eyebrow?: string }) {
  return (
    <header className="page-header">
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h1>{title}</h1>
    </header>
  )
}
