/** Filet de sécurité : en cas d'erreur inattendue, un message clair plutôt qu'un écran blanc. */
import { Component, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <main className="onboarding">
        <div className="onboarding-body" style={{ justifyContent: 'center' }}>
          <div className="glass card empty">
            <h2>Un problème est survenu</h2>
            <p>Vos données sont intactes sur le téléphone. Rechargez l'appli pour continuer.</p>
            <p className="row-sub" style={{ wordBreak: 'break-word' }}>{this.state.error.message}</p>
            <button className="btn btn-primary btn-block" onClick={() => location.reload()}>
              Recharger
            </button>
          </div>
        </div>
      </main>
    )
  }
}
