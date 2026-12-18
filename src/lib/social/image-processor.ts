// src/lib/social/image-processor.ts
import fs from 'fs'
import path from 'path'
import sharp from 'sharp'

function getLogoPath(): string {
  return path.join(process.cwd(), 'public', 'branding', 'logo.png')
}

/**
 * Applies the Perlogy logo in the bottom-right corner of a generated image.
 * Falls back gracefully to the original buffer if the logo is missing or sharp fails.
 */
export async function applyPerlogyLogo(imageBuffer: Buffer): Promise<Buffer> {
  const logoPath = getLogoPath()
  if (!fs.existsSync(logoPath)) {
    return imageBuffer
  }

  try {
    const metadata = await sharp(imageBuffer).metadata()
    const imgWidth = metadata.width || 1920
    const imgHeight = metadata.height || 1080
    const logoWidth = Math.round(imgWidth * 0.15)
    const margin = Math.round(imgWidth * 0.03)

    const resizedLogo = await sharp(logoPath).resize(logoWidth).toBuffer()
    const logoMeta = await sharp(resizedLogo).metadata()
    const logoHeight = logoMeta.height || Math.round(logoWidth * 0.35)

    const left = Math.max(0, imgWidth - logoWidth - margin)
    const top = Math.max(0, imgHeight - logoHeight - margin)

    return await sharp(imageBuffer)
      .composite([
        {
          input: resizedLogo,
          left,
          top,
        },
      ])
      .jpeg({ quality: 92 })
      .toBuffer()
  } catch (err) {
    console.error('Failed to apply Perlogy logo branding:', err)
    return imageBuffer
  }
}
