import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, ImageOff, Images, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useLiveRubik } from '../../application/hooks';
import { navigate } from '../../application/router';
import { useLanguage } from '../../application/LanguageContext';
import { Button, Card, Modal, Tabs } from '../components/ui';
import { RubikColors, RubikFace } from '../../domain/entities';

const PAGE_SIZE = 24;
const EXTENSIONS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** The colour each face is held under in its photo, matching the guide on /live-rubik. */
const FACE_TOP: Record<RubikFace, RubikFace> = {
  white: 'blue', green: 'white', red: 'white', blue: 'white', orange: 'white', yellow: 'green',
};

const STICKER_COLORS: Record<RubikFace, string> = {
  white: '#ffffff', green: '#1fa34a', red: '#d62839', blue: '#1f5fd6', orange: '#ff7a1a', yellow: '#ffd500',
};

/** Where each face sits when the cube is unfolded with green in front and white on top (row / column). */
const NET_POSITION: Record<RubikFace, string> = {
  white: '1 / 2', orange: '2 / 1', green: '2 / 2', red: '2 / 3', blue: '2 / 4', yellow: '3 / 2',
};

type Kind = 'items' | 'solves';
type EntryImage = { id: string; mimeType: string; face?: RubikFace };

/** One card: a single picture, six face photos, or a cube coloured in by hand (`cube`, no images). */
interface Entry {
  id: string;
  youtubeName: string;
  createdAt: string;
  images: EntryImage[];
  size?: number;
  cube?: RubikColors;
}

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

function getBaseName(entry: Entry) {
  const name = entry.youtubeName.replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '') || 'image';
  const time = entry.createdAt.slice(0, 19).replace(/[:T]/g, '-');
  return `${name}_${time}_${entry.id.slice(0, 4)}`;
}

/** The files behind one card. */
function getFiles(entry: Entry, loadImage: (id: string) => Promise<Blob>) {
  const { cube, images, youtubeName, createdAt } = entry;
  if (cube) {
    const json = JSON.stringify({ youtubeName, createdAt, faces: cube }, null, 2);
    return [{ name: `${getBaseName(entry)}.json`, load: async () => new Blob([json], { type: 'application/json' }) }];
  }
  return images.map((image, index) => ({
    name: `${getBaseName(entry)}${image.face ? `_${index + 1}-${image.face}` : ''}.${EXTENSIONS[image.mimeType] || 'jpg'}`,
    load: () => loadImage(image.id),
  }));
}

const countFiles = (entry: Entry) => (entry.cube ? 1 : entry.images.length);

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
  compact?: boolean;
  loadImage: (id: string) => Promise<Blob>;
}> = ({ id, alt, className, compact = false, loadImage }) => {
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
    <div ref={ref} className={`w-full h-full ${compact ? '' : 'min-h-[120px]'} flex items-center justify-center text-[#A0A4B8]`}>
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

/** The whole cube unfolded, so neighbouring faces line up. */
const CubeNet: React.FC<{ cube: RubikColors; label: string; className: string }> = ({ cube, label, className }) => (
  <div role="img" aria-label={label} className={`grid grid-cols-4 grid-rows-3 gap-1 aspect-[4/3] ${className}`}>
    {(Object.keys(NET_POSITION) as RubikFace[]).map(face => (
      <div
        key={face}
        style={{ gridArea: NET_POSITION[face] }}
        className="grid grid-cols-3 grid-rows-3 gap-[2px] p-[2px] rounded bg-[#151D48]"
      >
        {cube[face].map((color, index) => (
          <span key={index} className="rounded-[2px]" style={{ background: STICKER_COLORS[color] }} />
        ))}
      </div>
    ))}
  </div>
);

export const LiveRubikPage: React.FC<{ kind: Kind }> = ({ kind }) => {
  const { items, solves, cubes, usedBytes, maxBytes, loading, error, refetch, loadImage, deleteEntry } = useLiveRubik();
  const { t, language } = useLanguage();

  const [searchTerm, setSearchTerm] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState<Entry | null>(null);
  const [shownImageId, setShownImageId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkProgress, setBulkProgress] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Both tabs share this component, so reset per-tab state when the address changes.
  useEffect(() => {
    setSelected(null);
    setVisibleCount(PAGE_SIZE);
    setActionError(null);
  }, [kind]);

  const entries = useMemo<Entry[]>(
    () =>
      kind === 'solves'
        ? [
            ...solves.map(({ faces, ...solve }) => ({ ...solve, images: faces })),
            ...cubes.map(({ faces, ...cube }) => ({ ...cube, images: [], cube: faces })),
          ].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : items.map(({ mimeType, ...item }) => ({ ...item, images: [{ id: item.id, mimeType }] })),
    [kind, items, solves, cubes]
  );

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return term ? entries.filter(entry => entry.youtubeName.toLowerCase().includes(term)) : entries;
  }, [entries, searchTerm]);

  const faceLabel = (face?: RubikFace) =>
    face ? `${t(`rubikFace_${face}`)} (${t(`rubikFace_${FACE_TOP[face]}`).toLowerCase()} ${t('liveRubikOnTop')})` : '';

  const openEntry = (entry: Entry) => {
    setSelected(entry);
    setShownImageId(entry.images[0]?.id ?? null);
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  /** Saves every file of the given entries, reporting any that failed. */
  const download = async (targets: Entry[], onProgress?: (done: number) => void) => {
    setActionError(null);
    const files = targets.flatMap(entry => getFiles(entry, loadImage));
    let failures = 0;
    for (const [index, file] of files.entries()) {
      onProgress?.(index + 1);
      try {
        saveBlob(await file.load(), file.name);
        // Browsers drop downloads that are triggered back to back.
        if (index < files.length - 1) await new Promise(resolve => setTimeout(resolve, 300));
      } catch {
        failures++;
      }
    }
    if (failures) setActionError(`${t('liveRubikDownloadError')} (${failures})`);
  };

  const handleDownload = async (entry: Entry) => {
    setBusyId(entry.id);
    await download([entry]);
    setBusyId(null);
  };

  const handleDownloadAll = async () => {
    setBulkProgress(0);
    await download(filtered, setBulkProgress);
    setBulkProgress(null);
  };

  const handleDelete = async (entry: Entry) => {
    const question = t(
      entry.cube ? 'liveRubikDeleteCubeConfirm' : kind === 'solves' ? 'liveRubikDeleteSolveConfirm' : 'liveRubikDeleteConfirm'
    );
    if (!window.confirm(`${question} (${entry.youtubeName})`)) return;
    setBusyId(entry.id);
    setActionError(null);
    try {
      await deleteEntry(entry.cube ? 'cubes' : kind, entry.id);
      setSelected(null);
    } catch {
      setActionError(t('liveRubikDeleteError'));
    } finally {
      setBusyId(null);
    }
  };

  const renderActions = (item: Entry) => (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        className="flex-1"
        disabled={busyId === item.id}
        onClick={() => handleDownload(item)}
        icon={<Download className="w-4 h-4" />}
      >
        {t(item.cube ? 'liveRubikDownloadCube' : kind === 'solves' ? 'liveRubikDownloadFaces' : 'liveRubikDownload')}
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

  const fileCount = filtered.reduce((sum, entry) => sum + countFiles(entry), 0);
  const shownImage = selected?.images.find(image => image.id === shownImageId);
  const message = actionError || (error ? `${t('liveRubikLoadError')} (${error})` : null);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#151D48] tracking-tight">{t('liveRubikTitle')}</h1>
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
              ? `${bulkProgress}/${fileCount}`
              : `${t('liveRubikDownloadAll')} (${fileCount})`}
          </Button>
        </div>
      </div>

      {message && (
        <div role="alert" className="bg-[#FFE2E5] text-[#B4233F] text-xs font-semibold rounded-2xl px-4 py-3">
          {message}
        </div>
      )}

      <div className="flex">
        <Tabs
          tabs={[
            { id: 'items', label: t('liveRubikTabPictures'), badge: items.length },
            { id: 'solves', label: t('liveRubikTabSolves'), badge: solves.length + cubes.length },
          ]}
          activeTab={kind}
          onChange={id => navigate(id === 'solves' ? '/live-rubik/solves' : '/live-rubik')}
        />
      </div>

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
            {loading ? t('loading') : searchTerm ? t('liveRubikNoResults') : error ? '—' : t(kind === 'solves' ? 'liveRubikEmptySolves' : 'liveRubikEmpty')}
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
                onClick={() => openEntry(item)}
                aria-label={`${t('liveRubikView')}: ${item.youtubeName}`}
                className="block w-full h-48 bg-[#F9FAFB]"
              >
                {item.cube ? (
                  <CubeNet cube={item.cube} label="" className="h-full p-3 mx-auto" />
                ) : item.images.length > 1 ? (
                  <div className="grid grid-cols-3 grid-rows-2 gap-0.5 w-full h-full">
                    {item.images.map(image => (
                      <div key={image.id} className="h-[95px] overflow-hidden">
                        <SubmissionImage id={image.id} alt="" compact className="w-full h-full object-cover" loadImage={loadImage} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <SubmissionImage id={item.images[0].id} alt="" className="w-full h-48 object-cover" loadImage={loadImage} />
                )}
              </button>
              <div className="p-4 space-y-3">
                <div>
                  <div className="text-sm font-bold text-[#151D48] truncate" title={item.youtubeName}>
                    {item.youtubeName}
                  </div>
                  <div className="text-[11px] text-[#737791] mt-0.5">
                    {formatDate(item.createdAt)} · {item.size === undefined ? t('liveRubikPainted') : formatSize(item.size)}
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
        {selected?.cube && (
          <div className="space-y-4">
            <CubeNet cube={selected.cube} label={selected.youtubeName} className="w-full" />
            <p className="text-center text-xs text-[#737791]">{t('liveRubikNetHint')}</p>
            {renderActions(selected)}
          </div>
        )}
        {selected && shownImage && (
          <div className="space-y-4">
            <SubmissionImage
              key={shownImage.id}
              id={shownImage.id}
              alt={faceLabel(shownImage.face) || selected.youtubeName}
              className="max-w-full max-h-[55vh] rounded-xl"
              loadImage={loadImage}
            />
            {selected.images.length > 1 && (
              <>
                <p className="text-center text-sm font-bold text-[#151D48]">{faceLabel(shownImage.face)}</p>
                <div className="grid grid-cols-6 gap-2">
                  {selected.images.map(image => (
                    <button
                      key={image.id}
                      type="button"
                      onClick={() => setShownImageId(image.id)}
                      aria-label={faceLabel(image.face)}
                      aria-pressed={image.id === shownImage.id}
                      className={`aspect-square rounded-lg overflow-hidden border-2 ${
                        image.id === shownImage.id ? 'border-[#5D5FEF]' : 'border-transparent'
                      }`}
                    >
                      <SubmissionImage id={image.id} alt="" compact className="w-full h-full object-cover" loadImage={loadImage} />
                    </button>
                  ))}
                </div>
              </>
            )}
            {renderActions(selected)}
          </div>
        )}
      </Modal>
    </div>
  );
};
