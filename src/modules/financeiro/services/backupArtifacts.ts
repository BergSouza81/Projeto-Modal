export function getLegacyBackupSnapshotFiles(fileNames: string[], latestFileName: string) {
  const latestBaseName = latestFileName.replace(/\.xlsx$/i, '').toLowerCase();

  return fileNames.filter(fileName => {
    const normalized = fileName.toLowerCase();
    return normalized.endsWith('.xlsx') && normalized.startsWith(`${latestBaseName}-`);
  });
}