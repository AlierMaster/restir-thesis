import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const html = readFileSync('src/index.html', 'utf8');
const worker = readFileSync('src/worker.js', 'utf8');
mkdirSync('dist/server', { recursive: true });
mkdirSync('dist/.openai', { recursive: true });
writeFileSync('dist/server/index.js', 'const page = ' + JSON.stringify(html) + ';\n' + worker);
copyFileSync('.openai/hosting.json', 'dist/.openai/hosting.json');
execFileSync(process.execPath, ['--check', 'dist/server/index.js']);
execFileSync(process.execPath, ['--check', '--input-type=module'], { input: html.split('<script type="module">')[1].split('</script>')[0] });
