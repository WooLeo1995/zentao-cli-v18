export const ERROR_CODES = {
  E1001: '必须提供有效的禅道服务地址、用户名和密码或 TOKEN',
  E1002: '所提供的禅道服务地址 {url} 无法访问',
  E1003: '当前用户名和密码不正确',
  E1004: '所提供的 Token 已失效，请提供密码重新登录，或提供新的 TOKEN',
  E1005: '配置文件损坏或无法读取，请检查 {path}',
  E1006: '未找到指定的用户配置，请先使用 `zentao login -s <zentao_url> -u <account> -p <password>` 登录',
  E1007: '指定的用户配置不存在，请通过 `zentao profile` 查看可用配置',
  E1008: '当前禅道版本不受支持，请使用禅道 18.0 版本',
  E2001: '未找到指定的模块 {module}，请通过 `zentao help` 查看支持的模块',
  E2002: '未找到指定的对象 {object}，请检查对象 ID 是否正确',
  E2003: '缺少必要参数 {fields}，请通过 `zentao {module} help` 查看必要参数',
  E2004: '{field} 参数值 {value} 无效，请检查参数格式是否正确',
  E2005: '不支持的操作，请通过 `zentao {module} help` 查看支持的操作',
  E2006: '当前用户没有权限执行此操作',
  E2007: '`--data` 参数中的 JSON 数据格式无效',
  E2008: '禅道服务端返回错误（Url：{url}，Status：{status}），请查看详细错误信息：{serverResponse}',
  E2009: '选项 {option} 的值无效，{reason}',
  E2010: '选项 {option} 的值类型必须为 {type}，实际类型为 {actualType}',
  E2011: '禅道返回了成功页面，但未能在 Bug 操作历史中确认新增备注；请先手动检查，勿直接重试',
  E3001: '`--pick` 指定的字段不存在',
  E3002: '`--filter` 表达式格式无效，请检查过滤条件格式',
  E3003: '`--sort` 表达式格式无效，请检查排序条件格式',
  E4001: '未找到指定的工作区，请通过 `zentao workspace ls` 查看可用工作区',
  E4002: '当前未设置工作区，请通过 `zentao workspace set` 设置工作区',
  E5001: '请求超时，请检查网络连接或禅道服务是否正常',
  E5002: 'SSL/TLS 证书验证失败，请检查禅道服务地址是否正确',
  E5003: '写操作传输中断或超时，结果未知（Url：{url}）；请先检查操作结果，勿直接重试',
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

export class ZentaoError extends Error {
  code: string;
  details?: unknown;

  constructor(code: ErrorCode, replacements?: Record<string, string>, details?: unknown) {
    let message = ERROR_CODES[code] as string;
    if (replacements) {
      for (const [key, value] of Object.entries(replacements)) {
        message = message.replaceAll(`{${key}}`, value);
      }
    }
    super(message);
    this.name = 'ZentaoError';
    this.code = code.replace('E', '');
    this.details = details;
  }
}

export function formatError(error: ZentaoError, format: string): string {
  if (format === 'json' || format === 'raw') {
    const obj: Record<string, unknown> = { error: { code: error.code, message: error.message } };
    if (error.details) obj.error = { ...(obj.error as Record<string, unknown>), details: error.details };
    return JSON.stringify(obj, null, 4);
  }
  return `Error(E${error.code}): ${error.message}`;
}
