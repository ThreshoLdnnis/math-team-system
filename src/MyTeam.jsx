import { availableExchangeModes, exchangeModes, missingRegistrationField, statusLabels } from '../shared/options.js';
import { AdvisorInfo } from './AdvisorFields.jsx';
import { MemberSlots } from './Forms.jsx';
import { TeamTabs } from './TeamTabs.jsx';
import { Button, Empty, RoleChip, useSubmit } from './ui.jsx';

function RequestRow({ entry, onResolve, onEditProfile, onExchange, viewer }) {
  const { submit, pending, error } = useSubmit((action) => onResolve(entry.id, action, entry.connection));
  const application = entry.kind === 'application';
  const incoming = entry.connection ? entry.incoming : application === !!entry.asCaptain;
  const who = entry.connection ? entry.name : entry.asCaptain ? entry.personName : entry.teamName;
  const mode = exchangeModes[entry.exchangeMode];
  const subject = mode?.label ?? '联系方式';
  const label = entry.connection ? (incoming ? `想交换${subject}` : `你申请交换${subject}`)
    : entry.asCaptain ? (application ? '申请入队' : '收到你的邀请') : (application ? '你已申请' : '邀请你入队');
  const academicDetails = [entry.personGrade, entry.personMajor].filter(Boolean).join(' · ');
  const registration = viewer?.registration;
  const missingPhone = entry.connection && entry.sharesPhone && !registration?.phone;
  const missingWechat = mode?.fields.includes('wechat') && !registration?.wechat;
  const missing = (mode && missingRegistrationField(viewer ?? undefined)) || (missingPhone && '电话号码') || (missingWechat && '微信号');
  return <li className="request-row">
    <div className="request-info">
      <div className="request-title"><strong>{who}</strong><span>{label}</span>{entry.role && <RoleChip role={entry.role} />}</div>
      {entry.email && <a href={`mailto:${entry.email}`}>{entry.email}</a>}
      {entry.phone && <p>电话 <a href={`tel:${entry.phone.replace(/[ ()-]/g, '')}`}>{entry.phone}</a></p>}
      {entry.wechat && <p>微信号 {entry.wechat}</p>}
      {entry.connection && incoming && entry.status === 'pending' && <p className="muted small">
        {mode ? `同意后，双方可查看彼此的${mode.label}。` :
          entry.sharesPhone ? '同意后，双方可查看彼此的电话号码、邮箱和已填写的微信号。' : '同意后，双方可查看彼此的邮箱。'}
      </p>}
      {!!entry.asCaptain && academicDetails && <p className="muted">{academicDetails}</p>}
      {!!entry.asCaptain && entry.personSkills && <p className="muted">{entry.personSkills}</p>}
      {entry.message && <p className="long-text">{entry.message}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
    <span className={`request-status ${entry.status === 'pending' ? 'request-status--pending' : ''}`}>
      {entry.connection && entry.status === 'accepted' ? '已交换' : statusLabels[entry.status]}
    </span>
    {entry.status === 'pending' && <div className="request-actions">
      {incoming ? <>
        <Button variant="outline" disabled={pending} onClick={() => submit('decline')}>婉拒</Button>
        {missing ? <Button onClick={onEditProfile}>先填写{missing}</Button> :
          <Button disabled={pending} onClick={() => submit('accept')}>{entry.connection ? '同意交换' : '接受'}</Button>}
      </> : <Button variant="outline" disabled={pending} onClick={() => submit('withdraw')}>撤回</Button>}
    </div>}
    {entry.canUpgrade && <Button variant="outline" onClick={() => onExchange(entry.otherUserId)}>继续交换联系方式</Button>}
  </li>;
}

export function MyTeam({ state, inboxOnly, show, launch, go, onResolve, notify }) {
  const { viewer, myTeam } = state;
  const connections = inboxOnly ? state.connections ?? [] : [];
  const otherUser = (entry) => entry.senderId === viewer?.id ? entry.recipientId : entry.senderId;
  const byPeer = new Map();
  for (const entry of connections) {
    const peerId = otherUser(entry);
    if (!byPeer.has(peerId)) byPeer.set(peerId, []);
    byPeer.get(peerId).push(entry);
  }
  const requests = [...state.requests, ...connections.map((entry) => {
    const peerId = otherUser(entry);
    const exchanges = byPeer.get(peerId);
    return { ...entry, connection: true, incoming: entry.recipientId === viewer?.id, otherUserId: peerId,
      canUpgrade: entry === exchanges.find(({ status }) => status === 'accepted') && availableExchangeModes(exchanges).length > 0 };
  })];
  const captain = myTeam && myTeam.captainId === viewer?.id;
  const [active, history] = [requests.filter((entry) => entry.status === 'pending'),
    requests.filter((entry) => entry.status !== 'pending')];
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/#/join/${myTeam.inviteCode}`);
      notify('邀请链接已复制。');
    } catch {
      notify('可选中页面上的邀请码手动复制。');
    }
  }

  return <section>
    {!inboxOnly && <TeamTabs active="team" />}
    {inboxOnly ? <header className="ph"><h1>通知</h1><p className="sub">处理队友发来的申请和邀请。</p></header> : <>
      {myTeam && <p className="kk">我的队伍</p>}
      <h1>{myTeam?.name ?? '组队'}</h1>
      {!myTeam && <p className="sub">最多 3 人一队，可以跨校。先选一个开始：</p>}
      <div className="rule" />
    </>}
    {!viewer ? <Empty title="登录后查看你的队伍" action={<Button onClick={() => show({ kind: 'login' })}>登录</Button>} /> :
      <>
        {!inboxOnly && (myTeam ? <>
          <div className="row team-summary">
            <span className="pill">{myTeam.track}</span><span className="pill">{myTeam.members.length}/3 人</span>
            {myTeam.openings.length ? <span className="pill warn">还差 {myTeam.openings.length} 人成队</span>
              : <span className="pill ok">已成队</span>}
            {!myTeam.recruiting && <span className="pill">未在广场公开</span>}
          </div>
          {captain && !!myTeam.openings.length && <div className="card hi invite-step">
            <h2>下一步：拉人进队（还差 {myTeam.openings.length} 人成队）</h2>
            <div className="grid2 invite-options">
              <div><b>发给认识的人</b><p className="muted small">把邀请链接或邀请码发给想一起参赛的人。</p>
                <div className="row match-actions"><span className="code">{myTeam.inviteCode}</span></div>
                <div className="row match-actions"><Button className="sm" onClick={copyCode}>复制邀请链接</Button>
                  <Button variant="plain" className="sm" onClick={() => show({ kind: 'regenerate' })}>换一个邀请码</Button></div></div>
              <div><b>还没找到人？</b><p className="muted small">去看系统推荐的队友，看中了直接邀请。</p>
                <div className="row match-actions"><Button variant="outline" className="sm" onClick={() => go('people')}>摇队友 →</Button></div></div>
            </div>
          </div>}
          <div className="grid2">
            <div className="card"><h2>队员</h2>
              <MemberSlots team={myTeam} onRemove={captain
                ? (id) => show({ kind: 'remove-member', teamId: myTeam.id, id }) : undefined}
                onEditRole={captain ? (id) => show({ kind: 'edit-member-role', teamId: myTeam.id, id }) : undefined} />
              <div className="row match-actions"><Button variant="danger" className="sm"
                onClick={() => show({ kind: captain ? 'disband' : 'leave' })}>
                {captain ? '解散队伍' : '退出队伍'}
              </Button></div></div>
            <div className="card"><h2>队伍信息</h2>
              <p className="muted small">{[myTeam.school, myTeam.goal, myTeam.collaboration].filter(Boolean).join(' · ')}</p>
              <p className="long-text">{myTeam.description}</p>
              <h3 className="match-actions">指导老师</h3>
              {myTeam.advisor ? <AdvisorInfo advisor={myTeam.advisor} /> : <p className="muted small">暂未设置</p>}
              {captain && <div className="row match-actions">
                <Button variant="outline" className="sm" onClick={() => show({ kind: 'edit' })}>编辑队伍</Button>
              </div>}</div>
          </div>
        </> : <div className="grid2 choose">
          <div className="card hi choice"><h2>我来建队</h2>
            <p className="muted small">已经有想法，或者已经有想一起参赛的人。建好队伍后，可以分享邀请链接或摇队友。</p>
            <div className="row match-actions"><Button className="sm" onClick={() => launch({ kind: 'create' })}>建一支队伍 →</Button></div></div>
          <div className="card choice"><h2>我想加入一支队伍</h2>
            <p className="muted small">有邀请码就直接加入。也可以看看还缺人的队伍，找到合适的再申请。</p>
            <div className="row match-actions"><Button variant="outline" className="sm" onClick={() => launch({ kind: 'join' })}>输入邀请码</Button>
              <Button variant="plain" className="sm" onClick={() => go('home')}>找队伍加入 →</Button></div></div>
        </div>)}
        <section className="team-requests" aria-labelledby="request-heading">
          <h2 id="request-heading">申请与邀请</h2>
          {requests.length ? <ul className="list request-list">
            {[...active, ...history].map((entry) => <RequestRow key={`${entry.connection ? 'contact' : 'team'}-${entry.id}`}
              entry={entry} onResolve={onResolve} viewer={viewer}
              onEditProfile={() => go('prefs')} onExchange={(id) => launch({ kind: 'connect', id })} />)}
          </ul> : <p className="empty">暂无申请或邀请</p>}
        </section>
      </>}
  </section>;
}
