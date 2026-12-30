/** 构建时刻。可用 SHENBO_NOW 固定，浏览器端会从该时刻继续走时（见 hooks/use-now.ts）。 */
export const fixedNow = process.env.SHENBO_NOW && !Number.isNaN(Date.parse(process.env.SHENBO_NOW))
  ? Date.parse(process.env.SHENBO_NOW)
  : undefined;

export const buildNow = fixedNow ?? Date.now();
