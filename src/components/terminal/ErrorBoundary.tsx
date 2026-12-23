import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
  moduleName?: string;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Непредвиденная ошибка интерфейса.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ARM-04 ErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-6 max-w-xl rounded-md border border-red-500/60 bg-[#140709] p-6 font-mono-tech text-xs text-red-200 shadow-2xl">
          <div className="flex items-center gap-2 text-sm font-bold text-red-300 uppercase">
            <AlertTriangle className="h-5 w-5 shrink-0 text-red-400" />
            <span>
              Сбой модуля {this.props.moduleName ? `«${this.props.moduleName}»` : 'терминала'}
            </span>
          </div>
          <p className="mt-2 rounded border border-red-500/30 bg-black/50 p-3 text-[11px] text-amber-200">
            {this.state.message}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white uppercase hover:bg-emerald-500"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Повторить</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="cursor-pointer rounded border border-slate-700 bg-black/60 px-3.5 py-2 text-xs text-slate-300 uppercase hover:text-white"
            >
              Перезагрузить страницу
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
