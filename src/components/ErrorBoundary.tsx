import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Došlo k neočekávané chybě aplikace.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F9F8] text-[#111A17] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E1E6E3] p-8 md:p-10">
            <p className="font-mono text-xs text-[#4A5852] mb-3">
              Masáže na Ládví · Obnovení zobrazení
            </p>
            <h1 className="font-editorial text-3xl font-medium mb-4">
              Omlouváme se, stránku se nepodařilo načíst
            </h1>
            <p className="text-sm text-[#4A5852] leading-relaxed mb-6">
              Zkuste stránku obnovit. Pokud potřebujete rychlou rezervaci termínu,
              zavolejte nám prosím přímo na číslo +420 727 977 073 (Václav) nebo
              +420 728 767 072 (Honza).
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium bg-[#14533C] text-white hover:bg-[#0E3D2C] transition-colors cursor-pointer"
            >
              Obnovit stránku
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
