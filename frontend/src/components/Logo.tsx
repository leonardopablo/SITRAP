export function Logo({ compact = false }: { compact?: boolean }) {
  if (compact) return <img src="/brand/sitrap-icon.svg" width={40} height={40} alt="SITRAP" />
  return <>
    <img className="sitrap-logo--light" src="/brand/sitrap-logo.svg" width={210} height={86} alt="SITRAP" />
    <img className="sitrap-logo--dark" src="/brand/sitrap-logo-dark.svg" width={210} height={86} alt="SITRAP" />
  </>
}
