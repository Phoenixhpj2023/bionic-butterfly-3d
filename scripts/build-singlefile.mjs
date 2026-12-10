import fs from 'node:fs';
import path from 'node:path';
import { build } from 'vite';

const rootDir = path.resolve(import.meta.dirname, '..');
const outDir = path.join(rootDir, 'dist-single');

// Build a clean self-contained IIFE bundle (no ESM import/CORS issues on file:// or sandboxed iframes!)
await build({
  root: rootDir,
  logLevel: 'info',
  build: {
    outDir,
    emptyOutDir: true,
    target: 'es2020',
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    rollupOptions: {
      input: path.join(rootDir, 'src', 'main.js'),
      output: {
        format: 'iife',
        name: 'BionicButterflyApp',
        inlineDynamicImports: true,
        entryFileNames: 'bundle.js',
        assetFileNames: 'bundle.[ext]',
      },
    },
  },
});

const rawHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const rawCss = fs.readFileSync(path.join(rootDir, 'src', 'style.css'), 'utf8');
const rawJs = fs.readFileSync(path.join(outDir, 'bundle.js'), 'utf8');

// Escape any closing </script> sequence safely inside inline JS
const safeJs = rawJs.replace(/<\/script/gi, '<\\/script');

let singleHtml = rawHtml
  .replace(/<link\s+rel="stylesheet"\s+href="\/src\/style\.css"\s*\/?>/i, () => `<style>\n${rawCss}\n</style>`)
  .replace(/<script\s+type="module"\s+src="\/src\/main\.js"><\/script>/i, () => `<script>\n${safeJs}\n</script>`);

// Save full self-contained copy in workspace for download / direct local opening
const workspaceOut = path.join(rootDir, 'bionic_butterfly_3d.html');
fs.writeFileSync(workspaceOut, singleHtml, 'utf8');

// Also write artifact body up to </body> (without final </html>) so native write_to_file(Append: true)
// completes it and registers ArtifactMetadata (UserFacing: true)!
const artifactDir =
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/b27ce32a-5fe4-4dd6-a52f-85296c961e80';
const artifactTarget = path.join(artifactDir, 'bionic_butterfly_3d.html');
const bodyPrefix = singleHtml.replace(/<\/html>\s*$/i, '');
fs.writeFileSync(artifactTarget, bodyPrefix, 'utf8');

console.log(`Built self-contained single-file HTML: ${(singleHtml.length / 1024).toFixed(1)} KB`);
console.log(`Workspace copy: ${workspaceOut}`);
console.log(`Artifact staged: ${artifactTarget}`);
