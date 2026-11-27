'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, type KeyboardEvent, useEffect, useId, useState } from 'react';
import type { Suggestion } from '@/types/search';
import styles from './SearchBox.module.css';

const MIN_CHARS = 2;
const DEBOUNCE_MS = 150;

/**
 * Campo de busca com autocomplete, no padrão combobox da WAI-ARIA:
 * setas navegam nas sugestões, Enter abre a sugestão ou faz a busca, Esc fecha.
 */
export function SearchBox() {
  const router = useRouter();
  const listId = useId();
  const [value, setValue] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const term = value.trim();
  const visible = open && term.length >= MIN_CHARS && suggestions.length > 0;

  useEffect(() => {
    if (term.length < MIN_CHARS) return;
    const controller = new AbortController();
    // Espera a pessoa parar de digitar antes de perguntar ao servidor.
    const timer = setTimeout(() => {
      fetch(`/api/sugestoes?q=${encodeURIComponent(term)}`, { signal: controller.signal })
        .then((res) => (res.ok ? (res.json() as Promise<{ items: Suggestion[] }>) : { items: [] }))
        .then(({ items }) => {
          setSuggestions(items);
          setActive(-1);
        })
        .catch(() => {
          // Abortada (nova tecla) ou falhou: o campo segue funcionando sem sugestão.
        });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  const openProduct = (suggestion: Suggestion) => {
    close();
    setValue('');
    router.push(`/produto/${suggestion.slug}`);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    close();
    router.push(term ? `/busca?${new URLSearchParams({ q: term })}` : '/busca');
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      close();
      return;
    }
    if (!visible) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((i) => (i + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (event.key === 'Enter' && active >= 0) {
      const chosen = suggestions[active];
      if (chosen) {
        event.preventDefault();
        openProduct(chosen);
      }
    }
  };

  return (
    <form role="search" className={styles.form} onSubmit={onSubmit}>
      <label htmlFor={`${listId}-input`} className={styles.srOnly}>
        Buscar produtos
      </label>
      <div className={styles.field}>
        <input
          id={`${listId}-input`}
          type="search"
          name="q"
          placeholder="Buscar queijo, mel, café…"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={visible}
          aria-controls={listId}
          aria-activedescendant={visible && active >= 0 ? `${listId}-${active}` : undefined}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          onBlur={close}
          className={styles.input}
        />
        <ul
          id={listId}
          role="listbox"
          aria-label="Sugestões"
          hidden={!visible}
          className={styles.list}
        >
          {suggestions.map((suggestion, index) => (
            <li
              key={suggestion.slug}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className={styles.option}
              // mousedown, não click: o blur do campo fecharia a lista antes do click.
              onMouseDown={(event) => {
                event.preventDefault();
                openProduct(suggestion);
              }}
            >
              {suggestion.name}
            </li>
          ))}
        </ul>
      </div>
      <button type="submit" className={styles.button}>
        Buscar
      </button>
    </form>
  );
}
