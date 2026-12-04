import { useEffect, useState } from 'react';
import { AdvisorInfo } from './AdvisorFields.jsx';
import { api } from './api.js';
import { Button, Empty, Field, useSubmit } from './ui.jsx';

export function AdvisorsPage({ viewer, team, onLogin, onSelect }) {
  if (!viewer) return <Empty title="登录后查看导师资料" action={<Button onClick={onLogin}>登录</Button>}/>;
  return <AdvisorDirectory team={team} captain={team?.captainId === viewer.id} onSelect={onSelect}/>;
}

function AdvisorDirectory({ team, captain, onSelect }) {
  const [directory, setDirectory] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const selection = useSubmit(onSelect);

  useEffect(() => {
    let active = true;
    api('/advisors').then(({ advisors }) => {
      if (active) setDirectory(advisors);
    }).catch((failure) => {
      if (active) setError(failure.message);
    });
    return () => { active = false; };
  }, [attempt]);

  if (error) return <Empty title={error} action={<Button onClick={() => {
    setError('');
    setAttempt((count) => count + 1);
  }}>重试</Button>} />;
  if (!directory) return <p className="loading" role="status">正在加载导师名录…</p>;
  if (!directory.length) return <Empty title="暂无导师资料" />;

  const query = search.trim().toLowerCase();
  const matching = directory.filter((advisor) => [advisor.name, advisor.alternateName, advisor.department,
    advisor.focus, advisor.guidance].some((value) => value?.toLowerCase().includes(query)));

  return <>
    <div className="advisor-search top-offset">
      <Field label="搜索导师"><input type="search" value={search} placeholder="姓名、院系或研究方向"
        onChange={(event) => setSearch(event.target.value)} /></Field>
    </div>
    <p className="advisor-selection" aria-live="polite">{team ?
      <>本队导师 · <strong>{team.advisor?.name ?? '待选择'}</strong>　{captain ?
        (team.advisor ? '选择其他老师即可更换。' : '请选择一位指导老师。') : '由队长选择或更换。'}</> :
      <>加入或创建队伍后，由队长选择导师。 <a href="#/profile/team">我的队伍 ↗</a></>}</p>
    {selection.error && <p className="form-error" role="alert">{selection.error}</p>}
    {matching.length > 0 ? <div className="grid2 advisor-directory">
      {matching.map((advisor) => <article className="card advisor-card" key={advisor.id}>
        <AdvisorInfo advisor={advisor} pageCard />
        <Button className="sm" disabled={!captain || selection.pending || team?.advisor?.id === advisor.id}
          onClick={() => selection.submit(advisor.id)}>{team?.advisor?.id === advisor.id ? '本队已选' : '就您啦！'}</Button>
      </article>)}
    </div> : <Empty title="没有符合条件的导师" />}
  </>;
}
