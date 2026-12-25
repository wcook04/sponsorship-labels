// The site's mark: a list of three items, the last with a label.
export function SiteMark({ size = 22 }: { size?: number }) {
  return (
    <svg className="sitemark" viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect x="3" y="5" width="26" height="5" rx="1.5" fill="var(--ink-3)" /><rect x="3" y="13.5" width="26" height="5" rx="1.5" fill="var(--ink-3)" /><rect x="3" y="22" width="13" height="5" rx="1.5" fill="var(--ink)" /><rect x="18.5" y="20.5" width="10.5" height="8" rx="2" fill="var(--paid)" />
    </svg>
  );
}
