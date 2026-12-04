import { useEffect, useState } from 'react';
import { goalLabels, goals, roles, trackIncludes, trackLabels, tracks } from '../shared/options.js';
import { TeamTabs } from './TeamTabs.jsx';
import { Button, Empty, SelectBox } from './ui.jsx';

const batchSize = 5;

function rating(entry, preferred, roleFit) {
  if (!preferred) return { score: 0, reasons: [] };
  const reasons = [];
  let score = 0;
  if (roleFit) { score += 5; reasons.push('分工互补'); }
  if (entry.goal && entry.goal === preferred.goal) { score += 3; reasons.push('参赛目标一致'); }
  if (entry.collaboration && entry.collaboration === preferred.collaboration) {
    score += 2;
    reasons.push('协作方式一致');
  }
  if (entry.track !== '均可' && entry.track === preferred.track) {
    score += 2;
    reasons.push('赛题方向一致');
  } else if (entry.track !== '均可' &&
    (trackIncludes(entry.track, preferred.track) || trackIncludes(preferred.track, entry.track))) {
    score += 1;
    reasons.push('赛题范围相符');
  }
  return { score, reasons };
}

function readSeen(key) {
  try { return JSON.parse(localStorage.getItem(key) ?? '[]'); }
  catch { return []; }
}

// Adapted from the reference platform's matchCards markup and rendered through React.
function MatchCard({ entry, people, onDetail, onAction, actionLabel, reasons }) {
  return <article className="item mcard">
    <h3>{entry.name} {people ? <span className="muted small">
      {[entry.school, entry.grade, entry.major].filter(Boolean).join(' · ')}
    </span> : <>
      <span className="pill">{entry.track}</span><span className="pill">{entry.members.length}/3 人</span>
      {entry.completed && <span className="pill ok">已成队</span>}
    </>}</h3>
    <p className="muted small">{[people && entry.track, entry.goal, entry.collaboration].filter(Boolean).join(' · ')}</p>
    {reasons.length > 0 && <p className="why">{reasons.join(' · ')}</p>}
    <div className="tags">{people ? [entry.role, ...entry.skills.split(/[、,，]/).filter(Boolean)].map((skill, index) =>
      <span key={`${skill}-${index}`}>{skill}</span>) : <>
      {entry.openings.map((role) => <span key={role}>找：{role}</span>)}<span>{entry.school}</span>
    </>}</div>
    {(people ? entry.bio : entry.description) && <p>{people ? entry.bio : entry.description}</p>}
    <div className="row match-actions">
      {actionLabel && <Button className="sm" onClick={onAction}>{actionLabel}</Button>}
      <Button variant="outline" className="sm" onClick={onDetail}>{people ? '查看名片' : '查看队伍'}</Button>
    </div>
  </article>;
}

export function Market({ people, state, launch, show, go }) {
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [goal, setGoal] = useState('');
  const [track, setTrack] = useState('');
  const [teamStatus, setTeamStatus] = useState('');
  const [page, setPage] = useState(0);
  const [history, setHistory] = useState(false);
  const [stored, setStored] = useState(null);
  const key = `mcm:seen:v1:${state.demo ? 'demo' : 'club'}:${state.viewer?.id ?? 'guest'}:${people ? 'people' : 'teams'}`;
  const seen = stored?.key === key ? stored.ids : readSeen(key);
  const profile = state.viewer?.profile;
  const browse = state.demo || (people ? !!profile : !!state.viewer);
  const preferred = people ? state.myTeam ?? profile : profile;
  const canInvite = state.myTeam?.captainId === state.viewer?.id && !!state.myTeam?.recruiting;
  const entries = people ? state.people : state.teams;
  const needle = query.trim().toLowerCase();
  const filtered = entries.filter((entry) => {
    const text = [entry.name, entry.school, entry.grade, entry.major, entry.track, entry.collaboration,
      entry.skills, entry.bio, entry.description].join(' ').toLowerCase();
    return (!history || seen.includes(entry.id)) &&
      (people || !teamStatus || (teamStatus === 'completed' ? entry.completed : !entry.completed)) &&
      (!role || (people ? entry.role === role : entry.openings.includes(role))) &&
      (!goal || entry.goal === goal) && (!track || trackIncludes(track, entry.track)) && text.includes(needle);
  }).map((entry) => ({
    entry, ...rating(entry, preferred, people
      ? state.myTeam?.openings.includes(entry.role) ?? (profile && entry.role !== profile.role)
      : entry.openings.includes(profile?.role)),
  })).sort((first, second) => second.score - first.score || second.entry.id - first.entry.id);
  const pageCount = Math.max(1, Math.ceil(filtered.length / batchSize));
  const visiblePage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(visiblePage * batchSize, (visiblePage + 1) * batchSize);
  const visibleIds = visible.map(({ entry }) => entry.id).join(',');

  useEffect(() => {
    if (!browse || history || !visibleIds) return;
    const next = [...new Set([...readSeen(key), ...visibleIds.split(',').map(Number)])].slice(-1000);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
    setStored({ key, ids: next });
  }, [browse, history, key, visibleIds]);

  const title = people ? '摇队友' : '组队大厅';
  return <>
    <TeamTabs active={people ? 'people' : 'teams'} />
    <header className="ph"><h1>{title}</h1><p className="sub">
      {people ? '按组队偏好和分工互补，推荐还没有队伍的同学。'
        : '查看招募中和已成队的队伍。招募中的队伍可以申请加入。'}
    </p></header>
    {browse ? <>
      <nav className="segtabs" aria-label="推荐记录">
        <button type="button" className={history ? '' : 'on'} onClick={() => { setHistory(false); setPage(0); }}>推荐</button>
        <button type="button" className={history ? 'on' : ''} onClick={() => { setHistory(true); setPage(0); }}>看过的</button>
      </nav>
      <div className="toolbar match-toolbar">
        <input type="search" aria-label={people ? '搜索队友' : '搜索队伍'}
          placeholder={people ? '搜索姓名、专业或技能' : '搜索队名、方向或技能'}
          value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
        {!people && <SelectBox aria-label="筛选组队状态" value={teamStatus}
          onChange={(event) => { setTeamStatus(event.target.value); setPage(0); }}>
          <option value="">全部队伍</option><option value="open">招募中</option><option value="completed">已成队</option>
        </SelectBox>}
        <SelectBox aria-label="筛选分工" value={role} onChange={(event) => { setRole(event.target.value); setPage(0); }}>
          <option value="">全部分工</option>{roles.map((item) => <option key={item}>{item}</option>)}
        </SelectBox>
        <SelectBox aria-label="筛选赛题" value={track} onChange={(event) => { setTrack(event.target.value); setPage(0); }}>
          <option value="">全部赛题</option>
          {tracks.map((item) => <option key={item} value={item}>{trackLabels[item]}</option>)}
        </SelectBox>
        <SelectBox aria-label="筛选参赛目标" value={goal} onChange={(event) => { setGoal(event.target.value); setPage(0); }}>
          <option value="">全部参赛目标</option>
          {goals.map((item) => <option key={item} value={item}>{goalLabels[item]}</option>)}
        </SelectBox>
      </div>
      {visible.length ? <>
        <div className="row pager match-pager">
          <Button variant="outline" className="sm" disabled={visiblePage === 0} onClick={() => setPage(visiblePage - 1)}>← 上一页</Button>
          <span className="muted small" aria-live="polite">第 {visiblePage + 1} / {pageCount} 页</span>
          <Button className="sm" disabled={visiblePage + 1 === pageCount} onClick={() => setPage(visiblePage + 1)}>下一页 →</Button>
        </div>
        <div className="list">{visible.map(({ entry, reasons }) => {
          const pending = state.requests.some((request) => request.status === 'pending' &&
            (people ? request.teamId === state.myTeam?.id && request.userId === entry.id : request.teamId === entry.id));
          const canDirectInvite = canInvite && state.myTeam.openings.length;
          const connected = people && state.connections?.some((request) => ['pending', 'accepted'].includes(request.status) &&
            (request.senderId === entry.id || request.recipientId === entry.id));
          const kind = people ? canDirectInvite ? 'invite' : 'connect' : 'apply';
          const actionLabel = pending || (kind === 'connect' && connected) ? null : people
            ? canDirectInvite ? '邀请加入' : '申请交换联系方式'
            : state.myTeam || entry.completed || !entry.recruiting ? null : '申请加入';
          return <MatchCard key={entry.id} {...{ entry, reasons, people, actionLabel }}
            onAction={() => launch({ kind, id: entry.id })}
            onDetail={() => show({ kind: people ? 'person' : 'team', id: entry.id })} />;
        })}</div>
      </> : <Empty title={history ? '暂无符合条件的浏览记录' : '暂时没有符合条件的推荐'} />}
    </> : <div className="card hi narrow top-offset">
      <h2>{state.viewer ? '先填一下组队偏好' : '登录后查看推荐'}</h2>
      <p className="muted small">系统会按你的分工、参赛目标和协作方式推荐合适的搭档。</p>
      <div className="row match-actions"><Button onClick={() => state.viewer ? go('prefs') : show({ kind: 'login' })}>
        {state.viewer ? '去填组队偏好 →' : '登录'}
      </Button></div>
    </div>}
  </>;
}
