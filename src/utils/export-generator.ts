import JSZip from 'jszip';
import { ArchitectureNode } from '../types/architecture';

export async function downloadFoundationZip(nodes: ArchitectureNode[]): Promise<number> {
  const zip = new JSZip();
  const rootFolder = zip.folder('maintenax-foundation');

  if (!rootFolder) {
    throw new Error('Impossible d’initialiser le conteneur ZIP.');
  }

  let fileCount = 0;
  for (const node of nodes) {
    if (node.kind === 'file' && typeof node.skeletonCode === 'string') {
      rootFolder.file(node.path, node.skeletonCode);
      fileCount += 1;
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'maintenax-novasuite-foundation.zip';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);

  return fileCount;
}

export function generateBootstrapScript(nodes: ArchitectureNode[]): string {
  const files = nodes.filter(
    (n) => n.kind === 'file' && typeof n.skeletonCode === 'string',
  );

  const lines: string[] = [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    '',
    'PROJECT_DIR="maintenax-foundation"',
    'mkdir -p "$PROJECT_DIR"',
    'cd "$PROJECT_DIR"',
    '',
    'echo "Initialisation de l’architecture MaintenaX (NovaSuite Africa)..."',
    '',
  ];

  for (const file of files) {
    const dir = file.path.includes('/')
      ? file.path.substring(0, file.path.lastIndexOf('/'))
      : '';
    if (dir) {
      lines.push(`mkdir -p "${dir}"`);
    }
    lines.push(`cat << 'MAINTENAX_EOF' > "${file.path}"`);
    lines.push(file.skeletonCode ?? '');
    lines.push('MAINTENAX_EOF');
    lines.push('');
  }

  lines.push(
    `echo "Fondations MaintenaX générées avec succès (${files.length} fichiers)."`,
  );
  return lines.join('\n');
}

export function downloadBootstrapScript(nodes: ArchitectureNode[]): void {
  const script = generateBootstrapScript(nodes);
  const blob = new Blob([script], { type: 'text/x-shellscript;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'init-maintenax.sh';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
