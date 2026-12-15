import { CourseItem } from './types';

export interface ParsedCourse {
  date?: string; // YYYY-MM-DD
  day: number; // 1 - 7
  slot: number; // 1 - 5
  name: string;
  location: string;
}

const DAY_CHAR_MAP: Record<string, number> = {
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  日: 7,
  天: 7,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
};

function hourToSlot(hour: number, minute: number): number {
  const mins = hour * 60 + minute;
  if (mins < 10 * 60 + 20) return 1; // 1-2节 (08:30-10:10)
  if (mins < 12 * 60 + 30) return 2; // 3-4节 (10:30-12:10)
  if (mins < 15 * 60 + 50) return 3; // 5-6节 (14:00-15:40)
  if (mins < 18 * 60) return 4; // 7-8节 (16:00-17:40)
  return 5; // 9-10节 (18:30-20:10)
}

function sectionNumToSlot(sec: number): number {
  if (sec <= 2) return 1;
  if (sec <= 4) return 2;
  if (sec <= 6) return 3;
  if (sec <= 8) return 4;
  return 5;
}

function dedupeCourses(items: ParsedCourse[]): ParsedCourse[] {
  const seen = new Set<string>();
  const out: ParsedCourse[] = [];
  for (const item of items) {
    const cleanName = item.name.trim();
    if (!cleanName) continue;
    const cleanLoc = item.location.trim();
    const key = `${item.date || 'weekly'}-${item.day}-${item.slot}-${cleanName}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      date: item.date,
      day: item.day,
      slot: item.slot,
      name: cleanName.slice(0, 28),
      location: cleanLoc.slice(0, 24),
    });
  }
  return out;
}

/**
 * 解析 .ics 日历文件（兼容 WakeUp 课程表、超级课程表、苹果/系统日历导出）
 */
export function parseIcsSchedule(icsText: string): ParsedCourse[] {
  const normalized = icsText.replace(/\r\n/g, '\n');
  const unfolded = normalized.replace(/\n[ \t]/g, '');
  const events = unfolded.split('BEGIN:VEVENT').slice(1);
  const results: ParsedCourse[] = [];

  for (const raw of events) {
    const block = raw.split('END:VEVENT')[0] || '';
    const summaryMatch = block.match(/^SUMMARY(?:;[^:]*)?:(.*)$/m);
    const locationMatch = block.match(/^LOCATION(?:;[^:]*)?:(.*)$/m);
    const dtStartMatch = block.match(/^DTSTART(?:;[^:]*)?:(\d{8})T(\d{2})(\d{2})/m);

    if (!summaryMatch || !dtStartMatch) continue;

    const name = summaryMatch[1]
      .replace(/\\,/g, ',')
      .replace(/\\;/g, ';')
      .replace(/\\n/g, ' ')
      .trim();
    const location = (locationMatch?.[1] || '')
      .replace(/\\,/g, ',')
      .replace(/\\;/g, ';')
      .replace(/\\n/g, ' ')
      .trim();

    const dateStr = dtStartMatch[1];
    const hour = Number(dtStartMatch[2]);
    const minute = Number(dtStartMatch[3]);

    const y = Number(dateStr.slice(0, 4));
    const m = Number(dateStr.slice(4, 6)) - 1;
    const d = Number(dateStr.slice(6, 8));
    const isoDate = `${dateStr.slice(0, 4)}-${dateStr.slice(4, 6)}-${dateStr.slice(6, 8)}`;
    const jsDay = new Date(y, m, d).getDay(); // 0=周日, 1=周一
    const day = jsDay === 0 ? 7 : jsDay;
    const slot = hourToSlot(hour, minute);

    results.push({ date: isoDate, day, slot, name, location });
  }

  return dedupeCourses(results);
}

/**
 * 解析教务系统保存的 HTML 网页表格（适配东北大学一网通 / 智慧东大 / 树维 / 正方课表表格）
 */
export function parseHtmlSchedule(htmlText: string): ParsedCourse[] {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlText, 'text/html');
    const tables = Array.from(doc.querySelectorAll('table'));
    const results: ParsedCourse[] = [];

    for (const table of tables) {
      const rows = Array.from(table.querySelectorAll('tr'));
      if (rows.length < 4) continue;

      // 查找包含“星期一/周一”的表头行，确定每一列对应的星期几
      let dayColMap: Record<number, number> = {};
      let headerRowIdx = -1;

      for (let r = 0; r < Math.min(rows.length, 3); r++) {
        const cells = Array.from(rows[r].querySelectorAll('th, td'));
        const map: Record<number, number> = {};
        let colCursor = 0;
        for (const cell of cells) {
          const text = (cell.textContent || '').trim();
          const m = text.match(/(?:星期|周)([一二三四五六日天])/);
          if (m && DAY_CHAR_MAP[m[1]]) {
            map[colCursor] = DAY_CHAR_MAP[m[1]];
          }
          colCursor += Number(cell.getAttribute('colspan') || '1');
        }
        if (Object.keys(map).length >= 5) {
          dayColMap = map;
          headerRowIdx = r;
          break;
        }
      }

      if (headerRowIdx === -1) continue;

      // 解析表体每一行
      let slotCounter = 0;
      for (let r = headerRowIdx + 1; r < rows.length; r++) {
        const cells = Array.from(rows[r].querySelectorAll('th, td'));
        if (cells.length === 0) continue;

        const firstText = (cells[0].textContent || '').trim();
        const secMatch = firstText.match(/(\d{1,2})/);
        let slot = secMatch ? sectionNumToSlot(Number(secMatch[1])) : 0;
        if (!slot) {
          slotCounter += 1;
          slot = Math.min(5, Math.ceil(slotCounter / 2));
        }

        let colCursor = 0;
        for (const cell of cells) {
          const day = dayColMap[colCursor];
          const text = (cell.textContent || '').replace(/\s+/g, ' ').trim();
          if (day && text && text.length >= 2 && !/^第?\d+节?$/.test(text)) {
            const parts = text.split(/[ \n/｜|]+/).filter(Boolean);
            const name = parts[0] || text;
            const locCandidate =
              parts.find((p) =>
                /(楼|馆|舍|教|室|院|操场|体育|浑南|南湖|建筑|信息|机电|采矿|理学|文法|外语|大成|[A-Z]\d{2,3}|\d{3})/.test(
                  p,
                ),
              ) || parts[1] || '待定教室';
            results.push({ day, slot, name, location: locCandidate });
          }
          colCursor += Number(cell.getAttribute('colspan') || '1');
        }
      }
    }

    if (results.length > 0) return dedupeCourses(results);
    return parsePlainTextSchedule(doc.body?.textContent || htmlText);
  } catch {
    return parsePlainTextSchedule(htmlText);
  }
}

/**
 * 解析复制粘贴的课表文本或 CSV（支持多种自然格式）：
 * - 例如：周一 1-2节 高等数学 一舍204
 * - 例如：星期三, 5-6节, 数据结构, 信息楼405
 * - 例如：高等数学 周五 3-4节 浑南一号楼A201
 */
export function parsePlainTextSchedule(rawText: string): ParsedCourse[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results: ParsedCourse[] = [];
  let currentDay = 0;

  for (const line of lines) {
    // 跳过常见表头
    if (/^(星期|周|节次|课程|时间)[,\t ]+(星期|周|节次|课程|教室)/.test(line)) continue;

    // 检测星期几
    const dayMatch = line.match(/(?:星期|周)([一二三四五六日天1-7])/);
    if (dayMatch && DAY_CHAR_MAP[dayMatch[1]]) {
      currentDay = DAY_CHAR_MAP[dayMatch[1]];
    }

    // 检测节次（如 1-2节 / 第3-4节 / 5,6节 / 08:00）
    let slot = 0;
    const secMatch = line.match(/(?:第)?(\d{1,2})\s*[-~～,，到至]\s*(\d{1,2})\s*节?/);
    const singleSecMatch = line.match(/第(\d{1,2})节/);
    const timeMatch = line.match(/(\d{1,2}):(\d{2})/);

    if (secMatch) {
      slot = sectionNumToSlot(Number(secMatch[1]));
    } else if (singleSecMatch) {
      slot = sectionNumToSlot(Number(singleSecMatch[1]));
    } else if (timeMatch) {
      slot = hourToSlot(Number(timeMatch[1]), Number(timeMatch[2]));
    }

    if (!currentDay || !slot) continue;

    // 清理掉星期、节次、周数（如 1-16周）后，提取课程名和教室
    const cleaned = line
      .replace(/(?:星期|周)[一二三四五六日天1-7]/g, ' ')
      .replace(/(?:第)?\d{1,2}\s*[-~～,，到至]\s*\d{1,2}\s*节?/g, ' ')
      .replace(/第\d{1,2}节/g, ' ')
      .replace(/\d{1,2}:\d{2}(?:\s*[-~]\s*\d{1,2}:\d{2})?/g, ' ')
      .replace(/\(?\d{1,2}\s*[-~]\s*\d{1,2}周\)?/g, ' ')
      .replace(/[\t,，;；|｜]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleaned) continue;
    const tokens = cleaned.split(' ').filter(Boolean);
    const name = tokens[0] || '';
    const location = tokens.slice(1).join(' ') || '待定教室';

    if (name.length >= 2) {
      results.push({ day: currentDay, slot, name, location });
    }
  }

  return dedupeCourses(results);
}

export function parseScheduleFile(filename: string, content: string): ParsedCourse[] {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.ics') || content.includes('BEGIN:VCALENDAR')) {
    return parseIcsSchedule(content);
  }
  if (lower.endsWith('.html') || lower.endsWith('.htm') || /<table[\s>]/i.test(content)) {
    return parseHtmlSchedule(content);
  }
  return parsePlainTextSchedule(content);
}

export function buildCoursesForRoommate(
  roommateId: string,
  parsed: ParsedCourse[],
): CourseItem[] {
  const base = Date.now();
  return parsed.map((p, idx) => ({
    id: `c-${base}-${idx}`,
    roommateId,
    date: p.date,
    day: p.day,
    slot: p.slot,
    name: p.name,
    location: p.location,
  }));
}
