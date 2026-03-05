import { clsx } from 'clsx';

interface AvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  color?: string;
  className?: string;
}

const COLORS = [
  'bg-orange-500', 'bg-green-600', 'bg-blue-600', 'bg-purple-600',
  'bg-teal-600', 'bg-red-600', 'bg-indigo-600', 'bg-pink-600',
];

function getColor(name: string): string {
  const index = name.charCodeAt(0) % COLORS.length;
  return COLORS[index] ?? 'bg-orange-500';
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    // For single-word names, take first character (works for any script)
    return parts[0]?.slice(0, 2) ?? '?';
  }
  return (parts[0]?.[0] ?? '') + (parts[parts.length - 1]?.[0] ?? '');
}

const sizeClasses = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-base',
};

export function Avatar({ name, size = 'md', color, className }: AvatarProps) {
  const bgColor = color ?? getColor(name);
  const initials = getInitials(name);

  return (
    <div
      className={clsx(
        'rounded-full flex items-center justify-center text-white font-semibold select-none',
        sizeClasses[size],
        bgColor,
        className,
      )}
      aria-label={name}
      role="img"
    >
      {initials.toUpperCase()}
    </div>
  );
}
