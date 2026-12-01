import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import {
  getThemePreference,
  setThemePreference,
  type ThemeMode,
} from '../services/api';

interface NavItem {
  label: string;
  to: string;
  isActive: (pathname: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Home',
    to: '/',
    isActive: (pathname) => pathname === '/',
  },
  {
    label: 'My RTIs',
    to: '/filing/dashboard',
    isActive: (pathname) => pathname.startsWith('/filing'),
  },
  {
    label: 'How it works',
    to: '/how-it-works',
    isActive: (pathname) => pathname === '/how-it-works',
  },
  {
    label: 'Help',
    to: '/help',
    isActive: (pathname) => pathname === '/help',
  },
];

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const { pathname } = useLocation();
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return getThemePreference();
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    setThemePreference(theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-40 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        {/* 4px Institutional Top Accent Stripe */}
        <div className="h-1 w-full bg-primary-800" aria-hidden="true" />

        <div className="shell-wide h-14 flex items-center justify-between gap-4">
          {/* Left: Brand Lockup */}
          <Link
            to="/"
            className="flex flex-col leading-none group focus:outline-none"
          >
            <span className="text-[18px] font-bold tracking-tight text-primary-800 dark:text-primary-300 group-hover:text-primary-700 dark:group-hover:text-primary-200 transition-colors">
              RTI Navigator
            </span>
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-0.5">
              Right to Information
            </span>
          </Link>

          {/* Center: Desktop Primary Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const active = item.isActive(pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={
                    active
                      ? 'px-3 py-1.5 rounded-lg text-sm bg-slate-100 text-slate-900 font-semibold dark:bg-slate-800 dark:text-slate-100 transition-colors'
                      : 'px-3 py-1.5 rounded-lg text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 dark:text-slate-300 dark:hover:text-slate-100 dark:hover:bg-slate-800/60 transition-colors'
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Utility Controls */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            <span className="inline-flex items-center rounded bg-primary-50 dark:bg-primary-900/50 border border-primary-200 dark:border-primary-700 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-300">
              DEMO
            </span>

            <span className="hidden sm:inline text-xs font-medium text-slate-600 dark:text-slate-300">
              Demo User
            </span>
          </div>
        </div>

        {/* Mobile Scrollable Secondary Nav Strip */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto"
        >
          <div className="shell-wide flex items-center gap-1 py-2">
            {NAV_ITEMS.map((item) => {
              const active = item.isActive(pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={
                    active
                      ? 'whitespace-nowrap px-3 py-1.5 rounded-lg text-xs bg-slate-100 text-slate-900 font-semibold dark:bg-slate-800 dark:text-slate-100'
                      : 'whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 dark:text-slate-300 dark:hover:text-slate-100 dark:hover:bg-slate-800/60'
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="flex-1 flex flex-col">{children}</main>

      <footer className="mt-auto border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="shell-wide py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>RTI Navigator · A guided public-service experience</span>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            Right to Information Act, 2005
          </span>
        </div>
      </footer>
    </div>
  );
}
