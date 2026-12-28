import type { CategoryId } from "@/lib/config/types";

function Svg({
  size = 20,
  width = 2,
  children,
}: {
  size?: number;
  width?: number;
  children: React.ReactNode;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const categoryPaths: Record<CategoryId, React.ReactNode> = {
  accion: <path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
  futbol: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m12 7 4 3-1.5 5h-5L8 10zM12 2v5M22 12l-6-2M18 20l-3.5-5M6 20l3.5-5M2 12l6-2" />
    </>
  ),
  xl: (
    <>
      <rect x="3" y="3" width="8" height="8" rx="1" />
      <rect x="13" y="3" width="8" height="8" rx="1" />
      <rect x="8" y="13" width="8" height="8" rx="1" />
    </>
  ),
  agua: (
    <path d="M2 6c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2M2 12c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2M2 18c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2" />
  ),
  infantil: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M8 14s1.5 2.5 4 2.5 4-2.5 4-2.5M9 9h.01M15 9h.01" />
    </>
  ),
  custom: <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" />,
};

export function CategoryIcon({ id, size }: { id: CategoryId; size?: number }) {
  return <Svg size={size}>{categoryPaths[id]}</Svg>;
}

const chevronPaths = { down: "m6 9 6 6 6-6", left: "m15 6-6 6 6 6", right: "m9 6 6 6-6 6" };

export function Chevron({ to, size }: { to: keyof typeof chevronPaths; size?: number }) {
  return (
    <Svg size={size} width={2.5}>
      <path d={chevronPaths[to]} />
    </Svg>
  );
}

/** La flecha de volver, la misma en todo el sitio. */
export const BackIcon = ({ size = 24 }: { size?: number }) => (
  <Svg size={size} width={2.4}>
    <path d="M19 12H5m6-6-6 6 6 6" />
  </Svg>
);

export const SearchIcon = () => (
  <Svg>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </Svg>
);

export const CheckIcon = ({ size = 18 }: { size?: number }) => (
  <Svg size={size} width={3}>
    <path d="M20 6 9 17l-5-5" />
  </Svg>
);

export const CloseIcon = () => (
  <Svg size={18} width={2.5}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Svg>
);

export const InfoIcon = () => (
  <Svg>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-5M12 8h.01" />
  </Svg>
);

export const LockIcon = () => (
  <Svg size={18}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </Svg>
);

export const GiftIcon = () => (
  <Svg>
    <rect x="3" y="8" width="18" height="4" rx="1" />
    <path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C9 3 12 8 12 8s3-5 4.5-5a2.5 2.5 0 0 1 0 5" />
  </Svg>
);
