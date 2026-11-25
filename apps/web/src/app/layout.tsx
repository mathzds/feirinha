import type { Metadata } from 'next';
import { Header } from '@/components/Header';
import { CartHydration } from '@/features/cart/CartHydration';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'feirinha', template: '%s · feirinha' },
  description: 'Produtos de pequenos produtores, direto de quem faz.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="pt-BR">
      <body>
        <CartHydration />
        <Header />
        {children}
      </body>
    </html>
  );
}
