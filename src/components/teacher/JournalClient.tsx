'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  confirmDialog,
  promptDialog,
  showToast,
} from '@/lib/ui/feedbackStore';
import {
  buildParentWhatsAppReport,
  calculateQuarterGrade,
  getGradeBadgeStyle,
  type FoQuarterEntry,
  type QuarterCalcResult,
} from '@/lib/ksp/quarterGrade';
import { resolveGeneratorIdForTopic } from '@/lib/math/generators';

export interface ClassroomRow {
  id: string;
  name: string;
  join_code: string;
  grade_number: number;
}

export interface StudentRow {
  id: string;
  full_name: string;
  email: string;
  classroom_id: string | null;
  login_username?: string | null;
  pin_code?: string | null;
}

export interface JournalCourse {
  id: string;
  title: string;
  grade_number: number;
}

export interface JournalTopic {
  id: string;
  course_id: string;
  order_index: number;
  quarter: number;
  title: string;
  is_assessment: boolean;
  sim_type?: string;
  maxPoints: number;
  foMaxPoints?: number;
}

export interface ProgressEntry {
  student_id: string;
  topic_id: string;
  completed: boolean;
  sim_correct_count: number;
}

export interface TopicScoreEntry {
  student_id: string;
  topic_id: string;
  score: number;
  status: string;
}

interface TopicHeatStats {
  topic: JournalTopic;
  submittedCount: number;
  completedCount: number;
  avgPct: number | null;
  lowStudents: { id: string; name: string; score: number }[];
  level: 'none' | 'good' | 'warn' | 'gap';
}

interface Props {
  initialClassrooms: ClassroomRow[];
  initialStudents: StudentRow[];
  courses: JournalCourse[];
  activeCourseId: string;
  activeQuarter: number;
  topics: JournalTopic[];
  progressList: ProgressEntry[];
  topicScores: TopicScoreEntry[];
  foScores?: FoQuarterEntry[];
}

function getScoreBadgeClasses(
  score: number,
  maxPoints: number,
  heatmapOn: boolean
): string {
  if (!heatmapOn || maxPoints <= 0) {
    return 'bg-indigo-100 text-indigo-800';
  }
  const pct = (score / maxPoints) * 100;
  if (pct >= 80) return 'bg-emerald-100 text-emerald-800 border border-emerald-300';
  if (pct >= 50) return 'bg-amber-100 text-amber-800 border border-amber-300';
  return 'bg-rose-100 text-rose-800 border border-rose-300';
}

export default function JournalClient({
  initialClassrooms,
  initialStudents,
  courses,
  activeCourseId,
  activeQuarter,
  topics,
  progressList,
  topicScores,
  foScores = [],
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [tab, setTab] = useState<'matrix' | 'quarter' | 'classes'>('matrix');
  const [classrooms, setClassrooms] = useState<ClassroomRow[]>(initialClassrooms);
  const [students, setStudents] = useState<StudentRow[]>(initialStudents);

  // Фильтры матрицы и тепловой карты
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [heatmapOn, setHeatmapOn] = useState<boolean>(true);
  const [focusedTopicId, setFocusedTopicId] = useState<string | null>(null);

  // Форма создания класса
  const [newClassName, setNewClassName] = useState('');
  const [newClassGrade, setNewClassGrade] = useState(5);
  const [newClassCode, setNewClassCode] = useState('');
  const [creatingClass, setCreatingClass] = useState(false);

  // Массовое добавление учеников (логин + PIN)
  const [bulkClassId, setBulkClassId] = useState<string>(initialClassrooms[0]?.id || '');
  const [bulkNamesText, setBulkNamesText] = useState('');
  const [bulkCreating, setBulkCreating] = useState(false);
  const [bulkNotice, setBulkNotice] = useState('');

  // Уведомление о сброшенном пароле / PIN
  const [resetResult, setResetResult] = useState<{
    name: string;
    subtitle: string;
    password: string;
    isPin: boolean;
  } | null>(null);
  const [busyStudentId, setBusyStudentId] = useState<string | null>(null);

  function copyWithToast(text: string, label: string) {
    navigator.clipboard
      .writeText(text)
      .then(() => showToast(`${label} скопирован: ${text}`, 'success'))
      .catch(() => showToast('Не удалось скопировать в буфер обмена', 'error'));
  }

  function navigateFilter(nextCourseId: string, nextQuarter: number) {
    setFocusedTopicId(null);
    startTransition(() => {
      const params = new URLSearchParams();
      if (nextCourseId) params.set('course', nextCourseId);
      params.set('quarter', String(nextQuarter));
      router.replace(`/teacher/journal?${params.toString()}`, { scroll: false });
    });
  }

  const activeBulkClassId = useMemo(() => {
    if (bulkClassId && classrooms.some((c) => c.id === bulkClassId)) {
      return bulkClassId;
    }
    return classrooms[0]?.id || '';
  }, [bulkClassId, classrooms]);

  // Быстрые словари для мгновенного рендера таблицы
  const progressMap = useMemo(() => {
    const map = new Map<string, ProgressEntry>();
    for (const p of progressList) {
      map.set(`${p.student_id}:${p.topic_id}`, p);
    }
    return map;
  }, [progressList]);

  const foMap = useMemo(() => {
    const map = new Map<string, FoQuarterEntry>();
    for (const f of foScores) {
      map.set(`${f.student_id}:${f.topic_id}`, f);
    }
    return map;
  }, [foScores]);

  const { scoreMap, gradedSet, pendingSet } = useMemo(() => {
    const scores = new Map<string, number>();
    const graded = new Set<string>();
    const pending = new Set<string>();

    for (const s of topicScores) {
      const k = `${s.student_id}:${s.topic_id}`;
      if (s.status === 'pending_review') {
        pending.add(k);
        continue;
      }
      graded.add(k);
      scores.set(k, (scores.get(k) || 0) + s.score);
    }

    return { scoreMap: scores, gradedSet: graded, pendingSet: pending };
  }, [topicScores]);

  const classMap = useMemo(
    () => new Map(classrooms.map((c) => [c.id, c])),
    [classrooms]
  );

  const visibleTopics = useMemo(
    () => [...topics].sort((a, b) => a.order_index - b.order_index),
    [topics]
  );

  const visibleStudents = useMemo(() => {
    return students
      .filter((s) => {
        if (selectedClassId === 'all') return true;
        return s.classroom_id === selectedClassId;
      })
      .sort((a, b) => a.full_name.localeCompare(b.full_name, 'ru'));
  }, [students, selectedClassId]);

  const quarterTopicMeta = useMemo(
    () =>
      visibleTopics.map((t) => ({
        id: t.id,
        order_index: t.order_index,
        title: t.title,
        is_assessment: t.is_assessment,
        maxPoints: t.maxPoints,
        foMaxPoints: t.foMaxPoints || 10,
      })),
    [visibleTopics]
  );

  const quarterCalcMap = useMemo(() => {
    const map = new Map<string, QuarterCalcResult>();
    for (const st of visibleStudents) {
      map.set(
        st.id,
        calculateQuarterGrade({
          studentId: st.id,
          topics: quarterTopicMeta,
          foMap,
          scoreMap,
          gradedSet,
        })
      );
    }
    return map;
  }, [visibleStudents, quarterTopicMeta, foMap, scoreMap, gradedSet]);

  // Аналитика пробелов по каждой теме текущей четверти и выборки учеников
  const topicHeatMap = useMemo(() => {
    const statsMap = new Map<string, TopicHeatStats>();

    for (const topic of visibleTopics) {
      let submittedCount = 0;
      let completedCount = 0;
      let scoreSum = 0;
      const lowStudents: { id: string; name: string; score: number }[] = [];

      for (const st of visibleStudents) {
        const key = `${st.id}:${topic.id}`;
        const p = progressMap.get(key);
        if (p?.completed) completedCount++;

        if (
          topic.maxPoints > 0 &&
          gradedSet.has(key) &&
          !pendingSet.has(key)
        ) {
          const sc = scoreMap.get(key) || 0;
          submittedCount++;
          scoreSum += sc;
          if ((sc / topic.maxPoints) * 100 < 60) {
            lowStudents.push({ id: st.id, name: st.full_name, score: sc });
          }
        }
      }

      let avgPct: number | null = null;
      let level: TopicHeatStats['level'] = 'none';

      if (topic.maxPoints > 0 && submittedCount > 0) {
        avgPct = Math.round((scoreSum / (submittedCount * topic.maxPoints)) * 100);
        const lowShare = lowStudents.length / submittedCount;
        if (avgPct < 55 || lowShare >= 0.5) {
          level = 'gap';
        } else if (avgPct < 75 || lowShare >= 0.3) {
          level = 'warn';
        } else {
          level = 'good';
        }
      }

      statsMap.set(topic.id, {
        topic,
        submittedCount,
        completedCount,
        avgPct,
        lowStudents,
        level,
      });
    }

    return statsMap;
  }, [visibleTopics, visibleStudents, progressMap, scoreMap, gradedSet, pendingSet]);

  const gapTopics = useMemo(() => {
    return Array.from(topicHeatMap.values())
      .filter((item) => item.level === 'gap' || item.level === 'warn')
      .sort((a, b) => (a.avgPct ?? 100) - (b.avgPct ?? 100));
  }, [topicHeatMap]);

  const focusedStats = focusedTopicId
    ? topicHeatMap.get(focusedTopicId) || null
    : null;

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    if (!newClassName.trim()) return;
    setCreatingClass(true);
    try {
      const res = await fetch('/api/teacher/classes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newClassName.trim(),
          gradeNumber: newClassGrade,
          joinCode: newClassCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Не удалось создать класс', 'error');
        return;
      }
      const created = data.classroom as ClassroomRow;
      setClassrooms((prev) => [...prev, created]);
      if (!bulkClassId) setBulkClassId(created.id);
      setNewClassName('');
      setNewClassCode('');
      showToast(`Класс «${created.name}» создан (код: ${created.join_code})`, 'success');
    } catch {
      showToast('Сетевая ошибка при создании класса', 'error');
    } finally {
      setCreatingClass(false);
    }
  }

  async function handleDeleteClass(cls: ClassroomRow) {
    const pinStudentsInClass = students.filter(
      (s) => s.classroom_id === cls.id && Boolean(s.login_username)
    );
    const pinHint =
      pinStudentsInClass.length > 0
        ? ` Убедитесь, что у ${pinStudentsInClass.length} PIN-учеников сохранились их карточки (логин и PIN) — после входа они смогут ввести код нового класса на странице «Сегодня».`
        : '';

    const confirmed = await confirmDialog({
      title: `Удалить класс ${cls.name}?`,
      message: `Аккаунты учеников не удалятся — они открепятся от класса и смогут присоединиться к новому по коду на странице «Сегодня».${pinHint}`,
      confirmLabel: 'Удалить класс',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/teacher/classes?id=${cls.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || 'Не удалось удалить класс', 'error');
        return;
      }
      setClassrooms((prev) => prev.filter((c) => c.id !== cls.id));
      setStudents((prev) => prev.filter((s) => s.classroom_id !== cls.id));
      if (selectedClassId === cls.id) setSelectedClassId('all');
      showToast(`Класс «${cls.name}» удалён`, 'success');
    } catch {
      showToast('Сетевая ошибка при удалении класса', 'error');
    }
  }

  async function handleBulkAddStudents(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBulkClassId || !bulkNamesText.trim()) return;
    setBulkCreating(true);
    setBulkNotice('');
    try {
      const res = await fetch('/api/teacher/bulk-students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classroomId: activeBulkClassId,
          namesText: bulkNamesText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Не удалось добавить учеников', 'error');
        return;
      }
      const added = (data.created || []) as StudentRow[];
      if (added.length > 0) {
        setStudents((prev) => [...prev, ...added]);
        setBulkNamesText('');
        setBulkNotice(
          `Создано учеников: ${added.length}. Теперь можно сразу нажать «🖨️ Карточки A4» у выбранного класса!`
        );
        showToast(`Создано учеников: ${added.length}`, 'success');
      }
      if (Array.isArray(data.failed) && data.failed.length > 0) {
        showToast(
          `Не удалось создать (${data.failed.length}): ` +
            data.failed
              .map((f: { name: string; reason: string }) => `${f.name} (${f.reason})`)
              .join(', '),
          'warning',
          7000
        );
      }
    } catch {
      showToast('Сетевая ошибка при создании учеников', 'error');
    } finally {
      setBulkCreating(false);
    }
  }

  async function handleAssignClass(student: StudentRow, classroomId: string) {
    const nextId = classroomId || null;

    if (!nextId) {
      const pinDetails = student.login_username
        ? ` Сохраните данные входа (логин: ${student.login_username}${student.pin_code ? `, PIN: ${student.pin_code}` : ''}), чтобы ученик смог войти и привязаться к новому классу на странице «Сегодня».`
        : '';
      const confirmed = await confirmDialog({
        title: 'Открепить ученика от класса?',
        message: `Открепить ученика «${student.full_name}» от класса? Он исчезнет из вашего журнала и сможет войти в другой класс по коду приглашения на странице «Сегодня».${pinDetails}`,
        confirmLabel: 'Открепить',
        tone: 'danger',
      });
      if (!confirmed) return;
    }

    setBusyStudentId(student.id);
    try {
      const res = await fetch('/api/teacher/classes', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: student.id, classroomId: nextId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Не удалось изменить класс ученика', 'error');
        return;
      }

      if (!nextId) {
        setStudents((prev) => prev.filter((s) => s.id !== student.id));
        showToast(`Ученик «${student.full_name}» откреплён от класса`, 'info');
      } else {
        setStudents((prev) =>
          prev.map((s) => (s.id === student.id ? { ...s, classroom_id: nextId } : s))
        );
        const clsName = classMap.get(nextId)?.name || 'новый класс';
        showToast(`Ученик переведён в ${clsName}`, 'success');
      }
    } catch {
      showToast('Сетевая ошибка при изменении класса', 'error');
    } finally {
      setBusyStudentId(null);
    }
  }

  async function handleResetPassword(student: StudentRow) {
    const label = student.login_username ? 'PIN-код' : 'пароль';
    const confirmed = await confirmDialog({
      title: `Сбросить ${label}?`,
      message: `Для ученика «${student.full_name}» будет создан новый ${label}. Старый перестанет действовать.`,
      confirmLabel: 'Сбросить',
    });
    if (!confirmed) return;

    setBusyStudentId(student.id);
    try {
      const res = await fetch('/api/teacher/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: student.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Ошибка сброса пароля', 'error');
        return;
      }

      const isPin = Boolean(data.isPin);
      if (isPin) {
        setStudents((prev) =>
          prev.map((s) =>
            s.id === student.id ? { ...s, pin_code: data.tempPassword } : s
          )
        );
      }

      setResetResult({
        name: student.full_name,
        subtitle: isPin
          ? `логин: ${data.loginUsername || student.login_username}`
          : student.email,
        password: data.tempPassword,
        isPin,
      });
      showToast(`${isPin ? 'PIN-код' : 'Пароль'} обновлён`, 'success');
    } catch {
      showToast('Сетевая ошибка при сбросе пароля', 'error');
    } finally {
      setBusyStudentId(null);
    }
  }

  async function handleRenameStudent(student: StudentRow) {
    const nextName = await promptDialog({
      title: 'Переименовать ученика',
      message: 'Укажите новое имя и фамилию ученика:',
      defaultValue: student.full_name,
      placeholder: 'Имя и фамилия',
      confirmLabel: 'Сохранить',
    });
    if (!nextName || !nextName.trim() || nextName.trim() === student.full_name) {
      return;
    }

    setBusyStudentId(student.id);
    try {
      const res = await fetch('/api/teacher/students', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: student.id, fullName: nextName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Не удалось переименовать ученика', 'error');
        return;
      }
      setStudents((prev) =>
        prev.map((s) =>
          s.id === student.id ? { ...s, full_name: data.fullName } : s
        )
      );
      showToast('Имя ученика обновлено', 'success');
    } catch {
      showToast('Сетевая ошибка при переименовании', 'error');
    } finally {
      setBusyStudentId(null);
    }
  }

  async function handleDeleteStudent(student: StudentRow) {
    const confirmed = await confirmDialog({
      title: 'Удалить аккаунт ученика?',
      message: `Удалить аккаунт ученика «${student.full_name}» вместе со всеми его баллами и работами? Это действие нельзя отменить.`,
      confirmLabel: 'Удалить аккаунт',
      tone: 'danger',
    });
    if (!confirmed) return;

    setBusyStudentId(student.id);
    try {
      const res = await fetch(`/api/teacher/students?id=${student.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Не удалось удалить ученика', 'error');
        return;
      }
      setStudents((prev) => prev.filter((s) => s.id !== student.id));
      showToast(`Аккаунт «${student.full_name}» удалён`, 'success');
    } catch {
      showToast('Сетевая ошибка при удалении аккаунта', 'error');
    } finally {
      setBusyStudentId(null);
    }
  }

  function copyParentReport(st: StudentRow) {
    let doneTopics = 0;
    let hwTotalScore = 0;
    let simSolved = 0;
    const weakTopics: string[] = [];

    for (const t of visibleTopics) {
      const key = `${st.id}:${t.id}`;
      const p = progressMap.get(key);
      if (p?.completed) doneTopics++;
      simSolved += p?.sim_correct_count || 0;

      const sc = scoreMap.get(key) || 0;
      hwTotalScore += sc;

      const hasGraded = gradedSet.has(key);
      if (t.maxPoints > 0 && hasGraded && (sc / t.maxPoints) * 100 < 60) {
        weakTopics.push(`№${t.order_index}. ${t.title} (ДЗ: ${sc}/${t.maxPoints})`);
      } else {
        const fo = foMap.get(key);
        const foMax = t.foMaxPoints || 10;
        if (fo && !fo.is_absent && (fo.total_score / foMax) * 100 < 50) {
          weakTopics.push(`№${t.order_index}. ${t.title} (ФО: ${fo.total_score}/${foMax})`);
        }
      }
    }

    const calc =
      quarterCalcMap.get(st.id) ||
      calculateQuarterGrade({
        studentId: st.id,
        topics: quarterTopicMeta,
        foMap,
        scoreMap,
        gradedSet,
      });

    const clsName = st.classroom_id ? classMap.get(st.classroom_id)?.name || '' : '';
    const text = buildParentWhatsAppReport({
      studentName: st.full_name,
      className: clsName,
      quarter: activeQuarter,
      doneTopics,
      totalTopics: visibleTopics.length,
      hwTotalScore,
      simSolved,
      calc,
      weakTopics,
    });

    navigator.clipboard
      .writeText(text)
      .then(() =>
        showToast(
          `Отчёт для родителя (${st.full_name}) скопирован — можно вставить в WhatsApp!`,
          'success'
        )
      )
      .catch(() => showToast('Не удалось скопировать отчёт', 'error'));
  }

  function copyQuarterGradesForKundelik() {
    const lines = visibleStudents.map((st) => {
      const calc = quarterCalcMap.get(st.id);
      return calc?.grade !== null && calc?.grade !== undefined
        ? String(calc.grade)
        : '';
    });
    navigator.clipboard
      .writeText(lines.join('\n'))
      .then(() =>
        showToast(
          `Столбец четвертных оценок (${lines.length} уч.) скопирован для Kundelik`,
          'success'
        )
      )
      .catch(() => showToast('Не удалось скопировать оценки', 'error'));
  }

  function exportQuarterCsv() {
    const esc = (v: string | number) => {
      let s = String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };

    const headers = [
      'Ученик',
      'Класс',
      'ФО ср. (из 10)',
      'ФО % (25%)',
      'Пропуски ФО',
      'СОР баллы',
      'СОР % (25%)',
      'СОЧ баллы',
      'СОЧ % (50%)',
      'Итого %',
      'Оценка РК',
    ];

    const rows = visibleStudents.map((st) => {
      const calc = quarterCalcMap.get(st.id);
      const clsName = st.classroom_id ? classMap.get(st.classroom_id)?.name || '' : '';
      return [
        st.full_name,
        clsName,
        calc?.foAvgOutOf10 ?? '',
        calc?.foPct !== null && calc?.foPct !== undefined ? `${calc.foPct}%` : '',
        calc?.foAbsentCount ?? 0,
        calc && calc.sorMax > 0 ? `${calc.sorEarned}/${calc.sorMax}` : '',
        calc?.sorPct !== null && calc?.sorPct !== undefined ? `${calc.sorPct}%` : '',
        calc && calc.sochMax > 0 ? `${calc.sochEarned}/${calc.sochMax}` : '',
        calc?.sochPct !== null && calc?.sochPct !== undefined ? `${calc.sochPct}%` : '',
        calc?.finalPct !== null && calc?.finalPct !== undefined
          ? `${Math.round(calc.finalPct)}%`
          : '',
        calc?.grade ?? '',
      ]
        .map(esc)
        .join(';');
    });

    const csv = '\uFEFF' + [headers.map(esc).join(';'), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quarter-rk-q${activeQuarter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    const esc = (v: string | number) => {
      let s = String(v);
      if (/^[=+\-@\t\r]/.test(s)) {
        s = `'${s}`;
      }
      return `"${s.replace(/"/g, '""')}"`;
    };

    const headers = [
      'Ученик',
      'Класс',
      'Пройдено тем',
      'Баллы ДЗ',
      'Решено в тренажёрах',
      'Ср. ФО (из 10)',
      'Итог четверти (РК)',
      ...visibleTopics.map((t) => `№${t.order_index} ${t.title}`),
    ];

    const rows = visibleStudents.map((st) => {
      let doneCount = 0;
      let totalScore = 0;
      let totalSim = 0;
      const calc = quarterCalcMap.get(st.id);

      const cells = visibleTopics.map((t) => {
        const key = `${st.id}:${t.id}`;
        const p = progressMap.get(key);
        const sc = scoreMap.get(key) || 0;
        const fo = foMap.get(key);
        const hasGraded = gradedSet.has(key);
        const hasPending = pendingSet.has(key);
        if (p?.completed) doneCount++;
        totalScore += sc;
        totalSim += p?.sim_correct_count || 0;

        const parts: string[] = [];
        if (fo) {
          parts.push(
            fo.is_absent ? 'ФО: Н' : `ФО: ${fo.total_score}/${t.foMaxPoints || 10}`
          );
        }
        if (t.maxPoints > 0 && hasPending && !hasGraded) {
          parts.push('ДЗ: На проверке');
        } else if (t.maxPoints > 0 && hasGraded) {
          parts.push(
            `ДЗ: ${sc}/${t.maxPoints}${hasPending ? ' (часть на проверке)' : ''}`
          );
        } else if (p?.completed && parts.length === 0) {
          parts.push('✓');
        }
        return parts.join(' | ');
      });

      const clsName = st.classroom_id
        ? classMap.get(st.classroom_id)?.name || ''
        : '';
      return [
        st.full_name,
        clsName,
        doneCount,
        totalScore,
        totalSim,
        calc?.foAvgOutOf10 ?? '',
        calc?.grade ?? '',
        ...cells,
      ]
        .map(esc)
        .join(';');
    });

    const csv = '\uFEFF' + [headers.map(esc).join(';'), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `journal-q${activeQuarter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-[#F6F7FB]">
     <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1600px] mx-auto px-4 py-2.5 sm:py-0 sm:min-h-16 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="text-sm sm:text-lg font-extrabold text-slate-900 leading-tight">
              📊 Классы и журнал успеваемости
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
              Классов: <strong>{classrooms.length}</strong> · Учеников:{' '}
              <strong>{students.length}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href="/teacher/fo"
              className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold whitespace-nowrap transition"
            >
              🎯 ФО по КСП
            </Link>
            <Link
              href="/teacher/worksheets"
              className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 text-xs font-bold whitespace-nowrap transition"
            >
              🖨️ Карточки СОР
            </Link>
            <Link
              href="/teacher/submissions"
              className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold whitespace-nowrap transition"
            >
              📥 Проверка ДЗ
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

      <main className="max-w-[1600px] mx-auto px-4 py-6 space-y-5">
        {/* Переключатель разделов */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap p-1 bg-white rounded-xl border border-slate-200 gap-1">
            <button
              type="button"
              onClick={() => setTab('matrix')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                tab === 'matrix' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              📊 Сводный журнал
            </button>
            <button
              type="button"
              onClick={() => setTab('quarter')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                tab === 'quarter' ? 'bg-emerald-600 text-white' : 'text-slate-600'
              }`}
            >
              🎯 Итоги четверти (РК)
            </button>
            <button
              type="button"
              onClick={() => setTab('classes')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                tab === 'classes' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              🏫 Классы и ученики ({students.length})
            </button>
          </div>

          {tab === 'matrix' && (
            <button
              type="button"
              onClick={exportCsv}
              className="btn-tactile px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs font-bold shadow-xs transition"
            >
              ⬇ Скачать таблицу (Excel / CSV)
            </button>
          )}

          {tab === 'quarter' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={copyQuarterGradesForKundelik}
                className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-extrabold transition"
              >
                📋 Оценки в столбец (Kundelik)
              </button>
              <button
                type="button"
                onClick={exportQuarterCsv}
                className="btn-tactile px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs font-bold shadow-xs transition"
              >
                ⬇ Итоги четверти (CSV)
              </button>
            </div>
          )}
        </div>

        {/* Баннер с новым паролем или PIN */}
        {resetResult && (
          <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-300 flex flex-wrap items-center justify-between gap-3 animate-pop">
            <div className="text-xs sm:text-sm text-emerald-950 space-y-0.5">
              <div className="font-extrabold">
                🔑 {resetResult.isPin ? 'PIN-код обновлён' : 'Пароль обновлён'} для:{' '}
                {resetResult.name} ({resetResult.subtitle})
              </div>
              <div>
                {resetResult.isPin ? 'Новый PIN-код:' : 'Временный пароль:'}{' '}
                <code className="px-2 py-0.5 rounded-lg bg-white border border-emerald-300 font-mono text-base font-extrabold text-emerald-800">
                  {resetResult.password}
                </code>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  copyWithToast(
                    resetResult.password,
                    resetResult.isPin ? 'PIN-код' : 'Пароль'
                  )
                }
                className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
              >
                📋 Копировать
              </button>
              <button
                type="button"
                onClick={() => setResetResult(null)}
                className="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-xs font-bold text-slate-600"
              >
                Закрыть
              </button>
            </div>
          </div>
        )}

        {/* Общие фильтры класса, курса и четверти для Матрицы и Итогов четверти */}
        {(tab === 'matrix' || tab === 'quarter') && (
          <div
            className={`bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 transition-opacity ${
              isPending ? 'opacity-60' : 'opacity-100'
            }`}
          >
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedClassId}
                onChange={(e) => {
                  setSelectedClassId(e.target.value);
                  setFocusedTopicId(null);
                }}
                className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl"
              >
                <option value="all">Все мои классы ({students.length})</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    Класс {c.name} ({c.join_code})
                  </option>
                ))}
              </select>

              <select
                value={activeCourseId}
                disabled={isPending}
                onChange={(e) => navigateFilter(e.target.value, activeQuarter)}
                className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl disabled:opacity-60"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>

              <div className="inline-flex p-1 bg-slate-100 rounded-xl">
                {[1, 2, 3, 4].map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={isPending}
                    onClick={() => navigateFilter(activeCourseId, q)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      activeQuarter === q
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {q} четверть
                  </button>
                ))}
              </div>
            </div>

            {tab === 'matrix' ? (
              <div className="flex flex-wrap items-center gap-2.5">
                {heatmapOn && (
                  <div className="hidden xl:flex items-center gap-2 text-[11px] font-bold text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
                      ≥80%
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
                      50–79%
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-rose-400" />
                      &lt;50% пробел
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setHeatmapOn((v) => !v);
                    setFocusedTopicId(null);
                  }}
                  className={`px-3 py-2 rounded-xl border text-xs font-extrabold transition ${
                    heatmapOn
                      ? 'bg-rose-50 border-rose-300 text-rose-800'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-indigo-300'
                  }`}
                >
                  {heatmapOn ? '🔥 Тепловая карта: ВКЛ' : '🔥 Тепловая карта: ВЫКЛ'}
                </button>
              </div>
            ) : (
              <div className="text-[11px] font-bold text-slate-500 bg-emerald-50 border border-emerald-200 text-emerald-900 px-3 py-1.5 rounded-xl">
                Формула МП РК: <strong>25% ФО</strong> + <strong>25% СОР</strong> +{' '}
                <strong>50% СОЧ</strong> · 5 (≥85%) · 4 (≥65%) · 3 (≥40%)
              </div>
            )}
          </div>
        )}

        {/* ВКЛАДКА 1: Сводная матрица + Тепловая карта пробелов */}
        {tab === 'matrix' && (
          <div
            className={`space-y-4 transition-opacity ${
              isPending ? 'opacity-60' : 'opacity-100'
            }`}
          >
            {/* Сводка проблемных тем для повторения перед СОР */}
            {heatmapOn && visibleStudents.length > 0 && gapTopics.length > 0 && (
              <div className="bg-white rounded-3xl border-2 border-amber-200 p-4 sm:p-5 space-y-3 animate-pop">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xs sm:text-sm font-extrabold text-slate-900">
                      🎯 Темы с пробелами — стоит повторить перед СОР ({gapTopics.length})
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Нажми на тему, чтобы подсветить столбец в журнале и увидеть список учеников ниже 60%.
                    </p>
                  </div>
                  {focusedTopicId && (
                    <button
                      type="button"
                      onClick={() => setFocusedTopicId(null)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-600"
                    >
                      Снять выделение
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {gapTopics.map((item) => {
                    const isFocused = focusedTopicId === item.topic.id;
                    const isCritical = item.level === 'gap';
                    return (
                      <button
                        key={item.topic.id}
                        type="button"
                        onClick={() =>
                          setFocusedTopicId((prev) =>
                            prev === item.topic.id ? null : item.topic.id
                          )
                        }
                        className={`text-left px-3 py-2 rounded-xl border text-xs transition flex items-center gap-2 ${
                          isFocused
                            ? 'ring-2 ring-indigo-500 border-indigo-400 bg-indigo-50'
                            : isCritical
                              ? 'bg-rose-50 border-rose-200 hover:border-rose-300 text-rose-900'
                              : 'bg-amber-50 border-amber-200 hover:border-amber-300 text-amber-900'
                        }`}
                      >
                        <span className="font-extrabold">№{item.topic.order_index}</span>
                        <span className="font-bold max-w-[200px] truncate">
                          {item.topic.title}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums ${
                            isCritical
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          ср. {item.avgPct}%
                        </span>
                      </button>
                    );
                  })}
                </div>

                {focusedStats && (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-extrabold text-slate-900">
                        Урок №{focusedStats.topic.order_index}. {focusedStats.topic.title} — средний результат{' '}
                        <span className="text-rose-700">{focusedStats.avgPct}%</span> (проверено{' '}
                        {focusedStats.submittedCount} из {visibleStudents.length} уч.)
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/teacher/fo?topic=${focusedStats.topic.id}${
                            selectedClassId !== 'all' ? `&classroom=${selectedClassId}` : ''
                          }`}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold"
                        >
                          🎯 ФО по уроку
                        </Link>
                        <Link
                          href={`/simulators?sim=generator&gen=${encodeURIComponent(
                            resolveGeneratorIdForTopic(
                              {
                                order_index: focusedStats.topic.order_index,
                                quarter: focusedStats.topic.quarter as 1 | 2 | 3 | 4,
                                title: focusedStats.topic.title,
                                sim_type: focusedStats.topic.sim_type || 'arithmetic',
                              },
                              focusedStats.topic.sim_type
                            )
                          )}`}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-[11px] font-bold"
                        >
                          🎲 Открыть тренажёр
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            const genId = resolveGeneratorIdForTopic(
                              {
                                order_index: focusedStats.topic.order_index,
                                quarter: focusedStats.topic.quarter as 1 | 2 | 3 | 4,
                                title: focusedStats.topic.title,
                                sim_type: focusedStats.topic.sim_type || 'arithmetic',
                              },
                              focusedStats.topic.sim_type
                            );
                            const link = `${window.location.origin}/simulators?sim=generator&gen=${encodeURIComponent(genId)}`;
                            copyWithToast(link, 'Ссылка на ремонтный тренажёр');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-bold"
                        >
                          🔗 Ссылка ученикам
                        </button>
                      </div>
                    </div>
                    {focusedStats.lowStudents.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-slate-500 font-semibold">Нужна помощь:</span>
                        {focusedStats.lowStudents.map((ls) => (
                          <span
                            key={ls.id}
                            className="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 font-bold"
                          >
                            {ls.name} ({ls.score}/{focusedStats.topic.maxPoints})
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="text-slate-500">
                        У проверенных учеников нет критических провалов, но средний балл ниже 75%.
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {visibleStudents.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                В выбранном классе пока нет учеников. Перейди во вкладку «Классы и
                ученики», чтобы создать класс, добавить детей списком или раздать им код класса.
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="sticky left-0 z-20 bg-slate-50 px-2.5 sm:px-4 py-3 font-extrabold text-slate-800 min-w-[132px] sm:min-w-[220px] max-w-[152px] sm:max-w-none border-r border-slate-200">
                        Ученик
                      </th>
                      <th className="px-3 py-3 font-bold text-slate-600 text-center whitespace-nowrap">
                        Темы
                      </th>
                      <th className="px-3 py-3 font-bold text-slate-600 text-center whitespace-nowrap">
                        ДЗ (б.)
                      </th>
                      <th className="px-3 py-3 font-bold text-emerald-700 text-center whitespace-nowrap">
                        🎯 Ср. ФО
                      </th>
                      <th className="px-3 py-3 font-bold text-slate-600 text-center whitespace-nowrap border-r border-slate-200">
                        🏆 Симул.
                      </th>
                      {visibleTopics.map((t) => {
                        const st = topicHeatMap.get(t.id);
                        const isFocused = focusedTopicId === t.id;
                        let headCls = t.is_assessment
                          ? 'bg-amber-50 text-amber-800'
                          : 'text-slate-600';
                        if (isFocused) {
                          headCls = 'bg-indigo-100 text-indigo-900';
                        } else if (heatmapOn && st?.level === 'gap') {
                          headCls = 'bg-rose-50 text-rose-800';
                        }

                        return (
                          <th
                            key={t.id}
                            onClick={() =>
                              setFocusedTopicId((prev) => (prev === t.id ? null : t.id))
                            }
                            title={`${t.order_index}. ${t.title}${
                              st?.avgPct !== null && st?.avgPct !== undefined
                                ? ` · Ср. балл: ${st.avgPct}%`
                                : ''
                            }`}
                            className={`px-2 py-3 text-center font-bold min-w-[60px] cursor-pointer transition ${headCls}`}
                          >
                            <div>№{t.order_index}</div>
                            {t.is_assessment && (
                              <div className="text-[9px] font-extrabold text-amber-700">
                                СОР
                              </div>
                            )}
                            {heatmapOn && st?.level === 'gap' && !t.is_assessment && (
                              <div className="text-[9px] font-extrabold text-rose-600">
                                пробел
                              </div>
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleStudents.map((st) => {
                      let doneCount = 0;
                      let totalScore = 0;
                      let totalSim = 0;
                      const calc = quarterCalcMap.get(st.id);

                      const topicCells = visibleTopics.map((t) => {
                        const key = `${st.id}:${t.id}`;
                        const p = progressMap.get(key);
                        const sc = scoreMap.get(key) || 0;
                        const fo = foMap.get(key);
                        const hasGraded = gradedSet.has(key);
                        const hasPending = pendingSet.has(key);
                        if (p?.completed) doneCount++;
                        totalScore += sc;
                        totalSim += p?.sim_correct_count || 0;
                        return { t, p, sc, fo, hasGraded, hasPending };
                      });

                      const clsName = st.classroom_id
                        ? classMap.get(st.classroom_id)?.name
                        : null;

                      return (
                        <tr key={st.id} className="hover:bg-indigo-50/30 transition">
                          <td className="sticky left-0 z-10 bg-white px-2.5 sm:px-4 py-2.5 max-w-[152px] sm:max-w-none border-r border-slate-200">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 truncate">
                                  {st.full_name}
                                </div>
                                <div className="text-[10px] text-slate-400 truncate">
                                  {clsName ? `Класс ${clsName}` : ''}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => copyParentReport(st)}
                                title="Скопировать отчёт для родителя (WhatsApp)"
                                className="shrink-0 px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold transition"
                              >
                                💬
                              </button>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-center font-bold text-slate-700 tabular-nums">
                            {doneCount}/{visibleTopics.length}
                          </td>
                          <td className="px-3 py-2.5 text-center font-extrabold text-indigo-700 tabular-nums">
                            {totalScore}
                          </td>
                          <td className="px-3 py-2.5 text-center font-extrabold text-emerald-700 tabular-nums">
                            {calc?.foAvgOutOf10 !== null && calc?.foAvgOutOf10 !== undefined
                              ? calc.foAvgOutOf10
                              : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-center font-bold text-emerald-700 border-r border-slate-200 tabular-nums">
                            {totalSim}
                          </td>
                          {topicCells.map(({ t, p, sc, fo, hasGraded, hasPending }) => {
                            const isFocused = focusedTopicId === t.id;
                            const showScore = t.maxPoints > 0 && (hasGraded || sc > 0);
                            const foMax = t.foMaxPoints || 10;
                            return (
                              <td
                                key={t.id}
                                title={`${t.title} — ${
                                  p?.completed ? 'Пройдена' : 'Не отмечена'
                                }${
                                  fo
                                    ? fo.is_absent
                                      ? ', ФО: Отсутствовал (Н)'
                                      : `, ФО: ${fo.total_score}/${foMax}${fo.comment ? ` («${fo.comment}»)` : ''}`
                                    : ''
                                }${
                                  hasPending && !hasGraded
                                    ? ', ДЗ: ждёт проверки учителя'
                                    : showScore
                                      ? `, ДЗ: ${sc}/${t.maxPoints}${
                                          hasPending
                                            ? ' (часть ждёт проверки)'
                                            : ` (${Math.round((sc / t.maxPoints) * 100)}%)`
                                        }`
                                      : ''
                                }${
                                  p?.sim_correct_count
                                    ? `, тренажёр: ${p.sim_correct_count}`
                                    : ''
                                }`}
                                className={`px-1.5 py-2 text-center ${
                                  isFocused ? 'bg-indigo-50/50' : ''
                                }`}
                              >
                                <div className="flex flex-col items-center gap-0.5">
                                  {hasPending && !showScore ? (
                                    <span className="inline-block px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-700 font-bold text-[11px]">
                                      ⏳
                                    </span>
                                  ) : showScore ? (
                                    <span
                                      className={`inline-block px-1.5 py-0.5 rounded-md font-bold text-[11px] tabular-nums ${
                                        hasPending
                                          ? 'bg-sky-50 text-sky-800 border border-sky-200'
                                          : getScoreBadgeClasses(sc, t.maxPoints, heatmapOn)
                                      }`}
                                    >
                                      {sc}/{t.maxPoints}
                                      {hasPending ? '⏳' : ''}
                                    </span>
                                  ) : p?.completed ? (
                                    <span className="inline-flex w-5 h-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 font-bold">
                                      ✓
                                    </span>
                                  ) : !fo ? (
                                    <span className="text-slate-300">·</span>
                                  ) : null}

                                  {fo && (
                                    <span
                                      className={`inline-block px-1 py-0.2 rounded text-[9px] font-extrabold tabular-nums ${
                                        fo.is_absent
                                          ? 'bg-slate-100 text-slate-400'
                                          : fo.total_score / foMax >= 0.8
                                            ? 'bg-teal-100 text-teal-800'
                                            : fo.total_score / foMax >= 0.5
                                              ? 'bg-amber-100 text-amber-800'
                                              : 'bg-rose-100 text-rose-700'
                                      }`}
                                    >
                                      {fo.is_absent ? 'Н' : `ФО ${fo.total_score}`}
                                    </span>
                                  )}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>

                  {/* Итоговая полоса тепловой карты по классу */}
                  {heatmapOn && (
                    <tfoot>
                      <tr className="bg-slate-50 border-t-2 border-slate-200">
                        <td className="sticky left-0 z-10 bg-slate-50 px-2.5 sm:px-4 py-2.5 max-w-[152px] sm:max-w-none font-extrabold text-slate-700 border-r border-slate-200">
                          🔥 Ср. усвоение ДЗ
                        </td>
                        <td
                          colSpan={4}
                          className="px-3 py-2.5 text-center text-[11px] text-slate-500 border-r border-slate-200"
                        >
                          По проверенным
                        </td>
                        {visibleTopics.map((t) => {
                          const st = topicHeatMap.get(t.id);
                          const isFocused = focusedTopicId === t.id;
                          if (!st || st.avgPct === null) {
                            return (
                              <td
                                key={t.id}
                                className={`px-1.5 py-2.5 text-center text-[11px] text-slate-400 ${
                                  isFocused ? 'bg-indigo-50/50' : ''
                                }`}
                              >
                                —
                              </td>
                            );
                          }
                          const pillCls =
                            st.level === 'good'
                              ? 'bg-emerald-100 text-emerald-800'
                              : st.level === 'warn'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800';
                          return (
                            <td
                              key={t.id}
                              onClick={() =>
                                setFocusedTopicId((prev) => (prev === t.id ? null : t.id))
                              }
                              title={`Проверено ${st.submittedCount} из ${visibleStudents.length} уч. · Средний балл: ${st.avgPct}%`}
                              className={`px-1 py-2.5 text-center cursor-pointer ${
                                isFocused ? 'bg-indigo-50/50' : ''
                              }`}
                            >
                              <span
                                className={`inline-block px-1.5 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums ${pillCls}`}
                              >
                                {st.avgPct}%
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
          </div>
        )}

        {/* ВКЛАДКА 2: Итоги четверти РК (25% ФО + 25% СОР + 50% СОЧ) */}
        {tab === 'quarter' && (
          <div
            className={`space-y-4 transition-opacity ${
              isPending ? 'opacity-60' : 'opacity-100'
            }`}
          >
            {visibleStudents.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                В выбранном классе пока нет учеников.
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="sticky left-0 z-20 bg-slate-50 px-2.5 sm:px-4 py-3 font-extrabold text-slate-800 min-w-[132px] sm:min-w-[200px] max-w-[152px] sm:max-w-none border-r border-slate-200">
                        Ученик
                      </th>
                      <th className="px-3 py-3 font-bold text-teal-800 text-center whitespace-nowrap">
                        🎯 ФО (25%)
                      </th>
                      <th className="px-3 py-3 font-bold text-indigo-800 text-center whitespace-nowrap">
                        📝 СОР (25%)
                      </th>
                      <th className="px-3 py-3 font-bold text-violet-800 text-center whitespace-nowrap">
                        🏆 СОЧ (50%)
                      </th>
                      <th className="px-3 py-3 font-extrabold text-slate-800 text-center whitespace-nowrap">
                        Итого %
                      </th>
                      <th className="px-3 py-3 font-extrabold text-slate-800 text-center whitespace-nowrap">
                        Оценка РК
                      </th>
                      <th className="px-3 py-3 font-bold text-slate-600 whitespace-nowrap">
                        Прогноз / совет
                      </th>
                      <th className="px-3 py-3 font-bold text-slate-600 text-right whitespace-nowrap">
                        Родителю
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleStudents.map((st) => {
                      const calc = quarterCalcMap.get(st.id)!;
                      const clsName = st.classroom_id
                        ? classMap.get(st.classroom_id)?.name
                        : null;
                      return (
                        <tr key={st.id} className="hover:bg-emerald-50/25 transition">
                          <td className="sticky left-0 z-10 bg-white px-2.5 sm:px-4 py-3 max-w-[152px] sm:max-w-none border-r border-slate-200">
                            <div className="font-bold text-slate-900 truncate" title={st.full_name}>
                              {st.full_name}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {clsName ? `Класс ${clsName}` : ''}
                              {calc.foAbsentCount > 0
                                ? ` · Пропусков: ${calc.foAbsentCount}`
                                : ''}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-center tabular-nums">
                            {calc.foAvgOutOf10 !== null ? (
                              <div>
                                <span className="font-extrabold text-teal-700">
                                  {calc.foAvgOutOf10} / 10
                                </span>
                                <div className="text-[10px] text-slate-400">
                                  {calc.foPct}% ({calc.foLessonsCount} ур.)
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-center tabular-nums">
                            {calc.sorPct !== null ? (
                              <div>
                                <span className="font-extrabold text-indigo-700">
                                  {calc.sorPct}%
                                </span>
                                <div className="text-[10px] text-slate-400">
                                  {calc.sorEarned}/{calc.sorMax} б.
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-center tabular-nums">
                            {calc.sochPct !== null ? (
                              <div>
                                <span className="font-extrabold text-violet-700">
                                  {calc.sochPct}%
                                </span>
                                <div className="text-[10px] text-slate-400">
                                  {calc.sochEarned}/{calc.sochMax} б.
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400 text-[11px]">Ожидается</span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-center font-extrabold text-slate-900 tabular-nums">
                            {calc.finalPct !== null ? `${Math.round(calc.finalPct)}%` : '—'}
                          </td>
                          <td className="px-3 py-3 text-center">
                            <span
                              className={`inline-flex items-center justify-center w-8 h-8 rounded-xl border text-sm font-black tabular-nums ${getGradeBadgeStyle(
                                calc.grade
                              )}`}
                            >
                              {calc.grade ?? '—'}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-[11px] text-slate-600">
                            {calc.hasSoch ? (
                              <span className="font-bold text-emerald-700">
                                ✓ Четверть рассчитана
                              </span>
                            ) : calc.needSochFor5 !== null ? (
                              calc.needSochFor5 <= 100 ? (
                                <span>
                                  На <strong>«5»</strong>: СОЧ ≥{' '}
                                  <strong className="text-emerald-700">
                                    {Math.max(0, calc.needSochFor5)}%
                                  </strong>
                                  {calc.needSochFor4 !== null && calc.needSochFor4 > 0 && (
                                    <span className="text-slate-400">
                                      {' '}
                                      · На «4»: ≥{Math.min(100, calc.needSochFor4)}%
                                    </span>
                                  )}
                                </span>
                              ) : calc.needSochFor4 !== null && calc.needSochFor4 <= 100 ? (
                                <span>
                                  На <strong>«4»</strong>: СОЧ ≥{' '}
                                  <strong className="text-sky-700">
                                    {Math.max(0, calc.needSochFor4)}%
                                  </strong>
                                </span>
                              ) : (
                                <span className="text-rose-600 font-bold">
                                  Нужно подтянуть ФО и СОР
                                </span>
                              )
                            ) : (
                              <span className="text-slate-400">
                                Добавьте оценки ФО или СОР
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => copyParentReport(st)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold transition whitespace-nowrap"
                            >
                              💬 WhatsApp
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ВКЛАДКА 2: Управление классами и учениками */}
        {tab === 'classes' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Левая колонка: классы */}
            <div className="space-y-4">
              <form
                onSubmit={handleCreateClass}
                className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3"
              >
                <h2 className="text-sm font-extrabold text-slate-900">
                  + Создать класс
                </h2>
                <input
                  type="text"
                  required
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  placeholder="Название (например: 5 «А»)"
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newClassGrade}
                    onChange={(e) => setNewClassGrade(Number(e.target.value))}
                    className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    {[5, 6, 7, 8, 9, 10, 11].map((g) => (
                      <option key={g} value={g}>
                        {g} класс
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newClassCode}
                    onChange={(e) => setNewClassCode(e.target.value.toUpperCase())}
                    placeholder="Код (напр. 5A-2026)"
                    className="px-3 py-2 text-xs uppercase bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <p className="text-[11px] text-slate-400">
                  Если поле кода оставить пустым, он сгенерируется автоматически.
                </p>
                <button
                  type="submit"
                  disabled={creatingClass}
                  className="btn-tactile w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs font-bold transition"
                >
                  {creatingClass ? 'Создание...' : 'Создать класс'}
                </button>
              </form>

              <div className="space-y-2.5">
                {classrooms.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                    Создай первый класс — например, 5 «А» и 5 «Б».
                  </div>
                ) : (
                  classrooms.map((cls) => {
                    const count = students.filter(
                      (s) => s.classroom_id === cls.id
                    ).length;
                    return (
                      <div
                        key={cls.id}
                        className="bg-white rounded-2xl border border-slate-200 p-4 flex items-start justify-between gap-2"
                      >
                        <div>
                          <div className="text-sm font-extrabold text-slate-900">
                            {cls.name}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Код:{' '}
                            <button
                              type="button"
                              onClick={() => copyWithToast(cls.join_code, 'Код класса')}
                              className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-mono font-bold hover:bg-indigo-100"
                              title="Нажми, чтобы скопировать код"
                            >
                              {cls.join_code} 📋
                            </button>{' '}
                            · {count} уч.
                          </div>
                          <div className="mt-2">
                            <Link
                              href={`/teacher/cards/${cls.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold transition"
                            >
                              🖨️ Карточки A4
                            </Link>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteClass(cls)}
                          className="text-xs font-bold text-slate-400 hover:text-rose-600"
                          title="Удалить класс"
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Правая колонка: массовое добавление и список учеников */}
            <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-5 space-y-5">
              {classrooms.length > 0 && (
                <form
                  onSubmit={handleBulkAddStudents}
                  className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-indigo-950">
                        📋 Добавить учеников списком (вход по логину + PIN)
                      </h3>
                      <p className="text-[11px] text-slate-600">
                        Вставь список фамилий и имён (по одному на строку) — почта
                        детям не понадобится.
                      </p>
                    </div>
                    <select
                      value={activeBulkClassId}
                      onChange={(e) => setBulkClassId(e.target.value)}
                      className="px-3 py-1.5 text-xs font-bold bg-white border border-indigo-200 rounded-xl"
                    >
                      {classrooms.map((c) => (
                        <option key={c.id} value={c.id}>
                          Класс {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <textarea
                    rows={4}
                    value={bulkNamesText}
                    onChange={(e) => setBulkNamesText(e.target.value)}
                    placeholder={'Серикбай Алия\nНурланов Арман\nАхметов Диас'}
                    className="w-full p-3 text-xs sm:text-sm bg-white border border-indigo-200 rounded-xl focus:outline-none focus:border-indigo-500"
                  />

                  {bulkNotice && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                      ✓ {bulkNotice}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      href={`/teacher/cards/${activeBulkClassId}`}
                      className="text-xs font-bold text-indigo-700 hover:underline"
                    >
                      🖨️ Открыть карточки для печати A4 →
                    </Link>
                    <button
                      type="submit"
                      disabled={bulkCreating}
                      className="btn-tactile px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 disabled:opacity-60 text-white text-xs font-extrabold"
                    >
                      {bulkCreating
                        ? 'Создаём аккаунты...'
                        : '+ Создать аккаунты и PIN-коды'}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Ученики моих классов ({students.length})
                  </h2>
                  <span className="text-[11px] text-slate-400">
                    Новые ученики могут также войти сами по коду класса
                  </span>
                </div>

                {students.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    В ваших классах пока нет учеников. Добавьте их списком выше или
                    передайте им код класса.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {students.map((st) => (
                      <div
                        key={st.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 truncate">
                            {st.full_name}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                            {st.login_username ? (
                              <>
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 font-mono font-bold text-slate-700">
                                  {st.login_username}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-indigo-50 font-mono font-bold text-indigo-700">
                                  PIN: {st.pin_code}
                                </span>
                              </>
                            ) : (
                              <span className="text-slate-400 truncate">
                                {st.email}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <select
                            disabled={busyStudentId === st.id}
                            value={st.classroom_id || ''}
                            onChange={(e) => handleAssignClass(st, e.target.value)}
                            className="px-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl"
                          >
                            {classrooms.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                            <option value="">Открепить от класса</option>
                          </select>

                          <button
                            type="button"
                            disabled={busyStudentId === st.id}
                            onClick={() => handleResetPassword(st)}
                            className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition whitespace-nowrap"
                          >
                            🔑 {st.login_username ? 'Новый PIN' : 'Сбросить пароль'}
                          </button>

                          <button
                            type="button"
                            disabled={busyStudentId === st.id}
                            onClick={() => handleRenameStudent(st)}
                            title="Переименовать ученика"
                            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 text-xs font-bold transition"
                          >
                            ✏️
                          </button>

                          <button
                            type="button"
                            disabled={busyStudentId === st.id}
                            onClick={() => handleDeleteStudent(st)}
                            title="Удалить аккаунт ученика"
                            className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold transition"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}