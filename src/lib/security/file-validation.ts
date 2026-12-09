/**
 * Validates file magic bytes / signatures against the declared extension
 * to prevent spoofed file uploads.
 */
export function validateFileSignature(buffer: Buffer, ext: string): boolean {
  if (buffer.length === 0) return false;
  const normalized = ext.toLowerCase();

  if (normalized === '.pdf') {
    // %PDF-
    return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }

  if (normalized === '.png') {
    // 89 50 4E 47 0D 0A 1A 0A
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }

  if (normalized === '.jpg' || normalized === '.jpeg') {
    // FF D8 FF
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (normalized === '.webp') {
    // RIFF....WEBP
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }

  if (normalized === '.docx' || normalized === '.xlsx') {
    // ZIP archive: PK\x03\x04
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04
    );
  }

  if (normalized === '.txt' || normalized === '.md' || normalized === '.csv') {
    // Reject binary files containing null bytes in the first 4 KB
    const sample = buffer.subarray(0, Math.min(4096, buffer.length));
    return !sample.includes(0x00);
  }

  return false;
}
