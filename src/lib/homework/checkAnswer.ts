import { normalizeTaskAnswer } from '@/lib/math/generators/types';

export function parseNumericValue(normalized: string): number | null {
  if (!normalized) return null;

  const mixedMatch = normalized.match(/^(-?)(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedMatch) {
    const sign = mixedMatch[1] === '-' ? -1 : 1;
    const whole = Number(mixedMatch[2]);
    const num = Number(mixedMatch[3]);
    const den = Number(mixedMatch[4]);
    if (!den) return null;
    return sign * (whole + num / den);
  }

  const fracMatch = normalized.match(/^(-?\d+)\/(\d+)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (!den) return null;
    return num / den;
  }

  if (/^-?\d+(?:,\d+)?$/.test(normalized)) {
    const val = Number(normalized.replace(',', '.'));
    return Number.isFinite(val) ? val : null;
  }

  return null;
}

export function isHomeworkAnswerMatch(
  userInput: string,
  correctAnswer: string,
  allowNumericEquiv = false
): boolean {
  const stripUnits = allowNumericEquiv;
  const normUser = normalizeTaskAnswer(userInput, stripUnits);
  const normKey = normalizeTaskAnswer(correctAnswer, stripUnits);
  if (!normUser) return false;
  if (normUser === normKey) return true;

  let effectiveUser = normUser;
  if (!normKey.includes('=')) {
    const withoutVar = userInput
      .trim()
      .replace(/^[a-zа-яёA-ZА-ЯЁ]{1,6}\s*=\s*/, '');
    if (withoutVar !== userInput.trim()) {
      const normWithoutVar = normalizeTaskAnswer(withoutVar, stripUnits);
      if (normWithoutVar === normKey) return true;
      if (normWithoutVar) effectiveUser = normWithoutVar;
    }
  }

  if (allowNumericEquiv) {
    const userNum = parseNumericValue(effectiveUser);
    const keyNum = parseNumericValue(normKey);
    if (userNum !== null && keyNum !== null) {
      return Math.abs(userNum - keyNum) < 1e-9;
    }
  }

  return false;
}