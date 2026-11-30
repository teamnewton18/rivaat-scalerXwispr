import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Garment } from '../types';
import {
  buildOutfitShareUrl,
  buildShareImageFile,
  buildWhatsAppReplyText,
  buildWhatsAppShareText,
  buildWhatsAppUrl,
  syncDocumentOutfitMeta,
  syncUrlForGarmentModal,
  triggerBrowserDownload,
} from '../utils/outfitShare';
import { sanitizeCssHexColor, sanitizeImageUrl } from '../utils/security';
import { useLanguage } from '../i18n/LanguageContext';
import {
  X,
  Sparkles,
  ShoppingBag,
  CheckCircle2,
  Share2,
  Store,
  MapPin,
  ShieldCheck,
  Check,
  Truck,
  Link2,
  Download,
  Image as ImageIcon,
  MessageCircle,
  Send,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface GarmentDetailsModalProps {
  garment: Garment;
  onClose: () => void;
  onAddToTrial: (garment: Garment, size: string, color: string) => void;
  isInTrial: boolean;
  initialSize?: string;
  initialColor?: string;
  sharedFamilyNote?: string;
  isSharedView?: boolean;
  voiceOpenShareNonce?: number;
}

export const GarmentDetailsModal: React.FC<GarmentDetailsModalProps> = ({
  garment,
  onClose,
  onAddToTrial,
  isInTrial,
  initialSize,
  initialColor,
  sharedFamilyNote,
  isSharedView = false,
  voiceOpenShareNonce = 0,
}) => {
  const [selectedImageIdx, setSelectedImageIdx] = useState<number>(0);
  const [selectedColor, setSelectedColor] = useState<string>(
    initialColor && garment.colors.includes(initialColor)
      ? initialColor
      : garment.colors[0] || '#B45309'
  );
  const [selectedSize, setSelectedSize] = useState<string>(
    initialSize && garment.sizes.includes(initialSize)
      ? initialSize
      : garment.sizes[0] || 'M'
  );

  // WhatsApp / Family Share Controls
  const { appLang, t } = useLanguage();
  const [isShareOpen, setIsShareOpen] = useState<boolean>(false);
  const [noteEdited, setNoteEdited] = useState<boolean>(false);
  const [familyNote, setFamilyNote] = useState<string>(() => t('defaultWhatsAppNote'));
  const [familyPhone, setFamilyPhone] = useState<string>('');
  const [includePhotoLinks, setIncludePhotoLinks] = useState<boolean>(true);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [isPreparingPhoto, setIsPreparingPhoto] = useState<boolean>(false);
  const sharePanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!noteEdited) {
      setFamilyNote(t('defaultWhatsAppNote'));
    }
  }, [appLang, noteEdited]);

  useEffect(() => {
    if (initialSize && garment.sizes.includes(initialSize)) {
      setSelectedSize(initialSize);
    }
  }, [initialSize, garment]);

  useEffect(() => {
    if (initialColor) {
      setSelectedColor(initialColor);
    }
  }, [initialColor, garment]);

  // Sync browser URL & OG metadata cleanly while inspecting / switching size or color
  useEffect(() => {
    syncUrlForGarmentModal(garment, selectedSize, selectedColor);
    syncDocumentOutfitMeta(garment);
  }, [garment, selectedSize, selectedColor]);

  // Open WhatsApp share tray when triggered via Voice Command
  useEffect(() => {
    if (!voiceOpenShareNonce) return;
    setIsShareOpen(true);
    window.requestAnimationFrame(() => {
      sharePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }, [voiceOpenShareNonce]);

  // Sizing guide based on size
  const sizeMeasurements = {
    length: garment.category === 'Sarees' ? '5.5 Meters' : selectedSize === 'XL' ? '46 inches' : '44 inches',
    chest: selectedSize === 'S' ? '36 in' : selectedSize === 'M' ? '38 in' : selectedSize === 'L' ? '40 in' : '42 in',
    shoulder: selectedSize === 'S' ? '15.5 in' : selectedSize === 'M' ? '16.5 in' : '17.5 in',
    flare: garment.category === 'Sarees' ? 'Pleated Drape' : '64 inches',
  };

  const shareUrl = buildOutfitShareUrl(garment, {
    size: selectedSize,
    color: selectedColor,
    note: familyNote,
    includeFallbackMeta: !garment.id.startsWith('g-'),
  });

  const whatsAppMessage = buildWhatsAppShareText({
    garment,
    selectedSize,
    shareUrl,
    familyNote,
    includeAllPhotoLinks: includePhotoLinks,
    selectedImageIdx,
  });

  const showTransientFeedback = (msg: string) => {
    setShareFeedback(msg);
    window.setTimeout(() => {
      setShareFeedback((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const handleToggleSharePanel = () => {
    const nextOpen = !isShareOpen;
    setIsShareOpen(nextOpen);
    if (nextOpen) {
      window.requestAnimationFrame(() => {
        sharePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  };

  const handleOpenWhatsApp = () => {
    const waUrl = buildWhatsAppUrl(whatsAppMessage, familyPhone);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(whatsAppMessage).catch(() => {});
    }
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    showTransientFeedback('Opened WhatsApp with outfit link, size, price & photo URLs (message also copied).');
  };

  const handleCopyShareLink = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2500);
    showTransientFeedback('Direct outfit link copied to clipboard!');
  };

  const handleDownloadSharePhoto = async () => {
    setIsPreparingPhoto(true);
    try {
      const file = await buildShareImageFile(garment, selectedSize, selectedImageIdx);
      const rawUrl = garment.images[selectedImageIdx] || garment.images[0] || '';
      const mode = await triggerBrowserDownload(file, rawUrl, garment.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
      showTransientFeedback(
        mode === 'card'
          ? 'Outfit photo card saved! Drop it right into your WhatsApp chat.'
          : 'Opened photo directly — save and attach in WhatsApp.'
      );
    } finally {
      setIsPreparingPhoto(false);
    }
  };

  const handleNativePhotoAndLinkShare = async () => {
    setIsPreparingPhoto(true);
    try {
      const file = await buildShareImageFile(garment, selectedSize, selectedImageIdx);
      const shareDataWithFile: ShareData = file
        ? {
            title: `${garment.title} · ₹${garment.price.toLocaleString('en-IN')}`,
            text: whatsAppMessage,
            url: shareUrl,
            files: [file],
          }
        : {
            title: `${garment.title} · ₹${garment.price.toLocaleString('en-IN')}`,
            text: whatsAppMessage,
            url: shareUrl,
          };

      if (navigator.share) {
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share(shareDataWithFile);
          showTransientFeedback('Shared photo & outfit link via device share sheet!');
          return;
        }
        await navigator.share({
          title: shareDataWithFile.title,
          text: whatsAppMessage,
          url: shareUrl,
        });
        showTransientFeedback('Shared outfit details & link!');
        return;
      }

      // Desktop / unsupported Web Share fallback: copy message + download photo card
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(whatsAppMessage).catch(() => {});
      }
      const rawUrl = garment.images[selectedImageIdx] || garment.images[0] || '';
      await triggerBrowserDownload(file, rawUrl, garment.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
      showTransientFeedback('Photo saved & WhatsApp message+link copied — paste into WhatsApp Web!');
    } catch {
      // User dismissed share sheet cleanly
    } finally {
      setIsPreparingPhoto(false);
    }
  };

  const handleFamilyReplyWhatsApp = (approved: boolean) => {
    const replyMsg = buildWhatsAppReplyText(garment, shareUrl, approved);
    window.open(buildWhatsAppUrl(replyMsg), '_blank', 'noopener,noreferrer');
  };

  const modalContent = (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/75 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-4xl bg-[#FCF9F4] dark:bg-[#25211E] rounded-t-3xl sm:rounded-3xl shadow-xl overflow-y-auto md:overflow-hidden flex flex-col md:flex-row max-h-[92vh] border border-stone-200 dark:border-stone-800 transition-colors">
        
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-30 p-2.5 rounded-full bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition active:scale-95 shadow-sm"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* ======================================================== */}
        {/* LEFT SIDE: HIGH-RES PHOTO GALLERY (50% WIDTH)            */}
        {/* ======================================================== */}
        <div className="w-full md:w-1/2 bg-stone-100 dark:bg-[#1B1816] relative flex flex-col justify-between p-5 sm:p-6 flex-shrink-0">
          
          {/* Main Photo View */}
          <div className="relative w-full h-[300px] sm:h-[400px] rounded-2xl overflow-hidden shadow-inner bg-stone-200 dark:bg-stone-900 group">
            <img
              src={sanitizeImageUrl(garment.images[selectedImageIdx] || garment.images[0], { allowBlob: true, allowRelative: true }) || ''}
              alt={garment.title}
              className="w-full h-full object-cover transition duration-500 group-hover:scale-105"
            />
            
            {/* Fabric Tag Overlay */}
            <div className="absolute bottom-3 left-3 bg-black/70 backdrop-blur-md text-white px-3 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-md">
              <Sparkles className="w-3.5 h-3.5 text-amber-400 fill-amber-300" />
              <span>{garment.fabric}</span>
            </div>

            {/* In-Stock Badge */}
            <div className="absolute top-3 left-3 bg-emerald-600 text-white px-2.5 py-1 rounded-xl text-[11px] font-bold shadow-md flex items-center gap-1">
              <Check className="w-3 h-3" />
              <span>Ready in Store Rack</span>
            </div>
          </div>

          {/* Thumbnail Strip (if multiple photos available) */}
          <div className="flex gap-2.5 pt-4 overflow-x-auto">
            {garment.images.map((img, idx) => (
              <button
                type="button"
                key={idx}
                onClick={() => setSelectedImageIdx(idx)}
                className={`w-16 h-16 rounded-xl overflow-hidden border-2 transition flex-shrink-0 ${
                  selectedImageIdx === idx
                    ? 'border-orange-600 ring-2 ring-orange-200 scale-105'
                    : 'border-white dark:border-stone-700 opacity-70 hover:opacity-100'
                }`}
              >
                <img src={img} alt={`Thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>

          {/* Delivery SLA Note */}
          <div className="mt-4 p-3 bg-white/90 dark:bg-stone-900/90 rounded-2xl border border-stone-200/80 dark:border-stone-800 flex items-center gap-2.5 text-xs text-stone-700 dark:text-stone-300 shadow-sm">
            <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-400 flex items-center justify-center flex-shrink-0">
              <Truck className="w-4 h-4 fill-amber-200" />
            </div>
            <span>
              Direct pickup from <strong>{garment.shopName}</strong> rack • <strong>Same-Day Delivery</strong> within ~8-10 km radius (2 Days for &gt;10 km transit).
            </span>
          </div>

        </div>

        {/* ======================================================== */}
        {/* RIGHT SIDE: GARMENT SPECIFICATIONS & HOME TRIAL ACTION   */}
        {/* ======================================================== */}
        <div className="w-full md:w-1/2 p-5 sm:p-7 flex flex-col justify-between md:overflow-y-auto bg-[#FCF9F4] dark:bg-[#25211E] text-stone-900 dark:text-stone-100">
          <div>
            
            {/* Shared Family Review Banner (shown when opened via shared ?outfit= link) */}
            {isSharedView && (
              <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                    <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Shared with you for Family Opinion
                  </span>
                </div>
                {sharedFamilyNote && (
                  <p className="text-xs text-stone-700 dark:text-stone-300 italic">
                    “{sharedFamilyNote}”
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => handleFamilyReplyWhatsApp(true)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold transition flex items-center gap-1"
                  >
                    <Check className="w-3 h-3" /> Reply “Looks Great” on WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFamilyReplyWhatsApp(false)}
                    className="px-2.5 py-1 rounded-lg border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-[11px] font-medium transition"
                  >
                    Suggest Another Option
                  </button>
                </div>
              </div>
            )}

            {/* Shop badge with local neighborhood pride */}
            <div className="flex items-center justify-between mb-2 pr-10 gap-2">
              <div className="flex items-center gap-1.5 bg-amber-50 dark:bg-amber-950/60 px-3 py-1 rounded-full border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-300 text-xs font-bold">
                <Store className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 fill-amber-200" />
                <span>{garment.shopName}</span>
              </div>
              <span className="text-xs text-stone-500 dark:text-stone-400 font-semibold flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-rose-500 fill-rose-100" />
                <span>{garment.shopArea}</span>
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-bold font-serif text-stone-900 dark:text-stone-100 leading-snug">
              {garment.title}
            </h2>

            {/* Price Section */}
            <div className="mt-3 flex items-baseline gap-3 tabular-nums">
              <span className="text-2xl font-semibold text-stone-900 dark:text-stone-100">
                ₹{garment.price.toLocaleString('en-IN')}
              </span>
              <span className="text-sm line-through text-stone-400">
                ₹{garment.originalPrice.toLocaleString('en-IN')}
              </span>
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {Math.round(((garment.originalPrice - garment.price) / garment.originalPrice) * 100)}% off
              </span>
            </div>

            {/* Zero Advance Home Trial Highlight */}
            <div className="mt-4 p-4 rounded-xl bg-stone-100/80 dark:bg-stone-900/70 border border-stone-200/80 dark:border-stone-800 space-y-1">
              <div className="flex items-center gap-2 text-stone-900 dark:text-stone-100 font-medium text-xs">
                <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>₹0 Advance · Try with Family at Home</span>
              </div>
              <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                Add to your bag now without paying anything online. Same-day doorstep fitting within 10 km — pay only for what you keep.
              </p>
            </div>

            {/* Color Swatches */}
            <div className="mt-5">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-2">
                Available Color Options
              </label>
              <div className="flex gap-2.5 items-center">
                {garment.colors.map((c, i) => (
                  <button
                    type="button"
                    key={i}
                    onClick={() => setSelectedColor(c)}
                    className={`w-8 h-8 rounded-full border-2 transition-all ${
                      selectedColor === c
                        ? 'scale-110 border-orange-600 ring-4 ring-orange-200 dark:ring-amber-900/60'
                        : 'border-white dark:border-stone-700 shadow-md hover:scale-105'
                    }`}
                    style={{ backgroundColor: sanitizeCssHexColor(c) }}
                    title={`Color ${c}`}
                  />
                ))}
              </div>
            </div>

            {/* Size Selector with Measurements */}
            <div className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                  Select Size for Doorstep Trial
                </label>
                <span className="text-[11px] text-stone-500 dark:text-stone-400 font-medium">
                  Length: <strong>{sizeMeasurements.length}</strong> • Chest: <strong>{sizeMeasurements.chest}</strong>
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {garment.sizes.map((sz) => (
                  <button
                    type="button"
                    key={sz}
                    onClick={() => setSelectedSize(sz)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                      selectedSize === sz
                        ? 'border-orange-600 bg-orange-600 text-white shadow-sm'
                        : 'border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-400 dark:hover:border-stone-600 bg-stone-50 dark:bg-stone-900'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            {/* Fabric Details & Craft Specifications */}
            <div className="mt-5 border-t border-stone-200 dark:border-stone-800 pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-2">
                Fabric &amp; Handloom Specifications
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-stone-50 dark:bg-stone-900 p-2.5 rounded-xl border border-stone-100 dark:border-stone-800">
                  <span className="text-stone-400 dark:text-stone-500 block text-[10px]">Pure Material</span>
                  <span className="font-bold text-stone-800 dark:text-stone-200">{garment.fabric}</span>
                </div>
                <div className="bg-stone-50 dark:bg-stone-900 p-2.5 rounded-xl border border-stone-100 dark:border-stone-800">
                  <span className="text-stone-400 dark:text-stone-500 block text-[10px]">Traditional Weave</span>
                  <span className="font-bold text-stone-800 dark:text-stone-200">{garment.fabricDetails.weave}</span>
                </div>
                <div className="bg-stone-50 dark:bg-stone-900 p-2.5 rounded-xl border border-stone-100 dark:border-stone-800">
                  <span className="text-stone-400 dark:text-stone-500 block text-[10px]">Hand Touch / Feel</span>
                  <span className="font-bold text-stone-800 dark:text-stone-200">{garment.fabricDetails.feel}</span>
                </div>
                <div className="bg-stone-50 dark:bg-stone-900 p-2.5 rounded-xl border border-stone-100 dark:border-stone-800">
                  <span className="text-stone-400 dark:text-stone-500 block text-[10px]">Washing Care</span>
                  <span className="font-bold text-stone-800 dark:text-stone-200">{garment.fabricDetails.care}</span>
                </div>
              </div>
            </div>

            {/* Interactive WhatsApp Family Share Studio */}
            <div className="mt-4 pt-2 space-y-2.5" ref={sharePanelRef}>
              <button
                type="button"
                onClick={handleToggleSharePanel}
                aria-expanded={isShareOpen}
                className="w-full py-2.5 px-3.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold text-xs flex items-center justify-between gap-2 transition"
              >
                <span className="flex items-center gap-2">
                  <Share2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Ask Parents / Family on WhatsApp</span>
                </span>
                {isShareOpen ? (
                  <ChevronUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                )}
              </button>

              {isShareOpen && (
                <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-900/90 border border-stone-200 dark:border-stone-800 space-y-3 text-xs animate-fade-in">
                  {/* Live Card Preview Header */}
                  <div className="flex items-center gap-3">
                    <img
                      src={garment.images[selectedImageIdx] || garment.images[0]}
                      alt={garment.title}
                      className="w-12 h-14 rounded-lg object-cover border border-stone-200 dark:border-stone-700 flex-shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {garment.title}
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                        {garment.shopName} · Size {selectedSize} · ₹{garment.price.toLocaleString('en-IN')}
                      </p>
                      <p className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                        Direct link + {garment.images.length} outfit photo{garment.images.length > 1 ? 's' : ''} ready
                      </p>
                    </div>
                  </div>

                  {/* Family Note & Optional Phone */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-medium text-stone-500 dark:text-stone-400 mb-1">
                        Message for Family
                      </label>
                      <input
                        type="text"
                        value={familyNote}
                        onChange={(e) => {
                          setNoteEdited(true);
                          setFamilyNote(e.target.value);
                        }}
                        placeholder={t('defaultWhatsAppNote')}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-medium text-stone-500 dark:text-stone-400 mb-1">
                        Parent / Family WhatsApp No. (Optional)
                      </label>
                      <input
                        type="tel"
                        value={familyPhone}
                        onChange={(e) => setFamilyPhone(e.target.value)}
                        placeholder="+91 98XXXXXXXX"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-600"
                      />
                    </div>
                  </div>

                  {/* Direct Outfit Link Strip */}
                  <div className="flex items-center gap-1.5 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-2.5 py-1.5">
                    <Link2 className="w-3.5 h-3.5 text-stone-400 flex-shrink-0" />
                    <input
                      type="text"
                      readOnly
                      aria-label="Direct Outfit Share Link"
                      value={shareUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="flex-1 bg-transparent text-[11px] text-stone-600 dark:text-stone-300 focus:outline-none truncate"
                    />
                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      className="px-2 py-0.5 rounded bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 text-[10px] font-semibold flex-shrink-0 hover:opacity-90 transition"
                    >
                      {copiedLink ? 'Copied ✓' : 'Copy Link'}
                    </button>
                  </div>

                  {/* Include Photo Links Checkbox */}
                  <label className="flex items-center gap-2 text-[11px] text-stone-600 dark:text-stone-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includePhotoLinks}
                      onChange={(e) => setIncludePhotoLinks(e.target.checked)}
                      className="w-3.5 h-3.5 accent-emerald-600 rounded"
                    />
                    <span>
                      Include direct outfit photo link{garment.images.length > 1 ? `s (${garment.images.length} pics)` : ''} in WhatsApp message
                    </span>
                  </label>

                  {/* Action Buttons: Primary WhatsApp CTA + Photo/Link Utilities */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={handleOpenWhatsApp}
                      className="w-full py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition shadow-sm"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send to Family on WhatsApp</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleNativePhotoAndLinkShare}
                        disabled={isPreparingPhoto}
                        className="py-2 px-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-60"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Share Pic + Link</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadSharePhoto}
                        disabled={isPreparingPhoto}
                        className="py-2 px-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-60"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Save Pic Card</span>
                      </button>
                    </div>
                  </div>

                  {shareFeedback && (
                    <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      ✓ {shareFeedback}
                    </p>
                  )}
                </div>
              )}
            </div>

          </div>

          {/* Action CTA: Add to Bag at ₹0 Advance */}
          <div className="mt-6 pt-4 border-t border-stone-200 dark:border-stone-800">
            <button
              type="button"
              onClick={() => {
                onAddToTrial(garment, selectedSize, selectedColor);
              }}
              disabled={isInTrial}
              className={`w-full py-3.5 px-4 rounded-xl font-medium text-sm flex items-center justify-center gap-2 transition ${
                isInTrial
                  ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-600/30 cursor-default'
                  : 'bg-stone-900 dark:bg-stone-100 hover:bg-stone-800 dark:hover:bg-stone-200 text-stone-50 dark:text-stone-900'
              }`}
            >
              {isInTrial ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Added to Bag (₹0)</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" />
                  <span>Add to Bag • ₹0 Advance</span>
                </>
              )}
            </button>
            <p className="mt-2 text-center text-[11px] text-stone-500 dark:text-stone-400">
              No online payment required. Pay only if you keep it after trying at home.
            </p>
          </div>

        </div>

      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
