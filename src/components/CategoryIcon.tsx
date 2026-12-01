import {
  AlertTriangle,
  Atom,
  BookOpen,
  Flame,
  Scale,
  Users,
} from 'lucide-react';
import type { CategoryId } from '../types/bible';

interface CategoryIconProps {
  category: CategoryId | 'all';
  className?: string;
}

export function CategoryIcon({ category, className = 'w-4 h-4' }: CategoryIconProps) {
  switch (category) {
    case 'contradicoes':
      return <AlertTriangle className={className} aria-hidden="true" />;
    case 'ciencia':
      return <Atom className={className} aria-hidden="true" />;
    case 'violencia':
      return <Flame className={className} aria-hidden="true" />;
    case 'mulheres':
      return <Users className={className} aria-hidden="true" />;
    case 'outros':
      return <Scale className={className} aria-hidden="true" />;
    default:
      return <BookOpen className={className} aria-hidden="true" />;
  }
}
