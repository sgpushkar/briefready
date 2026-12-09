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
    <html lang="en">
      <body className="min-h-screen bg-[#f5f3ee] text-[#202b33] selection:bg-[#d99a65]/30 selection:text-[#202b33]">
        {children}
      </body>
    </html>
  );
}
