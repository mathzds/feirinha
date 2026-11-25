/**
 * Catálogo estático da fase 1.
 *
 * O web usa para listar produtos e o orders usa para precificar o pedido no servidor
 * (o cliente nunca manda preço). Na fase 2 este pacote vira o seed do catalog-service
 * e os dois passam a consultar a API do catálogo.
 */

export type Category = 'laticinios' | 'mercearia' | 'hortifruti' | 'padaria' | 'bebidas';

export interface Producer {
  name: string;
  city: string;
  state: string;
}

export interface SeedProduct {
  id: string;
  slug: string;
  name: string;
  description: string;
  /** Preço em centavos de BRL. Dinheiro nunca é float. */
  priceCents: number;
  unit: string;
  category: Category;
  producer: Producer;
}

export const categoryLabels: Record<Category, string> = {
  laticinios: 'Laticínios',
  mercearia: 'Mercearia',
  hortifruti: 'Hortifrúti',
  padaria: 'Padaria',
  bebidas: 'Bebidas',
};

export const products: readonly SeedProduct[] = [
  {
    id: 'p01',
    slug: 'queijo-minas-meia-cura',
    name: 'Queijo Minas meia cura',
    description:
      'Feito com leite cru e maturado por 22 dias. Casca fina, massa macia e sabor levemente picante.',
    priceCents: 4200,
    unit: 'peça de 500 g',
    category: 'laticinios',
    producer: { name: 'Queijaria Dois Irmãos', city: 'São Roque de Minas', state: 'MG' },
  },
  {
    id: 'p02',
    slug: 'mel-silvestre',
    name: 'Mel silvestre',
    description: 'Florada de mata nativa, extraído a frio e sem pasteurização.',
    priceCents: 3500,
    unit: 'pote de 500 g',
    category: 'mercearia',
    producer: { name: 'Apiário Flor do Campo', city: 'Atibaia', state: 'SP' },
  },
  {
    id: 'p03',
    slug: 'cafe-torra-media',
    name: 'Café especial torra média',
    description: 'Arábica cultivado a 1.200 m. Notas de caramelo e laranja, acidez equilibrada.',
    priceCents: 3890,
    unit: 'pacote de 250 g',
    category: 'bebidas',
    producer: { name: 'Sítio Alto da Serra', city: 'Carmo de Minas', state: 'MG' },
  },
  {
    id: 'p04',
    slug: 'doce-de-leite-cremoso',
    name: 'Doce de leite cremoso',
    description: 'Cozido no tacho de cobre por seis horas. Só leite e açúcar.',
    priceCents: 2250,
    unit: 'pote de 400 g',
    category: 'laticinios',
    producer: { name: 'Fazenda Boa Vista', city: 'Viçosa', state: 'MG' },
  },
  {
    id: 'p05',
    slug: 'tomate-organico',
    name: 'Tomate orgânico',
    description: 'Tomate italiano colhido na véspera da entrega. Certificado orgânico.',
    priceCents: 1290,
    unit: '1 kg',
    category: 'hortifruti',
    producer: { name: 'Horta Vila Nova', city: 'Mogi das Cruzes', state: 'SP' },
  },
  {
    id: 'p06',
    slug: 'ovos-caipiras',
    name: 'Ovos caipiras',
    description: 'Galinhas criadas soltas, com alimentação sem antibiótico.',
    priceCents: 1800,
    unit: 'dúzia',
    category: 'hortifruti',
    producer: { name: 'Granja Recanto Verde', city: 'Ibiúna', state: 'SP' },
  },
  {
    id: 'p07',
    slug: 'pao-fermentacao-natural',
    name: 'Pão de fermentação natural',
    description: 'Levain de 36 horas, farinha orgânica e casca crocante.',
    priceCents: 2800,
    unit: 'unidade de 800 g',
    category: 'padaria',
    producer: { name: 'Padaria Fermento Vivo', city: 'São Paulo', state: 'SP' },
  },
  {
    id: 'p08',
    slug: 'geleia-de-jabuticaba',
    name: 'Geleia de jabuticaba',
    description: 'Fruta do quintal, pouco açúcar e nenhum conservante.',
    priceCents: 1990,
    unit: 'pote de 250 g',
    category: 'mercearia',
    producer: { name: 'Quintal da Dona Cida', city: 'Sabará', state: 'MG' },
  },
  {
    id: 'p09',
    slug: 'azeite-extravirgem',
    name: 'Azeite extravirgem',
    description: 'Prensado a frio em até 24 horas após a colheita. Acidez abaixo de 0,3%.',
    priceCents: 6900,
    unit: 'garrafa de 500 ml',
    category: 'mercearia',
    producer: { name: 'Olivais da Mantiqueira', city: 'Maria da Fé', state: 'MG' },
  },
  {
    id: 'p10',
    slug: 'farinha-de-mandioca',
    name: 'Farinha de mandioca torrada',
    description: 'Farinha d’água fina, torrada no forno a lenha.',
    priceCents: 1450,
    unit: '1 kg',
    category: 'mercearia',
    producer: { name: 'Casa de Farinha Bragantina', city: 'Bragança', state: 'PA' },
  },
  {
    id: 'p11',
    slug: 'rapadura-de-cana',
    name: 'Rapadura de cana',
    description: 'Do engenho de família, feita com cana colhida no mesmo dia.',
    priceCents: 990,
    unit: 'tablete de 500 g',
    category: 'mercearia',
    producer: { name: 'Engenho Santa Luzia', city: 'Areia', state: 'PB' },
  },
  {
    id: 'p12',
    slug: 'iogurte-natural',
    name: 'Iogurte natural integral',
    description: 'Fermentação lenta, sem espessantes. Leite de vacas a pasto.',
    priceCents: 1600,
    unit: 'pote de 500 g',
    category: 'laticinios',
    producer: { name: 'Laticínio Pasto Alto', city: 'Itamonte', state: 'MG' },
  },
];
