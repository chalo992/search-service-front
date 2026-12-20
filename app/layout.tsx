import type { Metadata } from 'next';
import './globals.css';
import './landing.css';
import { AuthProvider } from '@/contexts/AuthContext';
import { SitesProvider } from '@/contexts/SitesContext';
import { AccountProvider } from '@/contexts/AccountContext';
import { AccountGate } from '@/components/AccountGate';
import { ChatProvider } from '@/contexts/ChatContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { AuthGate } from '@/components/AuthGate';
import { Sidebar } from '@/components/Sidebar';

export const metadata: Metadata = {
  title: 'Search Service — buscá en tus sitios',
  description: 'Buscá en el contenido de tus sitios web, siempre actualizado',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <AuthProvider>
          <ToastProvider>
            <AuthGate>
              <AccountProvider>
                <AccountGate>
                  <ChatProvider>
                    <SitesProvider>
                      <Sidebar />
                      <div className="main">{children}</div>
                    </SitesProvider>
                  </ChatProvider>
                </AccountGate>
              </AccountProvider>
            </AuthGate>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
