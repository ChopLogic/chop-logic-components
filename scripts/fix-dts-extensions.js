import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultDistPath = path.join(__dirname, '../dist');

/**
 * Rewrites relative module specifiers in emitted declaration files so they carry
 * explicit extensions (`./x.js` or `./x/index.js`). Required because the package is
 * `"type": "module"`, and TypeScript's `node16`/`nodenext` resolution demands explicit
 * extensions in ESM relative imports (see issue #265).
 */

const KNOWN_EXTENSION = /\.(?:[mc]?js|json|css)$/;

// Matches: `from '…'`, `import '…'` (side-effect), and `import('…')` type queries.
const SPECIFIER_PATTERN = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])([^'"\n]+)\2/g;

/**
 * @param {string} fromFile - Absolute path of the declaration file containing the specifier
 * @param {string} spec - Module specifier as written
 * @returns {string | null} Rewritten specifier, the original one if no change is needed,
 *   or `null` when a relative specifier cannot be resolved.
 */
export function resolveSpecifier(fromFile, spec) {
  if (!spec.startsWith('./') && !spec.startsWith('../')) return spec;
  if (KNOWN_EXTENSION.test(spec)) return spec;

  const trimmed = spec.replace(/\/+$/, '');
  const target = path.resolve(path.dirname(fromFile), trimmed);

  if (fs.existsSync(`${target}.d.ts`)) return `${trimmed}.js`;
  if (fs.existsSync(path.join(target, 'index.d.ts'))) return `${trimmed}/index.js`;

  return null;
}

/**
 * @param {string} content - Declaration file content
 * @param {string} filePath - Absolute path of the declaration file
 * @returns {{ content: string, unresolved: string[] }}
 */
export function rewriteDeclarationContent(content, filePath) {
  /** @type {string[]} */
  const unresolved = [];

  const next = content.replace(SPECIFIER_PATTERN, (match, prefix, quote, spec) => {
    const resolved = resolveSpecifier(filePath, spec);
    if (resolved === null) {
      unresolved.push(spec);
      return match;
    }
    return `${prefix}${quote}${resolved}${quote}`;
  });

  return { content: next, unresolved };
}

/** @param {string} dir */
function collectDeclarationFiles(dir) {
  /** @type {string[]} */
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...collectDeclarationFiles(fullPath));
    else if (entry.isFile() && entry.name.endsWith('.d.ts')) files.push(fullPath);
  }
  return files;
}

/**
 * @param {string} [distPath] - Defaults to project `dist/`
 * @returns {{ changedFiles: number, unresolved: Array<{ file: string, spec: string }> }}
 */
export function fixDtsExtensions(distPath = defaultDistPath) {
  if (!fs.existsSync(distPath)) {
    throw new Error(`Dist directory not found: ${distPath}`);
  }

  let changedFiles = 0;
  /** @type {Array<{ file: string, spec: string }>} */
  const unresolved = [];

  for (const file of collectDeclarationFiles(distPath)) {
    const original = fs.readFileSync(file, 'utf8');
    const result = rewriteDeclarationContent(original, file);

    for (const spec of result.unresolved) {
      unresolved.push({ file: path.relative(distPath, file), spec });
    }

    if (result.content !== original) {
      fs.writeFileSync(file, result.content, 'utf8');
      changedFiles++;
    }
  }

  console.log(
    `✓ Added explicit extensions to relative imports in ${changedFiles} declaration file(s)`,
  );

  return { changedFiles, unresolved };
}

const isMainModule =
  Boolean(process.argv[1]) &&
  path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]);

if (isMainModule) {
  try {
    const { unresolved } = fixDtsExtensions();
    if (unresolved.length > 0) {
      console.error('✗ Unresolvable relative imports in declaration files:');
      for (const { file, spec } of unresolved) console.error(`  ${file}: '${spec}'`);
      process.exit(1);
    }
  } catch (error) {
    console.error('Error fixing declaration extensions:', error);
    process.exit(1);
  }
}
