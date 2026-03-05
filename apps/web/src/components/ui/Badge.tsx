import { clsx } from 'clsx';

interface BadgeProps {
  label: string;
  color?: 'default' | 'orange' | 'green' | 'blue' | 'red' | 'yellow';
  variant?: 'solid' | 'outline';
  className?: string;
}

const colorClasses = {
  solid: {
    default: 'bg-gray-100 text-gray-700',
    orange: 'bg-orange-100 text-orange-700',
    green: 'bg-green-100 text-green-700',
    blue: 'bg-blue-100 text-blue-700',
    red: 'bg-red-100 text-red-700',
    yellow: 'bg-yellow-100 text-yellow-700',
  },
  outline: {
    default: 'border border-gray-300 text-gray-700',
    orange: 'border border-orange-400 text-orange-700',
    green: 'border border-green-500 text-green-700',
    blue: 'border border-blue-400 text-blue-700',
    red: 'border border-red-400 text-red-700',
    yellow: 'border border-yellow-400 text-yellow-700',
  },
};

export function Badge({ label, color = 'default', variant = 'solid', className }: BadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center px-2 py-0.5 rounded text-xs font-medium',
        colorClasses[variant][color],
        className,
      )}
    >
      {label}
    </span>
  );
}
