'use client';

import { useMemo, useRef, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { createClient } from '@/lib/supabase/client';
import { playSound } from '@/lib/audio/sound';
import { showToast } from '@/lib/ui/feedbackStore';
import LessonSlidesPlayer from './LessonSlidesPlayer';
import MaterialPreviewModal, { isSafeHttpUrl } from './MaterialPreviewModal';
import LiveLessonScenes, { detectScenePack } from './scenes/LiveLessonScenes';
import type { Material, Profile, Topic } from '@/types/db';

const SlideStudioPanel = dynamic(() => import('./SlideStudioPanel'), {
  loading: () => (
    <div className="rounded-3xl bg-violet-50/50 border border-violet-200 p-5 text-center text-xs font-bold text-violet-700">
      Загружаем студию слайдов...
    </div>
  ),
});

interface Props {
  topic: Topic;
  materials: Material[];
  canEdit: boolean;
  boardMode?: boolean;
  profile?: Profile | null;
  onTopicUpdated: (updated: Topic) => void;
  onMaterialsChanged: (next: Material[]) => void;
  onSlidesCompleted?: () => void;
  onGoToPractice?: () => void;
}

const KIND_META: Record<string, { label: string; icon: string; cls: string }> = {
  presentation: {
    label: 'Презентация',
    icon: '📊',
    cls: 'bg-orange-50 text-orange-700 border-orange-200',
  },
  pdf: {
    label: 'PDF / Документ',
    icon: '📄',
    cls: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  video: {
    label: 'Видеоурок',
    icon: '🎬',
    cls: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  link: {
    label: 'Ссылка',
    icon: '🔗',
    cls: 'bg-sky-50 text-sky-700 border-sky-200',
  },
};

const MAX_MATERIAL_BYTES = 15 * 1024 * 1024; // 15 МБ
const ALLOWED_MATERIAL_EXTS = new Set([
  'pdf',
  'ppt',
  'pptx',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'png',
  'jpg',
  'jpeg',
  'webp',
]);
const BLOCKED_MIMES = new Set([
  'image/svg+xml',
  'text/html',
  'application/xhtml+xml',
  'text/javascript',
  'application/javascript',
  'text/xml',
  'application/xml',
]);

function validateMaterialFile(f: File): string | null {
  if (f.size > MAX_MATERIAL_BYTES) {
    return 'Файл слишком большой (максимум 15 МБ).';
  }
  const ext = (f.name.split('.').pop() || '').toLowerCase();
  if (!ext || !ALLOWED_MATERIAL_EXTS.has(ext)) {
    return 'Разрешены только PDF, PPTX, DOCX, XLSX и изображения PNG/JPG/WEBP.';
  }
  if (f.type && BLOCKED_MIMES.has(f.type.toLowerCase())) {
    return 'Этот тип файла запрещён из соображений безопасности.';
  }
  return null;
}

function buildMaterialStoragePath(topicId: string, fileName: string): string {
  const rawExt = (fileName.split('.').pop() || '').toLowerCase();
  const safeExt = ALLOWED_MATERIAL_EXTS.has(rawExt) ? rawExt : 'pdf';
  return `${topicId}/${Date.now()}.${safeExt}`;
}

function subscribeNoop(): () => void {
  return () => {};
}

function readHasLiveParam(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(new URLSearchParams(window.location.search).get('live'));
}

export default function TheoryTab({
  topic,
  materials,
  canEdit,
  boardMode = false,
  profile = null,
  onTopicUpdated,
  onMaterialsChanged,
  onSlidesCompleted,
  onGoToPractice,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hasLiveScenes = Boolean(detectScenePack(topic));
  const customSlidesCount = Array.isArray(topic.slides) ? topic.slides.length : 0;
  const hasCustomSlides = customSlidesCount > 0;
  const hasLiveParam = useSyncExternalStore(
    subscribeNoop,
    readHasLiveParam,
    () => false
  );

  const [prevTopicId, setPrevTopicId] = useState(topic.id);
  const [prevTheoryMd, setPrevTheoryMd] = useState(topic.theory_md);
  const [prevSlidesCount, setPrevSlidesCount] = useState(customSlidesCount);
  const [showTextNotes, setShowTextNotes] = useState<boolean>(hasCustomSlides);
  const [userToggledView, setUserToggledView] = useState(false);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(topic.theory_md || '');
  const [savingTheory, setSavingTheory] = useState(false);

  const [kind, setKind] = useState<'presentation' | 'pdf' | 'video' | 'link'>(
    'presentation'
  );
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [desc, setDesc] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [previewItem, setPreviewItem] = useState<{
    title: string;
    url: string;
  } | null>(null);

  if (
    prevTopicId !== topic.id ||
    prevTheoryMd !== topic.theory_md ||
    prevSlidesCount !== customSlidesCount
  ) {
    setPrevTopicId(topic.id);
    setPrevTheoryMd(topic.theory_md);
    setPrevSlidesCount(customSlidesCount);
    setDraft(topic.theory_md || '');
    setEditing(false);
    setShowTextNotes(hasCustomSlides);
    setUserToggledView(false);
  }

  const visibleMaterials = materials.filter((m) => m.kind !== 'iframe_game');

  async function saveTheory() {
    setSavingTheory(true);
    const { data, error } = await supabase
      .from('topics')
      .update({ theory_md: draft })
      .eq('id', topic.id)
      .select()
      .single();

    if (!error && data) {
      onTopicUpdated(data as Topic);
      setEditing(false);
      showToast('Конспект сохранён', 'success');
    } else if (error) {
      showToast('Ошибка сохранения конспекта: ' + error.message, 'error');
    }
    setSavingTheory(false);
  }

  async function handleAddMaterial(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    const trimmedUrl = url.trim();
    if (!file && !trimmedUrl) {
      showToast('Прикрепите файл или укажите ссылку на материал', 'warning');
      return;
    }
    if (!file && trimmedUrl && !isSafeHttpUrl(trimmedUrl)) {
      showToast(
        'Укажите корректную ссылку, начинающуюся с https:// или http://',
        'warning'
      );
      return;
    }

    if (file) {
      const validationErr = validateMaterialFile(file);
      if (validationErr) {
        showToast(validationErr, 'error');
        return;
      }
    }

    setUploading(true);

    let storagePath: string | null = null;
    let fileName: string | null = null;
    let finalUrl: string | null = trimmedUrl || null;

    if (file) {
      const safePath = buildMaterialStoragePath(topic.id, file.name);
      const { error: upErr } = await supabase.storage
        .from('lesson-materials')
        .upload(safePath, file, {
          contentType: file.type || undefined,
        });

      if (upErr) {
        showToast('Ошибка загрузки файла: ' + upErr.message, 'error');
        setUploading(false);
        return;
      }

      storagePath = safePath;
      fileName = file.name;
      const { data: pub } = supabase.storage
        .from('lesson-materials')
        .getPublicUrl(safePath);
      finalUrl = pub.publicUrl;
    }

    const { data, error } = await supabase
      .from('materials')
      .insert({
        topic_id: topic.id,
        kind,
        title: title.trim(),
        description: desc.trim(),
        url: finalUrl,
        storage_path: storagePath,
        file_name: fileName,
      })
      .select()
      .single();

    if (!error && data) {
      onMaterialsChanged([...materials, data as Material]);
      setTitle('');
      setUrl('');
      setDesc('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      showToast('Материал прикреплён к уроку', 'success');
    } else if (error) {
      if (storagePath) {
        await supabase.storage.from('lesson-materials').remove([storagePath]);
      }
      showToast('Ошибка добавления материала: ' + error.message, 'error');
    }
    setUploading(false);
  }

  async function handleDeleteMaterial(m: Material) {
    const { error } = await supabase.from('materials').delete().eq('id', m.id);
    if (error) {
      showToast('Не удалось удалить материал: ' + error.message, 'error');
      return;
    }
    if (m.storage_path) {
      await supabase.storage.from('lesson-materials').remove([m.storage_path]);
    }
    onMaterialsChanged(materials.filter((item) => item.id !== m.id));
    showToast('Материал удалён', 'info');
  }

  const hideEmptyMaterials = !canEdit && visibleMaterials.length === 0;
  const activeShowSlides = userToggledView
    ? showTextNotes
    : showTextNotes || hasLiveParam;
  const showingLiveScene =
    hasLiveScenes && !canEdit && !boardMode && !activeShowSlides;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Основная колонка: Живой разбор или слайды/конспект */}
      <div
        className={`${
          hideEmptyMaterials ? 'lg:col-span-3' : 'lg:col-span-2'
        } space-y-3`}
      >
        {hasLiveScenes && !canEdit && !boardMode && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-1 rounded-2xl bg-white border border-slate-200 shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setUserToggledView(true);
                  setShowTextNotes(false);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition ${
                  !activeShowSlides
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                ✨ Живой разбор
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setUserToggledView(true);
                  setShowTextNotes(true);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition ${
                  activeShowSlides
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {hasCustomSlides
                  ? `🎬 Слайды урока (${customSlidesCount})`
                  : '📄 Конспект и слайды'}
              </button>
            </div>
          </div>
        )}

        {showingLiveScene ? (
          <LiveLessonScenes
            key={topic.id}
            topic={topic}
            onCompleted={onSlidesCompleted}
            onGoToPractice={onGoToPractice}
          />
        ) : (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                {hasLiveScenes && !canEdit && !boardMode
                  ? hasCustomSlides
                    ? `🎬 Слайды урока (${customSlidesCount})`
                    : '📄 Конспект и слайды'
                  : '📘 Урок и слайды'}
              </h3>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(topic.theory_md || '');
                    setEditing((v) => !v);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition"
                >
                  {editing ? 'Отмена' : '✏️ Текст конспекта'}
                </button>
              )}
            </div>

            {canEdit && editing ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  Поддерживается Markdown и формулы LaTeX, например{' '}
                  <code>{'$\\frac{3}{4} + \\sqrt{x}$'}</code>.
                </p>
                <textarea
                  rows={14}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  className="w-full p-3.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-2xl focus:outline-none focus:border-indigo-500"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingTheory}
                    onClick={saveTheory}
                    className="btn-tactile px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold transition"
                  >
                    {savingTheory ? 'Сохранение...' : '💾 Сохранить конспект'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <LessonSlidesPlayer
                  topic={topic}
                  boardMode={boardMode}
                  isTeacherView={canEdit}
                  profile={profile}
                  onSlidesCompleted={onSlidesCompleted}
                  onGoToPractice={onGoToPractice}
                />
                {canEdit && (
                  <SlideStudioPanel
                    topic={topic}
                    onTopicUpdated={onTopicUpdated}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Правая колонка: Файлы, презентации и видео */}
      {!hideEmptyMaterials && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900">
              📎 Материалы к уроку
            </h3>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
              {visibleMaterials.length}
            </span>
          </div>

          {visibleMaterials.length === 0 ? (
            <div className="text-center py-6 px-3 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-500">
              Файлы и презентации к этой теме пока не добавлены.
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleMaterials.map((m) => {
                const meta = KIND_META[m.kind] || KIND_META.link;
                const safeUrl =
                  m.url && isSafeHttpUrl(m.url) ? m.url.trim() : null;

                return (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${meta.cls}`}
                      >
                        {meta.icon} {meta.label}
                      </span>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMaterial(m)}
                          className="text-xs font-bold text-slate-400 hover:text-rose-600"
                          title="Удалить материал"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {m.title}
                    </div>
                    {m.description && (
                      <p className="text-xs text-slate-500">{m.description}</p>
                    )}
                    {safeUrl && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewItem({ title: m.title, url: safeUrl })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
                        >
                          👁️ Смотреть здесь
                        </button>
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold transition"
                          title="Открыть в новой вкладке"
                        >
                          {m.file_name ? '⬇ Скачать' : '↗'}
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {canEdit && (
            <form
              onSubmit={handleAddMaterial}
              className="pt-4 border-t border-slate-100 space-y-2.5"
            >
              <div className="text-xs font-extrabold text-indigo-700 uppercase">
                + Загрузить материал
              </div>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as typeof kind)}
                className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl"
              >
                <option value="presentation">📊 Презентация (PPTX / PDF / Canva)</option>
                <option value="pdf">📄 Документ / PDF / DOCX</option>
                <option value="video">🎬 Видеоурок (YouTube / ссылка)</option>
                <option value="link">🔗 Полезная ссылка</option>
              </select>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Название материала"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
              />
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="Ссылка (или загрузи файл ниже)"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp"
                onChange={(e) => {
                  const chosen = e.target.files?.[0] || null;
                  if (chosen) {
                    const err = validateMaterialFile(chosen);
                    if (err) {
                      showToast(err, 'error');
                      e.target.value = '';
                      setFile(null);
                      return;
                    }
                  }
                  setFile(chosen);
                }}
                className="w-full text-[11px] text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold"
              />
              <textarea
                rows={2}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Краткое описание..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
              />
              <button
                type="submit"
                disabled={uploading}
                className="btn-tactile w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 disabled:opacity-60 text-white text-xs font-extrabold transition"
              >
                {uploading ? 'Загрузка в облако...' : 'Прикрепить к уроку'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Встроенный просмотрщик презентаций / PDF / видео */}
      {previewItem && (
        <MaterialPreviewModal
          title={previewItem.title}
          url={previewItem.url}
          onClose={() => setPreviewItem(null)}
        />
      )}
    </div>
  );
}