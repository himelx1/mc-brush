import React from "react";

interface IconProps {
  className?: string;
}

export const LogoIcon = ({ className = "w-7 h-7" }: IconProps) => (
  <svg viewBox="0 0 36 36" fill="none" className={className}>
    <rect width="36" height="36" rx="10" fill="url(#mcbrush_bg)" />
    <path d="M18 6L29 12.2V23.8L18 30L7 23.8V12.2L18 6Z" fill="#0F172A" fillOpacity="0.22" />
    <path d="M18 7.5L27.5 13L18 18.5L8.5 13L18 7.5Z" fill="#6EE7B7" />
    <path d="M8.5 13L18 18.5V28.5L8.5 23V13Z" fill="#10B981" />
    <path d="M27.5 13L18 18.5V28.5L27.5 23V13Z" fill="#059669" />
    <path d="M18 11L21.5 13L18 15L14.5 13L18 11Z" fill="#FDE68A" />
    <defs>
      <linearGradient id="mcbrush_bg" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
        <stop stopColor="#1E293B" />
        <stop offset="1" stopColor="#064E3B" />
      </linearGradient>
    </defs>
  </svg>
);

export const MenuIcon = ({ className = "w-5 h-5" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
    <path d="M4 7h16M4 12h12M4 17h16" />
  </svg>
);

export const CloseIcon = ({ className = "w-5 h-5" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const RoleBaseIcon = ({ className = "w-4 h-4" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M3 10.5L12 3l9 7.5" />
    <path d="M5.5 9.5V20h13V9.5" />
    <path d="M10 20v-5h4v5" />
  </svg>
);

export const RoleFloorIcon = ({ className = "w-4 h-4" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="3" y="4" width="18" height="6" rx="1.2" />
    <rect x="3" y="14" width="18" height="6" rx="1.2" />
    <path d="M9 4v6M15 14v6" />
  </svg>
);

export const RoleRoofIcon = ({ className = "w-4 h-4" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M2.5 14.5L12 5l9.5 9.5" />
    <path d="M6 14.5V19h12v-4.5" />
    <path d="M16 9V5.5h2.5V11" />
  </svg>
);

export const RoleBalconyIcon = ({ className = "w-4 h-4" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M3 13h18" />
    <path d="M4 13v6h16v-6" />
    <path d="M8 13v6M12 13v6M16 13v6" />
    <path d="M7 9.5c0-2.8 2.2-5 5-5s5 2.2 5 5" />
  </svg>
);

export const RoleStairsIcon = ({ className = "w-4 h-4" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M4 19h16V5h-4v4h-4v4H8v4H4v2Z" />
  </svg>
);

export const RoleExtIcon = ({ className = "w-4 h-4" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="3" y="8" width="9" height="11" rx="1.2" />
    <path d="M12 12h6a2 2 0 0 1 2 2v5h-8" />
    <path d="M16 6v4M14 8h4" />
  </svg>
);

export const EraseIcon = ({ className = "w-4 h-4" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M19 14l-6 6H6l-3-3 10-10 6 7Z" />
    <path d="M13 20h8" />
  </svg>
);

export const UndoIcon = ({ className = "w-4 h-4" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M9 14L4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
);

export const PlusIcon = ({ className = "w-4 h-4" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const DownloadIcon = ({ className = "w-4 h-4" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 4v12M7 11l5 5 5-5M5 20h14" />
  </svg>
);

export const TrashIcon = ({ className = "w-4 h-4" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
  </svg>
);

export const SparkleIcon = ({ className = "w-4 h-4" }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6-5.6-1.9 5.6-1.9L12 3Z" />
  </svg>
);
