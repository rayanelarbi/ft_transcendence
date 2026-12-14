import dmSans500 from '@fontsource/dm-sans/files/dm-sans-latin-500-normal.woff?url'
import dmSans700 from '@fontsource/dm-sans/files/dm-sans-latin-700-normal.woff?url'
import titanOne from '@fontsource/titan-one/files/titan-one-latin-400-normal.woff?url'

// same fonts as the app
export const PDF_FONTS = [
  { url: dmSans500, family: 'DM Sans', style: 'normal' },
  { url: dmSans700, family: 'DM Sans', style: 'bold' },
  { url: titanOne, family: 'Titan One', style: 'normal' },
] as const

export function bytesToBase64(bytes: Uint8Array) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

// jsPDF only takes .ttf and fontsource only has .woff.
// A woff is just the ttf tables, some of them zipped, so we unzip them and rebuild the ttf.
export async function woffToTtf(woff: ArrayBuffer) {
  const view = new DataView(woff)
  const count = view.getUint16(12)
  const tables = Array.from({ length: count }, (_, index) => {
    const at = 44 + index * 20
    return {
      tag: view.getUint32(at),
      offset: view.getUint32(at + 4),
      compressed: view.getUint32(at + 8),
      length: view.getUint32(at + 12),
      checksum: view.getUint32(at + 16),
    }
  })
  const data = await Promise.all(
    tables.map(async (table) => {
      const raw = new Uint8Array(woff, table.offset, table.compressed)
      if (table.compressed === table.length) return raw
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'))
      return new Uint8Array(await new Response(stream).arrayBuffer())
    }),
  )

  // ttf = 12 bytes header + 16 bytes per table + the tables (aligned on 4 bytes)
  let size = 12 + 16 * count
  const offsets = data.map((bytes) => {
    const at = size
    size += (bytes.length + 3) & ~3
    return at
  })
  const out = new Uint8Array(size)
  const write = new DataView(out.buffer)
  const selector = Math.floor(Math.log2(count))
  write.setUint32(0, view.getUint32(4))
  write.setUint16(4, count)
  write.setUint16(6, 2 ** selector * 16)
  write.setUint16(8, selector)
  write.setUint16(10, count * 16 - 2 ** selector * 16)
  tables.forEach((table, index) => {
    const at = 12 + index * 16
    write.setUint32(at, table.tag)
    write.setUint32(at + 4, table.checksum)
    write.setUint32(at + 8, offsets[index])
    write.setUint32(at + 12, table.length)
    out.set(data[index], offsets[index])
  })
  return out
}
