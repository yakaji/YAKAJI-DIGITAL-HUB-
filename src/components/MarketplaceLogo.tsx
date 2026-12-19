export function MarketplaceLogo({ size = 'md', dark = false }: { size?: 'sm' | 'md'; dark?: boolean }) {
  return (
    <span className={`ydh-brand-lockup ydh-brand-${size}${dark ? ' is-dark' : ''}`}>
      <span className="ydh-brand-emblem" aria-hidden="true">
        <svg viewBox="0 0 40 40" fill="none">
          <rect width="40" height="40" rx="11" fill="#066341" />
          <path
            d="M14.5 14V11.8C14.5 8.87 16.96 6.5 20 6.5C23.04 6.5 25.5 8.87 25.5 11.8V14"
            stroke="#F4C63D"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <rect x="9.5" y="13.5" width="21" height="19" rx="4.5" fill="#0A8257" stroke="#F4C63D" strokeWidth="1.9" />
          <path
            d="M15.2 19.2L20 25.2L24.8 19.2M20 25.2V30"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="brand-wordmark">
        <b>Yakaji</b>
        <small>Digital Hub</small>
      </span>
    </span>
  );
}
