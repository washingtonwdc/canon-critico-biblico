import { useState } from 'react';
import type { CategoryId, SortMode } from '../types/bible';

export function useBibleFilters() {
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [testament, setTestament] = useState<'all' | 'AT' | 'NT'>('all');
  const [bookId, setBookId] = useState<string | 'all'>('all');
  const [query, setQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('canonical');
  const [randomSeed, setRandomSeed] = useState(42);

  const resetFilters = () => {
    setCategory('all');
    setTestament('all');
    setBookId('all');
    setQuery('');
  };

  const hasActiveFilters = category !== 'all' || testament !== 'all' || bookId !== 'all' || query.trim() !== '';

  return {
    category, setCategory,
    testament, setTestament,
    bookId, setBookId,
    query, setQuery,
    sortMode, setSortMode,
    randomSeed, setRandomSeed,
    resetFilters,
    hasActiveFilters
  };
}
