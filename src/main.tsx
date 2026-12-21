import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { bootstrapSupabaseConfig } from './modules/auth/supabase-client';

// Google Maps Platform client-side quota / auth listener
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).gm_authFailure = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };
  const origConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    origConsoleError.apply(console, args);
    const msg = args.map((a) => String(a)).join(' ');
    if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  };

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Offline SW optional in restricted frames
      });
    });
  }
}

async function mountApp() {
  await bootstrapSupabaseConfig();
  createRoot(document.getElementById('root')!).render(<App />);
}

void mountApp();
