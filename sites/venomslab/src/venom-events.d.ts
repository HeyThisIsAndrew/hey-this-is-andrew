// Custom events between the one-pager view router and the 3D world (v2 §3).
interface WindowEventMap {
  'venom:fly-floor': CustomEvent<{ floor: string; keepFocus?: boolean }>;
  'venom:return-axis': CustomEvent;
  'venom:open-view': CustomEvent<{ href: string }>;
  'venom:view-opened': CustomEvent<{ route: { view: string; id?: string } }>;
  'venom:view-closed': CustomEvent<void>;
  'venom:card-focused': CustomEvent<void>;
}
