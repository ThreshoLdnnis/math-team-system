import { useState } from 'react';
import { Field, SelectBox } from './ui.jsx';

function directoryName(advisor) {
  return advisor.alternateName ? `${advisor.name}（${advisor.alternateName}）` : advisor.name;
}

export function AdvisorInfo({ advisor, pageCard = false }) {
  const affiliation = [advisor.title, advisor.department].filter(Boolean).join(' · ');
  const contacts = advisor.contacts ?? (advisor.contact ? [{ label: '联系方式', value: advisor.contact }] : []);
  return <div className="advisor-info">
    {pageCard ? <h2>{directoryName(advisor)}</h2> : <p><strong>{directoryName(advisor)}</strong></p>}
    {affiliation && <p className="muted small">{affiliation}</p>}
    {advisor.focus && <p className="small long-text">研究方向或简介 · {advisor.focus}</p>}
    {advisor.guidance && <p className="small">数模指导方向 · {advisor.guidance}</p>}
    {contacts.length > 0 && <dl className="advisor-contacts">
      {contacts.map(({ label, value }) => <div key={`${label}-${value}`}>
        <dt>{label}</dt>
        <dd>{/^[a-z\d._%+-]+@[a-z\d.-]+\.[a-z]{2,}$/i.test(value) ? <a href={`mailto:${value}`}>{value}</a> : value}</dd>
      </div>)}
    </dl>}
    {pageCard && !contacts.length && <p className="muted small">暂无联系方式</p>}
  </div>;
}

export function AdvisorFields({ advisor, advisors }) {
  const [choice, setChoice] = useState(advisor?.kind === 'custom' ? 'custom' : advisor?.id ?? '');
  const selected = advisors.find(({ id }) => id === choice);
  const custom = advisor?.kind === 'custom' ? advisor : null;

  return <fieldset className="f">
    <legend className="lb">指导老师（选填）</legend>
    <SelectBox name="advisorChoice" aria-label="指导老师" value={choice} onChange={(event) => setChoice(event.target.value)}>
      <option value="">暂未确定</option>
      {advisors.map((item) => <option key={item.id} value={item.id}>{directoryName(item)}</option>)}
      <option value="custom">手动填写名单外的老师</option>
    </SelectBox>
    {!advisors.length && choice !== 'custom' && <p className="hint">当前名单没有预设导师，可以手动填写。</p>}
    {selected && <AdvisorInfo advisor={selected} />}
    <fieldset className="top-offset" hidden={choice !== 'custom'} disabled={choice !== 'custom'}>
      <div className="form-grid">
        <Field label="指导老师姓名"><input name="advisorName" required maxLength={64} defaultValue={custom?.name} /></Field>
        <Field label="院系或单位"><input name="advisorDepartment" maxLength={80} defaultValue={custom?.department} /></Field>
        <Field label="职称"><input name="advisorTitle" maxLength={64} defaultValue={custom?.title} /></Field>
        <Field label="联系方式（仅队内可见）"><input name="advisorContact" maxLength={200} defaultValue={custom?.contact} /></Field>
      </div>
      <Field label="研究方向或简介"><textarea name="advisorFocus" rows={3} maxLength={400} defaultValue={custom?.focus} /></Field>
    </fieldset>
  </fieldset>;
}
