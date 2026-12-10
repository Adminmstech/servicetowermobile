/** Picks a displayable URL from an API image (`{ small, large }`, or a plain URL string). */
export function imageUri(img: unknown, size: 'small' | 'large' = 'small'): string | undefined {
  if (!img) return undefined;
  if (typeof img === 'string') return img;
  if (typeof img === 'object') {
    const o = img as { small?: string; large?: string; url?: string; thumbUrl?: string };
    return (size === 'small' ? o.small ?? o.large : o.large ?? o.small) ?? o.url ?? o.thumbUrl;
  }
  return undefined;
}
