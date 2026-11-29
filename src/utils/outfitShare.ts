import { Garment } from '../types';
import { sanitizeCssHexColor, sanitizeImageUrl, stripUnsafeText } from './security';

export interface ParsedSharedOutfit {
  outfitId: string;
  size?: string;
  color?: string;
  note?: string;
  fallbackGarment?: Garment;
}

const DEFAULT_META = {
  title: 'Rivaat (रिवात) | Aapki Local Dukaan, Ab Ghar Par • ₹0 Doorstep Trial',
  description:
    'Try boutique silk sarees, anarkalis & menswear at home with family before paying. Pay only for what you keep.',
  image: './rivaat-crest-final.png',
};

function sanitizeHttpImage(url?: string): string | undefined {
  return sanitizeImageUrl(url);
}

function normalizeIndianPhone(rawPhone?: string): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}

/**
 * Generates a shareable deep-link directly to an outfit, preserving selected size/color/note.
 * For custom-uploaded pieces not in MOCK_GARMENTS, includes lightweight fallback preview metadata.
 */
function getShareBaseUrl(): string {
  if (typeof window === 'undefined') return 'https://rivaat.vercel.app/';
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.() || window.location.protocol === 'capacitor:') {
    return 'https://rivaat.vercel.app/';
  }
  return `${window.location.origin}${window.location.pathname}`;
}

export function buildOutfitShareUrl(
  garment: Garment,
  options?: {
    size?: string;
    color?: string;
    note?: string;
    includeFallbackMeta?: boolean;
  }
): string {
  const baseUrl = getShareBaseUrl();

  const params = new URLSearchParams();
  params.set('outfit', garment.id);
  if (options?.size) params.set('size', options.size);
  if (options?.color) params.set('color', options.color);
  if (options?.note?.trim()) params.set('note', options.note.trim());

  // Always embed compact fallback preview metadata for dynamic shopkeeper uploads (non-catalog IDs)
  if (options?.includeFallbackMeta || !garment.id.startsWith('g-')) {
    params.set('t', garment.title.slice(0, 120));
    params.set('p', String(garment.price));
    params.set('op', String(garment.originalPrice));
    params.set('sh', garment.shopName.slice(0, 80));
    params.set('ar', garment.shopArea.slice(0, 80));
    params.set('fb', garment.fabric.slice(0, 80));
    const httpImg = sanitizeHttpImage(garment.images[0]);
    if (httpImg) params.set('img', httpImg);
  }

  return `${baseUrl}?${params.toString()}`;
}

export interface WhatsAppShareMessageParams {
  garment: Garment;
  selectedSize: string;
  shareUrl: string;
  familyNote?: string;
  includeAllPhotoLinks?: boolean;
  selectedImageIdx?: number;
}

/**
 * Formats a clear WhatsApp message containing family note, outfit specs, deep-link, and photo URLs.
 */
export function buildWhatsAppShareText({
  garment,
  selectedSize,
  shareUrl,
  familyNote,
  includeAllPhotoLinks = true,
  selectedImageIdx = 0,
}: WhatsAppShareMessageParams): string {
  const lead =
    familyNote?.trim() ||
    'Kaisa lag raha hai yeh outfit? Home trial ₹0 advance pe ghar mangwa ke family ke saath try kar sakte hain.';

  const publicImages = garment.images.filter((img) => Boolean(sanitizeHttpImage(img)));
  const primaryPhoto = sanitizeHttpImage(garment.images[selectedImageIdx]) || publicImages[0];

  const lines = [
    `${lead}`,
    '',
    `*${garment.title}*`,
    `Boutique: ${garment.shopName} (${garment.shopArea})`,
    `Fabric: ${garment.fabric} (${garment.fabricDetails.weave})`,
    `Size: ${selectedSize} • Price: ₹${garment.price.toLocaleString('en-IN')} (MRP ₹${garment.originalPrice.toLocaleString('en-IN')})`,
    '₹0 Advance Home Trial (Same-day within 10 km)',
    '',
    `View & Approve on Rivaat: ${shareUrl}`,
  ];

  if (includeAllPhotoLinks && publicImages.length > 0) {
    lines.push('');
    if (publicImages.length === 1) {
      lines.push(`Photo: ${publicImages[0]}`);
    } else {
      lines.push(`Outfit Photos (${publicImages.length}):`);
      publicImages.forEach((imgUrl, idx) => {
        lines.push(`Pic ${idx + 1}: ${imgUrl}`);
      });
    }
  } else if (primaryPhoto) {
    lines.push(`Photo: ${primaryPhoto}`);
  }

  return lines.join('\n');
}

export function buildWhatsAppReplyText(garment: Garment, shareUrl: string, approved: boolean): string {
  return approved
    ? `Haan, yeh *${garment.title}* (${garment.shopName}, ₹${garment.price.toLocaleString('en-IN')}) accha lag raha hai! Iska ₹0 Home Trial book kar lo.\n${shareUrl}`
    : `Mujhe *${garment.title}* se koi aur option bhi dikhao Rivaat par:\n${shareUrl}`;
}

export function buildWhatsAppUrl(messageText: string, recipientPhone?: string): string {
  const normalizedPhone = normalizeIndianPhone(recipientPhone);
  const encoded = encodeURIComponent(messageText);
  return normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

/**
 * Parses ?outfit=... deep-link params from window.location.search.
 */
export function parseSharedOutfitFromLocation(): ParsedSharedOutfit | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const outfitId = stripUnsafeText(params.get('outfit'), 80);
  if (!outfitId || !/^[a-zA-Z0-9_-]+$/.test(outfitId)) return null;

  const title = stripUnsafeText(params.get('t'), 120);
  const priceRaw = Number(params.get('p'));
  const origRaw = Number(params.get('op'));
  const imgParam = sanitizeHttpImage(params.get('img') || undefined);
  const safeSize = stripUnsafeText(params.get('size'), 32) || undefined;
  const rawColor = params.get('color');
  const safeColor = rawColor ? sanitizeCssHexColor(rawColor, '') || undefined : undefined;
  const safeNote = stripUnsafeText(params.get('note'), 240) || undefined;

  let fallbackGarment: Garment | undefined;
  if (title && Number.isFinite(priceRaw) && priceRaw >= 1 && priceRaw <= 500000) {
    const size = safeSize || 'Free Size';
    const color = safeColor || '#800020';
    const boundedOrig =
      Number.isFinite(origRaw) && origRaw > priceRaw && origRaw <= 1000000
        ? Math.round(origRaw)
        : Math.round(priceRaw * 1.4);
    fallbackGarment = {
      id: outfitId,
      shopId: 'shared-shop',
      shopName: stripUnsafeText(params.get('sh'), 80) || 'Local Partner Boutique',
      shopArea: stripUnsafeText(params.get('ar'), 80) || 'Delhi NCR',
      title,
      category: 'Sarees',
      price: Math.round(priceRaw),
      originalPrice: boundedOrig,
      fabric: stripUnsafeText(params.get('fb'), 80) || 'Handcrafted Weave',
      colors: [color],
      sizes: [size],
      images: [
        imgParam ||
          'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80',
      ],
      description: 'Shared via Rivaat family recommendation link for ₹0 home trial.',
      rating: 4.9,
      inStock: true,
      trialAvailable: true,
      unitsSold: 0,
      totalSalesGenerated: 0,
      fabricDetails: {
        weave: 'Boutique Selected Weave',
        care: 'Dry Clean Recommended',
        feel: 'Ready for Home Trial',
      },
    };
  }

  return {
    outfitId,
    size: safeSize,
    color: safeColor,
    note: safeNote,
    fallbackGarment,
  };
}

/**
 * Keeps browser URL cleanly synced when opening/closing an outfit modal without full reload.
 */
export function syncUrlForGarmentModal(garment: Garment | null, size?: string, color?: string): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const nextUrl = garment
      ? buildOutfitShareUrl(garment, { size, color })
      : `${window.location.origin}${window.location.pathname}`;
    window.history.replaceState({}, '', nextUrl);
  } catch {
    // ignore in restricted environments
  }
}

function setMetaContent(selector: string, content: string): void {
  const el = document.querySelector<HTMLMetaElement>(selector);
  if (el) el.content = content;
}

/**
 * Updates document title and Open Graph tags for the currently viewed outfit.
 */
export function syncDocumentOutfitMeta(garment: Garment | null): void {
  if (typeof document === 'undefined') return;
  if (!garment) {
    document.title = DEFAULT_META.title;
    setMetaContent('meta[property="og:title"]', DEFAULT_META.title);
    setMetaContent('meta[property="og:description"]', DEFAULT_META.description);
    setMetaContent('meta[property="og:image"]', DEFAULT_META.image);
    return;
  }

  const ogTitle = `${garment.title} · ₹${garment.price.toLocaleString('en-IN')} | ${garment.shopName}`;
  const ogDesc = `₹0 Advance Home Trial from ${garment.shopName} (${garment.shopArea}). Fabric: ${garment.fabric}.`;
  const ogImg = sanitizeHttpImage(garment.images[0]) || DEFAULT_META.image;

  document.title = `${ogTitle} — Rivaat`;
  setMetaContent('meta[property="og:title"]', ogTitle);
  setMetaContent('meta[property="og:description"]', ogDesc);
  setMetaContent('meta[property="og:image"]', ogImg);
}

/**
 * Attempts to build a crisp shareable PNG card combining photo, title, shop & price,
 * falling back cleanly to fetching the raw image blob if canvas cross-origin is restricted.
 */
export async function buildShareImageFile(
  garment: Garment,
  selectedSize: string,
  imageIdx = 0
): Promise<File | null> {
  const rawCandidate = garment.images[imageIdx] || garment.images[0];
  const imageUrl = sanitizeImageUrl(rawCandidate, { allowBlob: true, allowRelative: true });
  if (!imageUrl) return null;

  const slug = garment.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'rivaat-outfit';

  // Try creating a branded Share Card PNG with photo + price/shop footer
  try {
    const resp = await fetch(imageUrl, { mode: 'cors' });
    if (resp.ok) {
      const srcBlob = await resp.blob();
      const bitmapUrl = URL.createObjectURL(srcBlob);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Image decode failed'));
          el.src = bitmapUrl;
        });

        const canvas = document.createElement('canvas');
        canvas.width = 720;
        canvas.height = 960;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Warm cream card base
          ctx.fillStyle = '#FCF9F4';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          // Cover-crop photo into top 740px
          const imgAreaH = 740;
          const scale = Math.max(canvas.width / img.width, imgAreaH / img.height);
          const drawW = img.width * scale;
          const drawH = img.height * scale;
          const offsetX = (canvas.width - drawW) / 2;
          const offsetY = (imgAreaH - drawH) / 2;

          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, canvas.width, imgAreaH);
          ctx.clip();
          ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
          ctx.restore();

          // Top brand badge
          ctx.fillStyle = 'rgba(27, 24, 22, 0.84)';
          ctx.fillRect(24, 24, 250, 42);
          ctx.fillStyle = '#F5E7C6';
          ctx.font = '600 18px sans-serif';
          ctx.fillText('RIVAAT · ₹0 Home Trial', 40, 51);

          // Details footer
          ctx.fillStyle = '#57534E';
          ctx.font = '600 20px sans-serif';
          ctx.fillText(`${garment.shopName} · ${garment.shopArea}`, 32, 792);

          ctx.fillStyle = '#1C1917';
          ctx.font = '700 30px serif';
          const shortTitle =
            garment.title.length > 38 ? `${garment.title.slice(0, 35)}...` : garment.title;
          ctx.fillText(shortTitle, 32, 838);

          ctx.fillStyle = '#15803D';
          ctx.font = '700 28px sans-serif';
          ctx.fillText(`₹${garment.price.toLocaleString('en-IN')}`, 32, 892);

          ctx.fillStyle = '#78716C';
          ctx.font = '500 20px sans-serif';
          ctx.fillText(
            `Size: ${selectedSize} · ${garment.fabric}`,
            180,
            890
          );

          const cardBlob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), 'image/png', 0.92)
          );
          if (cardBlob) {
            return new File([cardBlob], `${slug}-rivaat.png`, { type: 'image/png' });
          }
        }
      } finally {
        URL.revokeObjectURL(bitmapUrl);
      }

      // If canvas failed, still return original photo Blob as File
      const ext = srcBlob.type.includes('png') ? 'png' : 'jpg';
      return new File([srcBlob], `${slug}.${ext}`, { type: srcBlob.type || 'image/jpeg' });
    }
  } catch {
    // CORS/network blocked: fallback cleanly below
  }

  return null;
}

export async function triggerBrowserDownload(file: File | null, fallbackUrl: string, titleSlug: string): Promise<'card' | 'link'> {
  if (file) {
    const objUrl = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = objUrl;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(objUrl), 1500);
    return 'card';
  }

  const safeFallbackUrl = sanitizeImageUrl(fallbackUrl, { allowBlob: true, allowRelative: true });
  if (!safeFallbackUrl) return 'link';

  // Fallback direct anchor / open
  const a = document.createElement('a');
  a.href = safeFallbackUrl;
  a.download = `${titleSlug.replace(/[^a-z0-9-]/gi, '') || 'rivaat-outfit'}.jpg`;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return 'link';
}
