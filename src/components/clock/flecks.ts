/*
  Chispas de caucho reciclado, como las del piso de un box o un disco "fleck".
  Se generan con semilla fija y solo enteros: servidor y navegador dibujan lo mismo.
*/
const random = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) & 0x7fffffff;
    return state / 0x7fffffff;
  };
};

export const buildFlecks = (
  seed: number,
  count: number,
  size: number,
): string => {
  const next = random(seed);
  const point = (value: number): string => value.toFixed(1);

  return Array.from({ length: count }, () => {
    const x = next() * size;
    const y = next() * size;
    const w = 1 + next() * 3.8;
    const h = 1 + next() * 2.8;
    const skew = (next() - 0.5) * 2.4;
    return `M${point(x)} ${point(y)}l${point(w)} ${point(skew)}l${point(-w * 0.3)} ${point(h)}z`;
  }).join('');
};
