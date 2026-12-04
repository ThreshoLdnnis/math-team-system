import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:net';
import test from 'node:test';
import { exampleAdvisorsFile } from './advisors.js';
import { createApp } from './index.js';

function captureSmtp(messages) {
  return createServer((socket) => {
    let buffer = '';
    let recipient;
    let message;
    socket.setEncoding('utf8');
    socket.write('220 Test SMTP ready\r\n');
    socket.on('data', (chunk) => {
      buffer += chunk;
      let end;
      while ((end = buffer.indexOf('\r\n')) !== -1) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (message) {
          if (line === '.') {
            messages.set(recipient, message.join('\r\n'));
            message = undefined;
            socket.write('250 Accepted\r\n');
          } else {
            message.push(line);
          }
        } else if (line.startsWith('RCPT TO:')) {
          recipient = line.match(/<([^>]+)>/)?.[1];
          socket.write('250 OK\r\n');
        } else if (line === 'DATA') {
          message = [];
          socket.write('354 End with a dot\r\n');
        } else if (line === 'QUIT') {
          socket.end('221 Goodbye\r\n');
        } else {
          socket.write('250 OK\r\n');
        }
      }
    });
  });
}

test('real mode can verify both emails and form a team using local SMTP', async (t) => {
  const messages = new Map();
  const smtp = captureSmtp(messages).listen(0, '127.0.0.1');
  t.after(() => new Promise((done) => smtp.close(done)));
  await once(smtp, 'listening');
  const captainEmail = 'captain@school.example.test';
  const { app, store } = createApp({
    database: ':memory:', advisorPath: exampleAdvisorsFile,
    smtpUrl: `smtp://127.0.0.1:${smtp.address().port}`,
    smtpFrom: 'mailer@school.example.test', emailDomains: 'school.example.test', adminEmails: captainEmail,
  });
  const http = app.listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((done) => http.close(done));
    store.db.close();
  });
  await once(http, 'listening');
  const base = `http://127.0.0.1:${http.address().port}/api`;
  const client = (cookie) => async (path, method = 'GET', body) => {
    const response = await fetch(base + path, {
      method, headers: { ...(cookie && { cookie }), ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  };
  const guest = client();
  async function login(email) {
    assert.equal((await guest('/auth/code', 'POST', { email })).status, 200);
    const [headers, payload] = messages.get(email).split('\r\n\r\n', 2);
    const text = /Content-Transfer-Encoding: base64/i.test(headers)
      ? Buffer.from(payload, 'base64').toString('utf8') : payload.replace(/=\r\n/g, '');
    const code = text.match(/\b\d{6}\b/)?.[0];
    assert.ok(code);
    assert.equal((await guest('/auth/verify', 'POST', { email, code: '000000' })).status, 400);
    const signedIn = await guest('/auth/verify', 'POST', { email, code });
    assert.equal(signedIn.status, 200);
    assert.ok(signedIn.cookie);
    assert.equal((await guest('/auth/verify', 'POST', { email, code })).status, 400);
    return client(signedIn.cookie);
  }

  assert.equal((await guest('/auth/code', 'POST', { email: 'anyone@example.test' })).status, 403);
  const captain = await login(captainEmail);
  const member = await login('member@school.example.test');
  const details = {
    grade: '大二', major: '数学', track: 'C题', goal: '扎实完赛', collaboration: '线上协作', visible: true,
  };
  assert.equal((await captain('/profile', 'PUT', {
    ...details, name: '演示队长', role: '建模', studentId: '0002026001',
    registration: { gender: '男', enrollmentYear: '2025', phone: '00000000001' },
  })).status, 200);
  assert.equal((await member('/profile', 'PUT', {
    ...details, name: '演示成员', role: '编程', studentId: '0002026002',
    registration: { gender: '女', enrollmentYear: '2025', phone: '00000000002' },
  })).status, 200);
  const { status, data: { teamId } } = await captain('/teams', 'POST', {
    ...details, name: '集成测试队', school: '示例大学', role: '建模', description: '本地集成测试',
    recruiting: true, advisor: { kind: 'directory', id: 'demo-advisor-modeling' },
  });
  assert.equal(status, 200);
  assert.equal((await member('/requests', 'POST', { kind: 'application', teamId, role: '编程' })).status, 200);
  const request = (await captain('/state')).data.requests[0];
  assert.equal((await captain(`/requests/${request.id}`, 'POST', { action: 'accept' })).status, 200);
  const team = (await member('/state')).data.myTeam;
  assert.equal(team.id, teamId);
  assert.equal(team.members.length, 2);
  assert.equal(team.advisor.name, '张示例老师');
  assert.equal((await member('/admin/students')).status, 403);
  assert.deepEqual((await captain('/admin/students')).data.students.map(({ studentId }) => studentId).sort(),
    ['0002026001', '0002026002']);
});
