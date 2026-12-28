import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, ImageOff, Images, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useLiveRubik } from '../../application/hooks';
import { useLanguage } from '../../application/LanguageContext';
import { Button, Card, Modal } from '../components/ui';
import { LiveRubikSubmission } from '../../domain/entities';

const PAGE_SIZE = 24;
const EXTENSIONS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

function getFileName(item: LiveRubikSubmission) {
  const name = item.youtubeName.replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '') || 'image';
  return `${name}_${item.createdAt.slice(0, 19).replace(/[:T]/g, '-')}_${item.id.slice(0, 4)}.${EXTENSIONS[item.mimeType] || 'jpg'}`;
}

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Images need the admin token, so they are fetched as blobs once scrolled into view. */
const SubmissionImage: React.FC<{
  id: string;
  alt: string;
  className: string;
  loadImage: (id: string) => Promise<Blob>;
}> = ({ id, alt, className, loadImage }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    const observer = new IntersectionObserver(
      entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        loadImage(id)
          .then(blob => {
            if (cancelled) return;
            objectUrl = URL.createObjectURL(blob);
            setUrl(objectUrl);
          })
          .catch(() => !cancelled && setFailed(true));
      },
      { rootMargin: '200px' }
    );
    if (ref.current) observer.observe(ref.current);
    return () => {
      cancelled = true;
      observer.disconnect();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, loadImage]);

  return (
    <div ref={ref} className="w-full h-full min-h-[120px] flex items-center justify-center text-[#A0A4B8]">
      {url ? (
        <img src={url} alt={alt} className={className} />
      ) : failed ? (
        <ImageOff className="w-7 h-7" />
      ) : (
        <div className="w-6 h-6 border-2 border-[#5D5FEF] border-t-transparent rounded-full animate-spin" />
      )}
    </div>
  );
};

export const LiveRubikPage: React.FC = () => {
  const { items, usedBytes, maxBytes, loading, error, refetch, loadImage, deleteSubmission } = useLiveRubik();
  const { t, language } = useLanguage();

  const [searchTerm, setSearchTerm] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState<LiveRubikSubmission | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkProgress, setBulkProgress] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return term ? items.filter(item => item.youtubeName.toLowerCase().includes(term)) : items;
  }, [items, searchTerm]);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const handleDownload = async (item: LiveRubikSubmission) => {
    setBusyId(item.id);
    setActionError(null);
    try {
      saveBlob(await loadImage(item.id), getFileName(item));
    } catch {
      setActionError(t('liveRubikDownloadError'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadAll = async () => {
    setActionError(null);
    let failures = 0;
    for (const [index, item] of filtered.entries()) {
      setBulkProgress(index + 1);
      try {
        saveBlob(await loadImage(item.id), getFileName(item));
        // Browsers drop downloads that are triggered back to back.
        await new Promise(resolve => setTimeout(resolve, 300));
      } catch {
        failures++;
      }
    }
    setBulkProgress(null);
    if (failures) setActionError(`${t('liveRubikDownloadError')} (${failures})`);
  };

  const handleDelete = async (item: LiveRubikSubmission) => {
    if (!window.confirm(`${t('liveRubikDeleteConfirm')} (${item.youtubeName})`)) return;
    setBusyId(item.id);
    setActionError(null);
    try {
      await deleteSubmission(item.id);
      setSelected(null);
    } catch {
      setActionError(t('liveRubikDeleteError'));
    } finally {
      setBusyId(null);
    }
  };

  const renderActions = (item: LiveRubikSubmission) => (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        className="flex-1"
        disabled={busyId === item.id}
        onClick={() => handleDownload(item)}
        icon={<Download className="w-4 h-4" />}
      >
        {t('liveRubikDownload')}
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="text-[#FA5A7D] hover:text-[#FA5A7D]"
        disabled={busyId === item.id}
        onClick={() => handleDelete(item)}
        aria-label={t('delete')}
        title={t('delete')}
        icon={<Trash2 className="w-4 h-4" />}
      />
    </div>
  );

  const message = actionError || (error ? `${t('liveRubikLoadError')} (${error})` : null);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#151D48] tracking-tight">{t('liveRubikTitle')}</h1>
            <span className="bg-[#5D5FEF]/10 text-[#5D5FEF] font-semibold text-xs px-2.5 py-0.5 rounded-full">
              {items.length} {t('liveRubikImages')}
            </span>
          </div>
          <p className="text-xs text-[#737791] mt-1">
            {t('liveRubikSub')}
            {maxBytes > 0 && ` · ${t('liveRubikStorage')}: ${formatSize(usedBytes)} / ${formatSize(maxBytes)}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            icon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
          >
            {t('refresh')}
          </Button>
          <Button
            size="sm"
            disabled={filtered.length === 0 || bulkProgress !== null}
            onClick={handleDownloadAll}
            icon={<Download className="w-4 h-4" />}
          >
            {bulkProgress !== null
              ? `${bulkProgress}/${filtered.length}`
              : `${t('liveRubikDownloadAll')} (${filtered.length})`}
          </Button>
        </div>
      </div>

      {message && (
        <div role="alert" className="bg-[#FFE2E5] text-[#B4233F] text-xs font-semibold rounded-2xl px-4 py-3">
          {message}
        </div>
      )}

      <Card>
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#737791] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label={t('liveRubikSearch')}
            placeholder={t('liveRubikSearch')}
            value={searchTerm}
            onChange={e => {
              setSearchTerm(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            className="w-full bg-[#F9FAFB] border border-[#EFF1F6] rounded-2xl pl-10 pr-4 py-2 text-xs text-[#151D48] placeholder:text-[#A0A4B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5D5FEF]/30 focus:border-[#5D5FEF] transition-all"
          />
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <div className="py-16 text-center text-xs text-[#737791]">
            <Images className="w-8 h-8 mx-auto mb-3 text-[#A0A4B8]" />
            {loading ? t('loading') : searchTerm ? t('liveRubikNoResults') : error ? '—' : t('liveRubikEmpty')}
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {filtered.slice(0, visibleCount).map(item => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-[#F8F9FA] shadow-[0px_4px_20px_rgba(238,238,238,0.5)] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setSelected(item)}
                aria-label={`${t('liveRubikView')}: ${item.youtubeName}`}
                className="block w-full h-48 bg-[#F9FAFB]"
              >
                <SubmissionImage id={item.id} alt="" className="w-full h-48 object-cover" loadImage={loadImage} />
              </button>
              <div className="p-4 space-y-3">
                <div>
                  <div className="text-sm font-bold text-[#151D48] truncate" title={item.youtubeName}>
                    {item.youtubeName}
                  </div>
                  <div className="text-[11px] text-[#737791] mt-0.5">
                    {formatDate(item.createdAt)} · {formatSize(item.size)}
                  </div>
                </div>
                {renderActions(item)}
              </div>
            </div>
          ))}
        </div>
      )}

      {filtered.length > visibleCount && (
        <div className="text-center">
          <Button variant="outline" size="sm" onClick={() => setVisibleCount(count => count + PAGE_SIZE)}>
            {t('liveRubikMore')} ({filtered.length - visibleCount})
          </Button>
        </div>
      )}

      <Modal isOpen={selected !== null} onClose={() => setSelected(null)} title={selected?.youtubeName || ''}>
        {selected && (
          <div className="space-y-4">
            <SubmissionImage
              key={selected.id}
              id={selected.id}
              alt={selected.youtubeName}
              className="max-w-full max-h-[60vh] rounded-xl"
              loadImage={loadImage}
            />
            {renderActions(selected)}
          </div>
        )}
      </Modal>
    </div>
  );
};
