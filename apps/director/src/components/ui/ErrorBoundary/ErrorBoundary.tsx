import { Component, type ErrorInfo, type ReactNode } from 'react';
import styles from './ErrorBoundary.module.css';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: undefined });
  };

  override render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <div className={styles.container}>
          <div className={styles.card}>
            <div className={styles.icon}>⚠️</div>
            <h2 className={styles.title}>Oups, quelque chose s'est mal passé</h2>
            <p className={styles.message}>
              Une erreur inattendue est survenue. Veuillez réessayer.
            </p>
            {this.state.error && (
              <details className={styles.details}>
                <summary>Détails techniques</summary>
                <pre>{this.state.error.message}</pre>
              </details>
            )}
            <button className={styles.button} onClick={this.handleRetry}>
              Réessayer
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
