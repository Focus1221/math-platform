import { randomInt } from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  canTeacherManageStudent,
  requireTeacher,
} from '@/lib/auth/teacherAccess';
import { generatePinCode, studentPinToPassword } from '@/lib/auth/studentLogin';

export async function POST(request: Request) {
  try {
    const ctx = await requireTeacher();
    if (!ctx) {
      return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
    }

    const body = await request.json();
    const studentId = String(body.studentId || '').trim();

    if (!studentId) {
      return NextResponse.json({ error: 'Не указан ID ученика' }, { status: 400 });
    }

    const target = await canTeacherManageStudent(ctx.admin, ctx.userId, studentId);
    if (!target) {
      return NextResponse.json(
        { error: 'Можно сбрасывать пароль только своим ученикам.' },
        { status: 403 }
      );
    }

    const { data: card } = await ctx.admin
      .from('student_access_cards')
      .select('student_id, login_username, pin_code')
      .eq('student_id', studentId)
      .maybeSingle();

    if (card) {
      const oldPin = card.pin_code ? String(card.pin_code) : null;
      const newPin = generatePinCode();

      const { error } = await ctx.admin.auth.admin.updateUserById(studentId, {
        password: studentPinToPassword(newPin),
      });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      const { error: cardErr } = await ctx.admin
        .from('student_access_cards')
        .update({ pin_code: newPin, updated_at: new Date().toISOString() })
        .eq('student_id', studentId);

      if (cardErr) {
        if (oldPin) {
          await ctx.admin.auth.admin.updateUserById(studentId, {
            password: studentPinToPassword(oldPin),
          });
        }
        return NextResponse.json({ error: cardErr.message }, { status: 500 });
      }

      return NextResponse.json({
        ok: true,
        isPin: true,
        studentName: target.full_name,
        loginUsername: card.login_username,
        tempPassword: newPin,
      });
    }

    const tempPassword = `math-${randomInt(1000, 10000)}`;
    const { error } = await ctx.admin.auth.admin.updateUserById(studentId, {
      password: tempPassword,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      isPin: false,
      studentName: target.full_name,
      tempPassword,
    });
  } catch (err) {
    console.error('reset-password error:', err);
    return NextResponse.json({ error: 'Ошибка сброса пароля' }, { status: 500 });
  }
}