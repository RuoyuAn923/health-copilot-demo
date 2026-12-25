/**
 * 从模型输出里把 JSON 取出来：思考过程、代码围栏、前后废话都要挡得住；
 * 输出被截断、字符串里带裸换行、末尾多逗号这类常见毛病也尽量救回来。
 *
 * 为什么要单独写：不同模型对「只输出 JSON」这件事的执行程度差别很大，
 * 有的会先写一段思考，有的会把 JSON 截断。原来越靠「第一个 { 到最后一个 }」截取，
 * 碰上这些输出就整段报废，表现为「模型输出不是可解析的 JSON」。
 */

/** 去掉思考过程标记，只留模型真正写的内容；标记没闭合时保留原文（输出可能被截断）。 */
function stripThinking(raw: string): string {
  return raw
    .replace(/<think[\s\S]*?<\/think>/gi, ' ')
    .replace(/<thinking[\s\S]*?<\/thinking>/gi, ' ')
    .replace(/<\|thinking\|>[\s\S]*?<\|\/thinking\|>/gi, ' ');
}

/** 按花括号配对找出文本里的 JSON 对象候选；字符串内部的括号不算。 */
export function jsonCandidates(body: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < body.length; i += 1) {
    if (body[i] !== '{') continue;
    let depth = 0;
    let inStr = false;
    let esc = false;
    let closed = false;
    for (let j = i; j < body.length; j += 1) {
      const c = body[j];
      if (inStr) {
        if (esc) esc = false;
        else if (c === '\\') esc = true;
        else if (c === '"') inStr = false;
        continue;
      }
      if (c === '"') {
        inStr = true;
        continue;
      }
      if (c === '{') depth += 1;
      else if (c === '}') {
        depth -= 1;
        if (depth === 0) {
          out.push(body.slice(i, j + 1));
          closed = true;
          i = j;
          break;
        }
      }
    }
    // 没配平说明输出被截断：把剩下整段作为候选，交给修复逻辑
    if (!closed) out.push(body.slice(i));
  }
  return out;
}

/** 修常见毛病：字符串里的裸换行/制表符、末尾多余逗号、截断少了收尾括号。 */
export function repairJson(text: string): string {
  let out = '';
  const stack: string[] = [];
  let inStr = false;
  let esc = false;
  let strStart = -1; // 当前字符串在 out 里的起点
  let strIsKey = false; // 这个字符串是键（后面本该跟冒号）
  let lastKeyStart = -1; // 最近一个完整键的起点
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (inStr) {
      if (esc) {
        esc = false;
        out += c;
        continue;
      }
      if (c === '\\') {
        esc = true;
        out += c;
        continue;
      }
      if (c === '"') {
        inStr = false;
        out += c;
        if (strIsKey) lastKeyStart = strStart;
        continue;
      }
      if (c === '\n') {
        out += '\\n';
        continue;
      }
      if (c === '\r') {
        out += '\\r';
        continue;
      }
      if (c === '\t') {
        out += '\\t';
        continue;
      }
      out += c;
      continue;
    }
    if (c === '"') {
      const prev = out.replace(/\s+$/, '').slice(-1);
      strStart = out.length;
      strIsKey = prev === '{' || prev === ',';
      inStr = true;
      out += c;
      continue;
    }
    if (c === '{' || c === '[') {
      stack.push(c);
      out += c;
      continue;
    }
    if (c === '}' || c === ']') {
      stack.pop();
      out += c;
      continue;
    }
    out += c;
  }

  if (inStr) {
    if (strIsKey) {
      // 键名被截断：把没写完的键和它前面的逗号一起去掉
      out = out.slice(0, strStart).replace(/,\s*$/, '');
    } else {
      out += '"'; // 值被截断：补上收尾引号
    }
  } else if (out.replace(/\s+$/, '').endsWith(':') && lastKeyStart > 0) {
    // 键有了但值没写：这个键整个去掉
    out = out.slice(0, lastKeyStart).replace(/,\s*$/, '');
  }

  while (stack.length > 0) out += stack.pop() === '{' ? '}' : ']';
  return out.replace(/,(\s*[}\]])/g, '$1'); // 去掉末尾多余逗号
}

/** 整个 JSON 用了单引号：只有全文没有双引号时才整体替换，避免误伤正文里的引号。 */
function singleToDouble(text: string): string {
  if (text.includes('"')) return text;
  return text.replace(/'/g, '"');
}

export interface LooseJson {
  obj: unknown;
  /** 是否做过修复（截断补全、裸换行转义、尾逗号清理等） */
  repaired: boolean;
}

/**
 * 从模型输出里取出所有能解析的 JSON 对象候选，按出现顺序从后往前排
 * （思考型模型往往先写思考、后写答案，后面的更可能是最终答案）。
 */
export function parseJsonLoose(raw: string): LooseJson[] {
  const candidates = jsonCandidates(stripThinking(raw));
  const out: LooseJson[] = [];
  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    const c = candidates[i];
    try {
      out.push({ obj: JSON.parse(c), repaired: false });
      continue;
    } catch {
      /* 试修复后的版本 */
    }
    for (const fixed of [repairJson(c), repairJson(singleToDouble(c))]) {
      try {
        out.push({ obj: JSON.parse(fixed), repaired: true });
        break;
      } catch {
        /* 继续试下一个候选 */
      }
    }
  }
  return out;
}
