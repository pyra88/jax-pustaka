import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../firebase';
import { HERO_LIBRARY_IMAGE } from '../seedBooks';
import type {
  Book,
  BuildingAssetItem,
  HomeAppearancePayload,
  HomeAppearanceSettings,
  MediaAssetCategory,
  MediaAssetItem,
  SiteBrandingPayload,
  SiteBrandingSettings,
} from '../types';

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
];

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const MEDIA_CATEGORY_LABELS: Record<MediaAssetCategory, string> = {
  sampul_buku: 'Sampul Buku',
  foto_beranda: 'Foto & Banner Beranda',
  logo: 'Logo Website',
  header: 'Header / Banner Utama',
  aset_3d: 'Aset & Tekstur 3D',
  lainnya: 'Lainnya',
};

export function validateImageFile(file: File): string | null {
  const mime = (file.type || '').toLowerCase();
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const validExt = ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext);
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(mime) && !validExt) {
    return 'Format file tidak didukung. Gunakan PNG, JPG, JPEG, WebP, atau GIF.';
  }
  if (file.size <= 0) {
    return 'File gambar kosong.';
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return `Ukuran file terlalu besar (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maksimal 5 MB.`;
  }
  return null;
}

export function sanitizeFileName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80) || 'image.png';
}

export async function uploadImageToStorage(
  file: File,
  category: MediaAssetCategory,
  customPrefix?: string
): Promise<{ downloadUrl: string; storagePath: string; fileName: string; mimeType: string; fileSizeBytes: number }> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }
  const safeName = sanitizeFileName(file.name);
  const uniquePrefix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const folder = customPrefix ? `${category}/${customPrefix}` : category;
  const storagePath = `tatanglib/${folder}/${uniquePrefix}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  const mimeType = file.type || 'image/png';

  await uploadBytes(storageRef, file, {
    contentType: mimeType,
    cacheControl: 'public,max-age=31536000',
  });
  const downloadUrl = await getDownloadURL(storageRef);

  return {
    downloadUrl,
    storagePath,
    fileName: file.name,
    mimeType,
    fileSizeBytes: file.size,
  };
}

export async function deleteStoragePathIfExists(storagePath?: string): Promise<void> {
  if (!storagePath || !storagePath.startsWith('tatanglib/')) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Ignore already-deleted or missing objects cleanly
  }
}

export interface AssetUsageRef {
  area: string;
  label: string;
}

export function checkMediaAssetUsage(
  asset: Pick<MediaAssetItem, 'downloadUrl'>,
  ctx: {
    books: Book[];
    homeAppearance: HomeAppearanceSettings;
    siteBranding: SiteBrandingSettings;
    buildingAssets: BuildingAssetItem[];
  }
): AssetUsageRef[] {
  const url = asset.downloadUrl;
  if (!url) return [];
  const usages: AssetUsageRef[] = [];

  ctx.books.forEach((b) => {
    if (b.coverUrl === url) {
      usages.push({ area: 'Sampul Buku', label: b.title });
    }
  });

  if (ctx.homeAppearance.draft.heroImageUrl === url) {
    usages.push({ area: 'Beranda (Draft)', label: 'Gambar Hero Utama' });
  }
  if (ctx.homeAppearance.published.heroImageUrl === url) {
    usages.push({ area: 'Beranda (Live)', label: 'Gambar Hero Utama' });
  }
  ctx.homeAppearance.draft.slides.forEach((s) => {
    if (s.imageUrl === url) usages.push({ area: 'Carousel Beranda (Draft)', label: s.title || s.id });
  });
  ctx.homeAppearance.published.slides.forEach((s) => {
    if (s.imageUrl === url) usages.push({ area: 'Carousel Beranda (Live)', label: s.title || s.id });
  });

  if (ctx.siteBranding.draft.logoUrl === url) {
    usages.push({ area: 'Branding (Draft)', label: 'Logo Website' });
  }
  if (ctx.siteBranding.published.logoUrl === url) {
    usages.push({ area: 'Branding (Live)', label: 'Logo Website' });
  }
  if (ctx.siteBranding.draft.headerImageUrl === url) {
    usages.push({ area: 'Branding (Draft)', label: 'Gambar Header / Banner' });
  }
  if (ctx.siteBranding.published.headerImageUrl === url) {
    usages.push({ area: 'Branding (Live)', label: 'Gambar Header / Banner' });
  }

  ctx.buildingAssets.forEach((a) => {
    if (a.fileUrl === url) usages.push({ area: 'Aset 3D', label: a.name });
  });

  return usages;
}

export const DEFAULT_HOME_APPEARANCE_PAYLOAD: HomeAppearancePayload = {
  heroImageUrl: HERO_LIBRARY_IMAGE,
  heroCaption: 'Ruang Baca Tatang Lib · Akses Daring 24 Jam',
  heroEyebrow: 'Perpustakaan Digital & Ruang Baca Daring',
  showCarousel: false,
  slides: [],
};

export const DEFAULT_HOME_APPEARANCE: Omit<HomeAppearanceSettings, 'updatedAt' | 'publishedAt'> = {
  id: 'default',
  status: 'published',
  draft: DEFAULT_HOME_APPEARANCE_PAYLOAD,
  published: DEFAULT_HOME_APPEARANCE_PAYLOAD,
  updatedBy: 'system',
};

export const DEFAULT_SITE_BRANDING_PAYLOAD: SiteBrandingPayload = {
  logoUrl: '',
  logoAlt: 'Logo Tatang Lib',
  brandName: 'Tatang Lib',
  brandTagline: 'Perpustakaan Digital',
  headerImageUrl: '',
  headerImageAlt: 'Header Tatang Lib',
  headerOverlayText: '',
  placements: {
    sidebar: {
      enabled: true,
      showLogo: true,
      showHeaderImage: false,
      showBrandText: true,
      align: 'left',
      size: 'md',
      aspectRatio: 'square',
      objectFit: 'contain',
    },
    topbar: {
      enabled: true,
      showLogo: true,
      showHeaderImage: false,
      showBrandText: true,
      align: 'left',
      size: 'sm',
      aspectRatio: 'square',
      objectFit: 'contain',
    },
    login: {
      enabled: true,
      showLogo: true,
      showHeaderImage: false,
      showBrandText: true,
      align: 'left',
      size: 'lg',
      aspectRatio: 'square',
      objectFit: 'contain',
    },
    hero: {
      enabled: false,
      showLogo: false,
      showHeaderImage: false,
      showBrandText: false,
      align: 'left',
      size: 'md',
      aspectRatio: 'wide',
      objectFit: 'cover',
    },
    footer: {
      enabled: true,
      showLogo: false,
      showHeaderImage: false,
      showBrandText: true,
      align: 'left',
      size: 'sm',
      aspectRatio: 'square',
      objectFit: 'contain',
    },
  },
};

export const DEFAULT_SITE_BRANDING: Omit<SiteBrandingSettings, 'updatedAt' | 'publishedAt'> = {
  id: 'default',
  status: 'published',
  draft: DEFAULT_SITE_BRANDING_PAYLOAD,
  published: DEFAULT_SITE_BRANDING_PAYLOAD,
  updatedBy: 'system',
};
