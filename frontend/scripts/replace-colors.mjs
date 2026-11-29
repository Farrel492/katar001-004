import fs from 'fs';
import path from 'path';

const SRC_DIR = path.resolve('frontend/src');

const replacements = [
  // Classname specific
  { from: /text-\[#E6ECF8\]/g, to: 'text-[var(--text-main)]' },
  { from: /text-\[#9AA8C4\]/g, to: 'text-[var(--text-muted)]' },
  { from: /text-\[#7E8FB0\]/g, to: 'text-[var(--text-faint)]' },
  { from: /text-\[#7182A4\]/g, to: 'text-[var(--text-faint)]' },
  { from: /text-\[#22D3EE\]/g, to: 'text-[var(--accent)]' },
  { from: /text-\[#8B7CF6\]/g, to: 'text-[var(--accent)]' },
  { from: /text-\[#2A5FE0\]/g, to: 'text-[var(--primary)]' },
  { from: /text-\[#2F6BFF\]/g, to: 'text-[var(--primary)]' },

  { from: /bg-\[#060B18\]/g, to: 'bg-[var(--bg-base)]' },
  { from: /bg-\[#0C1427\]/g, to: 'bg-[var(--bg-surface)]' },
  { from: /bg-\[#111B33\]/g, to: 'bg-[var(--bg-elevated)]' },
  { from: /bg-\[#080E1E\]/g, to: 'bg-[var(--bg-elevated)]' },

  { from: /border-\[#2F6BFF\]/g, to: 'border-[var(--primary)]' },
  { from: /border-\[#2A5FE0\]/g, to: 'border-[var(--primary)]' },
  { from: /border-\[#22D3EE\]/g, to: 'border-[var(--accent)]' },
  { from: /focus:border-\[#2F6BFF\]/g, to: 'focus:border-[var(--primary)]' },
  { from: /focus:ring-\[#22D3EE\]/g, to: 'focus:ring-[var(--accent)]' },
  { from: /focus-visible:outline-\[#22D3EE\]/g, to: 'focus-visible:outline-[var(--accent)]' },

  // Generic hex strings if in quotes/styles (except tokens.css, contrast.ts, check-contrast.mjs, and SVG FinancePage)
  { from: /"#060B18"/g, to: '"var(--bg-base)"' },
  { from: /"#0C1427"/g, to: '"var(--bg-surface)"' },
  { from: /"#111B33"/g, to: '"var(--bg-elevated)"' },
  { from: /"#E6ECF8"/g, to: '"var(--text-main)"' },
  { from: /"#9AA8C4"/g, to: '"var(--text-muted)"' },
  { from: /"#22D3EE"/g, to: '"var(--accent)"' },
];

function processDir(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      processDir(fullPath);
    } else if (entry.isFile() && (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts'))) {
      if (entry.name === 'contrast.ts' || entry.name === 'FinancePage.tsx') {
        // Skip contrast definition and FinancePage (which was already carefully updated)
        continue;
      }
      let content = fs.readFileSync(fullPath, 'utf-8');
      let changed = false;
      for (const { from, to } of replacements) {
        if (from.test(content)) {
          content = content.replace(from, to);
          changed = true;
        }
      }
      if (changed) {
        fs.writeFileSync(fullPath, content, 'utf-8');
        console.log(`Updated: ${path.relative(SRC_DIR, fullPath)}`);
      }
    }
  }
}

processDir(SRC_DIR);
console.log('Done replacement.');
