import { useEffect, useRef, useState } from 'react';
import { Check, ArrowUpRight, Megaphone } from 'lucide-react';
import { PackPage } from './pack/PackPage.jsx';
import { availableExchangeModes, missingRegistrationField, siteName } from '../shared/options.js';
import { api } from './api.js';
import { Market } from './Market.jsx';
import { AccountPage, PersonalPage } from './MemberPages.jsx';
import { ContactExchangeForm, JoinForm, LoginForm, MemberRoleForm, PersonDetail, ProfilePage, RequestForm, TeamDetail, TeamForm } from './Forms.jsx';
import { Button, Dialog, Empty, Form } from './ui.jsx';

const routes = {
  pack: '#/', directory: '#/lobby', profile: '#/profile', prefs: '#/profile/edit',
  recruiting: '#/lobby/teams', advisors: '#/lobby/advisors',
  team: '#/profile/team', inbox: '#/profile/inbox', account: '#/account',
  admin: '#/account/admin', 'admin-students': '#/account/students',
};
const oldRoutes = {
  '#/teams': 'recruiting', '#/team': 'directory', '#/directory': 'directory', '#/profile/advisors': 'advisors',
  '#/prefs': 'profile', '#/people': 'pack', '#/advisors': 'advisors', '#/inbox': 'inbox',
  '#/admin': 'admin', '#/admin/students': 'admin-students',
};
const requiresTeamless = ['create', 'join', 'apply'];
const requiresRegistration = [...requiresTeamless, 'invite', 'connect'];
const sharedCode = () => /^#\/join\/([a-z\d]+)$/i.exec(window.location.hash)?.[1];
const currentPage = () => Object.keys(routes).find(key => routes[key] === window.location.hash)
  ?? oldRoutes[window.location.hash] ?? (sharedCode() ? 'team' : 'pack');

function Header({ page, state }) {
  const section = ['prefs','team'].includes(page) ? 'profile' :
    ['advisors','recruiting'].includes(page) ? 'directory' : ['admin','admin-students'].includes(page) ? 'account' : page;
  const items = [['pack','抽卡找队友'],['directory','组队大厅'],['profile','个人主页'],['inbox','申请与通知'],['account','账号管理']];
  const pending = (state?.requests ?? []).filter(r => r.status === 'pending' && (r.kind === 'application') === !!r.asCaptain).length
    + (state?.connections ?? []).filter(r => r.status === 'pending' && r.recipientId === state.viewer?.id).length;
  return <header className="top">
    <a href="#/" className="brand"><img src="/brand/mathsoul.png" width="44" height="44" alt=""/>{siteName}</a>
    <nav id="nav" aria-label="主导航">
      {items.map(([key,label]) => <a key={key} href={routes[key]} aria-current={section === key ? 'page' : undefined}
        className={section === key ? 'on' : undefined} data-nav={key}
        aria-label={key === 'inbox' ? label : undefined} title={key === 'inbox' ? (pending ? `申请与通知 · ${pending} 项待处理` : label) : undefined}>
        {key === 'inbox' ? <><Megaphone size={20} aria-hidden="true"/>{pending > 0 && <span className="notification-count">{pending}</span>}</> : label}
        {key === 'account' && <ArrowUpRight size={15}/>}</a>)}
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
    window.location.hash = routes[id];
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
    const { profile, hasStudentId } = snapshot.viewer;
    const missing = requiresRegistration.includes(intent.kind) ? missingRegistrationField(snapshot.viewer)
      : !profile ? '组队偏好' : !hasStudentId ? '学号' : null;
    if (missing) {
      setAfterProfile(intent);
      show(null);
      go('prefs');
      return notify(`请先填写${missing}。`);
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
      await finish('/auth/logout', 'POST', undefined, '已退出登录。', 'account');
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
    if (kind === 'login') return ['登录 MathSoul', <LoginForm state={state} onLogin={async () => {
      const next = await refresh();
      show(null);
      if (modal.resume) launch(modal.resume, next);
    }} />];
    if (kind === 'team' && team) return [team.name, <TeamDetail {...{ team, viewer, myTeam, requests, show, launch, go }} />];
    if (kind === 'person' && person) return [person.name, <PersonDetail skin={modal.skin} {...{ person, state, launch, show, go }} />];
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
  const isPackPage = page === 'pack';
  return <>
    <a className="skip-link" href="#main-content" onClick={(event) => {
      event.preventDefault();
      document.getElementById('main-content')?.focus();
    }}>跳转到正文</a>
    <Header page={page} state={state} />
    <main id="main-content" tabIndex={-1} className={isPackPage ? 'studio-main' : undefined}>
      {state ? <>
        {isPackPage && <PackPage key={`${state.demo}:${state.viewer?.id ?? 'guest'}`} {...{state, refresh, show, go}} />}
        {['directory','recruiting','advisors'].includes(page) && <Market key={page + (state.viewer?.id ?? 'guest')} {...{ page, state, launch, show, go }}
          onSelectAdvisor={(id) => update(`/teams/${state.myTeam.id}/advisor`, 'PUT', { id }, '已更新队伍的指导老师。')} />}
        {['profile','team','inbox'].includes(page) && <PersonalPage key={state.viewer?.id ?? 'guest'} {...{page, state, show, launch, go, notify}}
          onResolve={(id, action, connection) => update(`/${connection ? 'connections' : 'requests'}/${id}`, 'POST', { action }, '已处理。')} />}
        {['account','admin','admin-students'].includes(page) && <AccountPage key={state.viewer?.id ?? 'guest'} {...{page, state, refresh, logout}} />}
        {page === 'prefs' && <ProfilePage key={state.viewer?.id} viewer={state.viewer} show={show} onResumeChange={async (message) => {
          await refresh();
          notify(message);
        }} onSave={async (body) => {
          const next = await update('/profile', 'PUT', body, body.visible && !state.myTeam ? '报名已保存，你的名片已加入卡池。' : '组队报名已保存。');
          if (afterProfile) {
            setAfterProfile(null);
            launch(afterProfile, next);
          } else go('profile');
        }} />}
      </> : loadError ? <Empty title={loadError} action={<Button onClick={() =>
        refresh().catch((error) => setLoadError(error.message))}>重试</Button>} /> :
        <p className="loading" role="status">正在加载组队站…</p>}
    </main>
    {!isPackPage && <footer className="foot"><span>{siteName}</span>{state?.demo && <span>本地演示 · 组队数据为虚构</span>}</footer>}
    {notice && <div className="toast" role="status"><Check size={19} aria-hidden="true" />{notice}</div>}
    {dialog && <Dialog key={`${modal.kind}-${modal.id ?? ''}`} title={dialog[0]} onClose={() => show(null)}>{dialog[1]}</Dialog>}
  </>;
}
