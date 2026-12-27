import React from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';
import { clearAllSaveKeys } from '../utils/storage';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado ao carregar o jogo.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[Tic-Tac 2.1 ErrorBoundary]', error, info.componentStack);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleClearAndReload = () => {
    clearAllSaveKeys();
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-[#0e170d] text-[#f0f7ea] p-6">
          <div className="w-full max-w-md rounded-3xl bg-[#111f13] border border-[#c8f0be]/25 p-6 text-center shadow-2xl space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#f0b958]/20 border border-[#f0b958]/40 flex items-center justify-center text-[#f0b958]">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold font-display">
                Ops! A praça deu uma engasgada
              </h1>
              <p className="text-xs text-[#a9bda5] mt-1.5 leading-relaxed">
                Ocorreu uma falha ao iniciar o jogo neste navegador. Você pode recarregar ou limpar todos os dados salvos (atuais e legados) localmente.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-black/40 border border-white/10 text-[11px] font-mono-num text-[#ff9a8b] break-words">
              {this.state.errorMessage}
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                onClick={this.handleReload}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#8fd66f] text-[#0a1a08] font-extrabold text-xs"
              >
                <RotateCcw className="w-4 h-4" />
                Recarregar Jogo
              </button>
              <button
                onClick={this.handleClearAndReload}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white/10 text-white font-bold text-xs border border-white/15"
              >
                <Trash2 className="w-4 h-4" />
                Limpar Cache Local
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
