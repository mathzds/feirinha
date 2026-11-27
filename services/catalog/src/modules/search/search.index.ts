import type { Product } from '../products/products.types.ts';
import type { ProductSummary } from './search.types.ts';

/**
 * Documento indexado: o resumo do produto mais os campos de texto que a busca usa.
 * Descrição entra para relevância, mas não volta na resposta.
 */
export type SearchDocument = ProductSummary & { description: string; updatedAt: string };

export function toSearchDocument(product: Product): SearchDocument {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    priceCents: product.priceCents,
    unit: product.unit,
    category: product.category,
    producer: product.producer,
    updatedAt: product.updatedAt.toISOString(),
  };
}

/**
 * Configuração do índice.
 *
 * - pt_text: ignora acento ("cafe" acha "Café"), tira palavras vazias e reduz a raiz
 *   ("queijos" acha "queijo"). Usado nos campos de relevância.
 * - pt_folded: só minúsculas e sem acento, sem reduzir a raiz. Usado no autocomplete,
 *   em que o prefixo digitado precisa casar com o começo da palavra.
 * - dynamic: strict recusa campo fora do mapeamento, em vez de criar um com tipo adivinhado.
 */
export const searchIndexDefinition = {
  settings: {
    number_of_shards: 1,
    number_of_replicas: 0,
    analysis: {
      filter: {
        pt_stop: { type: 'stop', stopwords: '_brazilian_' },
        pt_stemmer: { type: 'stemmer', language: 'brazilian' },
      },
      analyzer: {
        pt_text: {
          type: 'custom',
          tokenizer: 'standard',
          filter: ['lowercase', 'pt_stop', 'asciifolding', 'pt_stemmer'],
        },
        pt_folded: {
          type: 'custom',
          tokenizer: 'standard',
          filter: ['lowercase', 'asciifolding'],
        },
      },
    },
  },
  mappings: {
    dynamic: 'strict',
    properties: {
      id: { type: 'keyword' },
      slug: { type: 'keyword' },
      name: {
        type: 'text',
        analyzer: 'pt_text',
        fields: {
          raw: { type: 'keyword' },
          suggest: { type: 'search_as_you_type', analyzer: 'pt_folded' },
        },
      },
      description: { type: 'text', analyzer: 'pt_text' },
      category: { type: 'keyword' },
      priceCents: { type: 'integer' },
      unit: { type: 'keyword', index: false },
      producer: {
        properties: {
          name: { type: 'text', analyzer: 'pt_text' },
          city: { type: 'keyword' },
          state: { type: 'keyword' },
        },
      },
      updatedAt: { type: 'date' },
    },
  },
} as const;
