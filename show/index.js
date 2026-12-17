// Replace this silent registration check with the new production.
export const title = 'UV check'
export const duration = 10
export const seed = 1

export const shader = `
vec3 shade(int id, vec2 uv, float edge, float seconds) {
  vec2 line = abs(fract(uv * 8.0 + 0.5) - 0.5);
  float level = min(line.x, line.y) < 0.025 || edge < 2.5 ? 0.55 : 0.06;
  if (max(uv.x, uv.y) < 0.06) level = 0.9;
  return vec3(level);
}`
