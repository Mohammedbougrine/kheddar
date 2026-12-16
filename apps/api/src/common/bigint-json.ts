// BigInt (montants en centimes) sérialisé en chaîne dans le JSON. Importé par AppModule pour valoir partout (serveur, Vercel, tests).
(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function (this: bigint) {
  return this.toString();
};
export {};
