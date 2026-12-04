import { useEffect, useState } from 'react';
import { api } from './api.js';
import { Button, Empty, Field, Form } from './ui.jsx';

function TeamRegistrationForm({ team, onSave }) {
  return <details>
    <summary className="btn sm">编辑导出资料</summary>
    <Form className="top-offset" label="保存" onSubmit={onSave}>
      <Field label="参赛组别"><input name="contestGroup" defaultValue={team.contestGroup} required maxLength={32} /></Field>
      <Field label="备注"><textarea name="remarks" rows={2} defaultValue={team.remarks} maxLength={500} /></Field>
      <Field label="数模社团成员备注"><textarea name="clubRemarks" rows={2} defaultValue={team.clubRemarks} maxLength={500} /></Field>
    </Form>
  </details>;
}

export function TeamAdminPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    setError('');
    try { setData(await api('/admin/teams')); }
    catch (failure) { setError(failure.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { refresh(); }, []);

  async function save(team, values) {
    await api(`/admin/teams/${team.id}/registration`, 'PUT', values);
    setData((previous) => ({ ...previous, teams: previous.teams.map((item) =>
      item.id === team.id ? { ...item, ...values } : item) }));
    setNotice(`${team.name}的导出资料已保存。`);
  }

  return <section>
    <header className="ph"><h2>组队管理</h2>
      <p className="sub">按已保存个人资料的参赛者统计。三人满员即为已成队。</p>
      <div className="row top-offset">
        <a className="btn pri" href="/api/admin/teams/export.xlsx">导出 Excel</a>
        <a className="btn" href="/api/admin/unassigned/export.xlsx">仅导出未入队同学</a>
        <a className="btn" href="#/account/students">学号管理</a>
        <Button variant="outline" onClick={refresh} disabled={loading}>刷新数据</Button>
      </div>
    </header>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="notice" role="status">{notice}</p>}
    {!data && loading && <p className="loading" role="status">正在加载组队数据…</p>}
    {data && <>
      <div className="admin-stats top-offset">
        {[
          ['全部队伍', data.stats.teams], ['已成队', data.stats.completedTeams], ['待补位队伍', data.stats.incompleteTeams],
          ['参赛者', data.stats.participants], ['尚未成队', data.stats.notFormed], ['未加入队伍', data.stats.unassigned],
        ].map(([label, value]) => <div className="card admin-stat" key={label}><b>{value}</b><span>{label}</span></div>)}
      </div>
      <p className="muted small">尚未成队人数包含 {data.stats.unassigned} 位未加入队伍的参赛者，以及 {data.stats.inIncompleteTeams} 位已入队但队伍未满员的参赛者。</p>
      {data.stats.incompleteRegistrations > 0 && <p className="notice">
        有 {data.stats.incompleteRegistrations} 位参赛者的报名资料待补齐，缺项在导出表中留空。
      </p>}
      <h2 className="top-offset">{data.contestYear} 参赛队伍</h2>
      {data.teams.length ? <div className="tbl"><table aria-label="所有参赛队伍">
        <thead><tr><th>校内编号</th><th>队伍</th><th>人数</th><th>成员</th><th>指导老师</th><th>参赛组别</th><th>报名资料</th></tr></thead>
        <tbody>{data.teams.map((team) => <tr key={team.id}>
          <td className="mono">{String(team.id).padStart(3, '0')}</td>
          <td><strong>{team.name}</strong><br /><span className="muted">{team.track}</span></td>
          <td>{team.members.length}/3<br /><span className={`pill ${team.completed ? 'ok' : ''}`}>{team.completed ? '已成队' : '待补位'}</span></td>
          <td>{team.members.map((member) => <div key={member.userId}>
            {member.name || member.nickname}<span className="muted small"> · {member.role}{member.userId === team.captainId ? ' · 队长' : ''}</span>
          </div>)}</td>
          <td>{team.advisorName || '—'}</td><td>{team.contestGroup}</td>
          <td><TeamRegistrationForm key={`${team.contestGroup}-${team.remarks}-${team.clubRemarks}`}
            team={team} onSave={(values) => save(team, values)} /></td>
        </tr>)}</tbody>
      </table></div> : <Empty title="暂无队伍" />}
      <details className="top-offset"><summary>未加入队伍的参赛者（{data.unassigned.length}）</summary>
        {data.unassigned.length > 0 && <ul className="admin-unassigned">
          {data.unassigned.map((person) => <li key={person.userId}>
            {[person.name || person.nickname, person.grade, person.major].filter(Boolean).join(' · ')}
          </li>)}
        </ul>}
      </details>
    </>}
  </section>;
}
