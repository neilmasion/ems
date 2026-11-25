import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import dotenv from 'dotenv';

const envProdPath = path.resolve(process.cwd(), '.env.prod');

if (!fs.existsSync(envProdPath)) {
  console.error('\n[studio:prod] Missing server/.env.prod file!');
  console.error('Create server/.env.prod (it is gitignored) with:');
  console.error('  DATABASE_URL="YOUR_RENDER_EXTERNAL_DATABASE_URL"\n');
  process.exit(1);
}

const parsed = dotenv.parse(fs.readFileSync(envProdPath, 'utf8'));
if (!parsed.DATABASE_URL) {
  console.error('\n[studio:prod] DATABASE_URL is missing inside server/.env.prod\n');
  process.exit(1);
}

console.log('Opening Prisma Studio connected to Render DB...');
const child = spawn('npx', ['prisma', 'studio'], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, DATABASE_URL: parsed.DATABASE_URL }
});

child.on('exit', (code) => process.exit(code ?? 0));
