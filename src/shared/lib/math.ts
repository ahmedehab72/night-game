/** Returns a copy of targetAngle shifted to within ±π of refAngle. */
export function nearestAngleCopy(targetAngle: number, refAngle: number) {
  const twoPi = 2 * Math.PI;
  let diff = (((targetAngle - refAngle) % twoPi) + twoPi) % twoPi;
  if (diff > Math.PI) diff -= twoPi;
  return refAngle + diff;
}
