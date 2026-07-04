import { Toaster as SonnerToaster, toast } from 'sonner';

/** App-wide toast surface. Uses Sonner with brand-aware styling. */
export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast:
            'group rounded-lg border border-border bg-card text-card-foreground shadow-lg',
          description: 'text-text-secondary',
          actionButton: 'bg-primary text-primary-foreground',
        },
      }}
    />
  );
}

export { toast };
