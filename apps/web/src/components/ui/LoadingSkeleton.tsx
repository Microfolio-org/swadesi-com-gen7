import { clsx } from 'clsx';

interface LoadingSkeletonProps {
  shape?: 'text' | 'card' | 'avatar' | 'block';
  count?: number;
  className?: string;
}

export function LoadingSkeleton({ shape = 'text', count = 1, className }: LoadingSkeletonProps) {
  const items = Array.from({ length: count }, (_, i) => i);

  if (shape === 'card') {
    return (
      <div className={clsx('space-y-3', className)}>
        {items.map((i) => (
          <div key={i} className="skeleton rounded-xl p-4 h-24 w-full" aria-hidden="true" />
        ))}
      </div>
    );
  }

  if (shape === 'avatar') {
    return (
      <div className={clsx('flex items-center space-x-3', className)}>
        {items.map((i) => (
          <div key={i} className="skeleton rounded-full h-10 w-10" aria-hidden="true" />
        ))}
      </div>
    );
  }

  if (shape === 'block') {
    return (
      <div className={clsx('skeleton rounded h-32 w-full', className)} aria-hidden="true" />
    );
  }

  // Default: text lines
  return (
    <div className={clsx('space-y-2', className)}>
      {items.map((i) => (
        <div
          key={i}
          className={clsx('skeleton h-4 rounded', i === items.length - 1 ? 'w-3/4' : 'w-full')}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}
