import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const exampleAdvisorsFile = fileURLToPath(new URL('./advisors.example.json', import.meta.url));
const localAdvisorsFile = fileURLToPath(new URL('../data/advisors.json', import.meta.url));

function readDirectory(path, demo) {
  try {
    return readFileSync(path ?? localAdvisorsFile, 'utf8');
  } catch (error) {
    if (path || error.code !== 'ENOENT') throw error;
    return demo ? readFileSync(exampleAdvisorsFile, 'utf8') : '[]';
  }
}

export function loadAdvisors({ path, demo }) {
  const entries = JSON.parse(readDirectory(path, demo));
  if (!Array.isArray(entries)) throw new Error('导师名录必须是 JSON 数组。');
  const byId = new Map();
  const choices = [];
  for (const entry of entries) {
    const { id, name, alternateName, title, department, focus, guidance, contacts = [] } = entry ?? {};
    if (typeof id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(id) || byId.has(id) ||
        typeof name !== 'string' || !name.trim()) {
      throw new Error('导师名录中的编号和姓名必须有效，且编号不能重复。');
    }
    if ([alternateName, title, department, focus, guidance].some((value) =>
      value !== undefined && typeof value !== 'string')) {
      throw new Error('导师名录中的职称、院系和介绍等字段必须是字符串。');
    }
    if (!Array.isArray(contacts) || contacts.some((contact) =>
      typeof contact?.label !== 'string' || typeof contact?.value !== 'string')) {
      throw new Error('导师联系方式需要包含字符串形式的 label 与 value。');
    }
    const choice = { id, name, alternateName, title, department, focus, guidance };
    choices.push(choice);
    byId.set(id, { ...choice, contacts: contacts.map(({ label, value }) => ({ label, value })) });
  }
  return { byId, choices };
}
