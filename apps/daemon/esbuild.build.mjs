#!/usr/bin/env node
// esbuild-based build script that skips type checking
import * as esbuild from 'esbuild';
import { readdir, mkdir, rm, copyFile, readFile, writeFile } from 'fs/promises';
import { join, dirname, relative, extname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = join(__dirname, 'src');
const outDir = join(__dirname, 'dist');

async function getAllFiles(dir) {
  const files = [];
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        files.push(...await getAllFiles(fullPath));
      } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.js')) {
        files.push(fullPath);
      }
    }
  } catch (e) {
    // Directory doesn't exist
  }
  return files;
}

async function copyDir(src, dest) {
  await mkdir(dest, { recursive: true });
  try {
    const entries = await readdir(src, { withFileTypes: true });
    for (const entry of entries) {
      const srcPath = join(src, entry.name);
      const destPath = join(dest, entry.name);
      if (entry.isDirectory()) {
        await copyDir(srcPath, destPath);
      } else {
        await copyFile(srcPath, destPath);
      }
    }
  } catch (e) {
    // Source doesn't exist
  }
}

async function build() {
  console.log('Building @taolong/daemon with esbuild...');
  
  // Clean dist
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  
  const files = await getAllFiles(srcDir);
  console.log(`Found ${files.length} TypeScript files`);
  
  // Build each file with esbuild (bundleless mode)
  let built = 0;
  let failed = 0;
  
  for (const file of files) {
    const relPath = relative(srcDir, file);
    const outFile = join(outDir, relPath.replace(/\.ts$/, '.js'));
    const outDirPath = dirname(outFile);
    
    try {
      await mkdir(outDirPath, { recursive: true });
      await esbuild.build({
        entryPoints: [file],
        outfile: outFile,
        platform: 'node',
        target: 'node24',
        format: 'esm',
        bundle: false,
        minify: false,
        sourcemap: true,
        logLevel: 'error',
      });
      built++;
    } catch (e) {
      failed++;
      if (failed <= 5) {
        console.error(`Failed: ${relPath} - ${e.message.split('\n')[0]}`);
      }
    }
  }
  
  console.log(`Built ${built} files, ${failed} failed`);
  console.log('Build complete!');
}

build().catch(console.error);
