import { useEffect, useState } from 'react';
import { goalLabels, goals, roles, trackIncludes, trackLabels, tracks } from '../shared/options.js';
import { ArrowUpRight, UsersRound } from 'lucide-react';
import cardStyles from './pack/cardStyles.json';
import { Sprite } from './pack/TeammateCard.jsx';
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

function MatchCard({ entry, reasons, actionLabel, onAction, onDetail }) {
  const skin = cardStyles[(entry.id * 5 + 4) % cardStyles.length];
  return <article className="roster-card">
    <div className="roster-card-head"><div className="roster-avatar" style={{background:skin.windowBg}}>
      <Sprite character={skin.character}/></div>
      <div><span className="role-stamp">{entry.role}</span><h3>{entry.name}</h3></div>
    </div>
    <p className="roster-meta">{[entry.school,entry.grade,entry.major].filter(Boolean).join(' · ')}</p>
    <p className="small">{[entry.track,entry.goal,entry.collaboration].filter(Boolean).join(' · ')}</p>
    {entry.skills && <div className="tags">{entry.skills.split(/[、,，]/).filter(Boolean).map((skill,i)=><span key={i}>{skill.trim()}</span>)}</div>}
    {entry.bio && <p className="roster-bio">{entry.bio}</p>}
    {reasons.length > 0 && <p className="why">{reasons.join(' · ')}</p>}
    <div className="row match-actions"><Button variant="outline" className="sm" onClick={onDetail}>查看名片 <ArrowUpRight size={14}/></Button>
      {actionLabel && <Button className="sm" onClick={onAction}>{actionLabel}</Button>}</div>
  </article>;
}

export function Market({ state, launch, show, go }) {
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [goal, setGoal] = useState('');
  const [track, setTrack] = useState('');
  const [page, setPage] = useState(0);
  const [history, setHistory] = useState(false);
  const [stored, setStored] = useState(null);
  const key = `mcm:seen:v1:${state.demo ? 'demo' : 'club'}:${state.viewer?.id ?? 'guest'}:people`;
  const seen = stored?.key === key ? stored.ids : readSeen(key);
  const profile = state.viewer?.profile;
  const browse = state.demo || !!profile;
  const canInvite = state.myTeam?.captainId === state.viewer?.id && state.myTeam?.recruiting && state.myTeam.openings.length > 0;
  const needle = query.trim().toLowerCase();
  const filtered = (browse ? state.people : []).filter(entry => {
    const text = [entry.name,entry.school,entry.grade,entry.major,entry.track,entry.collaboration,entry.skills,entry.bio].join(' ').toLowerCase();
    return (!history || seen.includes(entry.id)) && (!role || role === entry.role) &&
      (!goal || goal === entry.goal) && (!track || trackIncludes(track,entry.track)) && text.includes(needle);
  }).map(entry => ({entry,...rating(entry,state.myTeam ?? profile,state.myTeam?.openings.includes(entry.role) ?? (profile && entry.role !== profile.role))}))
    .sort((a,b) => b.score-a.score || b.entry.id-a.entry.id);
  const pageCount = Math.max(1,Math.ceil(filtered.length / batchSize));
  const visiblePage = Math.min(page,pageCount-1);
  const visible = filtered.slice(visiblePage*batchSize,(visiblePage+1)*batchSize);
  const visibleIds = visible.map(({entry}) => entry.id).join(',');
  useEffect(() => {
    if (!browse || history || !visibleIds) return;
    const ids = [...new Set([...readSeen(key),...visibleIds.split(',').map(Number)])].slice(-1000);
    try { localStorage.setItem(key,JSON.stringify(ids)); } catch {}
    setStored({key,ids});
  },[browse,history,key,visibleIds]);

  return <section className="lobby-page">
    <header className="page-mast"><div><h1>组队大厅</h1><p>队友名册 · 按分工、方向和技能认识正在找队的同学。</p></div>
      {browse && <div className="roster-count"><UsersRound size={24}/><strong>{state.people.length}</strong><span>位同学</span></div>}</header>
    {browse ? <>
      <div className="directory-tools"><nav className="segtabs" aria-label="名册浏览记录">
        {[['推荐',false],['看过的',true]].map(([label,selected])=><button key={label} type="button" className={history===selected?'on':''}
          aria-pressed={history===selected} onClick={()=>{setHistory(selected);setPage(0);}}>{label}</button>)}
      </nav>
      <div className="toolbar match-toolbar"><input type="search" aria-label="搜索队友" placeholder="搜索姓名、专业或技能"
        value={query} onChange={event=>{setQuery(event.target.value);setPage(0);}}/>
        {[[role,setRole,roles,null,'分工'],[track,setTrack,tracks,trackLabels,'赛题'],[goal,setGoal,goals,goalLabels,'参赛目标']].map(([value,setValue,options,labels,title])=>
          <SelectBox key={title} aria-label={'筛选'+title} value={value} onChange={event=>{setValue(event.target.value);setPage(0);}}>
            <option value="">{'全部'+title}</option>{options.map(v=><option key={v} value={v}>{labels?.[v] ?? v}</option>)}
          </SelectBox>)}
      </div></div>
      {visible.length ? <>
        <div className="roster-list">{visible.map(({entry,reasons})=>{
          const pending = state.requests.some(r=>r.status==='pending' && r.teamId===state.myTeam?.id && r.userId===entry.id);
          const connected = state.connections?.some(r=>['pending','accepted'].includes(r.status) && (r.senderId===entry.id || r.recipientId===entry.id));
          const actionLabel = pending || (!canInvite && connected) ? null : canInvite ? '邀请加入' : '申请交换联系方式';
          return <MatchCard key={entry.id} {...{entry,reasons,actionLabel}} onDetail={()=>show({kind:'person',id:entry.id})}
            onAction={()=>launch({kind:canInvite?'invite':'connect',id:entry.id})}/>;
        })}</div>
        <div className="row pager match-pager"><Button variant="outline" className="sm" disabled={visiblePage===0} onClick={()=>setPage(visiblePage-1)}>← 上一页</Button>
          <span className="mono small" aria-live="polite">{visiblePage+1} / {pageCount}</span>
          <Button variant="outline" className="sm" disabled={visiblePage+1===pageCount} onClick={()=>setPage(visiblePage+1)}>下一页 →</Button></div>
      </> : <Empty title={history?'暂无符合条件的浏览记录':'暂时没有符合条件的队友'}/>}
    </> : <Empty title={state.viewer?'完善个人资料后查看名册':'登录后查看队友名册'} action={<Button onClick={()=>state.viewer?go('prefs'):show({kind:'login'})}>{state.viewer?'编辑个人资料':'登录'}</Button>}/>}
  </section>;
}
