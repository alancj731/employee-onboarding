/** The free Document Intelligence tier accepts files up to 4 MB. */
const MAX_BYTES = 4 * 1024 * 1024;

/**
 * Decodes the letter sent by Power Automate, or returns undefined when it isn't
 * a PDF. Power Automate sometimes encodes a file twice, so both forms work.
 */
export function decodePdf(base64: string): Buffer | undefined {
  const once = Buffer.from(base64, "base64");
  if (isPdf(once)) return once;
  const twice = Buffer.from(once.toString("latin1"), "base64");
  return isPdf(twice) ? twice : undefined;
}

const isPdf = (bytes: Buffer) => bytes.length <= MAX_BYTES && bytes.subarray(0, 5).toString("latin1") === "%PDF-";
