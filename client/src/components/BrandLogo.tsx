interface BrandLogoProps {
  variant?: 'light' | 'dark';
  className?: string;
}

export function BrandLogo({ variant = 'light', className = '' }: BrandLogoProps) {
  const isDarkBg = variant === 'dark';
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1.5"
          y="1.5"
          width="25"
          height="25"
          rx="5"
          fill={isDarkBg ? '#1E3A5F' : '#142B45'}
          stroke={isDarkBg ? '#3B82F6' : '#142B45'}
          strokeWidth="1.5"
        />
        <path
          d="M8 9.5H14.5C16.433 9.5 18 11.067 18 13C18 14.933 16.433 16.5 14.5 16.5H10.5V20.5"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="19.5" cy="19.5" r="2.25" fill="#0F9D91" />
        <path
          d="M15 19.5H17.25"
          stroke="#0F9D91"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`font-display text-[17px] font-bold tracking-tight ${
          isDarkBg ? 'text-white' : 'text-[#142B45]'
        }`}
      >
        Plan to Project
      </span>
    </span>
  );
}
