import { useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, GraduationCap, UserRound, UsersRound } from 'lucide-react';
import { goalLabels, goals, roles, trackIncludes, trackLabels, tracks } from '../shared/options.js';
import { AdvisorsPage } from './AdvisorsPage.jsx';
import { Button, Empty, SelectBox } from './ui.jsx';
import { Sprite } from './pack/TeammateCard.jsx';
import cardStyles from './pack/cardStyles.json';
import { useLanguage } from './i18n.jsx';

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

const sections = {
  directory: { label: '找队友', href: '#/lobby', icon: UserRound, intro: '逐位认识正在独自寻找队友的同学。' },
  recruiting: { label: '找队伍', href: '#/lobby/teams', icon: UsersRound, intro: '两人已就位，看看哪支队伍正在找你。' },
  advisors: { label: '找导师', href: '#/lobby/advisors', icon: GraduationCap, intro: '按研究方向寻找指导老师，为队伍选择一位导师。' },
};

function SoloDirectory({ state, launch, show }) {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [goal, setGoal] = useState('');
  const [track, setTrack] = useState('');
  const [index, setIndex] = useState(0);
  const { viewer, myTeam } = state;
  const needle = query.trim().toLowerCase();
  const candidates = state.people.filter(person => {
    const text = [person.name, person.school, person.major, person.grade, person.track, person.skills, person.collaboration, person.bio].join(' ').toLowerCase();
    return text.includes(needle) && (!role || person.role === role) && (!goal || person.goal === goal)
      && (!track || trackIncludes(track, person.track));
  }).map(person => ({ person, ...rating(person, myTeam ?? viewer?.profile,
    myTeam ? myTeam.openings.includes(person.role) : viewer?.profile?.role !== person.role) }))
    .sort((a,b) => b.score - a.score || b.person.id - a.person.id);
  const position = Math.min(index, candidates.length - 1);
  const match = candidates[position];
  const filters = [
    ['分工', role, setRole, roles], ['赛题', track, setTrack, tracks, trackLabels],
    ['参赛目标', goal, setGoal, goals, goalLabels],
  ];
  return <>
    <div className="toolbar match-toolbar lobby-filters">
      <input type="search" aria-label={t("搜索队友")} placeholder={t("搜索姓名、专业或技能")} value={query}
        onChange={event => { setQuery(event.target.value); setIndex(0); }}/>
      {filters.map(([label, value, setValue, options, labels]) => <SelectBox key={label}
        aria-label={t('筛选{field}', { field: t(label) })} value={value}
        onChange={event => { setValue(event.target.value); setIndex(0); }}>
        <option value="">{t('全部' + label)}</option>{options.map(item => <option key={item} value={item}>{t(labels?.[item] ?? item)}</option>)}
      </SelectBox>)}
    </div>
    {match ? <>
      <SoloCard {...match} {...{ state, launch, show }}/>
      <div className="row pager match-pager">
        <Button variant="outline" className="sm" disabled={position === 0} onClick={() => setIndex(position - 1)}><ArrowLeft size={15}/>{t("上一位")}</Button>
        <span className="mono small" aria-live="polite">{t('第 {position} / {count} 位', { position: position + 1, count: candidates.length })}</span>
        <Button variant="outline" className="sm" disabled={position + 1 === candidates.length} onClick={() => setIndex(position + 1)}>{t("下一位")}<ArrowRight size={15}/></Button>
      </div>
    </> : <Empty title={t("暂时没有符合条件的队友")}/>}
  </>;
}

function SoloCard({ person, reasons, state, show, launch }) {
  const { t } = useLanguage();
  const { myTeam, viewer } = state;
  const skin = cardStyles[(person.id * 5 + 4) % cardStyles.length];
  const invite = myTeam && myTeam.captainId === viewer?.id && myTeam.recruiting && myTeam.openings.length > 0;
  const pending = state.requests.some(r => r.status === 'pending' && r.teamId === myTeam?.id && r.userId === person.id);
  const connected = state.connections?.some(r => ['pending','accepted'].includes(r.status) && (r.senderId === person.id || r.recipientId === person.id));
  return <article className="roster-card solo-card">
    <div className="solo-portrait" style={{ background: skin.windowBg }}><Sprite character={skin.character}/></div>
    <div className="solo-info">
      <span className="role-stamp">{t(person.role)}</span><h2>{person.name}</h2>
      <p className="roster-meta">{[t(person.school), person.grade, person.major].filter(Boolean).join(' · ')}</p>
      <p className="small">{[person.track, person.goal, person.collaboration].filter(Boolean).map((value) => t(value)).join(' · ')}</p>
      {person.skills && <div className="tags">{person.skills.split(/[、,，]/).filter(Boolean).map((s,i) => <span key={i}>{s.trim()}</span>)}</div>}
      {person.bio && <p>{person.bio}</p>}
      {reasons.length > 0 && <p className="why">{reasons.map((reason) => t(reason)).join(' · ')}</p>}
      <div className="row match-actions">
        <Button variant="outline" className="sm" onClick={() => show({kind:'person', id:person.id})}>{t("查看名片")}<ArrowUpRight size={14}/></Button>
        {!pending && (invite || !connected) && <Button className="sm" onClick={() => launch({ kind:invite?'invite':'connect', id:person.id })}>
          {invite ? t("邀请加入") : t("申请交换联系方式")}</Button>}
      </div>
    </div>
  </article>;
}

function RecruitingTeams({ teams, show }) {
  const { t, language } = useLanguage();
  if (!teams.length) return <Empty title={t("暂时没有招募第三位成员的队伍")}/>;
  return <div className="roster-list">{teams.map(team => <article key={team.id} className="roster-card recruiting-card">
    <div className="team-card-top"><span className="role-stamp">{t('缺 {role}', { role: t(team.openings[0]) })}</span><span className="mono small">{t("2 / 3 人")}</span></div>
    <h2>{team.name}</h2><p className="roster-meta">{[team.track, team.goal, team.collaboration].filter(Boolean).map((value) => t(value)).join(' · ')}</p>
    <p>{team.description}</p><p className="small">{t('现有队员')} · {team.members.map((member) =>
      t('{name}（{role}）', { name: member.name, role: t(member.role) })).join(language === 'en' ? ', ' : '、')}</p>
    <div className="row match-actions"><Button className="sm" onClick={() => show({kind:'team', id:team.id})}>{t("查看队伍与需求")}<ArrowUpRight size={14}/></Button></div>
  </article>)}</div>;
}

export function Market({ page, state, launch, show, go, onSelectAdvisor }) {
  const { t } = useLanguage();
  const section = sections[page];
  const Icon = section.icon;
  const browse = !!state.viewer?.profile;
  const teams = state.teams.filter(team => team.recruiting && team.members.length === 2 && team.openings.length === 1);
  const count = page === 'advisors' ? state.advisors?.length ?? 0 : page === 'recruiting' ? teams.length : state.people.length;
  return <section className="lobby-page">
    <header className="page-mast"><div><h1>{t("组队大厅")}</h1><p>{t(section.intro)}</p></div>
      {(page === 'advisors' ? !!state.viewer : browse) && <div className="roster-count"><Icon size={24}/><strong>{count}</strong>
        <span>{page === 'advisors' ? t("位导师") : page === 'recruiting' ? t("支队伍") : t("位同学")}</span></div>}</header>
    <nav className="lobby-tabs" aria-label={t("大厅模块")}>{Object.entries(sections).map(([id,item]) => {
      const TabIcon = item.icon;
      return <a key={id} href={item.href} aria-current={page === id ? 'page' : undefined}><TabIcon size={17} aria-hidden="true"/>{t(item.label)}</a>;
    })}</nav>
    {page === 'advisors' ? <AdvisorsPage viewer={state.viewer} team={state.myTeam} onLogin={() => show({kind:'login'})} onSelect={onSelectAdvisor}/> :
      !browse ? <Empty title={t(state.viewer ? '完善个人资料后浏览' : '登录后浏览' + section.label + '信息')}
        action={<Button onClick={() => state.viewer ? go('prefs') : show({kind:'login'})}>{state.viewer ? t("编辑个人资料") : t("登录")}</Button>}/> :
      page === 'recruiting' ? <RecruitingTeams teams={teams} show={show}/> : <SoloDirectory {...{state, launch, show}}/>}
  </section>;
}
