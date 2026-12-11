export function BeeLogo() {
  return <svg className="wb-bee" viewBox="0 0 40 44" fill="none" aria-label="WorkBee logo" role="img"><path d="M20 3 35 11.5v19L20 39 5 30.5v-19L20 3Z" stroke="currentColor" strokeWidth="2.8"/><path d="M12 15h16v4H12zM12 23h16v4H12z" fill="currentColor"/><path d="M16 9 12 5M24 9l4-4M20 33v5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round"/></svg>;
}
export function Brand() { return <div className="wb-brand"><BeeLogo/><div className="wb-brand-copy"><div className="wb-brand-name">workbee<span className="text-primary">.</span></div><div className="wb-brand-sub">ADMIN CONSOLE</div></div></div>; }
