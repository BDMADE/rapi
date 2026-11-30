interface RapiMarkProps {
  className?: string;
  title?: string;
}

/** Minimal RAPI brand mark: a white geometric R on the brand-orange tile. */
export function RapiMark({ className = "h-8 w-8", title }: RapiMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}
      <rect width="32" height="32" rx="8" fill="#b7410e" />
      <path
        fill="#fff"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M9 7h8.4a5.2 5.2 0 0 1 2 10L23 25h-4.7l-3.1-7.4H14V25H9V7Zm5 3.6v3.6h3.1a1.8 1.8 0 0 0 0-3.6H14Z"
      />
    </svg>
  );
}
