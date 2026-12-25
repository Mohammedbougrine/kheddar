/** Photos libres de droits (licence Unsplash : usage commercial gratuit, sans attribution obligatoire), communes au site et à l'app mobile. */
export function photo(id: string, w = 640, h = 480) {
  return `https://images.unsplash.com/photo-${id}?w=${w}&h=${h}&fit=crop&q=75&auto=format`;
}

export const CATEGORY_PHOTOS: Record<string, string> = {
  fruits: '1611080626919-7cf5a9dbab5b',
  legumes: '1590868309235-ea34bed7bd7f',
  'herbes-salades': '1618130070080-91f4d55a2383',
  paniers: '1624668430039-0175a0fbf006',
  viande: '1607623814075-e51df1bdc82f',
  poisson: '1498654200943-1088dd4438ae',
  'produits-laitiers': '1506976785307-8732e854ad03',
  boulangerie: '1549413468-cd78edb7e75c',
  epicerie: '1474979266404-7eaacbcd87c5',
  'olives-epices': '1663325265966-0d17de3e85c5',
};
