import { ReactNode } from 'react';
import { Sparkles } from 'lucide-react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

/** Centered auth card with the dark brand header from the Sign In design. */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-card bg-white shadow-card">
        <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-brand-700 p-6 text-white">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold">JobPilot AI</span>
          </div>
          <h1 className="mt-5 text-xl font-semibold leading-snug">
            Turn your job search into a smarter, automated process.
          </h1>
          <p className="mt-2 text-xs text-indigo-200">
            Track applications, diagnose skill gaps with AI, and land interviews faster.
          </p>
        </div>

        <div className="space-y-6 p-6">
          <div>
            <h2 className="text-lg font-semibold text-ink">{title}</h2>
            <p className="text-sm text-ink-muted">{subtitle}</p>
          </div>
          {children}
          <div className="text-center text-sm text-ink-muted">{footer}</div>
        </div>
      </div>
    </div>
  );
}
