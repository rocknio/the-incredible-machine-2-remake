import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const androidDir = path.join(root, 'android');
const assetsWebDir = path.join(androidDir, 'app', 'src', 'main', 'assets', 'web');
const outputDir = path.join(root, 'android-release');

function copyDirRecursive(src, dest) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function findGradleExecutable() {
  const gradlew = path.join(androidDir, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');
  if (fs.existsSync(gradlew)) return gradlew;
  const userProfile = process.env.USERPROFILE || process.env.HOME || '';
  const distsRoot = path.join(userProfile, '.gradle', 'wrapper', 'dists');
  if (fs.existsSync(distsRoot)) {
    const candidates = ['gradle-9.5.0-all', 'gradle-9.7.1-bin', 'gradle-9.3.1-all'];
    for (const folder of candidates) {
      const base = path.join(distsRoot, folder);
      if (!fs.existsSync(base)) continue;
      for (const hashDir of fs.readdirSync(base)) {
        const inner = path.join(base, hashDir);
        if (!fs.statSync(inner).isDirectory()) continue;
        for (const sub of fs.readdirSync(inner)) {
          const exe = path.join(inner, sub, 'bin', process.platform === 'win32' ? 'gradle.bat' : 'gradle');
          if (fs.existsSync(exe)) return exe;
        }
      }
    }
  }
  return 'gradle';
}

function findJavaHome() {
  if (process.env.JAVA_HOME && fs.existsSync(path.join(process.env.JAVA_HOME, 'bin', 'java.exe'))) {
    return process.env.JAVA_HOME;
  }
  const userProfile = process.env.USERPROFILE || process.env.HOME || '';
  const jdksDir = path.join(userProfile, '.jdks');
  if (fs.existsSync(jdksDir)) {
    for (const entry of fs.readdirSync(jdksDir)) {
      const candidate = path.join(jdksDir, entry);
      if (fs.existsSync(path.join(candidate, 'bin', 'java.exe'))) {
        return candidate;
      }
    }
  }
  return process.env.JAVA_HOME || '';
}

console.log('1/3 Building web bundle...');
execSync('npm run build', { cwd: root, stdio: 'inherit' });

console.log('2/3 Syncing dist/ -> android/app/src/main/assets/web ...');
copyDirRecursive(distDir, assetsWebDir);

console.log('3/3 Compiling Android APK...');
const gradleExe = findGradleExecutable();
const javaHome = findJavaHome();
const env = { ...process.env };
if (javaHome) {
  env.JAVA_HOME = javaHome;
  env.PATH = `${path.join(javaHome, 'bin')}${path.delimiter}${env.PATH || ''}`;
}
if (!env.ANDROID_HOME && fs.existsSync('C:\\Android\\Sdk')) {
  env.ANDROID_HOME = 'C:\\Android\\Sdk';
}

execSync(`"${gradleExe}" assembleRelease --no-daemon`, {
  cwd: androidDir,
  env,
  stdio: 'inherit',
});

const builtApk = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
if (!fs.existsSync(builtApk)) {
  throw new Error(`APK not found at ${builtApk}`);
}

fs.mkdirSync(outputDir, { recursive: true });
const finalApk = path.join(outputDir, 'TheIncredibleMachine2-v1.1.0.apk');
fs.copyFileSync(builtApk, finalApk);
const sizeKb = (fs.statSync(finalApk).size / 1024).toFixed(1);
console.log(`\nDone! Android APK ready: ${finalApk} (${sizeKb} KB)`);
