import './globals.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'BriefReady — Hear what your client didn’t say',
  description:
    'Turn messy client requests into quote-verified briefs, fork cards, and ranked follow-up questions.',
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen text-zinc-100 selection:bg-zinc-100 selection:text-zinc-950">
        {children}
      </body>
    </html>
  );
}
