import Link from 'next/link';

export default function NotFound() {
  return (
    <main>
      <h1>Não encontramos essa página</h1>
      <p>
        O endereço pode estar errado ou o item não existe mais.{' '}
        <Link href="/">Voltar ao início</Link>
      </p>
    </main>
  );
}
