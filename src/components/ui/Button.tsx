import type { ButtonHTMLAttributes, PropsWithChildren } from 'react';

const styles = {
  primary: 'border border-ink bg-ink text-white hover:bg-black disabled:border-line disabled:bg-sunken disabled:text-quiet',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-sunken',
  ghost: 'border border-transparent bg-transparent text-quiet hover:bg-sunken hover:text-ink',
  danger: 'border border-danger bg-danger text-white hover:bg-[#991f17] disabled:border-line disabled:bg-sunken disabled:text-quiet'
} as const;

type Props = PropsWithChildren<
  ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: keyof typeof styles;
  }
>;

export function Button({ children, className = '', variant = 'primary', type = 'button', ...props }: Props) {
  return (
    <button
      type={type}
      className={`focus-ring inline-flex min-h-[32px] items-center justify-center rounded-md px-3 py-1.5 text-center text-body font-medium leading-5 transition-transform duration-100 ease-out active:scale-[0.97] disabled:cursor-not-allowed disabled:active:scale-100 ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
