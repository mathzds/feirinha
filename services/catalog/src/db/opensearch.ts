import { Client } from '@opensearch-project/opensearch';

/** Timeout curto: busca lenta é pior que busca indisponível, que pelo menos responde rápido. */
export function createOpenSearchClient(url: string): Client {
  return new Client({ node: url, requestTimeout: 3_000, maxRetries: 1 });
}
