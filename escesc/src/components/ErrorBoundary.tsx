import { Component, type ErrorInfo, type ReactNode } from 'react';
import { clearAllSaves } from '../state/progress';

interface State {
  error: Error | null;
}

/**
 * Sem isto, qualquer exceção durante a renderização desmonta o React inteiro
 * e sobra uma página vazia. Aqui o erro vira uma tela legível, com saída.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Tic-Tac] erro de renderização:', error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div style={{ position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: '#10180f', color: '#f0f7ea', textAlign: 'center', overflow: 'auto' }}>
        <div style={{ maxWidth: 420 }}>
          <div style={{ fontSize: 40 }}>⚠️</div>
          <h1 style={{ fontSize: 20, margin: '8px 0' }}>O Tic-Tac encontrou um erro</h1>
          <p style={{ fontSize: 14, color: '#a9bda5', lineHeight: 1.5 }}>Recarregue a página. Se continuar, o progresso salvo pode estar corrompido — você pode limpá-lo abaixo.</p>
          <pre style={{ margin: '12px 0', padding: 12, borderRadius: 12, background: 'rgba(0,0,0,.4)', color: '#ffb3a8', fontSize: 11, textAlign: 'left', whiteSpace: 'pre-wrap', wordBreak: 'break-word', userSelect: 'text' }}>
            {String(error.message || error)}
          </pre>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button onClick={() => window.location.reload()} style={{ height: 46, padding: '0 20px', borderRadius: 14, border: 0, background: '#8fd66f', color: '#0a1a08', fontWeight: 800 }}>
              Recarregar
            </button>
            <button
              onClick={() => {
                clearAllSaves();
                window.location.reload();
              }}
              style={{ height: 46, padding: '0 20px', borderRadius: 14, border: '1px solid rgba(255,255,255,.2)', background: 'transparent', color: '#f0f7ea', fontWeight: 700 }}
            >
              Limpar progresso e recarregar
            </button>
          </div>
        </div>
      </div>
    );
  }
}
