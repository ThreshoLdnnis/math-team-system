import { useEffect, useState } from 'react';
import { AdvisorInfo } from './AdvisorFields.jsx';
import { api } from './api.js';
import { Button, Empty, Field } from './ui.jsx';

export function AdvisorsPage({ viewer, onLogin }) {
  return <section aria-labelledby="advisors-heading">
    <header className="ph">
      <a className="back-profile" href="#/profile">← 个人主页</a>
      <h1 id="advisors-heading">导师介绍</h1>
      <p className="sub">查阅指导老师的研究方向、数模指导方向和联系方式。</p>
    </header>
    {viewer ? <AdvisorDirectory /> : <Empty title="登录后查看导师资料" action={<Button onClick={onLogin}>登录</Button>} />}
  </section>;
}

function AdvisorDirectory() {
  const [directory, setDirectory] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');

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
    {matching.length > 0 ? <div className="grid2 advisor-directory">
      {matching.map((advisor) => <article className="card" key={advisor.id}>
        <AdvisorInfo advisor={advisor} pageCard />
      </article>)}
    </div> : <Empty title="没有符合条件的导师" />}
  </>;
}
