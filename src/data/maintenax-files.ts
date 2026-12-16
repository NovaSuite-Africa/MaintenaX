import { ArchitectureNode } from '../types/architecture';
import { CORE_AND_PLATFORM_NODES } from './maintenax-core-files';
import { MODULE_NODES } from './maintenax-module-files';

export const ARCHITECTURE_NODES: ArchitectureNode[] = [
  ...CORE_AND_PLATFORM_NODES,
  ...MODULE_NODES,
].sort((a, b) => {
  // Put folders before files within the same depth, then sort lexicographically by path
  const depthA = a.path.split('/').length;
  const depthB = b.path.split('/').length;
  if (depthA !== depthB && a.path.startsWith(b.path + '/')) return 1;
  if (depthA !== depthB && b.path.startsWith(a.path + '/')) return -1;
  return a.path.localeCompare(b.path);
});

export const FILE_NODES = ARCHITECTURE_NODES.filter(
  (node) => node.kind === 'file' && typeof node.skeletonCode === 'string',
);

export const FOLDER_NODES = ARCHITECTURE_NODES.filter(
  (node) => node.kind === 'folder',
);

export function getNodeById(id: string): ArchitectureNode | undefined {
  return ARCHITECTURE_NODES.find((node) => node.id === id);
}

export function getNodeByPath(path: string): ArchitectureNode | undefined {
  return ARCHITECTURE_NODES.find((node) => node.path === path);
}
