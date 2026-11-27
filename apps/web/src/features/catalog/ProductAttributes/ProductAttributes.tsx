import type { Product } from '@/types/catalog';
import styles from './ProductAttributes.module.css';

const milkLabels = { vaca: 'vaca', cabra: 'cabra', bufala: 'búfala', ovelha: 'ovelha' } as const;
const roastLabels = { clara: 'clara', media: 'média', escura: 'escura' } as const;

/** Transforma os atributos da categoria em frases curtas para a página do produto. */
function describe(product: Product): string[] {
  const lines: Array<string | false | undefined> = [];
  switch (product.category) {
    case 'laticinios': {
      const a = product.attributes;
      lines.push(
        `Leite de ${milkLabels[a.milk]}`,
        a.rawMilk ? 'Leite cru' : 'Leite pasteurizado',
        a.agingDays !== undefined && a.agingDays > 0 && `Maturado por ${a.agingDays} dias`,
      );
      break;
    }
    case 'mercearia': {
      const a = product.attributes;
      lines.push(`Ingredientes: ${a.ingredients.join(', ')}`, a.sugarFree && 'Sem açúcar');
      break;
    }
    case 'hortifruti': {
      const a = product.attributes;
      lines.push(a.organic && 'Orgânico', a.seasonal && 'Da estação');
      break;
    }
    case 'padaria': {
      const a = product.attributes;
      lines.push(
        a.naturalFermentation && 'Fermentação natural',
        `Farinha de ${a.flour}`,
        a.glutenFree && 'Sem glúten',
      );
      break;
    }
    case 'bebidas': {
      const a = product.attributes;
      lines.push(
        a.roast && `Torra ${roastLabels[a.roast]}`,
        a.altitudeMeters !== undefined &&
          `Cultivado a ${a.altitudeMeters.toLocaleString('pt-BR')} m`,
        a.alcoholic && 'Contém álcool',
      );
      break;
    }
    default: {
      // Categoria nova no tipo sem texto aqui quebra a compilação.
      const exhaustive: never = product;
      return exhaustive;
    }
  }
  return lines.filter((line): line is string => typeof line === 'string');
}

export function ProductAttributes({ product }: { product: Product }) {
  const lines = describe(product);
  if (lines.length === 0) return null;

  return (
    <ul className={styles.list} aria-label="Características">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}
