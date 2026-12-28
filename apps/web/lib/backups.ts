/** Fichier de sauvegarde : une archive zip de GitHub contenant un seul fichier chiffré par gpg (AES-256). */
export class WrongPassphrase extends Error {}

/** Déchiffre dans le navigateur : la phrase secrète n'est jamais envoyée au serveur. */
export async function decryptBackup(zip: Uint8Array, passphrase: string): Promise<Uint8Array> {
  const [{ unzipSync }, openpgp] = await Promise.all([import('fflate'), import('openpgp')]);
  const [encrypted] = Object.values(unzipSync(zip));
  const message = await openpgp.readMessage({ binaryMessage: encrypted });
  try {
    return (await openpgp.decrypt({ message, passwords: [passphrase], format: 'binary' })).data as Uint8Array;
  } catch {
    throw new WrongPassphrase();
  }
}

export function saveFile(data: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type: 'application/octet-stream' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
