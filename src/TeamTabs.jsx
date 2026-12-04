const tabs = [
  ['team', '我的队伍'], ['people', '摇队友'], ['teams', '组队大厅'],
];

export function TeamTabs({ active }) {
  return <nav className="subtabs hubtabs" aria-label="组队">
    {tabs.map(([route, label]) => <a key={route} href={`#/${route}`}
      className={active === route ? 'on' : undefined} aria-current={active === route ? 'page' : undefined}>{label}</a>)}
  </nav>;
}
