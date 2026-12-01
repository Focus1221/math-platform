import { Q1_ARITHMETIC_GENERATORS } from './q1Arithmetic';
import { Q1_DIVISIBILITY_GENERATORS } from './q1Divisibility';
import { Q1_FRACTIONS_GENERATORS } from './q1Fractions';
import type {
  GeneratedTask,
  GeneratorEntry,
  MathRng,
  TaskDifficulty,
} from './types';

function genQ1Soch(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const pool = [
    Q1_ARITHMETIC_GENERATORS.q1_coord_ray.generate,
    Q1_ARITHMETIC_GENERATORS.q1_properties.generate,
    Q1_ARITHMETIC_GENERATORS.q1_expressions.generate,
    Q1_ARITHMETIC_GENERATORS.q1_equations.generate,
    Q1_ARITHMETIC_GENERATORS.q1_formulas.generate,
    Q1_ARITHMETIC_GENERATORS.q1_sequences.generate,
    Q1_DIVISIBILITY_GENERATORS.q1_divisors.generate,
    Q1_DIVISIBILITY_GENERATORS.q1_primes.generate,
    Q1_DIVISIBILITY_GENERATORS.q1_div_props.generate,
    Q1_DIVISIBILITY_GENERATORS.q1_div_rules.generate,
    Q1_DIVISIBILITY_GENERATORS.q1_powers.generate,
    Q1_DIVISIBILITY_GENERATORS.q1_factorization.generate,
    Q1_DIVISIBILITY_GENERATORS.q1_gcd_lcm.generate,
    Q1_FRACTIONS_GENERATORS.q1_frac_intro.generate,
    Q1_FRACTIONS_GENERATORS.q1_frac_prop.generate,
    Q1_FRACTIONS_GENERATORS.q1_frac_proper.generate,
    Q1_FRACTIONS_GENERATORS.q1_mixed.generate,
    Q1_FRACTIONS_GENERATORS.q1_frac_ray.generate,
  ];
  return rng.pick(pool)(diff, rng);
}

export const QUARTER1_GENERATORS: Record<string, GeneratorEntry> = {
  ...Q1_ARITHMETIC_GENERATORS,
  ...Q1_DIVISIBILITY_GENERATORS,
  ...Q1_FRACTIONS_GENERATORS,
  q1_soch: {
    id: 'q1_soch',
    title: '20. Микс 1-й четверти (СОЧ)',
    quarter: 1,
    generate: genQ1Soch,
  },
};