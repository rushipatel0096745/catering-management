import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function StickyActionBar({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:static md:mx-0 md:border-t-0 md:bg-transparent md:px-0 md:py-0',
        className,
      )}
    >
      {children}
    </div>
  );
}
