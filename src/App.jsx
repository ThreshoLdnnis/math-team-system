import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { availableExchangeModes, siteName } from '../shared/options.js';
import { AdvisorsPage } from './AdvisorsPage.jsx';
import { api } from './api.js';
import { Market } from './Market.jsx';
import { MyTeam } from './MyTeam.jsx';
import { StudentAdminPage } from './StudentAdminPage.jsx';
import { TeamAdminPage } from './TeamAdminPage.jsx';
import { ContactExchangeForm, JoinForm, LoginForm, MemberRoleForm, PersonDetail, ProfilePage, RequestForm, TeamDetail, TeamForm } from './Forms.jsx';
import { Button, Dialog, Empty, Form } from './ui.jsx';

const pages = [
  ['home', '#/teams'], ['people', '#/people'],
  ['team', '#/team'], ['prefs', '#/prefs'], ['advisors', '#/advisors'], ['inbox', '#/inbox'],
  ['admin', '#/admin'], ['admin-students', '#/admin/students'],
];
const requiresTeamless = ['create', 'join', 'apply'];
const requiresPhone = [...requiresTeamless, 'invite', 'connect'];
const currentPage = () => pages.find(([, hash]) => hash === window.location.hash)?.[0] ?? 'team';
const sharedCode = () => /^#\/join\/([a-z\d]+)$/i.exec(window.location.hash)?.[1];

function Header({ page, viewer, onLogin, onLogout }) {
  return <header className="top">
    <a href="#/" className="brand">{siteName}</a>
    <nav id="nav" aria-label="主导航">
      <a href="#/team" className={['team', 'home', 'people'].includes(page) ? 'on' : undefined}>组队</a>
      <a href="#/prefs" className={page === 'prefs' ? 'on' : undefined}>组队偏好</a>
      <a href="#/advisors" className={page === 'advisors' ? 'on' : undefined}>导师介绍</a>
      <a href="#/inbox" className={page === 'inbox' ? 'on' : undefined}>通知</a>
      <a href="#/admin" className={['admin', 'admin-students'].includes(page) ? 'on' : undefined}>
        {viewer?.isAdmin ? '组队管理' : '管理员登录'}
      </a>
      {viewer ? <button type="button" onClick={onLogout}>退出登录</button> :
        <button type="button" onClick={onLogin}>登录 / 报名</button>}
    </nav>
  </header>;
}

export function App() {
  const [state, setState] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [page, setPage] = useState(currentPage);
  const [modal, show] = useState(null);
  const [afterProfile, setAfterProfile] = useState(null);
  const [notice, setNotice] = useState(null);
  const refreshNumber = useRef(0);
  const noticeTimer = useRef(null);
  const handledCode = useRef(null);

  async function refresh() {
    const number = ++refreshNumber.current;
    const result = await api('/state');
    if (number === refreshNumber.current) {
      setState(result);
      setLoadError('');
    }
    return result;
  }

  useEffect(() => {
    refresh().catch((error) => setLoadError(error.message));
    const focus = () => refresh().catch(() => {});
    window.addEventListener('focus', focus);
    return () => window.removeEventListener('focus', focus);
  }, []);

  useEffect(() => {
    function openInvite(snapshot) {
      const code = sharedCode();
      if (snapshot && code && code !== handledCode.current) {
        handledCode.current = code;
        launch({ kind: 'join', code }, snapshot);
      }
    }
    openInvite(state);
    const handleHash = () => openInvite(state);
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, [state]);

  useEffect(() => {
    function route() {
      setPage(currentPage());
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', route);
    return () => window.removeEventListener('hashchange', route);
  }, []);

  function go(id) {
    const hash = pages.find(([key]) => key === id)[1];
    window.location.hash = hash;
  }

  function notify(message) {
    setNotice(message);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), 4000);
  }

  function launch(intent, snapshot = state) {
    if (!snapshot.viewer) return show({ kind: 'login', resume: intent });
    if (requiresTeamless.includes(intent.kind) && snapshot.myTeam) {
      show(null);
      go('team');
      return notify('你已经在一支队伍里。');
    }
    const { profile, hasStudentId, registration } = snapshot.viewer;
    const requiresCompleteProfile = requiresPhone.includes(intent.kind);
    const missingProfile = !profile || (requiresCompleteProfile && (!profile.name || !profile.grade || !profile.major));
    const missing = missingProfile ? '组队偏好' : !hasStudentId ? '学号' : null;
    const missingPhone = requiresCompleteProfile && !registration?.phone;
    if (missing || missingPhone) {
      setAfterProfile(intent);
      show(null);
      go('prefs');
      return notify(`请先填写${missing ?? '电话号码'}。`);
    }
    show(intent);
  }

  async function update(path, method, body, message) {
    await api(path, method, body);
    const result = await refresh();
    if (message) notify(message);
    return result;
  }

  async function finish(path, method, body, message, target) {
    const next = await update(path, method, body, message);
    show(null);
    if (target) go(target);
    return next;
  }

  async function logout() {
    try {
      await finish('/auth/logout', 'POST', undefined, '已退出登录。', 'team');
      setAfterProfile(null);
    } catch (error) {
      notify(error.message);
    }
  }

  function dialogContent() {
    if (!state || !modal) return null;
    const { viewer, myTeam, requests, advisors = [] } = state;
    const { kind, id } = modal;
    const profile = viewer?.profile;
    const team = [...state.teams, ...(state.relatedTeams ?? []), myTeam].find((item) => item?.id === id);
    const person = state.people.find((item) => item.id === id);
    if (kind === 'login') return ['登录组队站', <LoginForm state={state} onLogin={async () => {
      const next = await refresh();
      show(null);
      if (modal.resume) launch(modal.resume, next);
    }} />];
    if (kind === 'team' && team) return [team.name, <TeamDetail {...{ team, viewer, myTeam, requests, show, launch, go }} />];
    if (kind === 'person' && person) return [person.name, <PersonDetail {...{ person, state, launch, show, go }} />];
    if (kind === 'connect') {
      const exchanges = (state.connections ?? []).filter((entry) => entry.senderId === id || entry.recipientId === id);
      const contact = person ?? exchanges.find((entry) => entry.status === 'accepted');
      const modes = availableExchangeModes(exchanges);
      if (contact && modes.length) return [`向 ${contact.name} 申请交换联系方式`, <ContactExchangeForm
        viewer={viewer} modes={modes} preferredMode={modal.exchangeMode}
        onEditProfile={(exchangeMode) => {
          setAfterProfile({ kind, id, exchangeMode });
          show(null);
          go('prefs');
        }} onSend={(body) => finish(`/people/${id}/connect`, 'POST', body, '已发送交换申请。', 'inbox')} />];
    }
    if (kind === 'create') return ['创建队伍', <TeamForm profile={profile} advisors={advisors} onSave={async (body) => {
      const next = await finish('/teams', 'POST', body, '队伍已创建。', 'team');
      if (id && next.people.some((candidate) => candidate.id === id) && next.myTeam?.recruiting) {
        show({ kind: 'invite', id });
      }
    }} />];
    if (kind === 'join') return ['加入一支队伍', <JoinForm profile={profile} code={modal.code}
      onJoin={(body) => finish('/teams/join', 'POST', body, '已加入队伍。', 'team')} />];
    if (kind === 'edit' && myTeam) return ['编辑队伍', <TeamForm team={myTeam} profile={profile} advisors={advisors}
      onSave={(body) => finish(`/teams/${myTeam.id}`, 'PUT', body, '队伍已更新。')} />];
    if (kind === 'edit-member-role' && myTeam && myTeam.id === modal.teamId && myTeam.captainId === viewer?.id) {
      const member = myTeam.members.find((item) => item.userId === id);
      if (member) return [`调整 ${member.name} 的分工`,
        <MemberRoleForm team={myTeam} member={member} requests={requests} onCancel={() => show(null)}
          onSave={(body) => finish(`/teams/${modal.teamId}/members/${id}/role`, 'PUT', body, '队内分工已更新。')} />];
    }
    if (kind === 'remove-member' && myTeam && myTeam.id === modal.teamId && myTeam.captainId === viewer?.id) {
      const member = myTeam.members.find((item) => item.userId === id && item.userId !== myTeam.captainId);
      if (member) return [`移出 ${member.name}`,
        <Form label="确认移出" submitVariant="danger"
          secondary={<Button variant="outline" onClick={() => show(null)}>取消</Button>}
          onSubmit={() => finish(`/teams/${modal.teamId}/members/${id}`, 'DELETE', undefined, '队员已移出。')}>
          <p>移出后，{member.name} 将离开队伍，「{member.role}」分工会重新空出。</p>
        </Form>];
    }
    if ((kind === 'apply' && team?.openings.length) || (kind === 'invite' && person && myTeam?.openings.length)) {
      const invite = kind === 'invite';
      const requestedTeam = invite ? myTeam : team;
      return [invite ? `邀请 ${person.name} 入队` : `申请加入「${team.name}」`,
        <RequestForm kind={kind} team={requestedTeam} person={person} userRole={profile?.role}
          onSend={(body) => finish('/requests', 'POST',
            { ...body, teamId: requestedTeam.id, userId: person?.id, kind: invite ? 'invitation' : 'application' },
            invite ? '邀请已发送。' : '申请已提交。', 'team')} />];
    }
    const teamActions = {
      regenerate: ['更新邀请码', '更新后，之前分享的邀请码将失效。', 'code', '邀请码已更新。'],
      disband: ['解散队伍', '队员将离队，邀请码与待处理的申请和邀请将失效。', 'disband', '队伍已解散。'],
      leave: ['退出队伍', '你的分工会重新空出。', 'leave', '你已退出队伍。'],
    };
    const action = teamActions[kind];
    if (action && myTeam) {
      const [title, text, path, message] = action;
      return [title, <Form label={title}
        onSubmit={() => finish(`/teams/${myTeam.id}/${path}`, 'POST', undefined, message)}><p>{text}</p></Form>];
    }
    return ['信息已更新', <p className="muted">这条信息当前不可用，请返回查看最新状态。</p>];
  }

  const dialog = dialogContent();
  return <>
    <a className="skip-link" href="#main-content" onClick={(event) => {
      event.preventDefault();
      document.getElementById('main-content')?.focus();
    }}>跳转到正文</a>
    <Header page={page} viewer={state?.viewer} onLogin={() => show({ kind: 'login' })} onLogout={logout} />
    <main id="main-content" tabIndex={-1}>
      {state && !state.demo && !state.viewer && !['admin', 'admin-students', 'advisors'].includes(page) ? <section className="card narrow">
        <h1>选手平台</h1><p className="sub">报名、组队、找队友都在这里。</p>
        <div className="top-offset"><LoginForm state={state} onLogin={refresh} /></div>
      </section> : state ? <>
        {(page === 'home' || page === 'people') && <Market key={page} people={page === 'people'} {...{ state, launch, show, go }} />}
        {(page === 'team' || page === 'inbox') && <MyTeam inboxOnly={page === 'inbox'} {...{ state, show, launch, go, notify }}
          onResolve={(id, action, connection) => update(`/${connection ? 'connections' : 'requests'}/${id}`, 'POST', { action }, '已处理。')} />}
        {page === 'advisors' && <AdvisorsPage key={state.viewer?.id} viewer={state.viewer} onLogin={() => show({ kind: 'login' })} />}
        {page === 'admin' && (state.viewer?.isAdmin ? <TeamAdminPage key={state.viewer.id} /> : <section className="card narrow">
          <h1>管理员登录</h1>
          <div className="top-offset"><LoginForm key="administrator" state={state} adminOnly onLogin={refresh} /></div>
        </section>)}
        {page === 'admin-students' && (state.viewer?.isAdmin ? <StudentAdminPage key={state.viewer.id} />
          : <Empty title="仅管理员可以查看学号" action={<a className="btn pri" href="#/admin">管理员登录</a>} />)}
        {page === 'prefs' && <ProfilePage key={state.viewer?.id} viewer={state.viewer} show={show} onResumeChange={async (message) => {
          await refresh();
          notify(message);
        }} onSave={async (body) => {
          const next = await update('/profile', 'PUT', body, '组队偏好已保存。');
          if (afterProfile) {
            setAfterProfile(null);
            launch(afterProfile, next);
          }
        }} />}
      </> : loadError ? <Empty title={loadError} action={<Button onClick={() =>
        refresh().catch((error) => setLoadError(error.message))}>重试</Button>} /> :
        <p className="loading" role="status">正在加载组队站…</p>}
    </main>
    <footer className="foot"><span>{siteName}</span>{state?.demo && <span>本地演示 · 组队数据为虚构</span>}</footer>
    {notice && <div className="toast" role="status"><Check size={19} aria-hidden="true" />{notice}</div>}
    {dialog && <Dialog key={`${modal.kind}-${modal.id ?? ''}`} title={dialog[0]} onClose={() => show(null)}>{dialog[1]}</Dialog>}
  </>;
}
