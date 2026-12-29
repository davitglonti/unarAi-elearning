import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { reportError } from '../../utils/errorReporting';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    const msg = String(error?.message || error || '');
    const isChunkError =
      msg.includes('Failed to fetch dynamically imported module') ||
      msg.includes('Importing a module script failed') ||
      msg.includes('Loading chunk') ||
      msg.includes('ChunkLoadError');
    return { hasError: true, error, isChunkError };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    reportError(error, {
      source: 'ErrorBoundary',
      componentStack: errorInfo?.componentStack?.slice(0, 1000) || '',
    });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null, errorInfo: null, isChunkError: false });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAFAFB] flex items-center justify-center p-6 font-poppins">
          <div className="max-w-lg w-full bg-white rounded-3xl p-8 sm:p-10 shadow-xl border border-[#E2E8F0] text-center space-y-6 animate-in fade-in zoom-in-95">
            <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center mx-auto shadow-xs">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B0719] tracking-tight">
                {this.state.isChunkError ? 'გვერდის ახალი ვერსია ხელმისაწვდომია' : 'დაფიქსირდა ტექნიკური ხარვეზი'}
              </h2>
              <p className="text-xs sm:text-sm text-[#464555] leading-relaxed">
                {this.state.isChunkError
                  ? 'პლატფორმა განახლდა. გთხოვთ განაახლოთ გვერდი უახლესი ვერსიის ჩასატვირთად.'
                  : 'გვერდის ჩატვირთვისას მოულოდნელი შეცდომა მოხდა. სცადეთ გვერდის განახლება ან მთავარზე დაბრუნება.'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>განაახლე გვერდი</span>
              </button>

              <button
                type="button"
                onClick={this.handleGoHome}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#F4F4F6] hover:bg-[#E4E4E9] text-[#0B0719] font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>მთავარ გვერდზე</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
