    'use strict';

    // =========================================================================
    // 1. NÚCLEO PURO TESTEABLE (LyraCore: constantes, tiempo, parsers, lógica)
    // =========================================================================
    window.LyraCore = (() => {
      const PRIORITY_RANK = { alta: 3, media: 2, baja: 1 };
      const DAY_KEYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
      const DAY_FULL_NAMES = {
        Lun: 'Lunes', Mar: 'Martes', 'Mié': 'Miércoles',
        Jue: 'Jueves', Vie: 'Viernes', 'Sáb': 'Sábado', Dom: 'Domingo'
      };
      const MONTH_NAMES = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
      ];
      const SIDEBAR_MODES = ['auto', 'full', 'rail', 'cat'];
      const CAT_SIZES = ['auto', 'sm', 'md', 'lg'];
      const SIZE_PRESETS = {
        mini:      { label: 'Mini',        tag: 'Mini',   w: 500,  h: 320, wideW: 720,  wideH: 350, autoSidebar: 'rail' },
        subtle:    { label: 'Sutil',       tag: 'Sutil',  w: 620,  h: 380, wideW: 800,  wideH: 400, autoSidebar: 'rail' },
        light:     { label: 'Ligero',      tag: 'Ligero', w: 720,  h: 420, wideW: 880,  wideH: 440, autoSidebar: 'full' },
        balanced:  { label: 'Equilibrado', tag: 'Equil.', w: 820,  h: 465, wideW: 940,  wideH: 490, autoSidebar: 'full' },
        comfort:   { label: 'Confort',     tag: 'Conf.',  w: 910,  h: 505, wideW: 980,  wideH: 520, autoSidebar: 'full' },
        panoramic: { label: 'Panorámico',  tag: 'Panor.', w: 1020, h: 555, wideW: 1040, wideH: 560, autoSidebar: 'full' }
      };
      Object.values(SIZE_PRESETS).forEach(p => { p.dims = `${p.w} × ${p.h} px`; });

      const DEFAULT_CURRICULUM = [
        { code: 'MAT-101', name: 'Cálculo I',            cycle: 1, credits: 4, prereqs: [],                     defaultStatus: 'approved',    x: 12,  y: 18 },
        { code: 'PRG-102', name: 'Algoritmos IA',        cycle: 1, credits: 4, prereqs: [],                     defaultStatus: 'approved',    x: 12,  y: 98 },
        { code: 'ETI-103', name: 'Ética Digital',        cycle: 1, credits: 2, prereqs: [],                     defaultStatus: 'approved',    x: 12,  y: 178 },
        { code: 'MAT-204', name: 'Cálculo II',           cycle: 2, credits: 4, prereqs: ['MAT-101'],            defaultStatus: 'in_progress', x: 152, y: 18 },
        { code: 'ALG-201', name: 'Álgebra Lineal IA',    cycle: 2, credits: 4, prereqs: ['MAT-101'],            defaultStatus: 'approved',    x: 152, y: 98 },
        { code: 'EST-205', name: 'Estad. Bayesiana',     cycle: 2, credits: 3, prereqs: ['MAT-101', 'PRG-102'], defaultStatus: 'in_progress', x: 152, y: 178 },
        { code: 'AIA-301', name: 'IA Aplicada',          cycle: 3, credits: 4, prereqs: ['PRG-102', 'ALG-201'], defaultStatus: 'in_progress', x: 296, y: 58 },
        { code: 'ARQ-304', name: 'Arq. de Datos',        cycle: 3, credits: 4, prereqs: ['PRG-102'],            defaultStatus: 'in_progress', x: 296, y: 158 },
        { code: 'VIS-306', name: 'Visión Computacional', cycle: 4, credits: 4, prereqs: ['AIA-301', 'ALG-201'], defaultStatus: 'pending',     x: 442, y: 32 },
        { code: 'PLN-307', name: 'Proc. Lenguaje',       cycle: 4, credits: 3, prereqs: ['AIA-301', 'EST-205'], defaultStatus: 'pending',     x: 442, y: 128 },
        { code: 'AIA-402', name: 'Deep Learning',        cycle: 5, credits: 4, prereqs: ['MAT-204', 'AIA-301'], defaultStatus: 'pending',     x: 582, y: 66 },
        { code: 'PRY-499', name: 'Proyecto IA',          cycle: 5, credits: 5, prereqs: ['AIA-402', 'ARQ-304'], defaultStatus: 'pending',     x: 582, y: 156 }
      ];

      // ---- Tiempo y Calendario ----
      function parseHHMMToMinutes(hhmm) {
        if (!hhmm || typeof hhmm !== 'string') return null;
        const m = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
        if (!m) return null;
        const h = Number(m[1]);
        const min = Number(m[2]);
        if (h < 0 || h > 23 || min < 0 || min > 59) return null;
        return h * 60 + min;
      }

      function minutesToHHMM(minTotal) {
        const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(minTotal)));
        const hh = Math.floor(clamped / 60);
        const mm = clamped % 60;
        return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      }

      function toLocalDateISO(d) {
        const yr = d.getFullYear();
        const mo = String(d.getMonth() + 1).padStart(2, '0');
        const da = String(d.getDate()).padStart(2, '0');
        return `${yr}-${mo}-${da}`;
      }

      function getReferenceContext(nowInput = new Date(), simClock = 'realtime', simDayKey = 'realtime') {
        const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
        const jsDay = now.getDay();
        const realDayKey = jsDay === 0 ? 'Dom' : DAY_KEYS[jsDay - 1];
        const useSimDay = simDayKey && simDayKey !== 'realtime' && DAY_KEYS.includes(simDayKey);
        const dayKey = useSimDay ? simDayKey : realDayKey;

        const useSimClock = simClock && simClock !== 'realtime' && /^\d{2}:\d{2}$/.test(simClock);
        const hh = useSimClock ? Number(simClock.slice(0, 2)) : now.getHours();
        const mm = useSimClock ? Number(simClock.slice(3, 5)) : now.getMinutes();

        const refDateObj = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0, 0);
        return {
          dayKey,
          minutesOfDay: hh * 60 + mm,
          timeLabel: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
          dateISO: toLocalDateISO(now),
          timestamp: refDateObj.getTime(),
          year: now.getFullYear(),
          monthIndex: now.getMonth(),
          dayOfMonth: now.getDate(),
          isSimulated: Boolean(useSimClock || useSimDay)
        };
      }

      function buildMonthCalendarMatrix(year, monthIndex, schedule, tasks, todayDate = new Date()) {
        const firstOfMonth = new Date(year, monthIndex, 1);
        const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
        const leadingEmpty = (firstOfMonth.getDay() + 6) % 7; // 0 = Lunes .. 6 = Domingo
        const todayISO = toLocalDateISO(todayDate);
        const tasksByDate = {};
        (tasks || []).forEach(t => {
          if (!t.done && t.deadline && typeof t.deadline === 'string') {
            const key = t.deadline.slice(0, 10);
            if (!tasksByDate[key]) tasksByDate[key] = [];
            tasksByDate[key].push(t);
          }
        });

        const cells = [];
        for (let i = 0; i < leadingEmpty; i++) {
          cells.push({ day: null, dateISO: null, isCurrentMonth: false, isToday: false, weekdayKey: DAY_KEYS[i], classesCount: 0, tasksDue: [] });
        }
        for (let d = 1; d <= daysInMonth; d++) {
          const dt = new Date(year, monthIndex, d);
          const weekdayKey = DAY_KEYS[(dt.getDay() + 6) % 7];
          const dateISO = toLocalDateISO(dt);
          const classesCount = getClassesForDay(schedule, weekdayKey, dateISO).length;
          cells.push({
            day: d,
            dateISO,
            isCurrentMonth: true,
            isToday: dateISO === todayISO,
            weekdayKey,
            classesCount,
            tasksDue: tasksByDate[dateISO] || []
          });
        }
        return {
          year,
          monthIndex,
          monthLabel: `${MONTH_NAMES[monthIndex]} ${year}`,
          leadingEmpty,
          daysInMonth,
          cells
        };
      }

      // ---- Importador / Exportador OOXML & RFC-4180 ----
      function excelSerialToHHMM(serialVal) {
        const num = Number(serialVal);
        if (!Number.isFinite(num)) return null;
        const frac = num - Math.floor(num);
        const totalMinutes = Math.round(frac * 24 * 60);
        const hh = Math.floor(totalMinutes / 60) % 24;
        const mm = totalMinutes % 60;
        return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      }

      function normalizeTimeCell(rawCell) {
        if (rawCell === null || rawCell === undefined) return null;
        const str = String(rawCell).trim();
        if (!str) return null;
        if (/^0?\.\d+$/.test(str) || (/^\d+(\.\d+)?$/.test(str) && Number(str) < 1 && Number(str) >= 0)) {
          return excelSerialToHHMM(Number(str));
        }
        const ampmMatch = str.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?$/i);
        if (ampmMatch) {
          let h = Number(ampmMatch[1]);
          const m = Number(ampmMatch[2]);
          const meridiem = (ampmMatch[3] || '').toLowerCase();
          if (meridiem === 'pm' && h < 12) h += 12;
          if (meridiem === 'am' && h === 12) h = 0;
          if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
            return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
          }
        }
        return null;
      }

      function parseTimeRangeCell(rawRange) {
        if (!rawRange) return null;
        // Separadores seguros: guiones o palabra completa 'a'/'hasta'/'al' (no parte dentro de am/pm)
        const parts = String(rawRange)
          .split(/\s*(?:-|–|—|\ba\b|\bhasta\b|\bal\b)\s*/i)
          .map(p => p.trim())
          .filter(Boolean);
        if (parts.length < 2) return null;
        const start = normalizeTimeCell(parts[0]);
        const end = normalizeTimeCell(parts[1]);
        if (!start || !end) return null;
        return { start, end };
      }

      function normalizeDayName(rawDay) {
        if (!rawDay) return null;
        const clean = String(rawDay).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (clean.startsWith('lun') || clean === 'l' || clean === 'mon') return 'Lun';
        if (clean.startsWith('mar') || clean === 'm' || clean === 'tue') return 'Mar';
        if (clean.startsWith('mie') || clean === 'x' || clean === 'wed') return 'Mié';
        if (clean.startsWith('jue') || clean === 'j' || clean === 'thu') return 'Jue';
        if (clean.startsWith('vie') || clean === 'v' || clean === 'fri') return 'Vie';
        if (clean.startsWith('sab') || clean === 's' || clean === 'sat') return 'Sáb';
        if (clean.startsWith('dom') || clean === 'd' || clean === 'sun') return 'Dom';
        return null;
      }

      function parseRFC4180Csv(text) {
        const rows = [];
        let row = [];
        let field = '';
        let inQuotes = false;

        const firstLine = String(text || '').split(/\r?\n/)[0] || '';
        const semiCount = (firstLine.match(/;/g) || []).length;
        const commaCount = (firstLine.match(/,/g) || []).length;
        const tabCount = (firstLine.match(/\t/g) || []).length;
        const delimiter = tabCount > semiCount && tabCount > commaCount ? '\t' : (semiCount > commaCount ? ';' : ',');

        for (let i = 0; i < text.length; i++) {
          const ch = text[i];
          const next = text[i + 1];
          if (inQuotes) {
            if (ch === '"' && next === '"') { field += '"'; i++; }
            else if (ch === '"') { inQuotes = false; }
            else { field += ch; }
          } else if (ch === '"') {
            inQuotes = true;
          } else if (ch === delimiter) {
            row.push(field.trim());
            field = '';
          } else if (ch === '\r' && next === '\n') {
            row.push(field.trim());
            rows.push(row);
            row = []; field = ''; i++;
          } else if (ch === '\n' || ch === '\r') {
            row.push(field.trim());
            rows.push(row);
            row = []; field = '';
          } else {
            field += ch;
          }
        }
        if (field.length > 0 || row.length > 0) {
          row.push(field.trim());
          rows.push(row);
        }
        return rows.filter(r => r.some(cell => cell.length > 0));
      }

      async function extractRowsFromXlsxBuffer(arrayBuffer) {
        const bytes = new Uint8Array(arrayBuffer);
        const view = new DataView(arrayBuffer);
        let eocdOffset = -1;
        for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
          if (view.getUint32(i, true) === 0x06054b50) { eocdOffset = i; break; }
        }
        if (eocdOffset === -1) throw new Error('Archivo ZIP/XLSX inválido o corrupto.');

        const cdSize = view.getUint32(eocdOffset + 12, true);
        const cdOffset = view.getUint32(eocdOffset + 16, true);
        const decoder = new TextDecoder('utf-8');
        const entries = {};

        let ptr = cdOffset;
        while (ptr < cdOffset + cdSize) {
          if (view.getUint32(ptr, true) !== 0x02014b50) break;
          const compression = view.getUint16(ptr + 10, true);
          const compSize = view.getUint32(ptr + 20, true);
          const nameLen = view.getUint16(ptr + 28, true);
          const extraLen = view.getUint16(ptr + 30, true);
          const commentLen = view.getUint16(ptr + 32, true);
          const localHeaderOffset = view.getUint32(ptr + 42, true);
          const entryName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
          entries[entryName] = { compression, compSize, localHeaderOffset };
          ptr += 46 + nameLen + extraLen + commentLen;
        }

        async function readZipEntryText(entryName) {
          const entry = entries[entryName];
          if (!entry) return null;
          const lh = entry.localHeaderOffset;
          if (view.getUint32(lh, true) !== 0x04034b50) return null;
          const fnLen = view.getUint16(lh + 26, true);
          const exLen = view.getUint16(lh + 28, true);
          const dataStart = lh + 30 + fnLen + exLen;
          const compressedSlice = bytes.subarray(dataStart, dataStart + entry.compSize);
          if (entry.compression === 0) return decoder.decode(compressedSlice);
          if (entry.compression === 8 && typeof DecompressionStream !== 'undefined') {
            const ds = new DecompressionStream('deflate-raw');
            const writer = ds.writable.getWriter();
            writer.write(compressedSlice);
            writer.close();
            const decompressedBuf = await new Response(ds.readable).arrayBuffer();
            return decoder.decode(decompressedBuf);
          }
          throw new Error('Compresión ZIP no soportada en este entorno.');
        }

        const xmlParser = new DOMParser();
        // Resolver dinámicamente la primera hoja desde workbook.xml y rels si existe
        let targetSheetPath = 'xl/worksheets/sheet1.xml';
        const workbookXml = await readZipEntryText('xl/workbook.xml');
        const relsXml = await readZipEntryText('xl/_rels/workbook.xml.rels');
        if (workbookXml && relsXml) {
          const wbDoc = xmlParser.parseFromString(workbookXml, 'application/xml');
          const relsDoc = xmlParser.parseFromString(relsXml, 'application/xml');
          const firstSheet = wbDoc.querySelector('sheet');
          if (firstSheet) {
            const rid = firstSheet.getAttribute('r:id') || firstSheet.getAttribute('id');
            if (rid) {
              relsDoc.querySelectorAll('Relationship').forEach(rel => {
                if (rel.getAttribute('Id') === rid) {
                  const target = (rel.getAttribute('Target') || '').replace(/^\/+/, '');
                  if (target) targetSheetPath = target.startsWith('xl/') ? target : `xl/${target}`;
                }
              });
            }
          }
        }
        if (!entries[targetSheetPath]) {
          const anySheet = Object.keys(entries).find(k => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k));
          if (anySheet) targetSheetPath = anySheet;
        }

        const sharedStringsXml = await readZipEntryText('xl/sharedStrings.xml');
        const sheetXml = await readZipEntryText(targetSheetPath);
        if (!sheetXml) throw new Error('No se encontró ninguna hoja de cálculo válida en el .xlsx.');

        const sharedStrings = [];
        if (sharedStringsXml) {
          const ssDoc = xmlParser.parseFromString(sharedStringsXml, 'application/xml');
          ssDoc.querySelectorAll('si').forEach(si => {
            let combined = '';
            si.querySelectorAll('t').forEach(t => { combined += t.textContent || ''; });
            sharedStrings.push(combined);
          });
        }

        const sheetDoc = xmlParser.parseFromString(sheetXml, 'application/xml');
        const matrix = [];
        const colLettersToIndex = (ref) => {
          const letters = (ref || '').replace(/[^A-Z]/gi, '').toUpperCase();
          let idx = 0;
          for (let i = 0; i < letters.length; i++) idx = idx * 26 + (letters.charCodeAt(i) - 64);
          return Math.max(0, idx - 1);
        };

        sheetDoc.querySelectorAll('sheetData > row').forEach(rowEl => {
          const rowArr = [];
          rowEl.querySelectorAll('c').forEach(cellEl => {
            const colIdx = colLettersToIndex(cellEl.getAttribute('r') || '');
            const cellType = cellEl.getAttribute('t') || '';
            const vEl = cellEl.querySelector('v');
            const isEl = cellEl.querySelector('is t');
            let val = '';
            if (cellType === 's' && vEl) {
              const ssIdx = Number(vEl.textContent);
              val = sharedStrings[ssIdx] !== undefined ? sharedStrings[ssIdx] : '';
            } else if (cellType === 'inlineStr' && isEl) {
              val = isEl.textContent || '';
            } else if (vEl) {
              val = vEl.textContent || '';
            }
            rowArr[colIdx] = String(val).trim();
          });
          if (rowArr.some(c => c && c.length > 0)) matrix.push(rowArr);
        });
        return matrix;
      }

      function normalizeMatrixToScheduleDays(matrix, fileName) {
        if (!Array.isArray(matrix) || matrix.length < 2) {
          throw new Error('El archivo no contiene suficientes filas de datos.');
        }
        const headerRow = matrix[0].map(h =>
          String(h || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
        );
        let idxCode = headerRow.findIndex(h => h.includes('cod') || h.includes('sigla'));
        let idxCourse = headerRow.findIndex(h => h.includes('curso') || h.includes('asignatura') || h.includes('materia') || h.includes('nombre'));
        let idxDay = headerRow.findIndex(h => h.includes('dia') || h.includes('day'));
        let idxStart = headerRow.findIndex(h => h.includes('inicio') || h.includes('start') || h.includes('desde'));
        let idxEnd = headerRow.findIndex(h => h.includes('fin') || h.includes('end') || h.includes('hasta'));
        let idxRange = headerRow.findIndex(h => h.includes('hora') || h.includes('bloque') || h.includes('horario'));
        let idxRoom = headerRow.findIndex(h => h.includes('aula') || h.includes('salon') || h.includes('lab'));

        const hasExplicitHeaders = idxCourse !== -1 || idxDay !== -1;
        const startRowIndex = hasExplicitHeaders ? 1 : 0;
        if (!hasExplicitHeaders) {
          idxCourse = 0; idxDay = 1; idxStart = 2; idxEnd = 3; idxRoom = 4;
        }

        const newDays = { Lun: [], Mar: [], 'Mié': [], Jue: [], Vie: [], 'Sáb': [], Dom: [] };
        let importedCount = 0;

        for (let r = startRowIndex; r < matrix.length; r++) {
          const row = matrix[r];
          if (!row || row.length < 2) continue;
          const rawCourse = idxCourse !== -1 ? (row[idxCourse] || '').trim() : '';
          const dayKey = normalizeDayName(idxDay !== -1 ? (row[idxDay] || '').trim() : '');
          let start = idxStart !== -1 ? normalizeTimeCell(row[idxStart]) : null;
          let end = idxEnd !== -1 ? normalizeTimeCell(row[idxEnd]) : null;
          if ((!start || !end) && idxRange !== -1) {
            const parsedRange = parseTimeRangeCell(row[idxRange]);
            if (parsedRange) { start = parsedRange.start; end = parsedRange.end; }
          }
          if (!rawCourse || !dayKey || !start || !end) continue;
          const startMin = parseHHMMToMinutes(start);
          const endMin = parseHHMMToMinutes(end);
          if (startMin === null || endMin === null || endMin <= startMin) continue;

          const code = (idxCode !== -1 && row[idxCode]) ? row[idxCode].trim() : `CUR-${100 + importedCount + 1}`;
          const room = (idxRoom !== -1 && row[idxRoom]) ? row[idxRoom].trim() : '';
          newDays[dayKey].push({ code, name: rawCourse, start, end, room });
          importedCount++;
        }
        if (importedCount === 0) {
          throw new Error('No se hallaron filas válidas (requiere Curso, Día y Hora inicio/fin).');
        }
        DAY_KEYS.forEach(k => {
          newDays[k].sort((a, b) => (parseHHMMToMinutes(a.start) || 0) - (parseHHMMToMinutes(b.start) || 0));
        });
        return { schedule: { sourceLabel: fileName, days: newDays }, importedCount };
      }

      function csvEscape(val) {
        const s = String(val ?? '');
        return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      }

      function exportScheduleToCsv(schedule) {
        const lines = ['Codigo,Curso,Dia,Inicio,Fin,Aula'];
        const daysObj = (schedule && schedule.days) || {};
        DAY_KEYS.forEach(dayKey => {
          (daysObj[dayKey] || []).forEach(cls => {
            lines.push([
              csvEscape(cls.code || ''),
              csvEscape(cls.name || ''),
              csvEscape(DAY_FULL_NAMES[dayKey] || dayKey),
              csvEscape(cls.start || ''),
              csvEscape(cls.end || ''),
              csvEscape(cls.room || '')
            ].join(','));
          });
        });
        return lines.join('\r\n');
      }

      // ---- Horario: Siguiente clase, Huecos futuros y Choques ----
      function getClassesForDay(schedule, dayKey, dateISO) {
        const list = schedule?.forDate && dateISO ? schedule.forDate(dateISO) : (schedule?.days?.[dayKey] || []);
        return [...list].sort((a, b) => (parseHHMMToMinutes(a.start) || 0) - (parseHHMMToMinutes(b.start) || 0));
      }

      function computeNextClassStatusBase(schedule, refCtx) {
        const daysObj = (schedule && schedule.days) || {};
        const allEmpty = schedule?.forDate ?
          !Array.from({ length: 8 }, (_, offset) => schedule.nextDate(refCtx.dateISO, offset)).some(date => schedule.forDate(date).length) :
          DAY_KEYS.every(k => !Array.isArray(daysObj[k]) || daysObj[k].length === 0);
        if (allEmpty) {
          return {
            status: 'empty', title: schedule?.readOnly ? 'Sin clases esta semana' : 'Sin clases registradas', timeText: schedule?.readOnly ? 'Consulta el mes en Horario' : 'Importa o añade un bloque',
            subnote: '', pillShort: 'Sin horario', progressPct: 0, remainingMin: 0, startsInMin: 0
          };
        }

        const todayList = getClassesForDay(schedule, refCtx.dayKey, refCtx.dateISO);
        for (const cls of todayList) {
          const startMin = parseHHMMToMinutes(cls.start);
          const endMin = parseHHMMToMinutes(cls.end);
          if (startMin !== null && endMin !== null && refCtx.minutesOfDay >= startMin && refCtx.minutesOfDay < endMin) {
            const shortName = cls.name.length > 11 ? `${cls.name.slice(0, 10)}…` : cls.name;
            const total = Math.max(1, endMin - startMin);
            const remainingMin = endMin - refCtx.minutesOfDay;
            const progressPct = Math.round(((refCtx.minutesOfDay - startMin) / total) * 100);
            return {
              status: 'ongoing', cls, title: cls.name,
              timeText: `En curso · termina ${cls.end} (${remainingMin}m)`,
              subnote: cls.room ? `${cls.code} · ${cls.room}` : cls.code,
              pillShort: `Ahora · ${shortName}`,
              progressPct, remainingMin, startsInMin: 0
            };
          }
        }

        for (const cls of todayList) {
          const startMin = parseHHMMToMinutes(cls.start);
          if (startMin !== null && startMin > refCtx.minutesOfDay) {
            const shortName = cls.name.length > 11 ? `${cls.name.slice(0, 10)}…` : cls.name;
            const startsInMin = startMin - refCtx.minutesOfDay;
            return {
              status: 'upcoming', cls, title: cls.name,
              timeText: `${cls.start} – ${cls.end} (en ${startsInMin}m)`,
              subnote: cls.room ? `${cls.code} · ${cls.room}` : cls.code,
              pillShort: `${cls.start} · ${shortName}`,
              progressPct: 0, remainingMin: 0, startsInMin
            };
          }
        }

        const currentIdx = DAY_KEYS.indexOf(refCtx.dayKey);
        let nextDayPreview = '';
        for (let offset = 1; offset <= 7; offset++) {
          const nextKey = DAY_KEYS[(currentIdx + offset) % 7];
          const nextDayClasses = getClassesForDay(schedule, nextKey, schedule?.nextDate?.(refCtx.dateISO, offset));
          if (nextDayClasses.length > 0) {
            const first = nextDayClasses[0];
            nextDayPreview = `Próx: ${nextKey} ${first.start} · ${first.name}`;
            break;
          }
        }
        return {
          status: 'finished', title: 'Sin más clases hoy', timeText: 'Jornada completada',
          subnote: nextDayPreview, pillShort: 'Sin más clases',
          progressPct: 100, remainingMin: 0, startsInMin: 0
        };
      }

      function fmtCountdown(min) {
        min = Math.max(0, Math.round(min));
        if (min < 60) return `${min}m`;
        const h = Math.floor(min / 60), m = min % 60;
        if (h < 24) return m ? `${h}h ${m}m` : `${h}h`;
        const d = Math.floor(h / 24), hh = h % 24;
        return hh ? `${d}d ${hh}h` : `${d}d`;
      }

      function computeUpcomingClass(schedule, refCtx) {
        const startIdx = DAY_KEYS.indexOf(refCtx.dayKey);
        for (let offset = 0; offset <= 7; offset++) {
          const dayKey = DAY_KEYS[(startIdx + offset) % 7];
          const dateISO = schedule?.nextDate?.(refCtx.dateISO, offset);
          for (const cls of getClassesForDay(schedule, dayKey, dateISO)) {
            const s = parseHHMMToMinutes(cls.start);
            const e = parseHHMMToMinutes(cls.end);
            if (s === null) continue;
            if (offset === 0 && s <= refCtx.minutesOfDay) continue;
            return {
              cls, name: cls.name, code: cls.code || '', room: cls.room || '', start: cls.start, end: cls.end,
              durationMin: e !== null ? Math.max(0, e - s) : 0, dayKey, dateISO, dayOffset: offset,
              dayLabel: offset === 0 ? 'Hoy' : offset === 1 ? 'Mañana' : DAY_FULL_NAMES[dayKey],
              dayLabelShort: offset === 1 ? 'Mañ' : dayKey,
              startsInMin: offset * 1440 + s - refCtx.minutesOfDay
            };
          }
        }
        return null;
      }

      function computeNextClassStatus(schedule, refCtx) {
        const status = computeNextClassStatusBase(schedule, refCtx);
        const up = computeUpcomingClass(schedule, refCtx);
        const short = (name, size = 11) => (name.length > size ? `${name.slice(0, size - 1)}…` : name);
        status.upcoming = up;
        if (status.status === 'ongoing') {
          status.pillLong = `Ahora · ${short(status.cls.name, 12)} · ${fmtCountdown(status.remainingMin)}`;
        } else if (up) {
          const lead = up.dayOffset === 0 ? '' : `${up.dayLabelShort} `;
          const soon = up.dayOffset === 0 && up.startsInMin <= 90 ? ` · ${fmtCountdown(up.startsInMin)}` : '';
          status.pillLong = `${lead}${up.start} · ${short(up.name, 12)}${soon}`;
        } else {
          status.pillLong = status.pillShort;
        }
        if (status.status === 'upcoming' && status.startsInMin <= 90) {
          status.pillShort = `${short(status.cls.name, 10)} · en ${fmtCountdown(status.startsInMin)}`;
        } else if (status.status === 'finished' && up) {
          status.pillShort = `${up.dayLabelShort} ${up.start} · ${short(up.name, 10)}`;
        }
        return status;
      }

      function computeFreeGapsToday(schedule, refCtx, minGapMinutes = 30) {
        const list = getClassesForDay(schedule, refCtx.dayKey, refCtx.dateISO);
        const dayEndMin = 22 * 60;
        const cursorStart = Math.max(7 * 60, refCtx.minutesOfDay);

        // Fusionar intervalos de clase superpuestos primero
        const merged = [];
        list.forEach(c => {
          const s = parseHHMMToMinutes(c.start);
          const e = parseHHMMToMinutes(c.end);
          if (s === null || e === null || e <= s) return;
          if (merged.length === 0 || s > merged[merged.length - 1].end) {
            merged.push({ start: s, end: e });
          } else {
            merged[merged.length - 1].end = Math.max(merged[merged.length - 1].end, e);
          }
        });

        const gaps = [];
        let cursor = cursorStart;
        for (const blk of merged) {
          if (blk.end <= cursor) continue;
          if (blk.start > cursor) {
            const diff = blk.start - cursor;
            if (diff >= minGapMinutes) {
              gaps.push({ startMin: cursor, endMin: blk.start, start: minutesToHHMM(cursor), end: minutesToHHMM(blk.start), minutes: diff });
            }
          }
          cursor = Math.max(cursor, blk.end);
        }
        if (dayEndMin > cursor && (dayEndMin - cursor) >= minGapMinutes) {
          gaps.push({ startMin: cursor, endMin: dayEndMin, start: minutesToHHMM(cursor), end: minutesToHHMM(dayEndMin), minutes: dayEndMin - cursor });
        }
        return gaps;
      }

      function detectScheduleConflicts(schedule, refCtx) {
        const conflicts = [];
        const monday = schedule?.nextDate && refCtx ? schedule.nextDate(refCtx.dateISO, -DAY_KEYS.indexOf(refCtx.dayKey)) : undefined;
        DAY_KEYS.forEach((dayKey, index) => {
          const list = getClassesForDay(schedule, dayKey, monday ? schedule.nextDate(monday, index) : undefined);
          for (let i = 0; i < list.length; i++) {
            const s1 = parseHHMMToMinutes(list[i].start);
            const e1 = parseHHMMToMinutes(list[i].end);
            if (s1 === null || e1 === null) continue;
            for (let j = i + 1; j < list.length; j++) {
              const s2 = parseHHMMToMinutes(list[j].start);
              const e2 = parseHHMMToMinutes(list[j].end);
              if (s2 === null || e2 === null) continue;
              if (s1 < e2 && s2 < e1) {
                conflicts.push({ dayKey, a: list[i], b: list[j] });
              }
            }
          }
        });
        return conflicts;
      }

      // ---- Tareas ----
      function getTaskDueStatus(task, refCtx) {
        if (task.done) return 'done';
        if (!task.deadline) return 'nodate';
        const dTime = new Date(task.deadline).getTime();
        if (Number.isNaN(dTime)) return 'nodate';
        if (dTime < refCtx.timestamp) return 'overdue';
        if (task.deadline.slice(0, 10) === refCtx.dateISO) return 'today';
        return 'upcoming';
      }

      function getNextPriorityDeadlineTask(tasks) {
        const candidates = (tasks || []).filter(t => !t.done && Boolean(t.deadline));
        if (candidates.length === 0) return null;
        candidates.sort((a, b) => {
          const diffPrio = (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
          if (diffPrio !== 0) return diffPrio;
          return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
        });
        return candidates[0];
      }

      function filterAndSortTasks(tasks, { filter = 'pending', search = '', sortBy = 'smart', refCtx }) {
        const q = (search || '').trim().toLowerCase();
        const filtered = (tasks || []).filter(t => {
          if (q && !(t.title || '').toLowerCase().includes(q) && !(t.courseCode || '').toLowerCase().includes(q)) return false;
          const due = getTaskDueStatus(t, refCtx);
          if (filter === 'pending') return !t.done;
          if (filter === 'done') return Boolean(t.done);
          if (filter === 'urgent') return !t.done && (due === 'overdue' || due === 'today' || t.priority === 'alta');
          return true;
        });

        return [...filtered].sort((a, b) => {
          if (sortBy === 'recent') return (b.id || 0) - (a.id || 0);
          if (sortBy === 'deadline') {
            const ta = a.deadline ? new Date(a.deadline).getTime() : Number.MAX_SAFE_INTEGER;
            const tb = b.deadline ? new Date(b.deadline).getTime() : Number.MAX_SAFE_INTEGER;
            return ta - tb;
          }
          if (sortBy === 'priority') {
            const dp = (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
            if (dp !== 0) return dp;
          }
          // 'smart': pendientes primero, luego prioridad, luego vencimiento cercano
          if (Boolean(a.done) !== Boolean(b.done)) return a.done ? 1 : -1;
          const dp = (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
          if (dp !== 0) return dp;
          const ta = a.deadline ? new Date(a.deadline).getTime() : Number.MAX_SAFE_INTEGER;
          const tb = b.deadline ? new Date(b.deadline).getTime() : Number.MAX_SAFE_INTEGER;
          return ta - tb;
        });
      }

      // ---- Mod Focus ----
      function getFocusPlanBreakdown(studyMinutes = 30, breakEnabled = true, breakMinutes = 6) {
        const safeStudy = Math.max(1, Math.min(180, Math.round(Number(studyMinutes) || 30)));
        const safeBreak = Math.max(1, Math.min(60, Math.round(Number(breakMinutes) || 6)));
        const studyTotalSec = safeStudy * 60;
        if (!breakEnabled) {
          return { hasBreak: false, part1Sec: studyTotalSec, breakSec: 0, part2Sec: 0, studyTotalSec, grandTotalSec: studyTotalSec };
        }
        const part1Sec = Math.ceil(studyTotalSec / 2);
        const part2Sec = studyTotalSec - part1Sec;
        const breakSec = safeBreak * 60;
        return { hasBreak: true, part1Sec, breakSec, part2Sec, studyTotalSec, grandTotalSec: studyTotalSec + breakSec };
      }

      const SHORT_TABS = ['hoy', 'tareas', 'focus', 'malla', 'ajustes'];

      function notchDimensions(preset, { wide, dynamic, sidebarWidth, fitHeight = Infinity }) {
        const maxWidth = wide ? preset.wideW : preset.w;
        const maxHeight = wide ? preset.wideH : preset.h;
        if (!dynamic) return { w: maxWidth, h: maxHeight };

        const reference = preset.autoSidebar === 'full' ? 228 : 84;
        return {
          w: Math.min(maxWidth, Math.max(440, maxWidth - Math.max(0, reference - sidebarWidth))),
          h: Math.min(maxHeight, Math.max(210, Math.ceil(fitHeight)))
        };
      }

      function sidebarRows({ dynamic, tab, mode, expanded }) {
        if (!dynamic || mode === 'cat' || tab === 'ajustes') return 0;
        if (!expanded) return 2;
        return SHORT_TABS.includes(tab) ? 3 : 0;
      }

      function focusDayTotals(saved, date) {
        const sameDay = !saved?.focusDay || saved.focusDay === date;
        const count = value => Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
        return {
          focusDay: date,
          dailyStudiedMinutes: sameDay ? count(saved?.dailyStudiedMinutes) : 0,
          completedSessions: sameDay ? count(saved?.completedSessions) : 0
        };
      }

      function computeFocusDisplayState(state) {
        const plan = getFocusPlanBreakdown(state.focusStudyMinutes, state.focusBreakEnabled, state.focusBreakMinutes);
        let remainingCycle = state.focusPhaseRemainingSeconds;
        if (plan.hasBreak) {
          if (state.focusPhase === 'study_part1') remainingCycle += plan.breakSec + plan.part2Sec;
          else if (state.focusPhase === 'break_mid') remainingCycle += plan.part2Sec;
        }
        return { plan, remainingCycle };
      }

      // ---- Malla Curricular ----
      function computeCurriculumState(courses, statusMap = {}) {
        const list = courses || DEFAULT_CURRICULUM;
        const rawStatus = (c) => statusMap[c.code] || c.defaultStatus || 'pending';
        const byCode = {};
        list.forEach(c => { byCode[c.code] = c; });

        const unlocksMap = {};
        list.forEach(c => { unlocksMap[c.code] = []; });
        list.forEach(c => {
          (c.prereqs || []).forEach(p => {
            if (unlocksMap[p]) unlocksMap[p].push(c.code);
          });
        });

        let totalCredits = 0;
        let approvedCredits = 0;
        let inProgressCredits = 0;

        const nodes = list.map(c => {
          totalCredits += c.credits;
          const chosen = rawStatus(c);
          const blockedBy = (c.prereqs || []).filter(p => rawStatus(byCode[p] || { code: p }) !== 'approved');
          let effectiveStatus = chosen;
          if (chosen === 'approved') approvedCredits += c.credits;
          else if (chosen === 'in_progress') inProgressCredits += c.credits;
          else effectiveStatus = blockedBy.length === 0 ? 'available' : 'locked';

          return {
            ...c,
            chosenStatus: chosen,
            effectiveStatus,
            blockedBy,
            unlocks: unlocksMap[c.code] || []
          };
        });

        const progressPct = totalCredits > 0 ? Math.round((approvedCredits / totalCredits) * 100) : 0;
        return { nodes, totalCredits, approvedCredits, inProgressCredits, progressPct };
      }

      // ---- Asistente IA Multicriterio ----
      function computeStudyAdvisorResponse(prompt, snapshot) {
        const q = String(prompt || '').toLowerCase();
        const refCtx = snapshot.refCtx;
        const tasks = snapshot.tasks || [];
        const pending = tasks.filter(t => !t.done);
        const overdue = pending.filter(t => getTaskDueStatus(t, refCtx) === 'overdue');
        const nextTask = getNextPriorityDeadlineTask(tasks);
        const classStatus = computeNextClassStatus(snapshot.schedule, refCtx);
        const gaps = computeFreeGapsToday(snapshot.schedule, refCtx, 25);
        const conflicts = detectScheduleConflicts(snapshot.schedule, refCtx);
        const curr = snapshot.curriculum || computeCurriculumState(DEFAULT_CURRICULUM, {});
        const focusInfo = snapshot.focus || { dailyStudiedMinutes: 0, dailyGoalMinutes: 60 };
        const offlinePrefix = snapshot.isOffline ? '[Modo local] ' : '';

        if (q.includes('priorizar') || q.includes('priorizo') || q.includes('prioridad') || q.includes('entrega') || q.includes('hoy')) {
          if (overdue.length > 0) {
            return {
              text: `${offlinePrefix}Alerta: tienes ${overdue.length} tarea(s) vencida(s), empezando por "${overdue[0].title}". Atiéndela primero con un bloque Focus de 25 min.`,
              actions: [
                { type: 'start-focus', label: 'Focus 25m en esta tarea', payload: { taskId: overdue[0].id, minutes: 25 } },
                { type: 'open-tab', label: 'Ver Tareas', payload: { tab: 'tareas' } }
              ]
            };
          }
          if (nextTask) {
            return {
              text: `${offlinePrefix}Tu máxima prioridad es "${nextTask.title}" (${nextTask.priority.toUpperCase()}). Meta Focus hoy: ${focusInfo.dailyStudiedMinutes}/${focusInfo.dailyGoalMinutes}m.`,
              actions: [
                { type: 'start-focus', label: 'Estudiar 30 min', payload: { taskId: nextTask.id, minutes: 30 } },
                { type: 'add-task', label: '+ Añadir repaso previo', payload: { title: `Avance rápido: ${nextTask.title}`, priority: nextTask.priority } }
              ]
            };
          }
          return {
            text: `${offlinePrefix}No tienes entregas urgentes pendientes (${pending.length} tareas en lista). Buen momento para avanzar créditos o repasar apuntes.`,
            actions: [{ type: 'start-focus', label: 'Bloque Focus 25m', payload: { minutes: 25 } }]
          };
        }

        if (q.includes('hueco') || q.includes('libre') || q.includes('estudiar') || q.includes('ventana')) {
          if (gaps.length > 0) {
            const g = gaps[0];
            const recMin = g.minutes >= 45 ? 30 : 25;
            return {
              text: `${offlinePrefix}Tu próximo hueco real disponible hoy es de ${g.start} a ${g.end} (${g.minutes} min libres). Te recomiendo un bloque Focus de ${recMin} min.`,
              actions: [
                { type: 'start-focus', label: `Programar Focus ${recMin}m`, payload: { minutes: recMin } },
                { type: 'add-task', label: `+ Agendar bloque (${g.start})`, payload: { title: `Estudio en hueco ${g.start}–${g.end}`, priority: 'media' } }
              ]
            };
          }
          return {
            text: `${offlinePrefix}Hoy no quedan huecos mayores a 25 min entre tus clases restantes. Considera estudiar mañana temprano.`,
            actions: [{ type: 'open-tab', label: 'Abrir Horario', payload: { tab: 'horario' } }]
          };
        }

        if (q.includes('malla') || q.includes('curso') || q.includes('crédito') || q.includes('credito') || q.includes('desbloque')) {
          if (snapshot.importedCurriculum) {
            return {
              text: 'Puedes consultar los cursos y requisitos del archivo importado en Malla. El avance académico de tu cuenta está en Mi carrera de Lyra.',
              actions: [{ type: 'open-tab', label: 'Abrir Malla', payload: { tab: 'malla' } }]
            };
          }
          const available = curr.nodes.filter(n => n.effectiveStatus === 'available').map(n => n.code);
          const inProg = curr.nodes.filter(n => n.effectiveStatus === 'in_progress').map(n => n.name);
          return {
            text: `${offlinePrefix}Llevas ${curr.approvedCredits}/${curr.totalCredits} créditos aprobados (${curr.progressPct}%). En curso: ${inProg.join(', ') || 'ninguno'}. Disponibles para llevar: ${available.join(', ') || 'completa los cursos actuales primero'}.`,
            actions: [
              { type: 'open-tab', label: 'Abrir Malla interactiva', payload: { tab: 'malla' } },
              { type: 'add-task', label: '+ Planificar repaso de ciclo', payload: { title: 'Revisar prerrequisitos en Malla', priority: 'baja' } }
            ]
          };
        }

        if (q.includes('carga') || q.includes('semanal') || q.includes('choque')) {
          const daysObj = (snapshot.schedule && snapshot.schedule.days) || {};
          const totalBlocks = DAY_KEYS.reduce((acc, k) => acc + ((daysObj[k] || []).length), 0);
          const conflictMsg = conflicts.length > 0
            ? ` ¡Ojo! Detecté ${conflicts.length} choque(s) de horario (${conflicts[0].dayKey}: ${conflicts[0].a.name} vs ${conflicts[0].b.name}).`
            : ' Sin choques entre tus cursos.';
          return {
            text: `${offlinePrefix}Tu horario "${snapshot.schedule.sourceLabel}" suma ${totalBlocks} bloques semanales y ${pending.length} tarea(s) pendiente(s).${conflictMsg}`,
            actions: [{ type: 'open-tab', label: 'Revisar Semana', payload: { tab: 'horario' } }]
          };
        }

        const classSummary = classStatus.status === 'empty'
          ? 'sin clases registradas'
          : `${classStatus.title} (${classStatus.timeText})`;
        return {
          text: `${offlinePrefix}Estado actual: ${pending.length} tarea(s) pendiente(s), clase: ${classSummary}, progreso Focus hoy: ${focusInfo.dailyStudiedMinutes}/${focusInfo.dailyGoalMinutes}m.`,
          actions: [
            nextTask
              ? { type: 'start-focus', label: `Focus en "${nextTask.title.slice(0, 18)}…"`, payload: { taskId: nextTask.id, minutes: 30 } }
              : { type: 'start-focus', label: 'Iniciar Focus 25m', payload: { minutes: 25 } },
            { type: 'open-tab', label: 'Ver Horario', payload: { tab: 'horario' } }
          ]
        };
      }

      return {
        constants: { PRIORITY_RANK, DAY_KEYS, DAY_FULL_NAMES, MONTH_NAMES, SIDEBAR_MODES, CAT_SIZES, SIZE_PRESETS, DEFAULT_CURRICULUM },
        time: { parseHHMMToMinutes, minutesToHHMM, toLocalDateISO, getReferenceContext, buildMonthCalendarMatrix },
        importer: { excelSerialToHHMM, normalizeTimeCell, parseTimeRangeCell, normalizeDayName, parseRFC4180Csv, extractRowsFromXlsxBuffer, normalizeMatrixToScheduleDays, exportScheduleToCsv },
        schedule: { getClassesForDay, computeNextClassStatus, computeUpcomingClass, fmtCountdown, computeFreeGapsToday, detectScheduleConflicts },
        tasks: { getTaskDueStatus, getNextPriorityDeadlineTask, filterAndSortTasks },
        focus: { getFocusPlanBreakdown, computeFocusDisplayState, focusDayTotals },
        curriculum: { DEFAULT_CURRICULUM, computeCurriculumState },
        layout: { SHORT_TABS, notchDimensions, sidebarRows },
        advisor: { computeStudyAdvisorResponse }
      };
    })();

    // =========================================================================
    // 2. PUENTE NATIVO RUST + TAURI 2
    // =========================================================================
    window.LyraTauriBridge = (() => {
      const isTauri = typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__);
      let lastBounds = { width: 0, height: 0 };
      let shrinkTimer = null;
      let desiredBounds = {};
      const SHRINK_DELAY_MS = 560;

      async function invokeSafe(cmd, payload = {}) {
        if (!isTauri || !window.__TAURI_INTERNALS__.invoke) return null;
        try { return await window.__TAURI_INTERNALS__.invoke(cmd, payload); }
        catch (err) { console.warn('[LyraTauriBridge]', cmd, err); return null; }
      }

      return {
        isTauri: isTauri || Boolean(window.lyraNativeHost),
        async setIgnoreCursorEvents(ignore) {
          return invokeSafe('plugin:window|set_ignore_cursor_events', { ignore: Boolean(ignore) });
        },
        async syncNotchWindowSize(level, dims) {
          if (window.lyraNativeHost) {
            window.LyraDesktop?.layout(level, dims);
            return;
          }
          if (!isTauri) return;
          const dimsMap = {
            0: appState.showCatComments === false ? { width: 170, height: 44 } : { width: 224, height: 52 },
            1: { width: 560, height: 88 },
            2: { width: dims.w + 20, height: dims.h + 20 }
          };
          const target = dimsMap[level] || dimsMap[0];
          if (target.width === desiredBounds.width && target.height === desiredBounds.height) return;
          desiredBounds = target;
          clearTimeout(shrinkTimer);
          shrinkTimer = null;
          const grown = { width: Math.max(target.width, lastBounds.width), height: Math.max(target.height, lastBounds.height) };
          if (grown.width !== lastBounds.width || grown.height !== lastBounds.height) {
            lastBounds = grown;
            invokeSafe('sync_lyra_notch_bounds', grown);
          }
          if (grown.width !== target.width || grown.height !== target.height) {
            shrinkTimer = setTimeout(() => {
              shrinkTimer = null;
              lastBounds = target;
              invokeSafe('sync_lyra_notch_bounds', target);
            }, SHRINK_DELAY_MS);
          }
          return null;
        }
      };
    })();

    // =========================================================================
    // 3. STORE CENTRAL Y PERSISTENCIA UNIFICADA
    // =========================================================================
    // BEGIN LYRA CURRICULUM PARSER
    // Generado con scripts/sync-curriculum-parser.mjs desde el portal de Lyra.
    const portalCurriculum = (() => {
      const MAX_SOURCE=180000
      const clean=v=>String(v??'').trim(),fold=v=>clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),cell=v=>clean(v).replace(/\|/g,'/').replace(/[\r\n]+/g,' ')
      const aliases={code:['codigo','code','id'],name:['curso','asignatura','nombre','name'],credits:['creditos','credito','cr','credits'],cycle:['ciclo','semestre','nivel','cycle'],type:['tipo','type'],requirements:['requisitos','prerrequisitos','requisito','requirements']}
      function extractCurriculum(source){
       if(typeof source!=='string'||source.length>MAX_SOURCE)throw Error('La malla supera los 180 000 caracteres.')
       const rows=[],issues=[];let columns,cycle='',line=0
       for(const raw of source.split(/\r?\n/)){line++;const v=raw.trim();if(!v)continue;const h=v.match(/^#{0,4}\s*(?:ciclo|semestre)\s+(\d{1,2})\b/i);if(h){cycle=h[1];continue}if(/^\|?[\s:|-]+\|?$/.test(v))continue
       const parts=(v.includes('|')?v.replace(/^\||\|$/g,'').split('|'):v.includes(';')?v.split(';'):v.split('\t')).map(clean),header=Object.fromEntries(Object.entries(aliases).map(([k,names])=>[k,parts.findIndex(p=>names.includes(fold(p)))]))
       if(header.name>=0&&header.credits>=0){columns=header;continue}if(!columns){if(!/^#/.test(v))issues.push({line,text:v});continue}
       const get=k=>columns[k]<0?'':parts[columns[k]]||'';if(!get('name')){issues.push({line,text:v});continue}
       rows.push({code:get('code'),name:get('name'),credits:get('credits').replace(',','.'),cycle:get('cycle')||cycle,type:/taller/i.test(get('type')||get('name'))?'taller':/electiv/i.test(get('type')||get('name'))?'electivo':'curso',requirements:get('requirements')});if(rows.length>400)throw Error('Máximo 400 cursos y talleres.')
       }return{rows,issues}
      }
      function validateRows(rows){
       if(!Array.isArray(rows)||!rows.length||rows.length>400)return'Añade entre 1 y 400 cursos.'
       const codes=new Set()
       for(const [i,r]of rows.entries()){
        const prefix=`Fila ${i+1}: `
        if(!r||typeof r!=='object')return prefix+'revisa los datos del curso.'
        const k=fold(r.code)
        if(clean(r.code).length>40||k&&codes.has(k))return prefix+'el código es opcional; si lo incluyes, debe ser único y tener hasta 40 caracteres.'
        if(k)codes.add(k)
        if(clean(r.name).length<2||clean(r.name).length>180)return prefix+'completa el nombre del curso (entre 2 y 180 caracteres).'
        if(!/^\d+(\.\d+)?$/.test(clean(r.credits))||+r.credits>40)return prefix+'completa los créditos con un número entre 0 y 40.'
        if(!/^\d{1,2}$/.test(clean(r.cycle))||+r.cycle>20)return prefix+'completa el ciclo con un número entre 1 y 20 (0 solo para formación adicional).'
        if(clean(r.type)&&!['curso','taller','electivo'].includes(r.type))return prefix+'usa curso, taller o electivo como tipo.'
        if(clean(r.requirements).length>800)return prefix+'reduce los requisitos a un máximo de 800 caracteres.'
       }
       return''
      }
      return { MAX_SOURCE, extractCurriculum, validateRows };
    })();
    // END LYRA CURRICULUM PARSER

    function readPortalCurriculum(source) {
      if (source.length > portalCurriculum.MAX_SOURCE) throw new Error('La malla supera los 180 000 caracteres.');
      const { rows, issues } = portalCurriculum.extractCurriculum(source
        .replace(/^\uFEFF/, '')
        .replace(/^(?:Universidad|Fuente):.*$/gm, ''));
      const issue = portalCurriculum.validateRows(rows);
      if (issue) throw new Error(issue);
      if (issues.length) throw new Error('Usa la tabla Markdown exportada desde Lyra, sin notas adicionales.');
      return rows;
    }

    function restoredCurriculum(value) {
      if (!value || typeof value.name !== 'string' || portalCurriculum.validateRows(value.rows)) return null;
      return value;
    }

    const STORAGE_STATE_KEY = 'lyra_notch_standalone_v3';
    const LEGACY_KEYS = [];
    const { DAY_KEYS, DAY_FULL_NAMES, SIZE_PRESETS, SIDEBAR_MODES, CAT_SIZES, DEFAULT_CURRICULUM } = LyraCore.constants;

    function cloneDeep(obj) { return JSON.parse(JSON.stringify(obj)); }

    function createDefaultSchedule() {
      return {
        sourceLabel: 'Horario Base ESAN',
        days: {
          Lun: [
            { code: 'AIA-301', name: 'Inteligencia Artificial Aplicada', start: '14:00', end: '16:00', room: 'Aula C-304' },
            { code: 'MAT-204', name: 'Cálculo II', start: '16:30', end: '18:30', room: 'Aula B-102' },
            { code: 'ARQ-304', name: 'Arquitectura de Datos', start: '19:00', end: '21:00', room: 'Lab. D-201' }
          ],
          Mar: [
            { code: 'ALG-201', name: 'Álgebra Lineal IA', start: '09:00', end: '11:00', room: 'Aula A-205' },
            { code: 'EST-205', name: 'Estadística Bayesiana', start: '15:00', end: '17:00', room: 'Aula C-108' }
          ],
          'Mié': [
            { code: 'AIA-301', name: 'Inteligencia Artificial Aplicada', start: '14:00', end: '16:00', room: 'Aula C-304' },
            { code: 'ARQ-304', name: 'Arquitectura de Datos', start: '19:00', end: '21:00', room: 'Lab. D-201' }
          ],
          Jue: [
            { code: 'ALG-201', name: 'Álgebra Lineal IA', start: '09:00', end: '11:00', room: 'Aula A-205' },
            { code: 'VIS-306', name: 'Lab. Visión Computacional', start: '16:00', end: '18:00', room: 'Lab. IA-01' }
          ],
          Vie: [
            { code: 'MAT-204', name: 'Cálculo II', start: '10:00', end: '12:00', room: 'Aula B-102' },
            { code: 'SEM-310', name: 'Seminario IA ESAN', start: '15:00', end: '17:00', room: 'Auditorio' }
          ],
          'Sáb': [
            { code: 'PRY-399', name: 'Taller Proyecto Integrador IA', start: '09:00', end: '12:00', room: 'Lab. IA-02' }
          ],
          Dom: []
        }
      };
    }

    function createDefaultTasks() {
      const now = new Date();
      const todayISO = LyraCore.time.toLocalDateISO(now);
      const tmr = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const tmrISO = LyraCore.time.toLocalDateISO(tmr);
      return [
        { id: 101, title: 'Entregar informe de Redes Neuronales', priority: 'alta', deadline: `${todayISO}T18:00`, courseCode: 'AIA-301', done: false, focusMinutesSpent: 0 },
        { id: 102, title: 'Resolver laboratorio de Cálculo II', priority: 'media', deadline: `${tmrISO}T11:30`, courseCode: 'MAT-204', done: false, focusMinutesSpent: 0 },
        { id: 103, title: 'Organizar apuntes de Ética Digital', priority: 'baja', deadline: '', courseCode: 'ETI-103', done: false, focusMinutesSpent: 0 }
      ];
    }

    function createDefaultCurriculumStatuses() {
      const map = {};
      DEFAULT_CURRICULUM.forEach(c => { map[c.code] = c.defaultStatus; });
      return map;
    }

    function loadPersistedState() {
      for (const key of [STORAGE_STATE_KEY, ...LEGACY_KEYS]) {
        try {
          const raw = lyraDemoStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
          }
        } catch (_) { /* intentar la clave anterior */ }
      }
      return null;
    }

    const saved = loadPersistedState();
    const systemPrefersReducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const LEGACY_SIZE_MAP = { small: 'light', medium: 'balanced', large: 'panoramic' };
    const rawSavedSize = saved && saved.notchSize;
    const normalizedSavedSize = Object.hasOwn(SIZE_PRESETS, rawSavedSize) ? rawSavedSize : (Object.hasOwn(LEGACY_SIZE_MAP, rawSavedSize) ? LEGACY_SIZE_MAP[rawSavedSize] : 'balanced');

    const nowInit = new Date();
    const initRef = LyraCore.time.getReferenceContext(nowInit, 'realtime', 'realtime');

    const appState = {
      notchLevel: 0,
      notchSize: normalizedSavedSize,
      showCatComments: saved && typeof saved.showCatComments === 'boolean' ? saved.showCatComments : true,
      sidebarMode: (saved && SIDEBAR_MODES.includes(saved.sidebarMode)) ? saved.sidebarMode : 'auto',
      catSize: (saved && CAT_SIZES.includes(saved.catSize)) ? saved.catSize : 'auto',
      ctxApp: false,
      dynamicSize: (saved && typeof saved.dynamicSize === 'boolean') ? saved.dynamicSize : true,
      optionsBarExpanded: saved?.optionsBarExpanded !== false,
      wideNow: false,
      catPx: 112,
      resolvedSidebarMode: 'full',
      focusConfigCollapsed: (saved && typeof saved.focusConfigCollapsed === 'boolean') ? saved.focusConfigCollapsed : null,
      hoverEnterTimer: null,
      noticeActive: false,
      noticeActionCallback: null,
      autoCollapse: saved && typeof saved.autoCollapse === 'boolean' ? saved.autoCollapse : true,
      reducedMotion: saved && typeof saved.reducedMotion === 'boolean' ? saved.reducedMotion : systemPrefersReducedMotion,
      focusSoundEnabled: saved && typeof saved.focusSoundEnabled === 'boolean' ? saved.focusSoundEnabled : true,
      inactivityMinutes: (saved && Number.isFinite(saved.inactivityMinutes)) ? saved.inactivityMinutes : 30,
      inactivityTimer: null,
      simulatedClock: 'realtime',
      simulatedDayKey: 'realtime',
      isPinned: false,
      isSessionLocked: false,
      isInputFocused: false,
      isOffline: false,
      startMenuOpen: false,
      qaLabOpen: false,
      commandPaletteOpen: false,
      cmdSelectedIdx: 0,
      hoverLeaveTimer: null,
      activeTab: 'hoy',
      scheduleView: 'day',
      selectedScheduleDay: initRef.dayKey,
      calendarYear: initRef.year,
      calendarMonth: initRef.monthIndex,
      selectedCalendarDateISO: initRef.dateISO,
      editingClassRef: null,
      preDrowsyTimer: null,
      sleepStartedAt: null,
      isDraggingOverWindow: false,
      isDraggingOverNotch: false,
      simulatedDragFileName: null,
      windowDragDepth: 0,
      notchDragDepth: 0,
      feedbackTimer: null,
      isPettingCat: false,
      catBondCount: (saved && Number.isFinite(saved.catBondCount)) ? saved.catBondCount : 0,
      customStatusOverride: '',
      overrideGazeX: null,
      overrideGazeY: null,
      shakeLastX: null,
      shakeLastDir: 0,
      shakeDirectionChanges: 0,
      shakeResetTimer: null,

      // Datos académicos
      tasks: (saved && Array.isArray(saved.tasks)) ? saved.tasks : createDefaultTasks(),
      taskFilter: 'pending',
      taskSearch: '',
      taskSort: 'smart',
      editingTaskId: null,
      lastDeletedTask: null,
      schedule: (saved && saved.schedule && saved.schedule.days) ? saved.schedule : createDefaultSchedule(),
      curriculumStatuses: (saved && saved.curriculumStatuses && typeof saved.curriculumStatuses === 'object') ? saved.curriculumStatuses : createDefaultCurriculumStatuses(),
      importedCurriculum: restoredCurriculum(saved?.importedCurriculum),
      curriculumFilter: 'all',
      selectedCourseCode: null,
      chatHistory: (saved && Array.isArray(saved.chatHistory) && saved.chatHistory.length > 0)
        ? saved.chatHistory
        : [{ role: 'ai', text: '¿En qué te ayudo hoy?', actions: [] }],
      chatThreads: restoredThreads(saved?.chatThreads),
      chatThreadId: typeof saved?.chatThreadId === 'string' ? saved.chatThreadId : newThreadId(),

      // Mod Focus
      focusStudyMinutes: (saved && Number.isFinite(saved.focusStudyMinutes)) ? Math.max(1, Math.min(180, Math.round(saved.focusStudyMinutes))) : 25,
      focusBreakEnabled: (saved && typeof saved.focusBreakEnabled === 'boolean') ? saved.focusBreakEnabled : false,
      focusBreakMinutes: (saved && Number.isFinite(saved.focusBreakMinutes)) ? Math.max(1, Math.min(60, Math.round(saved.focusBreakMinutes))) : 6,
      focusTargetTaskId: (saved && saved.focusTargetTaskId) ? Number(saved.focusTargetTaskId) : null,
      focusSpeedMultiplier: 1,
      ...LyraCore.focus.focusDayTotals(saved, initRef.dateISO),
      dailyGoalMinutes: (saved && Number.isFinite(saved.dailyGoalMinutes)) ? saved.dailyGoalMinutes : 60,
      focusHistory: Array.isArray(saved?.focusHistory) ? saved.focusHistory
        .filter(item => item && Number.isFinite(item.minutes) && item.minutes > 0)
        .map(item => ({ ...item, date: item.date || saved.focusDay || initRef.dateISO })) : [],
      focusPhase: 'study_part1',
      focusPhaseTotalSeconds: 0,
      focusFinished: false,
      focusPhaseRemainingSeconds: 0,
      focusAlertSentForPhase: false,
      focusAlertCalloutText: '',
      focusAlertCalloutSuper: false,
      focusResetConfirmArmed: false,
      pomodoroRunning: false,
      pomodoroInterval: null
    };

    // Inicializar tiempos del plan Focus
    (() => {
      const plan = LyraCore.focus.getFocusPlanBreakdown(appState.focusStudyMinutes, appState.focusBreakEnabled, appState.focusBreakMinutes);
      appState.focusPhase = plan.hasBreak ? 'study_part1' : 'study_single';
      appState.focusPhaseTotalSeconds = plan.part1Sec;
      appState.focusPhaseRemainingSeconds = plan.part1Sec;
    })();

    function persistAppState() {
      try {
        const snapshot = {
          notchSize: appState.notchSize,
          showCatComments: appState.showCatComments,
          sidebarMode: appState.sidebarMode,
          catSize: appState.catSize,
          dynamicSize: appState.dynamicSize,
          optionsBarExpanded: appState.optionsBarExpanded,
          focusConfigCollapsed: appState.focusConfigCollapsed,
          autoCollapse: appState.autoCollapse,
          reducedMotion: appState.reducedMotion,
          focusSoundEnabled: appState.focusSoundEnabled,
          inactivityMinutes: appState.inactivityMinutes,
          catBondCount: appState.catBondCount,
          focusStudyMinutes: appState.focusStudyMinutes,
          focusBreakEnabled: appState.focusBreakEnabled,
          focusBreakMinutes: appState.focusBreakMinutes,
          focusTargetTaskId: appState.focusTargetTaskId,
          focusDay: appState.focusDay,
          dailyStudiedMinutes: appState.dailyStudiedMinutes,
          dailyGoalMinutes: appState.dailyGoalMinutes,
          completedSessions: appState.completedSessions,
          focusHistory: appState.focusHistory.slice(0, 12),
          tasks: appState.tasks,
          schedule: appState.schedule,
          curriculumStatuses: appState.curriculumStatuses,
          importedCurriculum: appState.importedCurriculum,
          chatHistory: appState.chatHistory.slice(-30),
          chatThreadId: appState.chatThreadId,
          // Los chats ligados a la cuenta no se escriben en disco.
          chatThreads: appState.chatThreads.filter(t => !isAccountThread(t))
        };
        lyraDemoStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(snapshot));
      } catch (err) {
        console.warn('[Lyra] Error al persistir estado:', err);
      }
    }

    function refreshFocusDay(now = new Date()) {
      const date = LyraCore.time.toLocalDateISO(now);
      if (date === appState.focusDay) return false;
      Object.assign(appState, LyraCore.focus.focusDayTotals(appState, date));
      persistAppState();
      return true;
    }

    function visibleSchedule() {
      return appState.schedule;
    }

    function getCurrentReferenceTime() {
      return window.LyraPreview?.referenceTime() ?? LyraCore.time.getReferenceContext(new Date(), appState.simulatedClock, appState.simulatedDayKey);
    }

    // =========================================================================
    // 4. AUDIO SINTETIZADO 100% OFFLINE (CAMPANA SUAVE PARA FOCUS)
    // =========================================================================
    function playFocusChime(kind = 'phase') {
      if (!appState.focusSoundEnabled || window.LyraQuickSettings?.isQuiet()) return;
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        const ctx = new Ctx();
        const notes = kind === 'complete' ? [523.25, 659.25, 783.99] : [440, 554.37];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = freq;
          const startAt = ctx.currentTime + idx * 0.11;
          gain.gain.setValueAtTime(0.0001, startAt);
          gain.gain.exponentialRampToValueAtTime(0.06, startAt + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.36);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(startAt);
          osc.stop(startAt + 0.38);
        });
      } catch (_) {}
    }
