import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  hover?: boolean;
  accent?: 'orange' | 'green' | 'blue' | 'none';
  className?: string;
  onClick?: () => void;
}

const accentClasses = {
  orange: 'border-l-4 border-l-orange-500',
  green: 'border-l-4 border-l-green-600',
  blue: 'border-l-4 border-l-blue-500',
  none: '',
};

export function Card({ children, hover, accent = 'none', className, onClick }: CardProps) {
  return (
    <div
      className={clsx(
        'bg-white rounded-xl shadow-sm border border-gray-100 p-4',
        hover && 'transition-shadow hover:shadow-md cursor-pointer',
        accentClasses[accent],
        className,
      )}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
    >
      {children}
    </div>
  );
}
