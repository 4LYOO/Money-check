/**
 * Couleurs d'accent discrètes des catégories (une teinte par clé, ajustée clair/sombre via CSS).
 */
export const CATEGORY_COLORS: Record<string, { label: string; value: string }> = {
  bleu: { label: 'Bleu', value: '#4a7dff' },
  indigo: { label: 'Indigo', value: '#6c63ff' },
  violet: { label: 'Violet', value: '#9b6cf0' },
  rose: { label: 'Rose', value: '#e0609a' },
  rouge: { label: 'Rouge', value: '#e5585f' },
  orange: { label: 'Orange', value: '#ef8a3c' },
  ambre: { label: 'Ambre', value: '#d9a520' },
  vert: { label: 'Vert', value: '#34a86e' },
  menthe: { label: 'Menthe', value: '#22b3a0' },
  cyan: { label: 'Cyan', value: '#2ea4d8' },
  ardoise: { label: 'Ardoise', value: '#7a869c' },
}

export const colorValue = (key: string) => CATEGORY_COLORS[key]?.value ?? CATEGORY_COLORS.ardoise.value
