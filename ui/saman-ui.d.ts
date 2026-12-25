import type { Bridge, Context, Mode } from '../bridge/bridge.js';

export type Child = Node | string | null | undefined | false;
export type Size = 'sm' | 'md' | 'lg';
export type Color = 'default' | 'accent' | 'success' | 'warning' | 'danger';

export declare function accentVars(color: string): Record<string, string> | null;
export declare function applyTheme(theme?: { mode?: Mode; accent?: string }, doc?: Document): void;
export declare function autoResize(bridge: Bridge, element?: Element): () => void;
export declare function mount(bridge: Bridge): Promise<Context>;

export declare function h(tag: string, props?: Record<string, unknown>, ...children: (Child | Child[])[]): HTMLElement;
export declare function stack(...children: Child[]): HTMLElement;
export declare function row(...children: Child[]): HTMLElement;
export declare function grid(...children: Child[]): HTMLElement;
export declare function heading(text: string): HTMLElement;
export declare function eyebrow(text: string): HTMLElement;
export declare function text(content: Child, opts?: { muted?: boolean }): HTMLElement;

export declare function spinner(opts?: { size?: 'sm' | 'md' | 'lg' | 'xl'; color?: Color | 'current'; label?: string }): HTMLElement;
export declare function button(opts: {
  label: Child;
  variant?: 'primary' | 'secondary' | 'tertiary' | 'outline' | 'ghost' | 'danger' | 'danger-soft';
  size?: Size;
  onClick?: (event: MouseEvent) => unknown;
  disabled?: boolean;
  fullWidth?: boolean;
}): HTMLElement;
export declare function link(opts: { label: Child; onClick?: (event: MouseEvent) => void }): HTMLElement;

export type Field<T extends HTMLElement> = HTMLElement & { input: T; value: string };
export declare function textField(opts: {
  label: string;
  value?: string;
  placeholder?: string;
  description?: string;
  multiline?: boolean;
  type?: string;
  rows?: number;
  onInput?: (value: string) => void;
}): Field<HTMLInputElement | HTMLTextAreaElement>;
export declare function select(opts: {
  label: string;
  options: (string | { value: string; label: string })[];
  value?: string;
  description?: string;
  onChange?: (value: string) => void;
}): Field<HTMLSelectElement>;

export type Toggle = HTMLElement & { input: HTMLInputElement };
export interface ToggleOptions {
  label: string;
  checked?: boolean;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
}
export declare function checkbox(opts: ToggleOptions): Toggle;
export declare function switchToggle(opts: ToggleOptions): Toggle;

export declare function card(opts: { title?: Child; description?: Child; content?: Child | Child[]; footer?: Child | Child[] }): HTMLElement;
export declare function chip(opts: { label: Child; color?: Color; variant?: 'primary' | 'secondary' | 'soft' | 'tertiary'; size?: Size }): HTMLElement;
export declare function alert(opts: { status?: Color; title?: Child; description?: Child }): HTMLElement;
export declare function table(opts: { label: string; columns: Child[]; rows: Child[][] }): HTMLElement;
