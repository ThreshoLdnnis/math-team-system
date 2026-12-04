import { useRef, useState } from 'react';
import { api } from './api.js';
import { Button, useSubmit } from './ui.jsx';

export function ResumeLink({ userId, className = '', children = '查看简历' }) {
  return <a className={className} href={`/api/resumes/${userId}`} target="_blank" rel="noopener">{children}</a>;
}

export function ResumePanel({ viewer, onChange }) {
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const { submit, pending, error } = useSubmit(async (resume) => {
    if (resume?.size > 10 * 1024 * 1024) throw new Error('PDF 文件不能超过 10 MB。');
    await api('/profile/resume', resume ? 'PUT' : 'DELETE', resume ?? undefined);
    if (input.current) input.current.value = '';
    setFile(null);
    await onChange(resume ? '简历已上传。' : '简历已删除。');
  });

  return <section className="card top-offset" aria-labelledby="resume-heading">
    <h2 id="resume-heading">个人简历</h2>
    <p id="resume-hint" className="muted small">选填，支持 PDF，最多 10 MB。其他登录用户可从公开队友名片或队伍详情查看。</p>
    {viewer.resume && <div className="row top-offset">
      <ResumeLink className="btn sm" userId={viewer.id}>{viewer.resume.filename}</ResumeLink>
      <Button variant="danger" className="sm" onClick={() => submit(null)} disabled={pending}>删除简历</Button>
    </div>}
    <form className="row top-offset" onSubmit={(event) => { event.preventDefault(); if (file) submit(file); }}>
      <input type="file" accept=".pdf,application/pdf" ref={input} aria-label="选择 PDF 简历" aria-describedby="resume-hint"
        onChange={(event) => setFile(event.target.files[0] ?? null)} disabled={pending} />
      <Button type="submit" variant="outline" disabled={pending || !file}>
        {viewer.resume ? '更换简历' : '上传简历'}
      </Button>
    </form>
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>;
}
