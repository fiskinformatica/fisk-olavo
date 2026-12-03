import { ReactNode } from 'react';
import { Navbar } from './Navbar';

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen bg-[#fbfbfb] flex">
      <Navbar />
      <main className="min-w-0 flex-1 px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </main>
    </div>
  );
}
