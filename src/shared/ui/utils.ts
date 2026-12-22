import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Abre el calendario nativo de un `<input type="date">`. Hace falta cuando el
 * input está oculto sobre un chip: en escritorio, un clic sobre su texto solo
 * enfoca el campo y el calendario se abre únicamente desde su icono.
 */
export function openDatePicker(input: HTMLInputElement) {
  try {
    input.showPicker();
  } catch {
    // Navegador sin showPicker o sin activación del usuario: queda el comportamiento nativo
  }
}
