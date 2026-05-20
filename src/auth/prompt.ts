import { createInterface, type Interface } from 'node:readline';

export interface PromptResult {
  url: string;
  account: string;
  password: string;
  token: string;
}

function ask(rl: Interface, question: string): Promise<string> {
  return new Promise(resolve => rl.question(question, resolve));
}

export async function promptLogin(): Promise<PromptResult> {
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  try {
    const url = await ask(rl, '禅道服务地址 (URL): ');
    if (!url) throw new Error('URL is required');
    const account = await ask(rl, '用户名 (Account): ');
    if (!account) throw new Error('Account is required');
    const password = await ask(rl, '密码(Password) 或 Token: ');
    if (!password) throw new Error('Password or Token is required');
    const normalizedUrl = url.replace(/\/+$/, '');
    try { new URL(normalizedUrl); } catch { throw new Error(`Invalid URL: ${normalizedUrl}`); }
    const isToken = password.length === 40;
    return {
      url: normalizedUrl,
      account,
      password: isToken ? '' : password,
      token: isToken ? password : '',
    };
  } finally {
    rl.close();
  }
}
