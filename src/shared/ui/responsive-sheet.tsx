'use client';

import { XIcon } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { useRef, type CSSProperties, type ReactNode } from 'react';
import { useKeyboardInset } from './use-keyboard-inset';
import { useSwipeToDismiss } from './use-swipe-to-dismiss';
import { cn } from './utils';

type ResponsiveSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Botones de acción: siempre visibles, también con el teclado abierto. */
  footer?: ReactNode;
  className?: string;
};

/** Panel inferior en móvil y diálogo centrado desde 768 px. */
export function ResponsiveSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: ResponsiveSheetProps) {
  const { inset, height } = useKeyboardInset(open);
  const contentRef = useRef<HTMLDivElement>(null);
  const swipe = useSwipeToDismiss(contentRef, () => onOpenChange(false));
  const style = {
    '--keyboard-inset': `${inset}px`,
    ...(height !== null && { '--visible-height': `${height}px` }),
  } as CSSProperties;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 fixed inset-0 z-50 bg-black/40 duration-200" />
        <DialogPrimitive.Content
          ref={contentRef}
          style={style}
          // Al cerrar, devuelve el foco a donde estaba, salvo que el usuario ya lo haya llevado a otro sitio
          onCloseAutoFocus={(event) => {
            const active = document.activeElement;
            if (active && active !== document.body && !contentRef.current?.contains(active)) {
              event.preventDefault();
            }
          }}
          className={cn(
            'bg-card text-card-foreground fixed z-50 flex flex-col shadow-lg outline-none',
            // Móvil: panel inferior por encima del teclado
            'inset-x-0 bottom-(--keyboard-inset) max-h-[calc(var(--visible-height,100dvh)-0.75rem)] rounded-t-2xl border-t',
            // Entra con la curva de los paneles de iOS y sale algo más rápido de lo que entra
            'data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom',
            'ease-(--ease-drawer) data-[state=closed]:duration-200 data-[state=open]:duration-300',
            // Escritorio: diálogo centrado
            'md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:max-h-[85dvh] md:w-full md:max-w-lg md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl md:border',
            'md:data-[state=open]:slide-in-from-bottom-0 md:data-[state=open]:fade-in-0 md:data-[state=open]:zoom-in-95 md:data-[state=closed]:slide-out-to-bottom-0 md:data-[state=closed]:fade-out-0 md:data-[state=closed]:zoom-out-95',
            'md:ease-(--ease-snappy) md:data-[state=closed]:duration-150 md:data-[state=open]:duration-200',
            className,
          )}
        >
          {/* Móvil: la cabecera es la zona de arrastre para cerrar deslizando hacia abajo */}
          <div
            {...swipe}
            className="relative flex shrink-0 touch-none items-center justify-between gap-2 px-4 pt-5 pb-2 select-none md:touch-auto md:px-6 md:pt-5 md:select-auto"
          >
            <span
              aria-hidden
              className="bg-border absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full md:hidden"
            />
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-lg font-semibold">
                {title}
              </DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="text-muted-foreground text-sm">
                  {description}
                </DialogPrimitive.Description>
              ) : (
                <DialogPrimitive.Description className="sr-only">
                  {title}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              className="text-muted-foreground hover:bg-accent hover:text-foreground pressable active:bg-accent -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full"
              aria-label="Cerrar"
            >
              <XIcon className="size-5" />
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-auto overflow-y-auto overscroll-contain px-4 py-2 md:px-6">
            {children}
          </div>
          {footer && (
            <div className="flex shrink-0 items-center gap-2 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6 md:pb-4">
              {footer}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
