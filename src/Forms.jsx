import { ArrowRight, Mail, Pencil, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { collaborationOptions, defaultSchool, exchangeModes, goalLabels, goals, registrationGenders, roles,
  trackLabels, tracks } from '../shared/options.js';
import { AdvisorFields } from './AdvisorFields.jsx';
import { ResumeLink, ResumePanel } from './ResumePanel.jsx';
import { CardFace } from './pack/TeammateCard.jsx';
import { api } from './api.js';
import { Button, Choices, Empty, Field, Form, RoleChip, SelectBox, useSubmit } from './ui.jsx';

export function LoginForm({ state, onLogin, adminOnly = false }) {
  const [email, setEmail] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const demoLogin = useSubmit(async (account) => {
    await api('/auth/demo', 'POST', { account });
    await onLogin();
  });

  if (state.demo && adminOnly) return <div className="login-options">
    {state.demoAdminLogin ? <Button onClick={() => demoLogin.submit('admin')} disabled={demoLogin.pending}>
      以演示管理员身份登录
    </Button> : <p className="muted">请通过 ADMIN_EMAILS 配置演示管理员邮箱后登录。</p>}
    {demoLogin.error && <p className="form-error" role="alert">{demoLogin.error}</p>}
  </div>;
  if (state.demo) return <div className="login-options">
    <p>选一个预置身份体验组队流程。所有队伍和选手资料均为演示数据。</p>
    <Button onClick={() => demoLogin.submit('member')} disabled={demoLogin.pending}><UsersRound size={18} />以找队友的同学登录</Button>
    <Button variant="outline" onClick={() => demoLogin.submit('captain')} disabled={demoLogin.pending}><UsersRound size={18} />以演示队长身份登录</Button>
    {demoLogin.error && <p className="form-error" role="alert">{demoLogin.error}</p>}
  </div>;
  if (!state.emailLogin) return <p className="muted">此实例尚未配置邮箱登录。</p>;

  return <>
    <p className="muted">{adminOnly ? '使用已授权的管理员邮箱获取验证码。' : '使用邮箱验证码登录。同队成员可查看彼此的邮箱，方便备赛联系。'}</p>
    {codeSent ? <Form key="verify" label="验证并登录" onSubmit={async ({ code }) => {
      await api('/auth/verify', 'POST', { email, code, purpose: adminOnly ? 'admin' : undefined });
      await onLogin();
    }}>
      <Field label="邮箱"><input readOnly value={email} type="email" /></Field>
      <Field label="6 位验证码"><input name="code" inputMode="numeric" autoComplete="one-time-code"
        pattern="[0-9]{6}" maxLength={6} required /></Field>
      <button className="text-link start-aligned" type="button" onClick={() => setCodeSent(false)}>更换邮箱或重新获取</button>
    </Form> : <Form key="send" label="获取验证码" onSubmit={async ({ address }) => {
      await api('/auth/code', 'POST', { email: address, purpose: adminOnly ? 'admin' : undefined });
      setEmail(address.trim());
      setCodeSent(true);
    }}>
      <Field label="邮箱"><input name="address" type="email" defaultValue={email} maxLength={254}
        autoComplete="email" placeholder="name@university.edu" required /></Field>
    </Form>}
  </>;
}

function PreferenceChips({ label, name, options, value, optionLabels }) {
  return <fieldset className="f">
    <legend className="lb">{label}</legend>
    <div className="chips">{options.map((option) => <label key={option}>
      <input type="radio" name={name} value={option} defaultChecked={value === option} required />
      {optionLabels?.[option] ?? option}
    </label>)}</div>
  </fieldset>;
}

export function ProfilePage({ viewer, show, onSave, onResumeChange }) {
  const profile = viewer?.profile;
  const registration = viewer?.registration;
  const [studentId, setStudentId] = useState('');
  return <section>
    <header className="ph">
      <a className="back-profile" href="#/profile">← 个人主页</a><h1>编辑个人资料</h1>
      <p className="sub">填写队友会看到的姓名、分工和技能。勾选「加入队友卡池」并保存，其他同学就有机会抽到你。</p>
    </header>
    {!viewer ? <Empty title="登录后填写报名卡" action={<Button onClick={() => show({ kind: 'login' })}>登录报名</Button>} /> :
      <Form key={viewer.id} className="card top-offset signup-card" label="保存个人资料" secondary={<a className="btn ghost" href="#/profile">返回个人主页</a>}
        onSubmit={async ({ name, gender, enrollmentYear, phone, wechat, ...values }) => {
          await onSave({ ...values, visible: values.visible === 'on',
            name, registration: { gender, enrollmentYear, phone, wechat } });
          setStudentId('');
        }}>
        <fieldset className="f">
          <legend className="lb">报名资料</legend>
          <div className="form-grid">
            <Field label="真实姓名"><input name="name" required maxLength={64} autoComplete="name"
              defaultValue={registration?.name || profile?.name} placeholder="填写你的真实姓名"
              aria-label="真实姓名" aria-describedby="real-name-use" />
              <span id="real-name-use" className="hint">用于队友名片、队伍名单和报名表。</span>
            </Field>
            <Choices label="性别" name="gender" values={registrationGenders} value={registration?.gender} placeholder="请选择" />
            <Field label="学校"><input type="text" value={defaultSchool} readOnly /></Field>
            <Field label="专业"><input name="major" required maxLength={64}
              defaultValue={profile?.major} placeholder="填写你的专业" /></Field>
            <Field label="入学年份"><input name="enrollmentYear" required inputMode="numeric" maxLength={4}
              pattern="(19|20)[0-9]{2}" placeholder="例如 2026" defaultValue={registration?.enrollmentYear} /></Field>
            <Field label="年级"><input name="grade" required maxLength={20}
              defaultValue={profile?.grade} placeholder="例如 大二、研一" /></Field>
            <Field label="学号">
              <input type="text" name="studentId" value={studentId} onChange={(event) => setStudentId(event.target.value)}
                required={!viewer.hasStudentId} maxLength={32} autoComplete="off" spellCheck={false}
                aria-label="学号" aria-describedby="student-id-privacy"
                placeholder={viewer.hasStudentId ? '已填写，可输入新学号' : '填写你的学号'} />
              <span id="student-id-privacy" className="hint">仅管理员可查看。</span>
            </Field>
            <Field label="电话号码"><input type="tel" name="phone" required autoComplete="tel" maxLength={32}
              defaultValue={registration?.phone} placeholder="填写手机或联系电话" /></Field>
            <Field label="微信号（选填）"><input type="text" name="wechat" maxLength={64} autoComplete="off"
              defaultValue={registration?.wechat} placeholder="填写可用于添加好友的微信号" /></Field>
          </div>
          <p className="form-note">管理员报名导出会使用电话。其他同学只在双方同意交换后，按所选项目查看电话或微信号。</p>
        </fieldset>
        <PreferenceChips label="你想在队伍里负责什么" name="role" options={roles} value={profile?.role} />
        <PreferenceChips label="感兴趣的赛题方向" name="track" options={tracks}
          optionLabels={trackLabels} value={profile?.track ?? '均可'} />
        <PreferenceChips label="参赛目标" name="goal" options={goals} optionLabels={goalLabels} value={profile?.goal} />
        <PreferenceChips label="协作方式" name="collaboration" options={collaborationOptions} value={profile?.collaboration} />
        <Field label="技能"><input name="skills" maxLength={100} defaultValue={profile?.skills}
          placeholder="例如 Python、运筹优化、LaTeX" /></Field>
        <Field label="个人介绍"><textarea name="bio" maxLength={300} defaultValue={profile?.bio}
          rows={4} placeholder="可以写下你的经验和对队友的期待" /></Field>
        <label className="check f check-row"><input type="checkbox" name="visible" defaultChecked={!!profile?.visible} />
          <span><strong>加入队友卡池</strong><small>未入队时向其他登录同学公开名片，可被抽取或在名册中找到。入队后自动移出，取消勾选并保存也可退出。</small></span>
        </label>
      </Form>}
    {viewer && <ResumePanel viewer={viewer} onChange={onResumeChange} />}
  </section>;
}

export function TeamForm({ team, profile, advisors, onSave }) {
  return <Form label={team ? '保存队伍' : '创建队伍'} onSubmit={({
    advisorChoice, advisorName, advisorDepartment, advisorTitle, advisorFocus, advisorContact, ...values
  }) => {
    let advisor = null;
    if (advisorChoice === 'custom') {
      advisor = { kind: 'custom', name: advisorName, department: advisorDepartment,
        title: advisorTitle, focus: advisorFocus, contact: advisorContact };
    } else if (advisorChoice) {
      advisor = { kind: 'directory', id: advisorChoice };
    }
    return onSave({ ...values, recruiting: values.recruiting === 'on', advisor });
  }}>
    <div className="form-grid">
      <Field label="队名"><input name="name" required maxLength={32} defaultValue={team?.name} /></Field>
      <Field label="学校或范围"><input name="school" required maxLength={48} defaultValue={team?.school}
        placeholder="例如 开放跨校组队" /></Field>
      {!team && <Choices label="队长分工" name="role" values={roles} value={profile.role} />}
      <Choices label="赛题方向" name="track" values={tracks} optionLabels={trackLabels} value={team?.track ?? profile.track} />
      <Choices label="参赛目标" name="goal" values={goals} optionLabels={goalLabels}
        value={team ? team.goal : profile.goal} placeholder="选择参赛目标" />
      <Choices label="协作方式" name="collaboration" values={collaborationOptions}
        value={team ? team.collaboration : profile.collaboration} placeholder="选择协作方式" />
    </div>
    <AdvisorFields advisor={team?.advisor} advisors={advisors} />
    <Field label="招募介绍"><textarea name="description" rows={4} required maxLength={360}
      defaultValue={team?.description} placeholder="介绍队伍已有经验、备赛计划和想找的队友。" /></Field>
    <label className="check f check-row"><input type="checkbox" name="recruiting" defaultChecked={team?.recruiting ?? true} />
      <span><strong>开放组队招募</strong><small>关闭后，待处理的申请与邀请将失效，仍可用邀请码组队。</small></span>
    </label>
    <p className="form-note">加入同一支队伍后，队员可查看彼此的邮箱。</p>
  </Form>;
}

export function JoinForm({ profile, code, onJoin }) {
  return <Form label="确认加入" onSubmit={onJoin}>
    <Field label="邀请码"><input name="code" required maxLength={20} defaultValue={code}
      autoCapitalize="characters" spellCheck={false} placeholder="输入队长给你的邀请码" /></Field>
    <Choices label="你在队内的分工" name="role" values={roles} value={profile.role} />
    <p className="form-note">加入后，你和队友可以看到彼此的邮箱。</p>
  </Form>;
}

export function MemberRoleForm({ team, member, requests, onSave, onCancel }) {
  const [role, setRole] = useState(member.role);
  const changed = role !== member.role;
  const occupant = team.members.find((item) => item.role === role && item.userId !== member.userId);
  const affectedRequests = changed && requests.some((request) =>
    request.teamId === team.id && request.role === role && request.status === 'pending');

  return <Form label="保存分工" submitDisabled={!changed}
    onSubmit={() => onSave({ role, previousRole: member.role, expectedOccupantId: occupant?.userId ?? null })}
    secondary={<Button variant="outline" onClick={onCancel}>取消</Button>}>
    <Field label="队内分工"><SelectBox value={role} onChange={(event) => setRole(event.target.value)}>
      {roles.map((option) => {
        const current = team.members.find((item) => item.role === option);
        return <option key={option} value={option}>{option} · {current?.name ?? '待补位'}</option>;
      })}
    </SelectBox></Field>
    {changed && <p className="form-note">
      {occupant ? `保存后，${member.name}负责${role}，${occupant.name}负责${member.role}。`
        : `保存后，${member.name}负责${role}，「${member.role}」待补位。`}
    </p>}
    {affectedRequests && <p className="form-note">该分工的待处理申请和邀请会失效。</p>}
  </Form>;
}

export function MemberSlots({ team, onRemove, onEditRole }) {
  return <div>{roles.map((role) => {
    const member = team.members.find((item) => item.role === role);
    const email = team.contacts?.find((item) => item.userId === member?.userId)?.email;
    return <div key={role} className="member">
      <div><strong>{member?.name || '待补位'}</strong>
        {member && <> <span className="muted small">{member.userId === team.captainId ? '队长' : '队员'}</span></>}
        {email && <a href={`mailto:${email}`} className="member-email"><Mail size={14} />{email}</a>}
      </div><div className="row">
        {!!member?.hasResume && <ResumeLink userId={member.userId} className="btn sm" />}
        {onEditRole && member ? <button type="button" className="pill member-role-edit"
          aria-label={`调整 ${member.name} 的分工（${role}）`} onClick={() => onEditRole(member.userId)}>
          {role}<Pencil size={12} aria-hidden="true" />
        </button> : <RoleChip role={role} />}
        {onRemove && member && member.userId !== team.captainId &&
          <Button variant="danger" className="sm" aria-label={`移出 ${member.name}`}
            onClick={() => onRemove(member.userId)}>移出</Button>}
      </div>
    </div>;
  })}</div>;
}

export function TeamDetail({ team, viewer, myTeam, requests, show, launch, go }) {
  const pending = requests.some((request) => request.teamId === team.id && request.status === 'pending');
  return <div className="detail">
    <p className="detail-meta">{[team.school, team.track, team.goal, team.collaboration].filter(Boolean).join(' · ')}</p>
    <p className="long-text">{team.description}</p>
    {team.recruiting && team.openings.length > 0 && <p><strong>队友需求</strong> · {team.openings.join('、')}，共 {team.openings.length} 个空位</p>}
    <h3>队内分工</h3>
    <MemberSlots team={team} />
    <div className="form-actions">
      {myTeam?.id === team.id || pending
        ? <Button variant="outline" onClick={() => { show(null); go('team'); }}>查看我的队伍 <ArrowRight size={17} /></Button>
        : <Button disabled={!!myTeam || !team.recruiting || !team.openings.length}
          onClick={() => launch({ kind: 'apply', id: team.id })}>
          {team.completed ? '已成队' : myTeam ? '你已经在一支队伍里' : !team.recruiting || !team.openings.length ? '当前暂停申请' : viewer ? '申请加入' : '登录后申请'}
        </Button>}
    </div>
  </div>;
}

export function PersonDetail({ person, skin, state, launch, show, go }) {
  const { viewer, myTeam } = state;
  const canInvite = myTeam && myTeam.captainId === viewer?.id && myTeam.recruiting && myTeam.openings.length > 0;
  const existing = state.connections?.some((request) => ['pending', 'accepted'].includes(request.status) &&
    (request.senderId === person.id || request.recipientId === person.id));
  return <div className="detail person-inspect">
    <div className="mate-card inspect-portrait" aria-hidden="true"><CardFace person={person} skinId={skin}/></div>
    <div className="inspect-copy">
    <p className="detail-meta">{[person.school, person.grade, person.major].filter(Boolean).join(' · ')}</p>
    <p>{[person.role,person.track,person.goal,person.collaboration].filter(Boolean).join(' · ')}</p>
    {person.skills && <p className="detail-skills"><strong>擅长</strong>　{person.skills}</p>}
    {person.bio && <p className="long-text">{person.bio}</p>}
    <div className="row form-actions">
      {!!person.hasResume && <ResumeLink userId={person.id} className="btn" />}
      {canInvite && <Button onClick={() => launch({ kind: 'invite', id: person.id })}>邀请入队</Button>}
      {existing ? <Button variant="outline" onClick={() => { show(null); go('inbox'); }}>查看交换记录</Button> :
        <Button variant={canInvite ? 'outline' : 'primary'} onClick={() => launch({ kind: 'connect', id: person.id })}>申请交换联系方式</Button>}
    </div>
    </div>
  </div>;
}

export function ContactExchangeForm({ modes, preferredMode, viewer, onEditProfile, onSend }) {
  const [mode, setMode] = useState(modes.includes(preferredMode) ? preferredMode : modes[0]);
  const missingWechat = exchangeModes[mode].fields.includes('wechat') && !viewer.registration?.wechat;
  return <Form label="发送申请" submitDisabled={missingWechat} onSubmit={onSend}>
    <p className="muted small">对方同意后，双方可在「个人主页 → 申请与通知」看到彼此为本次交换提供的项目。</p>
    <Field label="交换项目"><SelectBox name="exchangeMode" value={mode} onChange={(event) => setMode(event.target.value)}>
      {modes.map((value) => <option key={value} value={value}>{exchangeModes[value].label}</option>)}
    </SelectBox></Field>
    {missingWechat && <p className="form-note">请先<button className="text-link" type="button" onClick={() => onEditProfile(mode)}>填写微信号</button>。</p>}
    <Field label="介绍一下自己和来意（选填）"><textarea name="message" rows={4} maxLength={240} /></Field>
  </Form>;
}

export function RequestForm({ kind, team, person, userRole, onSend }) {
  const invite = kind === 'invite';
  const preferredRole = invite ? person.role : userRole;
  return <Form label={invite ? '发送邀请' : '提交申请'} onSubmit={onSend}>
    <Choices label="分工" name="role" values={team.openings}
      value={team.openings.includes(preferredRole) ? preferredRole : team.openings[0]} />
    <Field label="留言（选填）"><textarea name="message" maxLength={240} rows={4}
      placeholder={invite ? '向对方介绍你的队伍和需要的协作。' : '介绍你擅长的技能和偏好的协作方式。'} /></Field>
    <p className="form-note">入队后，队员可以查看彼此的邮箱。</p>
  </Form>;
}
