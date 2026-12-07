import type { Post } from '../types';

export const discoverSections = ['discover', 'following', 'trending', 'collections', 'uploads', 'saved', 'liked'] as const;
export type DiscoverSection = typeof discoverSections[number];

export function readDiscoverSection(): DiscoverSection | null {
  const [page, section = 'discover'] = window.location.hash.slice(1).split('/');
  if (page !== 'discover') return null;
  return discoverSections.find((item) => item === section) ?? 'discover';
}

export const topics = [
  ['Photography', /photo|camera|portrait|landscape|golden hour/i],
  ['Interiors', /interior|room|sofa|chair|living room|furniture/i],
  ['Nature', /nature|lake|river|forest|mountain|coast|sky|cloud|horizon/i],
  ['Food', /food|breakfast|bowl|coffee|brunch|recipe|lunch/i],
  ['Pets', /pet|cat|tabby|kitten|dog|corgi|puppy/i],
  ['Illustration', /illustration|artwork|drawing|digital art|anime|serenity/i],
  ['Design', /design|portfolio|template|typography/i],
] as const;

export const tags = [
  ['golden hour', /golden hour|sunset|dusk/i],
  ['quiet rooms', /room|sofa|interior/i],
  ['green', /green|forest|foliage/i],
  ['slow food', /breakfast|bowl|brunch|food/i],
  ['small animals', /cat|dog|tabby|corgi|puppy|kitten/i],
] as const;

export function matchesCaption(pin: Post, pattern: RegExp) {
  return pattern.test(pin.imageText ?? '');
}

export const colors = [
  ['Warm peach', '#f0b896'], ['Moss green', '#6f8f7a'], ['Lake blue', '#5f9bb0'], ['Ink', '#2e1f1a'], ['Cream', '#fffaf5'],
] as const;

export type ColorName = typeof colors[number][0];

// Cache by image URL, so switching swatches does not download or sample a print again.
const palettes = new Map<string, Promise<ColorName[] | null>>();

export function readPrintColors(url: string) {
  const cached = palettes.get(url);
  if (cached) return cached;
  const palette = new Promise<ColorName[] | null>((resolve) => {
    const image = new Image();
    const timeout = window.setTimeout(() => resolve(null), 5000);
    const finish = (result: ColorName[] | null) => {
      window.clearTimeout(timeout);
      resolve(result);
    };
    image.crossOrigin = 'anonymous';
    image.onerror = () => finish(null);
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 24;
        const context = canvas.getContext('2d');
        if (!context) return finish(null);
        context.drawImage(image, 0, 0, 24, 24);
        const { data } = context.getImageData(0, 0, 24, 24);
        const swatches = colors.map(([name, hex]) => ({
          name,
          channels: [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16)),
          count: 0,
        }));
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 128) continue;
          let nearest = swatches[0];
          let best = Infinity;
          for (const swatch of swatches) {
            const distance = swatch.channels.reduce((sum, value, channel) => sum + (data[i + channel] - value) ** 2, 0);
            if (distance < best) { nearest = swatch; best = distance; }
          }
          nearest.count++;
        }
        finish(swatches.filter(({ count }) => count >= 24 * 24 * .14).map(({ name }) => name));
      } catch { finish(null); }
    };
    image.src = url;
  });
  palettes.set(url, palette);
  return palette;
}
