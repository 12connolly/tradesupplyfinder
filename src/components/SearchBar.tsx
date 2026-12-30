'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

interface CityOption {
  slug: string;
  name: string;
  stateSlug: string;
  stateAbbr: string;
}

interface Props {
  cities: CityOption[];
}

function cityPath(city: CityOption) {
  return `/${city.stateSlug}/${city.slug}`;
}

export default function SearchBar({ cities }: Props) {
  // Keep the chosen state until the user edits the text, even during a slow navigation.
  const [value, setValue] = useState<string | CityOption>('');
  const query = typeof value === 'string' ? value : value.name;
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightedPath, setHighlightedPath] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const router = useRouter();

  const filtered =
    query.length > 0
      ? cities.filter((city) => city.name.toLowerCase().includes(query.toLowerCase()))
      : [];
  const expanded = showDropdown && filtered.length > 0;
  const highlightIndex = filtered.findIndex((city) => cityPath(city) === highlightedPath);

  function closeDropdown() {
    setShowDropdown(false);
    setHighlightedPath(null);
  }

  useEffect(() => {
    const onClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        closeDropdown();
      }
    };

    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  function navigateToCity(city: CityOption) {
    closeDropdown();
    setValue(city);
    router.push(cityPath(city));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const path = highlightedPath ?? (typeof value === 'string' ? null : cityPath(value));
    const city = path ? filtered.find((option) => cityPath(option) === path) : filtered[0];
    if (city) navigateToCity(city);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (filtered.length === 0) return closeDropdown();

    const last = filtered.length - 1;
    const next = event.key === 'ArrowDown'
      ? Math.min(highlightIndex + 1, last)
      : highlightIndex <= 0 ? last : highlightIndex - 1;
    setShowDropdown(true);
    setHighlightedPath(cityPath(filtered[next]));
  }

  return (
    <div
      ref={wrapperRef}
      className="relative mx-auto max-w-xl"
      style={{ zIndex: 50 }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !expanded) return;
        event.preventDefault();
        inputRef.current?.focus();
        closeDropdown();
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closeDropdown();
      }}
    >
      <form onSubmit={handleSubmit} className="flex rounded-xl bg-white p-2">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(event) => {
            setValue(event.target.value);
            setShowDropdown(true);
            setHighlightedPath(null);
          }}
          onFocus={() => setShowDropdown(true)}
          onKeyDown={handleKeyDown}
          placeholder="Search city..."
          className="flex-1 rounded-l-lg px-4 py-3 text-base text-gray-900 outline-none"
          autoComplete="off"
          aria-label="Search city"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-activedescendant={expanded && highlightIndex >= 0 ? `${listId}-${highlightIndex}` : undefined}
        />
        <button
          type="submit"
          className="whitespace-nowrap rounded-lg bg-accent px-6 py-3 font-bold text-navy-900 transition-colors hover:bg-yellow-600"
        >
          Search
        </button>
      </form>

      {expanded && (
        <ul id={listId} role="listbox" aria-label="Cities" className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
          {filtered.map((city, index) => (
            <li key={cityPath(city)} role="presentation">
              <button
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === highlightIndex}
                type="button"
                onFocus={() => setHighlightedPath(cityPath(city))}
                onClick={() => navigateToCity(city)}
                className={`flex w-full items-center justify-between px-5 py-3 text-left text-gray-900 transition-colors hover:bg-navy-50 ${
                  index === highlightIndex ? 'bg-navy-50' : ''
                }`}
              >
                <span className="font-medium">{city.name}</span>
                <span className="text-sm text-gray-400">{city.stateAbbr}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
