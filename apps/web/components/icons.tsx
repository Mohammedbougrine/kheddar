/** Icônes au trait (24 px), pour la navigation et l'accueil. */
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const I = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={d} {...P} /></svg>
);
export const IconDashboard = (p: { size?: number }) => <I {...p} d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z" />;
export const IconFolder = (p: { size?: number }) => <I {...p} d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />;
export const IconStore = (p: { size?: number }) => <I {...p} d="M4 9l1.5-5h13L20 9M4 9h16M4 9v11h16V9M9 20v-6h6v6M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" />;
export const IconBike = (p: { size?: number }) => <I {...p} d="M5.5 17.5a3 3 0 1 0 0-.01M18.5 17.5a3 3 0 1 0 0-.01M5.5 17.5L9 10h6l3.5 7.5M12 10l-2-4H7M15 10l1-3h2" />;
export const IconBag = (p: { size?: number }) => <I {...p} d="M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2" />;
export const IconChart = (p: { size?: number }) => <I {...p} d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3" />;
export const IconShield = (p: { size?: number }) => <I {...p} d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6zM9 12l2 2 4-4" />;
export const IconPin = (p: { size?: number }) => <I {...p} d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />;
export const IconCash = (p: { size?: number }) => <I {...p} d="M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6 10v.01M18 14v.01" />;
export const IconSearch = (p: { size?: number }) => <I {...p} d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />;
export const IconCart = (p: { size?: number }) => <I {...p} d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2M10 21h.01M17 21h.01" />;
export const IconUser = (p: { size?: number }) => <I {...p} d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />;
export const IconTruck = (p: { size?: number }) => <I {...p} d="M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01" />;
export const IconClock = (p: { size?: number }) => <I {...p} d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2" />;
export const IconPhone = (p: { size?: number }) => <I {...p} d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />;
export const IconBox = (p: { size?: number }) => <I {...p} d="M21 8l-9-5-9 5 9 5zM3 8v8l9 5 9-5V8M12 13v8" />;
export const IconWarehouse = (p: { size?: number }) => <I {...p} d="M3 21V9l9-5 9 5v12M7 21v-8h10v8M7 17h10" />;
export const IconPlus = (p: { size?: number }) => <I {...p} d="M12 5v14M5 12h14" />;
export const IconMinus = (p: { size?: number }) => <I {...p} d="M5 12h14" />;
export const IconTrash = (p: { size?: number }) => <I {...p} d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />;
export const IconCheck = (p: { size?: number }) => <I {...p} d="M5 12l5 5L20 7" />;
export const IconTag = (p: { size?: number }) => <I {...p} d="M3 12V4h8l10 10-8 8zM7.5 8.5v.01" />;
export const IconDatabase = (p: { size?: number }) => <I {...p} d="M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />;
export const IconBuilding = (p: { size?: number }) => <I {...p} d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3" />;
