// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  fixDtsExtensions,
  resolveSpecifier,
  rewriteDeclarationContent,
} from '../fix-dts-extensions';
import { silenceScriptConsoleInTests } from './silence-script-console.js';

silenceScriptConsoleInTests();

function write(root: string, relPath: string, content = 'export {};\n') {
  const full = path.join(root, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
  return full;
}

describe('fix-dts-extensions', () => {
  let tmp: string;

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fix-dts-'));
    write(tmp, 'types/index.d.ts');
    write(tmp, 'components/atoms/index.d.ts');
    write(tmp, 'components/atoms/button/Button.d.ts');
    write(tmp, 'components/atoms/button/Button.helpers.d.ts');
  });

  afterEach(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  describe('resolveSpecifier', () => {
    it('appends .js when the target is a declaration file', () => {
      const from = path.join(tmp, 'components/atoms/button/Button.d.ts');
      expect(resolveSpecifier(from, './Button.helpers')).toBe('./Button.helpers.js');
    });

    it('appends /index.js when the target is a directory', () => {
      const from = path.join(tmp, 'main.d.ts');
      expect(resolveSpecifier(from, './components/atoms')).toBe('./components/atoms/index.js');
      expect(resolveSpecifier(from, './components/atoms/')).toBe('./components/atoms/index.js');
    });

    it('resolves parent-relative directory specifiers', () => {
      const from = path.join(tmp, 'components/atoms/button/Button.d.ts');
      expect(resolveSpecifier(from, '../../../types')).toBe('../../../types/index.js');
    });

    it('leaves bare and already-extensioned specifiers unchanged', () => {
      const from = path.join(tmp, 'main.d.ts');
      expect(resolveSpecifier(from, 'react')).toBe('react');
      expect(resolveSpecifier(from, './main.js')).toBe('./main.js');
      expect(resolveSpecifier(from, './styles/main.css')).toBe('./styles/main.css');
    });

    it('returns null for unresolvable relative specifiers', () => {
      const from = path.join(tmp, 'main.d.ts');
      expect(resolveSpecifier(from, './missing')).toBeNull();
    });
  });

  describe('rewriteDeclarationContent', () => {
    it('rewrites all relative import/export forms', () => {
      const file = path.join(tmp, 'components/atoms/button/Button.d.ts');
      const input = [
        "import { FC } from 'react';",
        "import type { ButtonProps } from '../../../types';",
        'export { default as Helper } from "./Button.helpers";',
        "export * from '../../atoms';",
        "import './Button.helpers';",
        "declare const x: import('./Button.helpers').Foo;",
        "declare const y: import('react').RefObject<null>;",
      ].join('\n');

      const { content, unresolved } = rewriteDeclarationContent(input, file);

      expect(unresolved).toEqual([]);
      expect(content).toBe(
        [
          "import { FC } from 'react';",
          "import type { ButtonProps } from '../../../types/index.js';",
          'export { default as Helper } from "./Button.helpers.js";',
          "export * from '../../atoms/index.js';",
          "import './Button.helpers.js';",
          "declare const x: import('./Button.helpers.js').Foo;",
          "declare const y: import('react').RefObject<null>;",
        ].join('\n'),
      );
    });

    it('reports unresolvable specifiers and leaves them untouched', () => {
      const file = path.join(tmp, 'main.d.ts');
      const input = "export * from './nowhere';";
      const { content, unresolved } = rewriteDeclarationContent(input, file);
      expect(content).toBe(input);
      expect(unresolved).toEqual(['./nowhere']);
    });
  });

  describe('fixDtsExtensions', () => {
    it('rewrites declaration files in place and is idempotent', () => {
      const main = write(tmp, 'main.d.ts', "export * from './components/atoms';\n");
      write(tmp, 'index.d.ts', "export * from './main.js'\nexport {}\n");

      const first = fixDtsExtensions(tmp);
      expect(first.changedFiles).toBe(1);
      expect(first.unresolved).toEqual([]);
      expect(fs.readFileSync(main, 'utf8')).toBe("export * from './components/atoms/index.js';\n");

      const second = fixDtsExtensions(tmp);
      expect(second.changedFiles).toBe(0);
      expect(fs.readFileSync(main, 'utf8')).toBe("export * from './components/atoms/index.js';\n");
    });

    it('collects unresolved specifiers with their file', () => {
      write(tmp, 'main.d.ts', "export * from './gone';\n");
      const { unresolved } = fixDtsExtensions(tmp);
      expect(unresolved).toEqual([{ file: 'main.d.ts', spec: './gone' }]);
    });

    it('ignores non-declaration files', () => {
      const js = write(tmp, 'main.js', "export * from './components/atoms';\n");
      fixDtsExtensions(tmp);
      expect(fs.readFileSync(js, 'utf8')).toBe("export * from './components/atoms';\n");
    });

    it('throws when the dist directory is missing', () => {
      expect(() => fixDtsExtensions(path.join(tmp, 'nope'))).toThrow(/not found/);
    });
  });
});
