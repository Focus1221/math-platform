'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { playSound } from '@/lib/audio/sound';
import { showToast } from '@/lib/ui/feedbackStore';
import {
  LESSON_74_RUBRIC,
  createEmptyRubric,
  flattenDescriptors,
  getFoTier,
  getRubricMaxTotal,
  sanitizeStudentScores,
} from '@/lib/ksp/rubric';
import type { KspDescriptor, KspRubric, KspStage } from '@/types/db';

export interface FoClassroomOption {
  id: string;
  name: string;
  grade_number: number;
  join_code: string;
}

export interface FoCourseOption {
  id: string;
  title: string;
  grade_number: number;
  slug: string;
}

export interface FoTopicOption {
  id: string;
  course_id: string;
  order_index: number;
  quarter: number;
  title: string;
  hasRubric: boolean;
}

interface StudentItem {
  id: string;
  full_name: string;
}

interface StudentDraft {
  scores: Record<string, number>;
  isAbsent: boolean;
  groupNo: number | null;
  comment: string;
}

interface Props {
  classrooms: FoClassroomOption[];
  courses: FoCourseOption[];
  topics: FoTopicOption[];
  initialClassroomId?: string;
  initialTopicId?: string;
}

const STAGE_HEADER_STYLES = [
  'bg-teal-50 text-teal-900 border-teal-200',
  'bg-sky-50 text-sky-900 border-sky-200',
  'bg-amber-50 text-amber-900 border-amber-200',
  'bg-indigo-50 text-indigo-900 border-indigo-200',
  'bg-violet-50 text-violet-900 border-violet-200',
];

function emptyDraft(): StudentDraft {
  return { scores: {}, isAbsent: false, groupNo: null, comment: '' };
}

export default function FoGradingClient({
  classrooms,
  courses,
  topics,
  initialClassroomId,
  initialTopicId,
}: Props) {
  const matchedInitialTopic =
    topics.find((t) => t.id === initialTopicId) ||
    topics.find((t) => t.order_index === 27) ||
    topics[0] ||
    null;

  const [classroomId, setClassroomId] = useState<string>(
    classrooms.find((c) => c.id === initialClassroomId)?.id || classrooms[0]?.id || ''
  );
  const [courseId, setCourseId] = useState<string>(
    matchedInitialTopic?.course_id || courses[0]?.id || ''
  );
  const [topicId, setTopicId] = useState<string>(matchedInitialTopic?.id || '');

  const [mode, setMode] = useState<'grade' | 'builder'>('grade');
  const [loading, setLoading] = useState<boolean>(false);
  const [rubric, setRubric] = useState<KspRubric | null>(null);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [drafts, setDrafts] = useState<Record<string, StudentDraft>>({});
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  // Быстрая панель группового оценивания
  const [activeGroupNo, setActiveGroupNo] = useState<number>(1);

  // Редактор рубрики и ИИ-импорт
  const [editRubric, setEditRubric] = useState<KspRubric>(() => createEmptyRubric());
  const [savingRubric, setSavingRubric] = useState<boolean>(false);
  const [kspImportText, setKspImportText] = useState<string>('');
  const [parsingKsp, setParsingKsp] = useState<boolean>(false);

  const reqSeqRef = useRef(0);
  const dirtyIdsRef = useRef(new Set<string>());
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftsRef = useRef(drafts);
  const classroomIdRef = useRef(classroomId);
  const topicIdRef = useRef(topicId);

  useEffect(() => {
    draftsRef.current = drafts;
  }, [drafts]);

  useEffect(() => {
    classroomIdRef.current = classroomId;
    topicIdRef.current = topicId;
  }, [classroomId, topicId]);

  const courseTopics = useMemo(
    () => topics.filter((t) => t.course_id === courseId),
    [topics, courseId]
  );

  const activeTopic = useMemo(
    () => topics.find((t) => t.id === topicId) || null,
    [topics, topicId]
  );

  const activeClassroom = useMemo(
    () => classrooms.find((c) => c.id === classroomId) || null,
    [classrooms, classroomId]
  );

  const flushDirty = useCallback(async (keepalive = false) => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const ids = Array.from(dirtyIdsRef.current);
    const cid = classroomIdRef.current;
    const tid = topicIdRef.current;
    if (ids.length === 0 || !cid || !tid) return;

    dirtyIdsRef.current.clear();
    if (!keepalive) setSaveState('saving');

    const entries = ids.map((studentId) => {
      const d = draftsRef.current[studentId] || emptyDraft();
      return {
        studentId,
        scores: d.scores,
        isAbsent: d.isAbsent,
        groupNo: d.groupNo,
        comment: d.comment,
      };
    });

    try {
      const res = await fetch('/api/teacher/fo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        ...(keepalive ? { keepalive: true } : {}),
        body: JSON.stringify({ classroomId: cid, topicId: tid, entries }),
      });

      if (!res.ok) {
        ids.forEach((id) => dirtyIdsRef.current.add(id));
        if (!keepalive) setSaveState('error');
        return;
      }
      if (!keepalive) setSaveState('saved');
    } catch {
      ids.forEach((id) => dirtyIdsRef.current.add(id));
      if (!keepalive) setSaveState('error');
    }
  }, []);

  const scheduleSave = useCallback(
    (studentIds: string[]) => {
      studentIds.forEach((id) => dirtyIdsRef.current.add(id));
      setSaveState('saving');
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void flushDirty(false);
      }, 650);
    },
    [flushDirty]
  );

useEffect(() => {
    const onHide = () => {
      if (dirtyIdsRef.current.size > 0) void flushDirty(true);
    };
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (dirtyIdsRef.current.size > 0) void flushDirty(true);
    };
  }, [flushDirty]);

  // Загрузка данных ведомости при выборе класса или темы
  useEffect(() => {
    if (!classroomId || !topicId) return;
    const seq = ++reqSeqRef.current;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setSaveState('idle');
      dirtyIdsRef.current.clear();

      try {
        const res = await fetch(
          `/api/teacher/fo?classroomId=${encodeURIComponent(classroomId)}&topicId=${encodeURIComponent(topicId)}`,
          { cache: 'no-store' }
        );
        const data = await res.json();
        if (cancelled || seq !== reqSeqRef.current) return;

        if (!res.ok) {
          showToast(data.error || 'Не удалось загрузить ведомость', 'error');
          return;
        }

        const loadedRubric = (data.rubric as KspRubric | null) || null;
        const loadedStudents = (data.students as StudentItem[]) || [];
        const scoreRows = (data.scores || []) as Array<{
          student_id: string;
          scores: Record<string, number>;
          is_absent: boolean;
          group_no: number | null;
          comment: string;
        }>;

        const nextDrafts: Record<string, StudentDraft> = {};
        for (const st of loadedStudents) {
          nextDrafts[st.id] = emptyDraft();
        }
        for (const row of scoreRows) {
          nextDrafts[row.student_id] = {
            scores: row.scores && typeof row.scores === 'object' ? row.scores : {},
            isAbsent: Boolean(row.is_absent),
            groupNo: row.group_no ?? null,
            comment: row.comment || '',
          };
        }

        setRubric(loadedRubric);
        setEditRubric(loadedRubric || createEmptyRubric());
        setStudents(loadedStudents);
        setDrafts(nextDrafts);
      } catch {
        if (!cancelled) showToast('Сетевая ошибка загрузки ФО', 'error');
      } finally {
        if (!cancelled && seq === reqSeqRef.current) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [classroomId, topicId]);

  const allDescriptors = useMemo(() => flattenDescriptors(rubric), [rubric]);
  const maxTotal = useMemo(() => getRubricMaxTotal(rubric), [rubric]);
  const groupStages = useMemo(
    () => (rubric?.stages || []).filter((s) => s.isGroup),
    [rubric]
  );

  // Статистика класса в реальном времени
  const summary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let green = 0;
    let gold = 0;
    let drop = 0;
    let sum = 0;

    for (const st of students) {
      const d = drafts[st.id] || emptyDraft();
      if (d.isAbsent) {
        absent++;
        continue;
      }
      present++;
      const { total } = sanitizeStudentScores(rubric, d.scores, false);
      sum += total;
      const pct = maxTotal > 0 ? (total / maxTotal) * 100 : 0;
      if (pct >= 80) green++;
      else if (pct >= 50) gold++;
      else drop++;
    }

    const avg = present > 0 ? (sum / present).toFixed(1) : '0.0';
    return { present, absent, green, gold, drop, avg };
  }, [students, drafts, rubric, maxTotal]);

  function toggleCell(studentId: string, desc: KspDescriptor) {
    playSound('click');
    setDrafts((prev) => {
      const cur = prev[studentId] || emptyDraft();
      const curVal = Number(cur.scores[desc.id] || 0);
      const nextVal = curVal >= desc.max ? 0 : curVal + 1;
      const nextScores = { ...cur.scores };
      if (nextVal === 0) delete nextScores[desc.id];
      else nextScores[desc.id] = nextVal;

      return {
        ...prev,
        [studentId]: { ...cur, isAbsent: false, scores: nextScores },
      };
    });
    scheduleSave([studentId]);
  }

  function toggleAbsent(studentId: string) {
    playSound('click');
    setDrafts((prev) => {
      const cur = prev[studentId] || emptyDraft();
      const nextAbsent = !cur.isAbsent;
      return {
        ...prev,
        [studentId]: {
          ...cur,
          isAbsent: nextAbsent,
          scores: nextAbsent ? {} : cur.scores,
        },
      };
    });
    scheduleSave([studentId]);
  }

  function cycleStudentGroup(studentId: string, maxGroups: number) {
    playSound('click');
    setDrafts((prev) => {
      const cur = prev[studentId] || emptyDraft();
      const nextGroup = cur.groupNo === null ? 1 : cur.groupNo >= maxGroups ? null : cur.groupNo + 1;
      return {
        ...prev,
        [studentId]: { ...cur, groupNo: nextGroup },
      };
    });
    scheduleSave([studentId]);
  }

  function applyGroupDescriptor(groupNo: number, desc: KspDescriptor) {
    const members = students.filter((st) => {
      const d = drafts[st.id];
      return d && !d.isAbsent && d.groupNo === groupNo;
    });
    if (members.length === 0) {
      showToast(`Сначала назначьте ученикам Группу ${groupNo} в таблице ниже`, 'warning');
      return;
    }

    const allMax = members.every((st) => Number(drafts[st.id]?.scores[desc.id] || 0) >= desc.max);
    const nextVal = allMax ? 0 : desc.max;

    playSound(nextVal > 0 ? 'success' : 'click');
    setDrafts((prev) => {
      const next = { ...prev };
      for (const st of members) {
        const cur = next[st.id] || emptyDraft();
        const nextScores = { ...cur.scores };
        if (nextVal === 0) delete nextScores[desc.id];
        else nextScores[desc.id] = nextVal;
        next[st.id] = { ...cur, scores: nextScores };
      }
      return next;
    });
    scheduleSave(members.map((m) => m.id));
  }

  async function saveRubricToDb(nextRubric: KspRubric) {
    if (!topicId) return;
    setSavingRubric(true);
    try {
      const res = await fetch('/api/teacher/fo', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topicId, rubric: nextRubric }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Не удалось сохранить критерии КСП', 'error');
        return;
      }
      setRubric(data.rubric as KspRubric);
      setEditRubric(data.rubric as KspRubric);
      setMode('grade');
      playSound('success');
      showToast('Критерии КСП сохранены для этой темы', 'success');
    } catch {
      showToast('Сетевая ошибка сохранения критериев', 'error');
    } finally {
      setSavingRubric(false);
    }
  }

  async function handleParseKspWithAi() {
    if (kspImportText.trim().length < 30) {
      showToast('Вставьте текст КСП или выберите HTML/TXT файл КСП', 'warning');
      return;
    }
    setParsingKsp(true);
    try {
      const res = await fetch('/api/teacher/parse-ksp-rubric', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kspText: kspImportText }),
      });
      const data = await res.json();
      if (!res.ok || !data.rubric) {
        showToast(data.error || 'ИИ не смог распознать критерии КСП', 'error');
        return;
      }
      setEditRubric(data.rubric as KspRubric);
      setKspImportText('');
      playSound('celebrate');
      showToast('Критерии извлечены! Проверьте и нажмите «Сохранить критерии».', 'success');
    } catch {
      showToast('Сетевая ошибка при разборе КСП', 'error');
    } finally {
      setParsingKsp(false);
    }
  }

  async function handleUploadKspFile(file: File) {
    try {
      const text = await file.text();
      setKspImportText(text);
      showToast(`Файл «${file.name}» загружен — нажмите «Извлечь с ИИ»`, 'info');
    } catch {
      showToast('Не удалось прочитать файл', 'error');
    }
  }

  function copyColumnForKundelik() {
    const lines = students.map((st) => {
      const d = drafts[st.id] || emptyDraft();
      if (d.isAbsent) return `${st.full_name}\tН`;
      const { total } = sanitizeStudentScores(rubric, d.scores, false);
      return `${st.full_name}\t${total}`;
    });
    navigator.clipboard
      .writeText(lines.join('\n'))
      .then(() => showToast('Столбец баллов ФО скопирован в буфер!', 'success'))
      .catch(() => showToast('Не удалось скопировать в буфер', 'error'));
  }

  function exportFoCsv() {
    const esc = (v: string | number) => {
      let s = String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };

    const headers = [
      'Ученик',
      'Статус',
      'Группа',
      ...allDescriptors.map((d) => `${d.short} (макс ${d.max})`),
      `Итого ФО (из ${maxTotal})`,
    ];

    const rows = students.map((st) => {
      const d = drafts[st.id] || emptyDraft();
      const { scores, total } = sanitizeStudentScores(rubric, d.scores, d.isAbsent);
      return [
        st.full_name,
        d.isAbsent ? 'Н' : 'Присут.',
        d.groupNo ?? '',
        ...allDescriptors.map((desc) => (d.isAbsent ? '' : scores[desc.id] || 0)),
        d.isAbsent ? 'Н' : total,
      ]
        .map(esc)
        .join(';');
    });

    const csv = '\uFEFF' + [headers.map(esc).join(';'), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fo-${activeClassroom?.name || 'class'}-lesson-${activeTopic?.order_index || ''}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Хелперы конструктора рубрики
  function updateStage(sIdx: number, patch: Partial<KspStage>) {
    setEditRubric((prev) => {
      const nextStages = prev.stages.map((s, i) => (i === sIdx ? { ...s, ...patch } : s));
      const nextMax = nextStages.reduce(
        (sum, s) => sum + s.descriptors.reduce((ds, d) => ds + d.max, 0),
        0
      );
      return { maxTotal: nextMax, stages: nextStages };
    });
  }

  function updateDescriptor(sIdx: number, dIdx: number, patch: Partial<KspDescriptor>) {
    setEditRubric((prev) => {
      const nextStages = prev.stages.map((s, i) => {
        if (i !== sIdx) return s;
        return {
          ...s,
          descriptors: s.descriptors.map((d, j) => (j === dIdx ? { ...d, ...patch } : d)),
        };
      });
      const nextMax = nextStages.reduce(
        (sum, s) => sum + s.descriptors.reduce((ds, d) => ds + d.max, 0),
        0
      );
      return { maxTotal: nextMax, stages: nextStages };
    });
  }

  function addStage() {
    setEditRubric((prev) => {
      const ts = Date.now();
      const nextStages: KspStage[] = [
        ...prev.stages,
        {
          id: `s-${ts}`,
          title: `${prev.stages.length + 1}. Новый этап`,
          descriptors: [
            { id: `d-${ts}`, short: 'Критерий', label: 'Описание дескриптора', max: 1 },
          ],
        },
      ];
      return {
        maxTotal: nextStages.reduce((s, st) => s + st.descriptors.reduce((a, d) => a + d.max, 0), 0),
        stages: nextStages,
      };
    });
  }

  function addDescriptor(sIdx: number) {
    setEditRubric((prev) => {
      const ts = Date.now();
      const nextStages = prev.stages.map((s, i) =>
        i === sIdx
          ? {
              ...s,
              descriptors: [
                ...s.descriptors,
                {
                  id: `d-${ts}-${s.descriptors.length}`,
                  short: `Д${s.descriptors.length + 1}`,
                  label: 'Новый дескриптор',
                  max: 1,
                },
              ],
            }
          : s
      );
      return {
        maxTotal: nextStages.reduce((s, st) => s + st.descriptors.reduce((a, d) => a + d.max, 0), 0),
        stages: nextStages,
      };
    });
  }

  function removeDescriptor(sIdx: number, dIdx: number) {
    setEditRubric((prev) => {
      const nextStages = prev.stages
        .map((s, i) =>
          i === sIdx
            ? { ...s, descriptors: s.descriptors.filter((_, j) => j !== dIdx) }
            : s
        )
        .filter((s) => s.descriptors.length > 0);
      return {
        maxTotal: nextStages.reduce((s, st) => s + st.descriptors.reduce((a, d) => a + d.max, 0), 0),
        stages: nextStages,
      };
    });
  }

  const editMaxTotal = getRubricMaxTotal(editRubric);

  return (
    <div className="min-h-screen bg-[#F6F7FB]">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1600px] mx-auto px-4 py-2.5 sm:py-0 sm:min-h-16 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="text-sm sm:text-lg font-extrabold text-slate-900 leading-tight">
              🎯 Оценивание на уроке по КСП (ФО 1–10 б.)
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
              Ставьте баллы по дескрипторам прямо во время урока — суммы и группы считаются сами
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href="/teacher/journal"
              className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold whitespace-nowrap transition"
            >
              📊 Журнал
            </Link>
            <Link
              href="/today"
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 whitespace-nowrap transition"
            >
              ← Сегодня
            </Link>
          </div>
        </div>
      </header>
      <main className="max-w-[1600px] mx-auto px-4 py-5 space-y-4">
        {/* Панель выбора класса, курса, темы и режима */}
        <div className="bg-white rounded-3xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={classroomId}
              onChange={(e) => {
                void flushDirty(false);
                setClassroomId(e.target.value);
              }}
              className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl"
            >
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  Класс {c.name}
                </option>
              ))}
            </select>

            <select
              value={courseId}
              onChange={(e) => {
                void flushDirty(false);
                const nextCid = e.target.value;
                setCourseId(nextCid);
                const firstTopic = topics.find((t) => t.course_id === nextCid);
                if (firstTopic) setTopicId(firstTopic.id);
              }}
              className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>

            <select
              value={topicId}
              onChange={(e) => {
                void flushDirty(false);
                setTopicId(e.target.value);
              }}
              className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl max-w-[340px]"
            >
              {courseTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  №{t.order_index} ({t.quarter} ч.) — {t.title} {t.hasRubric ? '✓ КСП' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {saveState === 'saving' && (
              <span className="text-xs font-bold text-indigo-600">⏳ Сохраняем...</span>
            )}
            {saveState === 'saved' && (
              <span className="text-xs font-bold text-emerald-700">☁️ Сохранено</span>
            )}
            {saveState === 'error' && (
              <button
                type="button"
                onClick={() => void flushDirty(false)}
                className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 text-xs font-extrabold"
              >
                ⚠️ Ошибка — повторить
              </button>
            )}

            <div className="inline-flex p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setMode('grade')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  mode === 'grade' ? 'bg-indigo-600 text-white' : 'text-slate-600'
                }`}
              >
                ✅ Ведомость
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditRubric(rubric || createEmptyRubric());
                  setMode('builder');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  mode === 'builder' ? 'bg-indigo-600 text-white' : 'text-slate-600'
                }`}
              >
                ⚙️ Критерии КСП
              </button>
            </div>
          </div>
        </div>

        {/* РЕЖИМ 1: ВЕДОМОСТЬ ОЦЕНИВАНИЯ */}
        {mode === 'grade' && (
          <div className="space-y-4">
            {classrooms.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                Сначала создайте класс в разделе{' '}
                <Link href="/teacher/journal" className="text-indigo-600 font-bold underline">
                  Журнал → Классы и ученики
                </Link>
                .
              </div>
            ) : loading ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                Загружаем ведомость класса...
              </div>
            ) : !rubric ? (
              <div className="bg-white rounded-3xl border-2 border-dashed border-indigo-200 p-8 text-center space-y-4 animate-pop">
                <div className="text-4xl">📋</div>
                <div className="space-y-1">
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Для этой темы ещё не заданы дескрипторы КСП
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto">
                    Загрузите готовый шаблон для открытого урока № 74, извлеките критерии из любого КСП через ИИ или соберите вручную.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={savingRubric}
                    onClick={() => void saveRubricToDb(LESSON_74_RUBRIC)}
                    className="btn-tactile px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs sm:text-sm font-extrabold"
                  >
                    🌿 Подключить шаблон КСП № 74 (10 б.)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditRubric(createEmptyRubric());
                      setMode('builder');
                    }}
                    className="px-5 py-2.5 rounded-2xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs sm:text-sm font-extrabold"
                  >
                    ✨ Загрузить своё КСП / Настроить вручную
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Живая сводка урока + экспорт */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-bold">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-800 tabular-nums">
                        👥 Присут.: <strong>{summary.present}</strong> · Отсут.: <strong>{summary.absent}</strong>
                      </span>
                      <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-800 tabular-nums">
                        📊 Средний балл: <strong>{summary.avg} / {maxTotal}</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800">
                        🍃 {summary.green}
                      </span>
                      <span className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800">
                        💛 {summary.gold}
                      </span>
                      <span className="px-2.5 py-1 rounded-xl bg-sky-50 text-sky-800">
                        💧 {summary.drop}
                      </span>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 px-4 py-2.5 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={copyColumnForKundelik}
                      className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-extrabold transition"
                    >
                      📋 Копировать баллы
                    </button>
                    <button
                      type="button"
                      onClick={exportFoCsv}
                      className="btn-tactile px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs font-extrabold"
                    >
                      ⬇ Excel / CSV
                    </button>
                  </div>
                </div>

                {/* Панель быстрого группового оценивания (если в КСП есть групповой этап) */}
                {groupStages.length > 0 && (
                  <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-amber-950">
                        🌍 Быстрая оценка группы:
                      </span>
                      {(groupStages[0].groupNames || ['Группа 1', 'Группа 2', 'Группа 3']).map(
                        (gName, i) => {
                          const gNum = i + 1;
                          return (
                            <button
                              key={gNum}
                              type="button"
                              onClick={() => setActiveGroupNo(gNum)}
                              className={`px-3 py-1 rounded-xl text-xs font-extrabold border transition ${
                                activeGroupNo === gNum
                                  ? 'bg-amber-600 text-white border-amber-700'
                                  : 'bg-white text-amber-900 border-amber-200 hover:border-amber-400'
                              }`}
                            >
                              Гр. {gNum}: {gName}
                            </button>
                          );
                        }
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {groupStages.flatMap((st) => st.descriptors).map((desc) => (
                        <button
                          key={desc.id}
                          type="button"
                          onClick={() => applyGroupDescriptor(activeGroupNo, desc)}
                          title={`${desc.label} — поставить всей Группе ${activeGroupNo}`}
                          className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-emerald-600 hover:text-white border border-amber-300 text-xs font-extrabold text-amber-950 transition"
                        >
                          +{desc.max} {desc.short}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Главная матрица оценивания */}
                {students.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                    В выбранном классе пока нет учеников.
                  </div>
                ) : (
                  <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        {/* Строка этапов КСП */}
                        <tr className="border-b border-slate-200">
                          <th
                            rowSpan={2}
                            className="sticky left-0 z-20 bg-slate-50 px-2.5 sm:px-4 py-3 font-extrabold text-slate-800 min-w-[132px] sm:min-w-[200px] max-w-[152px] sm:max-w-none border-r border-slate-200"
                          >
                            Ученик ({students.length})
                          </th>
                          <th
                            rowSpan={2}
                            className="px-2 py-2 text-center font-bold text-slate-500 border-r border-slate-200 w-12"
                            title="Отметить отсутствие"
                          >
                            Н
                          </th>
                          {groupStages.length > 0 && (
                            <th
                              rowSpan={2}
                              className="px-2 py-2 text-center font-bold text-amber-800 border-r border-slate-200 w-14"
                              title="Номер группы ученика"
                            >
                              Гр.
                            </th>
                          )}
                          {rubric.stages.map((st, sIdx) => (
                            <th
                              key={st.id}
                              colSpan={st.descriptors.length}
                              className={`px-2 py-2 text-center font-extrabold border-r border-slate-200 ${
                                STAGE_HEADER_STYLES[sIdx % STAGE_HEADER_STYLES.length]
                              }`}
                            >
                              {st.title}
                            </th>
                          ))}
                          <th
                            rowSpan={2}
                            className="px-3 py-2 text-center font-extrabold text-slate-900 bg-slate-50 min-w-[92px]"
                          >
                            Итого ({maxTotal})
                          </th>
                        </tr>

                        {/* Строка дескрипторов */}
                        <tr className="bg-slate-50 border-b border-slate-200">
                          {rubric.stages.flatMap((st) =>
                            st.descriptors.map((desc, dIdx) => (
                              <th
                                key={desc.id}
                                title={`${desc.label} (макс. ${desc.max} б.)`}
                                className={`px-2 py-2 text-center font-bold text-slate-700 min-w-[66px] ${
                                  dIdx === st.descriptors.length - 1 ? 'border-r border-slate-200' : ''
                                }`}
                              >
                                <div>{desc.short}</div>
                                <div className="text-[10px] text-slate-400 font-semibold">
                                  /{desc.max}
                                </div>
                              </th>
                            ))
                          )}
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100">
                        {students.map((st, idx) => {
                          const d = drafts[st.id] || emptyDraft();
                          const { scores, total } = sanitizeStudentScores(
                            rubric,
                            d.scores,
                            d.isAbsent
                          );
                          const tier = getFoTier(total, maxTotal, d.isAbsent);
                          const maxGroups = groupStages[0]?.groupNames?.length || 3;

                          return (
                            <tr
                              key={st.id}
                              className={`transition ${
                                d.isAbsent ? 'bg-slate-50/70 opacity-60' : 'hover:bg-indigo-50/25'
                              }`}
                            >
                              <td className="sticky left-0 z-10 bg-white px-2.5 sm:px-4 py-2.5 max-w-[152px] sm:max-w-none border-r border-slate-200 font-bold text-slate-900">
                                <div className="truncate" title={st.full_name}>
                                  <span className="text-slate-400 mr-1 tabular-nums">
                                    {idx + 1}.
                                  </span>
                                  {st.full_name}
                                </div>
                              </td>

                              <td className="px-1.5 py-2 text-center border-r border-slate-200">
                                <button
                                  type="button"
                                  onClick={() => toggleAbsent(st.id)}
                                  className={`w-8 h-8 rounded-lg font-extrabold border transition ${
                                    d.isAbsent
                                      ? 'bg-rose-600 text-white border-rose-700'
                                      : 'bg-slate-50 text-slate-400 border-slate-200 hover:border-rose-300'
                                  }`}
                                >
                                  Н
                                </button>
                              </td>

                              {groupStages.length > 0 && (
                                <td className="px-1.5 py-2 text-center border-r border-slate-200">
                                  <button
                                    type="button"
                                    disabled={d.isAbsent}
                                    onClick={() => cycleStudentGroup(st.id, maxGroups)}
                                    className={`w-9 h-8 rounded-lg font-extrabold border transition disabled:opacity-30 ${
                                      d.groupNo
                                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                                        : 'bg-slate-50 text-slate-400 border-slate-200 hover:border-amber-300'
                                    }`}
                                  >
                                    {d.groupNo ? `Г${d.groupNo}` : '—'}
                                  </button>
                                </td>
                              )}

                              {rubric.stages.flatMap((stage) =>
                                stage.descriptors.map((desc, dIdx) => {
                                  const val = scores[desc.id] || 0;
                                  const isFull = val >= desc.max;
                                  const isPartial = val > 0 && val < desc.max;
                                  return (
                                    <td
                                      key={desc.id}
                                      className={`px-1.5 py-2 text-center ${
                                        dIdx === stage.descriptors.length - 1
                                          ? 'border-r border-slate-200'
                                          : ''
                                      }`}
                                    >
                                      <button
                                        type="button"
                                        disabled={d.isAbsent}
                                        title={desc.label}
                                        onClick={() => toggleCell(st.id, desc)}
                                        className={`w-10 h-9 rounded-xl font-mono text-sm font-black border-2 transition active:scale-95 disabled:opacity-30 ${
                                          isFull
                                            ? 'bg-emerald-600 border-emerald-700 text-white shadow-2xs'
                                            : isPartial
                                              ? 'bg-amber-100 border-amber-400 text-amber-900'
                                              : 'bg-slate-50 border-slate-200 text-slate-400 hover:border-indigo-400'
                                        }`}
                                      >
                                        {val}
                                      </button>
                                    </td>
                                  );
                                })
                              )}

                              <td className="px-2 py-2 text-center">
                                <span
                                  className={`inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-xl border font-extrabold tabular-nums ${tier.cls}`}
                                >
                                  <span>{tier.icon}</span>
                                  <span>{d.isAbsent ? 'Н' : `${total}/${maxTotal}`}</span>
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* РЕЖИМ 2: КОНСТРУКТОР КРИТЕРИЕВ И ИИ-ИМПОРТ ИЗ КСП */}
        {mode === 'builder' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 animate-pop">
            {/* Левая колонка: ИИ-импорт + шаблон № 74 */}
            <div className="space-y-4">
              <div className="bg-gradient-to-br from-violet-50 via-white to-indigo-50 rounded-3xl border-2 border-violet-200 p-5 space-y-3">
                <h2 className="text-sm font-extrabold text-violet-950">
                  ✨ Импорт критериев из любого КСП (ИИ)
                </h2>
                <p className="text-xs text-slate-600">
                  Загрузите HTML/TXT-файл вашего КСП или вставьте текст таблицы «Ход урока» — Gemini сам разложит дескрипторы по этапам.
                </p>

                <label className="block cursor-pointer px-3.5 py-2 rounded-xl bg-white hover:bg-violet-50 border border-violet-200 text-xs font-bold text-violet-800 text-center transition">
                  📄 Загрузить файл КСП (.html / .txt)
                  <input
                    type="file"
                    accept=".html,.htm,.txt,.md"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadKspFile(f);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>

                <textarea
                  rows={6}
                  value={kspImportText}
                  onChange={(e) => setKspImportText(e.target.value)}
                  placeholder="Или вставьте сюда текст КСП с дескрипторами..."
                  className="w-full p-3 text-xs bg-white border border-violet-200 rounded-2xl focus:outline-none focus:border-violet-500"
                />

                <button
                  type="button"
                  disabled={parsingKsp}
                  onClick={handleParseKspWithAi}
                  className="btn-tactile w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 border-violet-800 disabled:opacity-60 text-white text-xs font-extrabold"
                >
                  {parsingKsp ? '✨ Извлекаем дескрипторы...' : '✨ Извлечь дескрипторы с ИИ'}
                </button>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-2.5">
                <div className="text-xs font-extrabold text-slate-800">
                  Быстрый шаблон
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setEditRubric(LESSON_74_RUBRIC);
                    showToast('Загружен шаблон КСП № 74 (10 б.)', 'info');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-extrabold transition"
                >
                  🌿 Подставить КСП № 74 «Таза Қазақстан» (10 б.)
                </button>
              </div>
            </div>

            {/* Правая колонка: ручной редактор этапов и дескрипторов */}
            <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                    🛠️ Редактор дескрипторов КСП
                  </h2>
                  <p className="text-xs text-slate-500">
                    Сумма баллов:{' '}
                    <strong className={editMaxTotal === 10 ? 'text-emerald-600' : 'text-amber-600'}>
                      {editMaxTotal} б.
                    </strong>{' '}
                    (рекомендуется 10 б. по шкале ФО)
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={addStage}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                  >
                    + Этап
                  </button>
                  <button
                    type="button"
                    disabled={savingRubric}
                    onClick={() => void saveRubricToDb(editRubric)}
                    className="btn-tactile px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 disabled:opacity-60 text-white text-xs font-extrabold"
                  >
                    {savingRubric ? 'Сохраняем...' : '💾 Сохранить критерии'}
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {editRubric.stages.map((st, sIdx) => (
                  <div
                    key={st.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={st.title}
                        onChange={(e) => updateStage(sIdx, { title: e.target.value })}
                        className="flex-1 min-w-[200px] px-3 py-1.5 text-xs sm:text-sm font-extrabold bg-white border border-slate-200 rounded-xl"
                      />
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-amber-200 text-xs font-bold text-amber-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(st.isGroup)}
                          onChange={(e) =>
                            updateStage(sIdx, {
                              isGroup: e.target.checked,
                              groupNames: e.target.checked
                                ? st.groupNames || ['Группа 1', 'Группа 2', 'Группа 3']
                                : undefined,
                            })
                          }
                        />
                        Групповой этап
                      </label>
                      <button
                        type="button"
                        onClick={() => addDescriptor(sIdx)}
                        className="px-2.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold"
                      >
                        + Дескриптор
                      </button>
                    </div>

                    <div className="space-y-2">
                      {st.descriptors.map((desc, dIdx) => (
                        <div
                          key={desc.id}
                          className="grid grid-cols-12 gap-2 items-center"
                        >
                          <input
                            type="text"
                            value={desc.short}
                            onChange={(e) =>
                              updateDescriptor(sIdx, dIdx, { short: e.target.value })
                            }
                            placeholder="Кратко"
                            className="col-span-3 sm:col-span-2 px-2.5 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-lg"
                          />
                          <input
                            type="text"
                            value={desc.label}
                            onChange={(e) =>
                              updateDescriptor(sIdx, dIdx, { label: e.target.value })
                            }
                            placeholder="Полный текст дескриптора"
                            className="col-span-6 sm:col-span-8 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                          />
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={desc.max}
                            onChange={(e) =>
                              updateDescriptor(sIdx, dIdx, {
                                max: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                              })
                            }
                            className="col-span-2 sm:col-span-1 px-2 py-1.5 text-xs font-extrabold text-center bg-white border border-slate-200 rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() => removeDescriptor(sIdx, dIdx)}
                            className="col-span-1 text-center text-rose-500 hover:text-rose-700 font-bold text-xs"
                            title="Удалить дескриптор"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}