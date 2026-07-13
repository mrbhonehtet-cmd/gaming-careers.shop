import type { ProductType } from '@/lib/types'

export const PRODUCT_IMAGE_LIMIT = 3

export function normalizeDropboxRawUrl(input: string): string {
  const value = input.trim()
  if (!value) return value

  try {
    const url = new URL(value)
    const isDropbox = url.hostname === 'dropbox.com' || url.hostname.endsWith('.dropbox.com')
    if (!isDropbox) return value

    url.searchParams.delete('dl')
    url.searchParams.set('raw', '1')
    return url.toString()
  } catch {
    return value
  }
}

export function normalizeProductImages(images: string[], productType: ProductType): string[] {
  const normalized = images
    .map((image) => normalizeDropboxRawUrl(image))
    .map((image) => image.trim())
    .filter(Boolean)

  if (normalized.length > PRODUCT_IMAGE_LIMIT) {
    throw new Error(`Products can have at most ${PRODUCT_IMAGE_LIMIT} image URLs.`)
  }

  return normalized
}
