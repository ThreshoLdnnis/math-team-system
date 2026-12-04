import { useEffect, useState } from 'react';
import { api } from './api.js';
import { Empty } from './ui.jsx';

export function StudentAdminPage() {
  const [students, setStudents] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    api('/admin/students').then((result) => {
      if (active) setStudents(result.students);
    }).catch((failure) => {
      if (active) setError(failure.message);
    });
    return () => { active = false; };
  }, []);

  return <section>
    <header className="ph"><h1>学号管理</h1></header>
    {error ? <p className="form-error" role="alert">{error}</p> : !students ?
      <p className="loading" role="status">正在加载学号…</p> : students.length ?
        <div className="tbl top-offset">
          <table aria-label="已填写学号的同学">
            <thead><tr><th scope="col">昵称</th><th scope="col">学号</th><th scope="col">年级</th><th scope="col">专业</th></tr></thead>
            <tbody>{students.map((student) => <tr key={student.userId}>
              <td>{student.name}</td><td className="mono">{student.studentId}</td>
              <td>{student.grade}</td><td>{student.major}</td>
            </tr>)}</tbody>
          </table>
        </div> : <Empty title="暂无学号记录" />}
  </section>;
}
