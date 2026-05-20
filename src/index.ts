import { Command, CommanderError } from 'commander';
import { registerAllCommands } from './commands/index.js';
import { ZentaoError, formatError } from './errors.js';
import { getAllProfiles, getCurrentProfile, setConfigPath } from './config/store.js';
import { getCliVersion } from './utils/version.js';

function resolveCustomConfigPath(argv: readonly string[], env: NodeJS.ProcessEnv): void {
  let customPath: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--config') { customPath = argv[i + 1]; break; }
    if (arg.startsWith('--config=')) { customPath = arg.slice('--config='.length); break; }
  }
  if (!customPath) {
    const envPath = env.ZENTAO_CONFIG_FILE;
    if (envPath && envPath.trim() !== '') customPath = envPath;
  }
  if (customPath && customPath.trim() !== '') setConfigPath(customPath);
}

resolveCustomConfigPath(process.argv.slice(2), process.env);

function showVersionAndExit(argv: readonly string[]): boolean {
  if (!argv.includes('--version')) return false;
  const version = getCliVersion();
  let format: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--format' && i + 1 < argv.length) { format = argv[i + 1]; break; }
    if (argv[i].startsWith('--format=')) { format = argv[i].slice('--format='.length); break; }
  }
  if (format === 'json' || format === 'raw') {
    const result: Record<string, unknown> = { cli: `zentao-cli-v18 ${version}` };
    const profile = getCurrentProfile();
    if (profile) result.server = profile.server;
    console.log(JSON.stringify(result, null, 4));
  } else {
    console.log(`Zentao CLI v18: ${version}`);
    const profile = getCurrentProfile();
    if (profile) console.log(`Zentao Server: ${profile.server} (ZenTao 18.x)`);
  }
  process.exit(0);
}

showVersionAndExit(process.argv.slice(2));

const program = new Command();

function localizeHelpOutput(text: string): string {
  return text
    .replace(/^Usage:/gm, '用法:')
    .replace(/^Options:/gm, '选项:')
    .replace(/^Commands:/gm, '命令:')
    .replace(/display help for command/g, '显示命令帮助');
}

program.configureOutput({
  writeOut: (str) => process.stdout.write(localizeHelpOutput(str)),
  writeErr: (str) => process.stderr.write(localizeHelpOutput(str)),
});

program
  .name('zentao')
  .description('禅道命令行工具（适配禅道 18.0），支持在终端里访问和操作禅道数据')
  .version(getCliVersion(), '-V, --version-flag', '显示版本号')
  .helpOption('-h, --help', '显示命令帮助')
  .option('--format <format>', '输出格式 (markdown|json|raw)')
  .option('--silent', '静默模式')
  .option('--insecure', '跳过 SSL/TLS 证书验证')
  .option('--timeout <ms>', '请求超时时间（毫秒）', parseInt)
  .option('--config <config_file>', '指定自定义配置文件路径');

registerAllCommands(program);

program.addHelpText('after', () => {
  try {
    if (getAllProfiles().length === 0) {
      return '\n提示：尚未登录禅道服务，请先执行以下命令登录：\n\n  zentao login -s <zentao_url> -u <account> -p <password>\n';
    }
  } catch { /* ignore */ }
  return '';
});

program.exitOverride((err) => {
  if (err.code === 'commander.executeSubCommandAsync') return;
  const exitCode = err instanceof CommanderError && err.code === 'commander.help' && err.exitCode === 1 ? 0 : err.exitCode;
  process.exit(exitCode);
});

program.parseAsync(process.argv).catch((error) => {
  if (error instanceof ZentaoError) {
    console.error(formatError(error, program.opts().format ?? 'markdown'));
    process.exit(1);
  }
  console.error(error.message ?? error);
  process.exit(1);
});
