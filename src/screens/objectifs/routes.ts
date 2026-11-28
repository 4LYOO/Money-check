export type GoalRoute =
  | { name: 'detail'; id: string }
  | { name: 'edit'; id: string | null }
  | { name: 'verser'; id: string }
