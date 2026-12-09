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

      function computeNextClassStatus(schedule, refCtx) {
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
                { type: 'start-focus', label: '▶ Focus 25m en esta tarea', payload: { taskId: overdue[0].id, minutes: 25 } },
                { type: 'open-tab', label: '✓ Ver Tareas', payload: { tab: 'tareas' } }
              ]
            };
          }
          if (nextTask) {
            return {
              text: `${offlinePrefix}Tu máxima prioridad es "${nextTask.title}" (${nextTask.priority.toUpperCase()}). Meta Focus hoy: ${focusInfo.dailyStudiedMinutes}/${focusInfo.dailyGoalMinutes}m.`,
              actions: [
                { type: 'start-focus', label: '▶ Focar 30m ahora', payload: { taskId: nextTask.id, minutes: 30 } },
                { type: 'add-task', label: '+ Añadir repaso previo', payload: { title: `Avance rápido: ${nextTask.title}`, priority: nextTask.priority } }
              ]
            };
          }
          return {
            text: `${offlinePrefix}No tienes entregas urgentes pendientes (${pending.length} tareas en lista). Buen momento para avanzar créditos o repasar apuntes.`,
            actions: [{ type: 'start-focus', label: '▶ Bloque Focus 25m', payload: { minutes: 25 } }]
          };
        }

        if (q.includes('hueco') || q.includes('libre') || q.includes('estudiar') || q.includes('ventana')) {
          if (gaps.length > 0) {
            const g = gaps[0];
            const recMin = g.minutes >= 45 ? 30 : 25;
            return {
              text: `${offlinePrefix}Tu próximo hueco real disponible hoy es de ${g.start} a ${g.end} (${g.minutes} min libres). Te recomiendo un bloque Focus de ${recMin} min.`,
              actions: [
                { type: 'start-focus', label: `▶ Programar Focus ${recMin}m`, payload: { minutes: recMin } },
                { type: 'add-task', label: `+ Agendar bloque (${g.start})`, payload: { title: `Estudio en hueco ${g.start}–${g.end}`, priority: 'media' } }
              ]
            };
          }
          return {
            text: `${offlinePrefix}Hoy no quedan huecos mayores a 25 min entre tus clases restantes. Considera estudiar mañana temprano.`,
            actions: [{ type: 'open-tab', label: '📅 Abrir Horario', payload: { tab: 'horario' } }]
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
              { type: 'open-tab', label: '◈ Abrir Malla interactiva', payload: { tab: 'malla' } },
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
            actions: [{ type: 'open-tab', label: '📅 Revisar Semana', payload: { tab: 'horario' } }]
          };
        }

        const classSummary = classStatus.status === 'empty'
          ? 'sin clases registradas'
          : `${classStatus.title} (${classStatus.timeText})`;
        return {
          text: `${offlinePrefix}Estado actual: ${pending.length} tarea(s) pendiente(s), clase: ${classSummary}, progreso Focus hoy: ${focusInfo.dailyStudiedMinutes}/${focusInfo.dailyGoalMinutes}m.`,
          actions: [
            nextTask
              ? { type: 'start-focus', label: `▶ Focus en "${nextTask.title.slice(0, 18)}…"`, payload: { taskId: nextTask.id, minutes: 30 } }
              : { type: 'start-focus', label: '▶ Iniciar Focus 25m', payload: { minutes: 25 } },
            { type: 'open-tab', label: '📅 Ver Horario', payload: { tab: 'horario' } }
          ]
        };
      }

      return {
        constants: { PRIORITY_RANK, DAY_KEYS, DAY_FULL_NAMES, MONTH_NAMES, SIDEBAR_MODES, CAT_SIZES, SIZE_PRESETS, DEFAULT_CURRICULUM },
        time: { parseHHMMToMinutes, minutesToHHMM, toLocalDateISO, getReferenceContext, buildMonthCalendarMatrix },
        importer: { excelSerialToHHMM, normalizeTimeCell, parseTimeRangeCell, normalizeDayName, parseRFC4180Csv, extractRowsFromXlsxBuffer, normalizeMatrixToScheduleDays, exportScheduleToCsv },
        schedule: { getClassesForDay, computeNextClassStatus, computeFreeGapsToday, detectScheduleConflicts },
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
          const raw = localStorage.getItem(key);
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
      focusStudyMinutes: (saved && Number.isFinite(saved.focusStudyMinutes)) ? Math.max(1, Math.min(180, Math.round(saved.focusStudyMinutes))) : 30,
      focusBreakEnabled: (saved && typeof saved.focusBreakEnabled === 'boolean') ? saved.focusBreakEnabled : true,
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
        localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(snapshot));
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
      return window.LyraPreview?.schedule() ?? appState.schedule;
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

    // =========================================================================
    // 5. GEOMETRÍA Y RENDER DE CAT_V2 (FIEL A 1.jpg - 7.jpg)
    // =========================================================================
    const viewportCache = { width: window.innerWidth, height: window.innerHeight, notchCenterX: window.innerWidth * 0.5, notchCenterY: 48, catX: null, catY: null };
    function refreshViewportCache() {
      viewportCache.width = window.innerWidth;
      viewportCache.height = window.innerHeight;
      const notchEl = document.getElementById('lyraNotch');
      if (notchEl) {
        const rect = notchEl.getBoundingClientRect();
        viewportCache.notchCenterX = rect.left + rect.width * 0.5;
        viewportCache.notchCenterY = rect.top + Math.min(rect.height * 0.5, 65);
        const catId = appState.notchLevel === 0 ? 'catCanvasMiniSlot' :
          appState.notchLevel === 1 ? 'catCanvasHoverSlot' :
          appState.activeTab === 'asistente' ? 'aiCatHeader' : 'catCanvasMainSlot';
        const cat = document.getElementById(catId)?.getBoundingClientRect();
        viewportCache.catX = cat?.width ? cat.left + cat.width / 2 : null;
        viewportCache.catY = cat?.height ? cat.top + cat.height / 2 : null;
      }
    }
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => refreshViewportCache());
      window.addEventListener('DOMContentLoaded', () => { const n = document.getElementById('lyraNotch'); if (n) ro.observe(n); });
    }
    window.addEventListener('resize', () => {
      refreshViewportCache();
      if (!window.LyraTauriBridge.isTauri && appState.notchLevel === 2) syncNotchSizeClasses();
    });

    const animMachine = { currentState: 'idle', lockUntil: 0, queuedState: null, onCompleteCallback: null };
    const renderLoopController = { rafId: null, isPaused: false, lastFrameTime: performance.now() };
    const stateMetadata = {
      idle:      { label: 'Observando tu entorno',    dot: 'dot-white' },
      thinking:  { label: 'Analizando ideas...',      dot: 'dot-sky' },
      dizzy:     { label: '¡Me mareo con tanto giro!', dot: 'dot-sky' },
      cozy:      { label: 'Modo esponjoso y tibio ~', dot: 'dot-amber' },
      drowsy:    { label: 'Bostezando de sueño ~',    dot: 'dot-indigo' },
      sleep:     { label: 'Tomando su siesta',        dot: 'dot-indigo' },
      startled:  { label: '¡Miau! ¡Qué susto!',       dot: 'dot-rose' },
      mischief:  { label: '¿Por qué me despiertas?',  dot: 'dot-amber' },
      calm_wake: { label: 'Despertando tranquilo ~',  dot: 'dot-emerald' },
      focus:     { label: 'Enfoque profundo',         dot: 'dot-lime' },
      coffee:    { label: 'Descanso con café ☕',     dot: 'dot-amber' },
      celebrate: { label: '¡Excelente logro!',        dot: 'dot-lime' },
      urgent:    { label: '¡Atención académica!',     dot: 'dot-amber' },
      reading:   { label: 'Escaneando horario...',    dot: 'dot-emerald' },
      offline:   { label: 'Modo sin conexión',        dot: 'dot-zinc' }
    };

    function wakeRenderLoop() {
      const ecoBadge = document.getElementById('ecoSleepBadge');
      if (ecoBadge) ecoBadge.classList.add('hidden');
      if (renderLoopController.isPaused || renderLoopController.rafId === null) {
        renderLoopController.isPaused = false;
        renderLoopController.lastFrameTime = performance.now();
        renderLoopController.rafId = requestAnimationFrame(animationTick);
      }
    }

    function pauseRenderLoopInDeepSleep() {
      if (renderLoopController.rafId !== null) { cancelAnimationFrame(renderLoopController.rafId); renderLoopController.rafId = null; }
      renderLoopController.isPaused = true;
      const ecoBadge = document.getElementById('ecoSleepBadge');
      if (ecoBadge) ecoBadge.classList.remove('hidden');
    }

    function applyStateVisualBadges(stateName) {
      const meta = stateMetadata[stateName] || stateMetadata.idle;
      const caption = appState.isPettingCat ? 'Ronroneando feliz...' : (appState.customStatusOverride || meta.label);
      const classStatus = LyraCore.schedule.computeNextClassStatus(visibleSchedule(), getCurrentReferenceTime());
      const isBreakPhase = appState.focusPhase === 'break_mid';
      const pillText = appState.isSessionLocked
        ? 'Sesión bloqueada'
        : appState.pomodoroRunning
          ? `${isBreakPhase ? 'Café' : 'Focus'} · ${formatTime(appState.focusPhaseRemainingSeconds)}`
          : (appState.showCatComments && (stateName === 'sleep' || stateName === 'drowsy'))
            ? meta.label
            : classStatus.pillShort;

      document.getElementById('labelLevel0').textContent = pillText;
      document.getElementById('titleLevel1').textContent = appState.showCatComments ? caption : 'Lyra';
      const statusRow = document.getElementById('sidebarStatusRow');
      if (statusRow) statusRow.classList.toggle('hidden', !appState.showCatComments);
      document.getElementById('statusLevel2').textContent = caption;
      setAiMoodUI(stateName);
      document.getElementById('catCanvasMainSlot').dataset.mood = stateName;
      document.getElementById('lyraNotch').dataset.catState = stateName;
    }

    function requestCatState(nextState, options = {}) {
      const { lockMs = 0, nextAfterLock = null, onComplete = null, forceOverrideSleep = false, customCaption = '', superCelebrate = false } = options;
      const now = performance.now();
      wakeRenderLoop();

      v2Spring.superCelebrateTarget = (nextState === 'celebrate' && superCelebrate) ? 1.0 : 0.0;
      if (customCaption) appState.customStatusOverride = customCaption;

      if (now < animMachine.lockUntil) {
        animMachine.queuedState = nextState;
        if (onComplete) animMachine.onCompleteCallback = onComplete;
        return;
      }
      if (!customCaption) appState.customStatusOverride = '';
      animMachine.currentState = nextState;
      animMachine.queuedState = nextAfterLock;
      animMachine.onCompleteCallback = onComplete;
      animMachine.lockUntil = lockMs > 0 ? now + lockMs : 0;

      if (nextState === 'sleep') {
        if (!appState.sleepStartedAt) appState.sleepStartedAt = Date.now();
      } else if (forceOverrideSleep || nextState !== 'drowsy') {
        appState.sleepStartedAt = null;
      }
      applyStateVisualBadges(nextState);
    }

    function tickAnimationLockQueue(now) {
      if (animMachine.lockUntil > 0 && now >= animMachine.lockUntil) {
        animMachine.lockUntil = 0;
        appState.customStatusOverride = '';
        v2Spring.superCelebrateTarget = 0.0;
        const cb = animMachine.onCompleteCallback;
        const queued = animMachine.queuedState;
        animMachine.onCompleteCallback = null;
        animMachine.queuedState = null;
        if (cb) cb();
        else if (queued) requestCatState(queued);
        else requestCatState(resolveDefaultRestingState());
      }
    }

    function resolveDefaultRestingState() {
      if (appState.isSessionLocked) return 'sleep';
      if (appState.isDraggingOverWindow || appState.isDraggingOverNotch) return 'reading';
      if (appState.isOffline) return 'offline';
      if (appState.isInputFocused) return appState.activeTab === 'asistente' ? 'idle' : 'thinking';
      if (appState.pomodoroRunning) return appState.focusPhase === 'break_mid' ? 'coffee' : 'focus';
      if (appState.activeTab === 'focus') return appState.focusPhase === 'break_mid' ? 'coffee' : 'focus';
      const attitude = window.LyraPreview?.mascotAttitude();
      if (attitude === 'calm') return 'cozy';
      if (attitude === 'playful') return 'mischief';
      return 'idle';
    }

    let catExpression;
    let expressionTimer;
    function reactCat(expression, duration = 800) {
      clearTimeout(expressionTimer);
      catExpression = expression;
      document.getElementById('lyraNotch').dataset.expression = expression || '';
      wakeRenderLoop();
      if (expression) expressionTimer = setTimeout(() => reactCat(null), duration);
    }

    const v2Spring = {
      time: 0, mouseX: 0, mouseY: 0, lookX: 0, lookY: 0, lookVelX: 0, lookVelY: 0,
      headTilt: -0.09, squashX: 1.0, squashY: 1.0, offsetY: 0,
      earPerk: 0.0, earNotchOpen: 1.0, fangsAmount: 1.0, whiskersAmount: 1.0,
      spiralAmount: 0.0, dizzyAmount: 0.0, cozyAmount: 0.0, drowsyAmount: 0.0,
      sleepAmount: 0.0, splatterAmount: 0.0, mischiefAmount: 0.0, calmWakeAmount: 0.0,
      focusAmount: 0.0, coffeeAmount: 0.0, celebrateAmount: 0.0, superCelebrate: 0.0,
      superCelebrateTarget: 0.0, urgentAmount: 0.0, readingAmount: 0.0, offlineAmount: 0.0,
      purrAmount: 0.0, sipBlend: 0.0, blinkTimer: 0, isBlinking: false,
      curious: 0, writing: 0, puzzled: 0
    };

    window.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      if (animMachine.currentState !== 'sleep') wakeRenderLoop();
      v2Spring.mouseX = Math.tanh((event.clientX - (viewportCache.catX ?? viewportCache.notchCenterX)) / 110);
      v2Spring.mouseY = Math.tanh((event.clientY - (viewportCache.catY ?? viewportCache.notchCenterY)) / 155);
    }, { passive: true });

    function getCatV2PoseTargets(stateName) {
      const base = {
        headTilt: -0.09, squashX: 1.0, squashY: 1.0, offsetY: 0,
        earPerk: 0.0, earNotchOpen: 1.0, fangsAmount: 1.0, whiskersAmount: 1.0,
        spiralAmount: 0, dizzyAmount: 0, cozyAmount: 0, drowsyAmount: 0,
        sleepAmount: 0, splatterAmount: 0, mischiefAmount: 0, calmWakeAmount: 0,
        focusAmount: 0, coffeeAmount: 0, celebrateAmount: 0, urgentAmount: 0,
        readingAmount: 0, offlineAmount: 0
      };
      switch (stateName) {
        case 'thinking':  return { ...base, headTilt: -0.14, squashX: 0.985, squashY: 1.025, offsetY: -1, spiralAmount: 1 };
        case 'dizzy':     return { ...base, headTilt: -0.06, squashX: 1.02, squashY: 0.98, offsetY: -0.5, dizzyAmount: 1 };
        case 'cozy':      return { ...base, headTilt: 0.02, squashX: 1.12, squashY: 0.94, offsetY: 1.5, earPerk: -0.18, fangsAmount: 0.0, whiskersAmount: 0.0, cozyAmount: 1 };
        case 'drowsy':    return { ...base, headTilt: 0.05, squashX: 0.95, squashY: 1.06, offsetY: 1, earPerk: -0.14, drowsyAmount: 1 };
        case 'sleep':     return { ...base, headTilt: 0.10, squashX: 1.11, squashY: 0.89, offsetY: 2.5, earPerk: -0.20, sleepAmount: 1 };
        case 'startled':  return { ...base, headTilt: 0.03, squashX: 1.12, squashY: 1.12, offsetY: -2.0, whiskersAmount: 0.1, fangsAmount: 0.2, splatterAmount: 1 };
        case 'mischief':  return { ...base, headTilt: -0.13, squashX: 1.04, squashY: 0.97, offsetY: 1, fangsAmount: 1.16, mischiefAmount: 1 };
        case 'calm_wake': return { ...base, headTilt: 0.07, squashX: 0.93, squashY: 1.08, offsetY: -1.5, earPerk: 0.16, calmWakeAmount: 1 };
        case 'focus':     return { ...base, headTilt: -0.02, squashX: 1.0, squashY: 1.0, offsetY: 0, earPerk: 0.08, focusAmount: 1 };
        case 'coffee':    return { ...base, headTilt: -0.05, squashX: 1.015, squashY: 0.99, offsetY: -1.5, earPerk: 0.03, coffeeAmount: 1 };
        case 'celebrate': return { ...base, headTilt: -0.06, squashX: 0.96, squashY: 1.06, offsetY: -3.5, earPerk: 0.28, celebrateAmount: 1 };
        case 'urgent':    return { ...base, headTilt: -0.08, squashX: 0.97, squashY: 1.04, offsetY: -1.5, earPerk: 0.22, whiskersAmount: 1.16, urgentAmount: 1 };
        case 'reading':   return { ...base, headTilt: 0.04, squashX: 1.01, squashY: 0.99, offsetY: -2.0, earPerk: 0.12, readingAmount: 1 };
        case 'offline':   return { ...base, headTilt: 0.11, squashX: 1.03, squashY: 0.96, offsetY: 2, earPerk: -0.28, offlineAmount: 1 };
        default:          return base;
      }
    }

    function stepUnderdampedSpring(current, velocity, target, omega, zeta, dt) {
      const f = 1 + 2 * dt * zeta * omega;
      const oo = omega * omega;
      const hoo = dt * oo;
      const hhoo = dt * hoo;
      const detInv = 1 / (f + hhoo);
      return [(f * current + dt * velocity + hhoo * target) * detInv, (velocity + hoo * (target - current)) * detInv];
    }

    function stepV2Physics(dt) {
      v2Spring.time += dt;
      const state = animMachine.currentState;
      const target = getCatV2PoseTargets(state);
      const expression = ['sleep', 'drowsy', 'thinking', 'celebrate', 'startled', 'urgent'].includes(state) ? null : catExpression;
      const weight = appState.reducedMotion ? 1 : 1 - Math.exp(-10 * dt);
      for (const name of ['curious', 'writing', 'puzzled']) {
        v2Spring[name] += (Number(expression === name) - v2Spring[name]) * weight;
      }
      if (appState.reducedMotion) {
        Object.assign(v2Spring, target);
        v2Spring.superCelebrate = v2Spring.superCelebrateTarget;
        v2Spring.lookX = appState.overrideGazeX !== null ? appState.overrideGazeX : v2Spring.mouseX * 0.4;
        v2Spring.lookY = appState.overrideGazeY !== null ? appState.overrideGazeY : v2Spring.mouseY * 0.4;
        v2Spring.sipBlend = v2Spring.coffeeAmount * 0.35;
        v2Spring.purrAmount = appState.isPettingCat ? 1 : 0;
        return;
      }

      const lambda = animMachine.currentState === 'startled' ? 8.2 : 3.4;
      const alpha = 1 - Math.exp(-lambda * dt);
      for (const k of Object.keys(target)) v2Spring[k] += (target[k] - v2Spring[k]) * alpha;

      v2Spring.superCelebrate += (v2Spring.superCelebrateTarget - v2Spring.superCelebrate) * (1 - Math.exp(-4.5 * dt));
      const purrTarget = (appState.isPettingCat && animMachine.currentState !== 'sleep' && animMachine.currentState !== 'startled') ? 1 : 0;
      v2Spring.purrAmount += (purrTarget - v2Spring.purrAmount) * (1 - Math.exp(-4.2 * dt));
      const sipWave = Math.sin(v2Spring.time * 1.85);
      const sipTarget = v2Spring.coffeeAmount * Math.max(0, Math.min(1, (sipWave - 0.15) * 2.0));
      v2Spring.sipBlend += (sipTarget - v2Spring.sipBlend) * (1 - Math.exp(-4.5 * dt));

      const targetLookX = appState.overrideGazeX !== null ? appState.overrideGazeX : v2Spring.mouseX;
      const targetLookY = appState.overrideGazeY !== null ? appState.overrideGazeY : v2Spring.mouseY;
      [v2Spring.lookX, v2Spring.lookVelX] = stepUnderdampedSpring(v2Spring.lookX, v2Spring.lookVelX, targetLookX, 7.0, 0.88, dt);
      [v2Spring.lookY, v2Spring.lookVelY] = stepUnderdampedSpring(v2Spring.lookY, v2Spring.lookVelY, targetLookY, 7.0, 0.88, dt);

      const canBlink = v2Spring.sleepAmount < 0.3 && v2Spring.drowsyAmount < 0.3 && v2Spring.spiralAmount < 0.3
        && v2Spring.dizzyAmount < 0.3 && v2Spring.cozyAmount < 0.3 && v2Spring.splatterAmount < 0.3
        && v2Spring.celebrateAmount < 0.3 && v2Spring.readingAmount < 0.3 && v2Spring.purrAmount < 0.4 && v2Spring.sipBlend < 0.35;

      if (canBlink) {
        v2Spring.blinkTimer += dt;
        if (v2Spring.blinkTimer > 4.1) {
          v2Spring.isBlinking = true;
          if (v2Spring.blinkTimer > 4.26) { v2Spring.isBlinking = false; v2Spring.blinkTimer = 0; }
        }
      } else {
        v2Spring.isBlinking = false; v2Spring.blinkTimer = 0;
      }
    }

    function getOrCreateCanvas(containerId, cssW, cssH) {
      const el = document.getElementById(containerId);
      if (!el) return null;
      let canvas = el.querySelector('canvas');
      if (!canvas) { canvas = document.createElement('canvas'); canvas.style.display = 'block'; el.prepend(canvas); }
      const cssWpx = `${cssW}px`, cssHpx = `${cssH}px`;
      if (canvas.style.width !== cssWpx) canvas.style.width = cssWpx;
      if (canvas.style.height !== cssHpx) canvas.style.height = cssHpx;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(cssW * dpr), h = Math.round(cssH * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { ctx, w: cssW, h: cssH };
    }

    function traceRoundedRect(ctx, x, y, w, h, r) {
      const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
      ctx.beginPath();
      ctx.moveTo(x + rad, y); ctx.lineTo(x + w - rad, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h - rad); ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      ctx.lineTo(x + rad, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
      ctx.lineTo(x, y + rad); ctx.quadraticCurveTo(x, y, x + rad, y);
      ctx.closePath();
    }

    function drawCatV2(ctx, w, h, options = {}) {
      const t = v2Spring.time;
      const fillPrimary = '#fafafa';
      const fillCutout = '#09090b';
      const motionScale = appState.reducedMotion ? 0 : 1;

      ctx.clearRect(0, 0, w, h);

      const trackingWeight = (1 - v2Spring.sleepAmount) * (1 - v2Spring.drowsyAmount)
        * (1 - v2Spring.readingAmount) * (1 - v2Spring.splatterAmount * 0.7) * (1 - v2Spring.sipBlend * 0.75);
      const scale = Math.min(w / 86, h / 74) * (options.scaleMult || 1);
      const superBoost = v2Spring.superCelebrate;

      const hopFreq = 7.8 + superBoost * 3.4;
      const hopPhase = Math.abs(Math.sin(t * hopFreq));
      const celebrateHop = v2Spring.celebrateAmount > 0.04 ? -hopPhase * (3.8 + superBoost * 7.2) * v2Spring.celebrateAmount * motionScale : 0;
      const celebrateDanceX = (v2Spring.celebrateAmount > 0.04 && superBoost > 0.1) ? Math.sin(t * 6.2) * 3.8 * superBoost * v2Spring.celebrateAmount * motionScale : 0;
      const celebrateSpinTilt = (v2Spring.celebrateAmount > 0.04 && superBoost > 0.1) ? Math.sin(t * 11.5) * 0.34 * superBoost * v2Spring.celebrateAmount * motionScale : 0;
      const celebrateSquashBonus = (v2Spring.celebrateAmount > 0.04 && superBoost > 0.1) ? (hopPhase - 0.45) * 0.16 * superBoost * v2Spring.celebrateAmount * motionScale : 0;
      const dizzySway = v2Spring.dizzyAmount > 0.05 ? Math.sin(t * 9.0) * 0.16 * v2Spring.dizzyAmount * motionScale : 0;

      const urgentTremorX = v2Spring.urgentAmount > 0.04 ? Math.sin(t * 28) * 0.85 * v2Spring.urgentAmount * motionScale : 0;
      const purrVibY = v2Spring.purrAmount > 0.04 ? Math.sin(t * 22) * 0.45 * v2Spring.purrAmount * motionScale : 0;
      const floatY = Math.sin(t * 2.2) * 1.15 * (1 - v2Spring.sleepAmount * 0.65) * motionScale;

      const expressionTilt = (v2Spring.curious * 0.18 + v2Spring.writing * 0.11 - v2Spring.puzzled * 0.16) * motionScale;
      const dynamicHeadTilt = v2Spring.headTilt + v2Spring.lookX * 0.075 * trackingWeight + celebrateSpinTilt + dizzySway + expressionTilt;
      const faceParallaxX = v2Spring.lookX * 2.35 * trackingWeight;
      const faceParallaxY = v2Spring.lookY * 1.55 * trackingWeight;
      const earParallaxX = -v2Spring.lookX * 1.45 * trackingWeight;

      ctx.save();
      ctx.translate(
        w * 0.5 + (urgentTremorX + celebrateDanceX) * scale + v2Spring.lookX * 0.9 * trackingWeight * scale,
        h * 0.54 + (v2Spring.offsetY + floatY + celebrateHop + purrVibY) * scale * 0.5 + v2Spring.lookY * 0.58 * trackingWeight * scale
      );
      ctx.scale(scale, scale);

      // Chispas de celebración o purr
      if ((v2Spring.celebrateAmount > 0.08 || v2Spring.purrAmount > 0.3) && motionScale > 0) {
        const ca = Math.max(v2Spring.celebrateAmount, v2Spring.purrAmount * 0.55);
        const burstCount = superBoost > 0.25 ? 8 : 4;
        ctx.save();
        for (let i = 0; i < burstCount; i++) {
          const cycle = ((t * (1.2 + superBoost * 0.6)) + i / burstCount) % 1;
          const angle = (i / burstCount) * Math.PI * 2 + t * 1.4;
          const dist = 19 + cycle * (13 + superBoost * 9);
          const sx = Math.cos(angle) * dist;
          const sy = Math.sin(angle) * dist - cycle * 4;
          ctx.globalAlpha = Math.sin(cycle * Math.PI) * ca * (0.55 + superBoost * 0.45);
          ctx.fillStyle = v2Spring.purrAmount > 0.4 && v2Spring.celebrateAmount < 0.2 ? '#fda4af' : (i % 2 === 0 ? '#fafafa' : '#a3e635');
          const sparkR = (1.5 + superBoost * 1.3) * (1 - cycle * 0.35);
          ctx.beginPath();
          for (let p = 0; p < 8; p++) {
            const a = (p * Math.PI) / 4 + t * 3;
            const r = p % 2 === 0 ? sparkR * 1.55 : sparkR * 0.55;
            const px = sx + Math.cos(a) * r, py = sy + Math.sin(a) * r;
            if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }

      // Halo Focus
      if (v2Spring.focusAmount > 0.02) {
        const fa = v2Spring.focusAmount;
        const pulse = (t * 0.52) % 1;
        ctx.save();
        ctx.strokeStyle = fillPrimary; ctx.lineWidth = 1.4;
        ctx.globalAlpha = (1 - pulse) * 0.34 * fa * motionScale;
        ctx.beginPath(); ctx.arc(0, 1, 22 + pulse * 13, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.22 * fa;
        ctx.beginPath(); ctx.arc(0, 1, 24.5, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // Estado startled (7.jpg): mancha orgánica + gotitas alrededor
      if (v2Spring.splatterAmount > 0.02) {
        const sp = v2Spring.splatterAmount;
        const jitter = Math.sin(t * 22) * 1.05 * sp * motionScale;
        ctx.save();
        ctx.scale(sp, sp);
        ctx.fillStyle = fillPrimary;
        [
          { ang: -2.55, len: 30 + jitter, tipR: 2.3 },
          { ang: -0.62, len: 27 - jitter, tipR: 2.1 },
          { ang: 2.22,  len: 28 + jitter, tipR: 2.4 },
          { ang: 1.54,  len: 35 - jitter, tipR: 2.9 },
          { ang: 0.92,  len: 24 + jitter, tipR: 2.0 }
        ].forEach(tent => {
          const tx = Math.cos(tent.ang) * tent.len, ty = Math.sin(tent.ang) * tent.len;
          const px = -Math.sin(tent.ang), py = Math.cos(tent.ang);
          ctx.beginPath();
          ctx.moveTo(px * 4.2, py * 4.2);
          ctx.quadraticCurveTo(tx * 0.5 + px * 1.4, ty * 0.5 + py * 1.4, tx, ty);
          ctx.arc(tx, ty, tent.tipR, 0, Math.PI * 2);
          ctx.quadraticCurveTo(tx * 0.5 - px * 1.4, ty * 0.5 - py * 1.4, -px * 4.2, -py * 4.2);
          ctx.closePath(); ctx.fill();
        });
        [[-26, -15, 1.9], [24, -18, 1.6], [-23, 14, 1.5], [27, 11, 2.0], [9, 25, 1.4]].forEach(([dx, dy, dr]) => {
          ctx.beginPath(); ctx.arc(dx, dy, dr, 0, Math.PI * 2); ctx.fill();
        });
        ctx.restore();
      }

      // Estado cozy (5.jpg / 6.jpg): alitas/patitas laterales esponjosas + ondas de vapor arriba
      if (v2Spring.cozyAmount > 0.06) {
        const cz = v2Spring.cozyAmount;
        const wingFlap = Math.sin(t * 3.5) * 1.4 * motionScale;
        ctx.save();
        ctx.globalAlpha = cz;
        ctx.fillStyle = fillPrimary;
        // Alita izquierda y derecha
        ctx.beginPath(); ctx.ellipse(-24, -1 + wingFlap, 6.2, 4.2, -0.35, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(24, -1 - wingFlap, 6.2, 4.2, 0.35, 0, Math.PI * 2); ctx.fill();
        if (!options.compact && motionScale > 0) {
          ctx.strokeStyle = fillPrimary; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
          for (let s = -1; s <= 1; s++) {
            const sx = s * 5.2;
            const wave = Math.sin(t * 3.2 + s) * 1.3;
            ctx.beginPath();
            ctx.moveTo(sx, -24);
            ctx.quadraticCurveTo(sx + wave, -28, sx - wave, -32);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Cuerpo / cabeza
      ctx.save();
      ctx.rotate(dynamicHeadTilt);
      ctx.scale(v2Spring.squashX - celebrateSquashBonus, v2Spring.squashY + celebrateSquashBonus);

      ctx.fillStyle = fillPrimary;
      ctx.beginPath();
      ctx.ellipse(0, 1, 20.5, 17.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Orejas (estilo 1.jpg)
      const earWiggle = superBoost > 0.1 ? Math.sin(t * 18) * 1.6 * superBoost * motionScale : 0;
      const earLift = v2Spring.earPerk * 4.5 + v2Spring.purrAmount * 1.2 + earWiggle;
      ctx.beginPath();
      ctx.moveTo(-16, -6);
      ctx.lineTo(-10.5 - v2Spring.earPerk * 1.5 + earParallaxX, -24.5 - earLift);
      ctx.lineTo(-1, -13);
      ctx.closePath(); ctx.fill();

      ctx.beginPath();
      ctx.moveTo(2, -13);
      ctx.lineTo(15 + v2Spring.earPerk * 1.5 + earParallaxX * 0.7, -24.5 - earLift);
      ctx.lineTo(18, -4);
      ctx.closePath(); ctx.fill();

      if (v2Spring.earNotchOpen > 0.06 && v2Spring.cozyAmount < 0.7) {
        ctx.save();
        ctx.fillStyle = fillCutout;
        ctx.beginPath();
        ctx.moveTo(5.5 + earParallaxX * 0.3, -12.5);
        ctx.lineTo(13.2 + earParallaxX * 0.7, -19.2 - earLift * 0.6);
        ctx.lineTo(15.2 + earParallaxX * 0.4, -7.2);
        ctx.lineTo(12.2 + earParallaxX * 0.3, -9.2);
        ctx.lineTo(13.6 + earParallaxX * 0.3, -11.2);
        ctx.lineTo(10.8 + earParallaxX * 0.3, -12.0);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      // Colmillos (1.jpg)
      if (v2Spring.fangsAmount > 0.05) {
        const fh = 5.2 * v2Spring.fangsAmount;
        const fx = faceParallaxX * 0.55;
        ctx.fillStyle = fillPrimary;
        ctx.beginPath(); ctx.moveTo(-11.5 + fx, 14.5); ctx.lineTo(-8.5 + fx, 14.5 + fh); ctx.lineTo(-4.8 + fx, 16.5); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(2.5 + fx, 17.2); ctx.lineTo(6.2 + fx, 17.2 + fh * 1.05); ctx.lineTo(9.8 + fx, 16.2); ctx.closePath(); ctx.fill();
      }

      // Bigotes (1.jpg)
      if (v2Spring.whiskersAmount > 0.05) {
        const wl = 8.5 * v2Spring.whiskersAmount;
        const wx = faceParallaxX * 0.35, wy = faceParallaxY * 0.35;
        ctx.strokeStyle = fillPrimary; ctx.lineWidth = 2.1; ctx.lineCap = 'butt';
        [
          [-18 + wx, -2 + wy, -18 - wl + wx * 1.2, -5.5 + wy * 1.2],
          [-19 + wx,  3 + wy, -19 - wl + wx * 1.2,  3.0 + wy * 1.2],
          [-17 + wx,  8 + wy, -17 - wl + wx * 1.2, 11.5 + wy * 1.2],
          [ 18 + wx, -2 + wy,  18 + wl + wx * 1.2, -5.5 + wy * 1.2],
          [ 19 + wx,  3 + wy,  19 + wl + wx * 1.2,  3.0 + wy * 1.2],
          [ 17 + wx,  8 + wy,  17 + wl + wx * 1.2, 11.5 + wy * 1.2]
        ].forEach(([x1, y1, x2, y2]) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); });
      }

      // Burbujas de pensamiento (2.jpg) en estado thinking
      if (!options.compact && v2Spring.spiralAmount > 0.35) {
        const ba = v2Spring.spiralAmount;
        ctx.save();
        ctx.strokeStyle = fillPrimary; ctx.lineWidth = 1.4; ctx.globalAlpha = ba * 0.9;
        const bob = Math.sin(t * 3.0) * 1.2 * motionScale;
        ctx.beginPath(); ctx.arc(-26, -15 + bob, 4.4, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(-21, -21 + bob * 0.7, 2.0, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(-18, -15 + bob * 0.5, 1.3, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // Ojos
      const scanOffsetX = v2Spring.readingAmount > 0.15 ? Math.sin(t * 4.8) * 3.4 * v2Spring.readingAmount * motionScale : 0;
      const gazeX = v2Spring.lookX * 5 * trackingWeight + scanOffsetX + v2Spring.puzzled * 2;
      const gazeY = v2Spring.lookY * 3.2 * trackingWeight + v2Spring.readingAmount * 2.4 + v2Spring.writing * 3.3;

      [
        { x: -7.5 + gazeX, y: 1.2 + gazeY, side: -1 },
        { x:  6.8 + gazeX, y: 1.2 + gazeY, side:  1 }
      ].forEach((eye) => {
        const spiralLevel = Math.max(v2Spring.spiralAmount, v2Spring.dizzyAmount);
        if (spiralLevel > 0.45) {
          const sr = (v2Spring.dizzyAmount > 0.45 ? 6.1 : 5.4) * spiralLevel;
          ctx.save();
          ctx.translate(eye.x, eye.y);
          ctx.rotate(t * (v2Spring.dizzyAmount > 0.45 ? 7.0 : 4.6) * eye.side * motionScale);
          ctx.strokeStyle = fillCutout; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
          ctx.beginPath();
          for (let a = 0; a < Math.PI * 4.4; a += 0.25) {
            const rad = (a / (Math.PI * 4.4)) * sr;
            const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
            if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.restore();
          // Gotita bajo el ojo derecho en thinking (2.jpg)
          if (eye.side === 1 && v2Spring.spiralAmount > 0.45 && v2Spring.dizzyAmount < 0.3) {
            ctx.save();
            ctx.fillStyle = fillCutout;
            ctx.beginPath(); ctx.arc(eye.x + 3.4, eye.y + 4.8, 1.6, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
          return;
        }

        if (v2Spring.cozyAmount > 0.45) {
          // Ojos ovalados limpios + mejillas (u u) estilo 6.jpg
          ctx.fillStyle = fillCutout;
          ctx.beginPath(); ctx.ellipse(eye.x, eye.y - 0.5, 3.2, 4.2, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#71717a'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(eye.x - 3.6, eye.y + 7.2);
          ctx.quadraticCurveTo(eye.x - 1.5, eye.y + 10.2, eye.x + 0.8, eye.y + 7.2);
          ctx.stroke();
          return;
        }

        if (v2Spring.drowsyAmount > 0.45) {
          ctx.strokeStyle = fillCutout; ctx.lineWidth = 2.1; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.beginPath();
          if (eye.side === -1) { ctx.moveTo(eye.x - 3.2, eye.y - 2.6); ctx.lineTo(eye.x + 2.2, eye.y); ctx.lineTo(eye.x - 3.2, eye.y + 2.6); }
          else { ctx.moveTo(eye.x + 3.2, eye.y - 2.6); ctx.lineTo(eye.x - 2.2, eye.y); ctx.lineTo(eye.x + 3.2, eye.y + 2.6); }
          ctx.stroke();
          return;
        }

        if (v2Spring.celebrateAmount > 0.45) {
          const starPulse = 1 + (superBoost > 0.1 ? Math.sin(t * 14) * 0.18 * superBoost * motionScale : 0);
          const rOuter = (5.6 + superBoost * 0.9) * v2Spring.celebrateAmount * starPulse;
          const rInner = 1.7 * v2Spring.celebrateAmount;
          ctx.save(); ctx.translate(eye.x, eye.y);
          if (superBoost > 0.1) ctx.rotate(Math.sin(t * 6) * 0.25 * motionScale);
          ctx.fillStyle = fillCutout; ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const ang = (i * Math.PI) / 4, rad = i % 2 === 0 ? rOuter : rInner;
            const sx = Math.cos(ang) * rad, sy = Math.sin(ang) * rad;
            if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
          }
          ctx.closePath(); ctx.fill(); ctx.restore();
          return;
        }

        const happyArcBlend = Math.max(v2Spring.sipBlend, v2Spring.calmWakeAmount, v2Spring.purrAmount);
        if (happyArcBlend > 0.55) {
          ctx.strokeStyle = fillCutout; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(eye.x - 3.6, eye.y + 1.2);
          ctx.quadraticCurveTo(eye.x, eye.y - 3.2, eye.x + 3.6, eye.y + 1.2);
          ctx.stroke();
          return;
        }

        if (v2Spring.splatterAmount > 0.45) {
          const r = eye.side === -1 ? 4.6 : 2.6;
          ctx.fillStyle = fillCutout;
          ctx.beginPath(); ctx.arc(eye.x - 0.8, eye.y - 2.6, r, 0, Math.PI * 2); ctx.fill();
          return;
        }

        if (v2Spring.sleepAmount > 0.55 || v2Spring.isBlinking) {
          ctx.strokeStyle = fillCutout; ctx.lineWidth = 2.1; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(eye.x - 3.6, eye.y);
          ctx.quadraticCurveTo(eye.x, eye.y + 3.0, eye.x + 3.6, eye.y);
          ctx.stroke();
          return;
        }

        const openness = Math.max(0.18, 1 - happyArcBlend * 1.1 - v2Spring.sleepAmount * 1.1);
        const rxEye = (eye.side === -1 ? 4.8 : 5.2) + v2Spring.urgentAmount * 0.65 + v2Spring.curious * .65;
        const ryBase = (4.8 - v2Spring.mischiefAmount * 0.5 - v2Spring.offlineAmount * 0.9) + v2Spring.urgentAmount * 0.65;
        const squint = v2Spring.writing * 1.3 + v2Spring.puzzled * (eye.side === 1 ? 2 : -1.2);
        const ryEye = Math.max(1.6, (ryBase + v2Spring.curious * 1.9 - squint) * openness);

        ctx.fillStyle = fillCutout;
        ctx.beginPath(); ctx.ellipse(eye.x, eye.y, rxEye, ryEye, 0, 0, Math.PI * 2); ctx.fill();

        // Reflejo amplio y desplazado: la dirección se lee incluso en la píldora de 22 px.
        ctx.fillStyle = fillPrimary;
        ctx.beginPath();
        ctx.ellipse(eye.x + v2Spring.lookX * 1.65 - .6, eye.y + v2Spring.lookY * .75 - .65,
          1.65, Math.min(1.5, ryEye * .45), 0, 0, Math.PI * 2);
        ctx.fill();
        if (v2Spring.puzzled > .12 || v2Spring.curious > .14) {
          ctx.save();
          ctx.globalAlpha = Math.max(v2Spring.curious, v2Spring.puzzled * (eye.side === 1 ? 1 : .55));
          ctx.strokeStyle = fillCutout; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
          const brow = eye.y - ryEye - 2.9 - (eye.side === 1 ? v2Spring.puzzled * 1.8 : 0);
          ctx.beginPath(); ctx.moveTo(eye.x - 3.5, brow + 1);
          ctx.quadraticCurveTo(eye.x - 0.7, brow - 1.5, eye.x + 3.3, brow);
          ctx.stroke();
          ctx.restore();
        }

        // Ceño inclinado marcado (3.jpg) para mischief
        if (v2Spring.mischiefAmount > 0.08) {
          ctx.save();
          ctx.fillStyle = fillPrimary;
          const drop = v2Spring.mischiefAmount * 5.2;
          ctx.beginPath();
          if (eye.side === -1) {
            ctx.moveTo(eye.x - rxEye - 1.5, eye.y - ryEye - 1.5);
            ctx.lineTo(eye.x + rxEye + 1.5, eye.y - ryEye - 1.5);
            ctx.lineTo(eye.x + rxEye + 1.5, eye.y - ryEye + drop + 2.0);
            ctx.lineTo(eye.x - rxEye - 1.5, eye.y - ryEye + drop - 3.2);
          } else {
            ctx.moveTo(eye.x - rxEye - 1.5, eye.y - ryEye - 1.5);
            ctx.lineTo(eye.x + rxEye + 1.5, eye.y - ryEye - 1.5);
            ctx.lineTo(eye.x + rxEye + 1.5, eye.y - ryEye + drop - 3.2);
            ctx.lineTo(eye.x - rxEye - 1.5, eye.y - ryEye + drop + 2.0);
          }
          ctx.closePath(); ctx.fill(); ctx.restore();
        }

        if (v2Spring.offlineAmount > 0.45 && eye.side === 1) {
          ctx.save(); ctx.strokeStyle = fillPrimary; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(eye.x - 4.2, eye.y + 4.2); ctx.lineTo(eye.x + 4.2, eye.y - 4.2); ctx.stroke();
          ctx.restore();
        }
      });

      // Boquita "o" sorprendida en startled (7.jpg)
      if (v2Spring.splatterAmount > 0.45) {
        ctx.fillStyle = fillCutout;
        ctx.beginPath(); ctx.arc(0, 6.2, 1.5 * v2Spring.splatterAmount, 0, Math.PI * 2); ctx.fill();
      }
      // Boca feliz en super-celebración
      if (v2Spring.celebrateAmount > 0.4 && superBoost > 0.25) {
        ctx.save(); ctx.fillStyle = fillCutout;
        ctx.beginPath(); ctx.arc(0, 8.8, 3.6 * v2Spring.celebrateAmount * superBoost, 0, Math.PI); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      // Bostezo drowsy
      if (v2Spring.drowsyAmount > 0.25) {
        const da = v2Spring.drowsyAmount;
        ctx.save(); ctx.fillStyle = fillCutout;
        ctx.beginPath(); ctx.ellipse(-0.5, 9.5, 3.6 * da, 4.4 * da, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      ctx.restore();

      // Taza de café (coffee)
      if (v2Spring.coffeeAmount > 0.02) {
        const ca = v2Spring.coffeeAmount;
        const slideOffset = (1 - ca) * 10.5;
        const sipLift = v2Spring.sipBlend * 3.4;
        ctx.save();
        ctx.globalAlpha = Math.min(1, ca * 1.15);
        ctx.translate(0, 14.5 + slideOffset - sipLift);
        ctx.scale(0.82 + ca * 0.18, 0.82 + ca * 0.18);
        ctx.strokeStyle = fillPrimary; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(8.5, 0.5, 3.3, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
        ctx.fillStyle = fillPrimary; ctx.strokeStyle = fillCutout; ctx.lineWidth = 1.6;
        traceRoundedRect(ctx, -8.5, -4.5, 17, 11.5, 3.2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = fillCutout;
        ctx.beginPath(); ctx.ellipse(0, -3.2, 6.2, 1.4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Documento en reading
      if (v2Spring.readingAmount > 0.04) {
        const ra = v2Spring.readingAmount;
        ctx.save(); ctx.globalAlpha = ra; ctx.translate(0, 18.5 + (1 - ra) * 5);
        ctx.fillStyle = fillPrimary; ctx.strokeStyle = fillCutout; ctx.lineWidth = 1.3;
        traceRoundedRect(ctx, -12.5, -3.8, 25, 8, 2.2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      if (v2Spring.writing > 0.05 || v2Spring.puzzled > 0.05) {
        ctx.save();
        ctx.strokeStyle = fillCutout; ctx.lineCap = 'round'; ctx.lineWidth = 1.5;
        ctx.globalAlpha = Math.max(v2Spring.writing, v2Spring.puzzled);
        ctx.beginPath(); ctx.moveTo(-1.6, 10.6); ctx.quadraticCurveTo(0.2, 11.8, 2.7, 10.1); ctx.stroke();
        if (v2Spring.writing > 0.2) {
          const ink = Math.sin(t * 9) * motionScale * 2.7;
          ctx.globalAlpha = v2Spring.writing;
          ctx.fillStyle = fillPrimary;
          traceRoundedRect(ctx, 9, 15, 18, 10, 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(12.5, 20); ctx.lineTo(19 + ink, 20);
          ctx.moveTo(19 + ink, 20); ctx.lineTo(24 + ink, 14); ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore();
    }

    function renderActiveCatCanvas() {
      if ((appState.isDraggingOverWindow || appState.isDraggingOverNotch) && appState.notchLevel < 2) {
        const cDrop = getOrCreateCanvas('catCanvasDropSlot', 46, 46);
        if (cDrop) drawCatV2(cDrop.ctx, cDrop.w, cDrop.h, { compact: false, scaleMult: 0.96 });
      } else if (appState.notchLevel === 0) {
        const cMini = getOrCreateCanvas(window.lyraNativeHost ? 'desktopCat' : 'catCanvasMiniSlot', appState.showCatComments && !window.lyraNativeHost ? 30 : 22, appState.showCatComments && !window.lyraNativeHost ? 30 : 22);
        if (cMini) drawCatV2(cMini.ctx, cMini.w, cMini.h, { compact: true, scaleMult: 0.96 });
      } else if (appState.notchLevel === 1) {
        const cHover = getOrCreateCanvas('catCanvasHoverSlot', 46, 46);
        if (cHover) drawCatV2(cHover.ctx, cHover.w, cHover.h, { compact: false, scaleMult: 0.96 });
      } else if (appState.notchLevel === 2) {
        if (appState.activeTab === 'asistente') {
          const live = getOrCreateCanvas('aiCatHeader', 44, 44);
          if (live) drawCatV2(live.ctx, live.w, live.h, { compact: false, scaleMult: 0.96 });
        } else {
          const catSize = appState.toolbarCatPx || 36;
          const mascot = getOrCreateCanvas('catCanvasMainSlot', catSize, catSize);
          if (mascot) drawCatV2(mascot.ctx, mascot.w, mascot.h, { compact: catSize < 34, scaleMult: 1.02 });
        }
      }
    }

    function animationTick(now) {
      const dt = Math.min(0.06, (now - renderLoopController.lastFrameTime) / 1000);
      renderLoopController.lastFrameTime = now;
      tickAnimationLockQueue(now);
      stepV2Physics(dt);
      renderActiveCatCanvas();

      if ((window.LyraDesktop?.canRest() || window.LyraPreview?.canRest()) && animMachine.lockUntil === 0) {
        pauseRenderLoopInDeepSleep();
        return;
      }
      const asleepMs = appState.sleepStartedAt ? (Date.now() - appState.sleepStartedAt) : 0;
      const shouldStopLoop = animMachine.currentState === 'sleep' && v2Spring.sleepAmount > 0.96
        && asleepMs > 4500 && animMachine.lockUntil === 0 && !appState.pomodoroRunning && !appState.isDraggingOverWindow;
      if (shouldStopLoop) { pauseRenderLoopInDeepSleep(); return; }
      renderLoopController.rafId = requestAnimationFrame(animationTick);
    }

    // =========================================================================
    // 6. SHELL DEL NOTCH, LATERAL CON SCROLL INVISIBLE Y TAMAÑOS
    // =========================================================================
    const SIDEBAR_MODE_LABELS = { auto: 'Auto', full: 'Completa', rail: 'Compacta', cat: 'Solo gato' };

    function updateSidebarScrollMasks() {
      const nav = document.getElementById('sidebarNav');
      if (!nav) return;
      const canTop = nav.scrollTop > 4;
      const canBot = (nav.scrollTop + nav.clientHeight) < (nav.scrollHeight - 4);
      nav.classList.toggle('has-scroll-top', canTop);
      nav.classList.toggle('has-scroll-bottom', canBot);
    }

    function resolveSidebarMode() {
      let mode = appState.sidebarMode;
      if (mode === 'auto') {
        const preset = SIZE_PRESETS[appState.notchSize] || SIZE_PRESETS.balanced;
        mode = preset.autoSidebar;
      }
      if (!window.LyraTauriBridge.isTauri && window.innerWidth < 720 && mode === 'full') mode = 'rail';
      if (!window.LyraTauriBridge.isTauri && window.innerWidth < 390) mode = 'cat';
      return mode;
    }

    function resolveCatPx(mode) {
      const manual = { sm: 48, md: 72, lg: 112 };
      if (manual[appState.catSize]) return manual[appState.catSize];
      return mode === 'full' ? 112 : (mode === 'rail' ? 54 : 64);
    }

    function applySidebarMode() {
      const notch = document.getElementById('lyraNotch');
      const v2 = document.getElementById('viewLevel2');
      if (!notch || !v2) return;

      const mode = resolveSidebarMode();
      const px = Math.min(resolveCatPx(mode), window.innerWidth < 390 && !window.LyraTauriBridge.isTauri ? 48 : Infinity);
      appState.resolvedSidebarMode = mode;
      appState.catPx = px;
      v2.dataset.sidebarMode = mode;
      notch.style.setProperty('--cat-px', `${px}px`);
      const asideEl = document.querySelector('.notch-sidebar');
      if (asideEl) notch.style.setProperty('--sidebar-px', `${asideEl.offsetWidth}px`);

      document.querySelectorAll('#sidebarModeGroup .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.sidebarMode === appState.sidebarMode));
      document.querySelectorAll('#catSizeGroup .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.catSize === appState.catSize));

      const badge = document.getElementById('sidebarModeBadge');
      if (badge) badge.textContent = appState.sidebarMode === 'auto' ? `Auto · ${SIDEBAR_MODE_LABELS[mode]}` : SIDEBAR_MODE_LABELS[mode];
      const mascotSlot = document.getElementById('catCanvasMainSlot');
      mascotSlot.dataset.size = appState.catSize;
      appState.toolbarCatPx = mascotSlot.clientWidth || appState.toolbarCatPx || 36;
      const catBadge = document.getElementById('catSizeBadge');
      if (catBadge) catBadge.textContent = `${appState.toolbarCatPx} px`;
      const toggle = document.getElementById('btnSidebarMode');
      if (toggle) toggle.title = `Vista lateral: ${SIDEBAR_MODE_LABELS[mode]} (clic para cambiar)`;

      renderActiveCatCanvas();
      requestAnimationFrame(updateSidebarScrollMasks);
    }

    function cycleSidebarMode() {
      const order = ['full', 'rail', 'cat'];
      const current = resolveSidebarMode();
      appState.sidebarMode = order[(order.indexOf(current) + 1) % order.length];
      syncNotchSizeClasses();
      persistAppState();
    }

    function buildCompactTabStrip() {
      const strip = document.getElementById('compactTabStrip');
      if (!strip) return;
      strip.replaceChildren();
      document.querySelectorAll('#sidebarNav .nav-btn[data-tab]').forEach(src => {
        const btn = document.createElement('button');
        const label = src.getAttribute('aria-label') || src.dataset.tab;
        btn.type = 'button';
        btn.className = 'tab-strip-btn' + (src.classList.contains('active') ? ' active' : '');
        btn.dataset.tab = src.dataset.tab;
        if (src.hasAttribute('aria-current')) btn.setAttribute('aria-current', 'page');
        btn.title = label;
        btn.setAttribute('aria-label', label);
        const icon = src.querySelector('svg');
        if (icon) btn.appendChild(icon.cloneNode(true));
        strip.appendChild(btn);
      });
    }

    function isFocusConfigCollapsed() {
      if (typeof appState.focusConfigCollapsed === 'boolean') return appState.focusConfigCollapsed;
      return appState.notchSize === 'mini' || appState.notchSize === 'subtle';
    }

    function syncFocusConfigCollapsedUI() {
      const section = document.getElementById('tab-focus');
      const btn = document.getElementById('btnFocusConfigToggle');
      if (!section || !btn) return;
      const collapsed = isFocusConfigCollapsed();
      section.classList.toggle('config-collapsed', collapsed);
      btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      const lbl = btn.querySelector('.cfg-label');
      if (lbl) lbl.textContent = collapsed ? 'Personalizar' : 'Ocultar ajustes';
    }

    const { SHORT_TABS, notchDimensions, sidebarRows } = LyraCore.layout;

    function getL2Dims(fitHeight = Infinity) {
      const preset = SIZE_PRESETS[appState.notchSize];
      const mode = appState.resolvedSidebarMode;
      return notchDimensions(preset, {
        wide: appState.wideNow,
        dynamic: appState.dynamicSize,
        sidebarWidth: document.documentElement.classList.contains('notch-top-navigation') ? 228 : mode === 'full' ? 228 : appState.catPx + 30,
        fitHeight
      });
    }

    function measureFitHeight(panel, nav, rowsHeight) {
      const [main, topbar] = [panel.parentElement, document.querySelector('.level2-topbar')];
      const sidebar = document.querySelector('.notch-sidebar');
      const padding = element => {
        const style = getComputedStyle(element);
        return parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      };
      const contentHeight = panel.getBoundingClientRect().height + padding(main) + topbar.offsetHeight;
      if (document.documentElement.classList.contains('notch-top-navigation')) return contentHeight + 2;
      const drawer = document.getElementById('sidebarOptionsDrawer');
      const toggle = document.getElementById('toggleOptionsBarBtn');
      const navHeight = appState.resolvedSidebarMode === 'cat' ? 0 :
        parseFloat(getComputedStyle(drawer).marginTop) +
        (toggle.hidden ? 0 : toggle.offsetHeight + parseFloat(getComputedStyle(toggle).marginBottom)) +
        Math.min(nav.scrollHeight, rowsHeight);
      const sidebarHeight = padding(sidebar) + sidebar.querySelector('.sidebar-mascot-block').offsetHeight + navHeight;
      return Math.max(contentHeight, sidebarHeight) + 2;
    }

    function keepActiveInView(nav, horizontal = false) {
      const active = nav.querySelector('.active');
      if (!active || !nav.clientHeight) return;
      const bounds = nav.getBoundingClientRect();
      const item = active.getBoundingClientRect();
      if (horizontal) {
        if (item.left < bounds.left) nav.scrollLeft += item.left - bounds.left;
        if (item.right > bounds.right) nav.scrollLeft += item.right - bounds.right;
      } else {
        if (item.top < bounds.top) nav.scrollTop += item.top - bounds.top;
        if (item.bottom > bounds.bottom) nav.scrollTop += item.bottom - bounds.bottom;
      }
    }

    function applyL2Dims(revealActive = false) {
      const notch = document.getElementById('lyraNotch');
      const nav = document.getElementById('sidebarNav');
      const toggle = document.getElementById('toggleOptionsBarBtn');
      const dynamic = appState.dynamicSize;
      const tab = appState.activeTab;
      const visible = appState.notchLevel === 2 && !document.getElementById('viewLevel2').classList.contains('hidden');
      const rows = visible ? sidebarRows({ dynamic, tab, mode: appState.resolvedSidebarMode, expanded: appState.optionsBarExpanded }) : 0;
      const badge = document.getElementById('currentSizeDimensionsBadge');
      toggle.hidden = !dynamic || tab === 'ajustes';
      toggle.setAttribute('aria-expanded', String(!dynamic || appState.optionsBarExpanded));
      document.querySelectorAll('#sizeModeGroup .seg-btn').forEach(button => {
        const selected = (button.dataset.dyn === '1') === dynamic;
        button.classList.toggle('active', selected);
        button.setAttribute('aria-pressed', String(selected));
      });

      const tauri = window.LyraTauriBridge.isTauri;
      const preset = getL2Dims();
      const width = tauri ? preset.w : Math.min(preset.w, Math.floor(window.innerWidth * 0.96));
      notch.style.setProperty('--l2-w', `${width}px`);
      const navStyle = getComputedStyle(nav);
      const rowsHeight = rows ?
        Math.ceil(rows * parseFloat(navStyle.getPropertyValue('--nav-row')) + (rows - 1) * parseFloat(navStyle.rowGap) +
          parseFloat(navStyle.paddingTop) + parseFloat(navStyle.paddingBottom)) : Infinity;
      nav.style.maxHeight = rows ? `${rowsHeight}px` : '';

      // Tareas y Horario ajustan su alto al contenido (en modo Dinámico y Fijo).
      // Pueden crecer hasta un 30 % sobre el tamaño elegido si la pantalla lo permite.
      const autoList = { tareas: 'taskList', horario: 'scheduleContent' };
      const autoFit = visible && Object.hasOwn(autoList, tab);
      const room = Math.floor((tauri ? window.screen.availHeight : window.innerHeight) * 0.88);
      const autoMax = Math.min(room, Math.round(preset.h * 1.3));
      Object.entries(autoList).forEach(([name, listId]) => {
        const panel = document.getElementById(`tab-${name}`);
        const list = document.getElementById(listId);
        if (!panel || !list) return;
        const scrollTop = list.scrollTop;
        panel.classList.remove('fill');
        if (name === 'tareas') panel.classList.toggle('nt-few', list.children.length <= 2);
        list.style.maxHeight = '';
        if (autoFit && tab === name) {
          const main = panel.parentElement, topbar = document.querySelector('.level2-topbar');
          const pad = parseFloat(getComputedStyle(main).paddingTop) + parseFloat(getComputedStyle(main).paddingBottom);
          const chrome = panel.getBoundingClientRect().height - list.getBoundingClientRect().height;
          list.style.maxHeight = Math.max(96, Math.floor(autoMax - chrome - pad - topbar.offsetHeight - 2)) + 'px';
          list.scrollTop = scrollTop;
        }
      });
      const fitHeight = visible && (autoFit || (dynamic && SHORT_TABS.includes(tab))) ?
        measureFitHeight(document.getElementById(`tab-${tab}`), nav, rowsHeight) : Infinity;
      const dims = getL2Dims(fitHeight);
      if (autoFit) dims.h = Math.min(autoMax, Math.max(210, Math.ceil(fitHeight)));
      const height = tauri ? dims.h : Math.min(dims.h, Math.floor(window.innerHeight * 0.88));
      notch.style.setProperty('--l2-h', `${height}px`);
      const text = `${width} × ${height} px`;
      if (badge.textContent !== text) badge.textContent = text;
      if (visible && revealActive) {
        keepActiveInView(nav);
        keepActiveInView(document.getElementById('compactTabStrip'), true);
      }
      const level = appState.noticeActive && appState.notchLevel < 2 ? 1 : appState.notchLevel;
      updateSidebarScrollMasks();
      window.LyraTauriBridge.syncNotchWindowSize(level, dims);
    }

    function syncNotchSizeClasses() {
      const notch = document.getElementById('lyraNotch');
      notch.classList.remove('size-mini', 'size-subtle', 'size-light', 'size-balanced', 'size-comfort', 'size-panoramic', 'schedule-wide');
      notch.classList.add(`size-${appState.notchSize}`);

      const isScheduleWide = appState.notchLevel === 2 && appState.activeTab === 'horario' && (appState.scheduleView === 'week' || appState.scheduleView === 'month');
      if (isScheduleWide) notch.classList.add('schedule-wide');

      const preset = SIZE_PRESETS[appState.notchSize] || SIZE_PRESETS.balanced;
      appState.wideNow = isScheduleWide;

      document.getElementById('sizeTagNav').textContent = preset.tag;
      document.querySelectorAll('.size-preset-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.sizepreset === appState.notchSize));

      applySidebarMode();
      syncFocusConfigCollapsedUI();
      applyL2Dims(true);
      setTimeout(refreshViewportCache, 540);
    }

    function syncMinimalMode(skipBridge) {
      const n = document.getElementById('lyraNotch');
      const mini = !appState.showCatComments;
      n.classList.toggle('is-minimal', mini);
      n.classList.toggle('ctx-app', mini && Boolean(appState.ctxApp));
      if (!mini) n.classList.remove('peek');
      if (mini && appState.hoverEnterTimer) {
        clearTimeout(appState.hoverEnterTimer);
        appState.hoverEnterTimer = null;
      }
      if (mini && appState.notchLevel === 1) setNotchLevel(0);
      document.querySelectorAll('#ctxModeGroup .seg-btn').forEach(b => b.classList.toggle('active', (b.dataset.ctx === 'app') === Boolean(appState.ctxApp)));
      renderActiveCatCanvas();
      if (!skipBridge) syncNotchSizeClasses();
    }
    window.lyraSetContext = (inApp) => { appState.ctxApp = Boolean(inApp); syncMinimalMode(); };

    function setNotchLevel(newLevel) {
      const prevLevel = appState.notchLevel;
      if (newLevel === 1 && (window.lyraNativeHost || !appState.showCatComments)) newLevel = 0;
      appState.notchLevel = newLevel;
      const notch = document.getElementById('lyraNotch');
      const v0 = document.getElementById('viewLevel0');
      const v1 = document.getElementById('viewLevel1');
      const v2 = document.getElementById('viewLevel2');

      notch.classList.remove('level-0', 'level-1', 'level-2');
      notch.classList.add(`level-${newLevel}`);
      notch.setAttribute('aria-expanded', newLevel === 2 ? 'true' : 'false');
      window.LyraPreview?.level(newLevel);

      [v0, v1, v2].forEach(el => el.classList.add('hidden'));
      if (!appState.isDraggingOverWindow && !appState.isDraggingOverNotch) {
        (newLevel === 0 ? v0 : newLevel === 1 ? v1 : v2).classList.remove('hidden');
      }
      syncNotchSizeClasses();
      if (newLevel === 0 && prevLevel > 0) {
        appState.isPettingCat = false;
        closeCommandPalette();
        hideCatContextMenu();
        scheduleDrowsyAndSleepAfterCollapse();
      } else if (newLevel > 0 && prevLevel === 0) {
        handleWakeUpOnNotchOpen();
      }
      renderActiveCatCanvas();
      requestAnimationFrame(updateSidebarScrollMasks);
      refreshViewportCache();
      setTimeout(refreshViewportCache, 540);
    }

    function clearSleepBridgeTimers() {
      if (appState.preDrowsyTimer) { clearTimeout(appState.preDrowsyTimer); appState.preDrowsyTimer = null; }
    }

    function scheduleDrowsyAndSleepAfterCollapse() {
      clearSleepBridgeTimers();
      appState.sleepStartedAt = null;
      if (appState.pomodoroRunning || appState.isOffline || appState.isDraggingOverWindow || appState.isSessionLocked) return;
      requestCatState('idle');
      appState.preDrowsyTimer = setTimeout(() => {
        if (appState.notchLevel === 0 && !appState.pomodoroRunning && !appState.isOffline && !appState.isDraggingOverWindow) {
          requestCatState('drowsy', {
            lockMs: 2100, nextAfterLock: 'sleep',
            onComplete: () => {
              if (appState.notchLevel === 0 && !appState.pomodoroRunning && !appState.isOffline && !appState.isDraggingOverWindow) {
                appState.sleepStartedAt = Date.now();
                requestCatState('sleep');
              } else {
                requestCatState(resolveDefaultRestingState());
              }
            }
          });
        }
      }, 3000);
    }

    function handleWakeUpOnNotchOpen() {
      clearSleepBridgeTimers();
      if (appState.isSessionLocked) { requestCatState('sleep', { forceOverrideSleep: true }); return; }
      const isSleepingOrDrowsy = animMachine.currentState === 'sleep' || animMachine.currentState === 'drowsy' || Boolean(appState.sleepStartedAt);
      if (!isSleepingOrDrowsy) { requestCatState(resolveDefaultRestingState()); return; }
      const asleepMs = appState.sleepStartedAt ? (Date.now() - appState.sleepStartedAt) : 1200;
      appState.sleepStartedAt = null;
      if (asleepMs < 3000) requestCatState('startled', { lockMs: 2100, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
      else if (asleepMs <= 30000) requestCatState('mischief', { lockMs: 2500, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
      else requestCatState('calm_wake', { lockMs: 1800, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
    }

    function showNotchFeedback(message, isError = false, meta = {}) {
      const notch = document.getElementById('lyraNotch');
      const notice = document.getElementById('notchNotice');
      const actionBtn = document.getElementById('noticeActionBtn');
      if (!notch || !notice) return;

      const title = meta.title || (isError ? 'Atención' : 'Lyra');
      const icon = meta.icon || (isError ? '!' : '✓');
      const durationMs = meta.durationMs || (isError ? 5600 : 4200);

      document.getElementById('noticeIcon').textContent = icon;
      document.getElementById('noticeTitle').textContent = title;
      document.getElementById('noticeText').textContent = message;
      document.getElementById('noticeLiveRegion').textContent = `${title}. ${message}`;
      notice.classList.toggle('err', isError);
      notice.style.setProperty('--notice-ms', `${durationMs}ms`);

      if (meta.actionLabel && typeof meta.onAction === 'function') {
        appState.noticeActionCallback = meta.onAction;
        actionBtn.textContent = meta.actionLabel;
        actionBtn.classList.remove('hidden');
      } else {
        appState.noticeActionCallback = null;
        actionBtn.classList.add('hidden');
      }

      const bar = notice.querySelector('.notice-progress');
      if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
      if (appState.feedbackTimer) clearTimeout(appState.feedbackTimer);
      appState.noticeActive = true;
      notice.classList.add('is-visible');
      notch.classList.add('has-notice');
      syncNotchSizeClasses();
      appState.feedbackTimer = setTimeout(hideNotchFeedback, durationMs);
    }

    function hideNotchFeedback() {
      const notch = document.getElementById('lyraNotch');
      const notice = document.getElementById('notchNotice');
      if (appState.feedbackTimer) clearTimeout(appState.feedbackTimer);
      appState.feedbackTimer = null;
      appState.noticeActive = false;
      appState.noticeActionCallback = null;
      if (notice) notice.classList.remove('is-visible');
      if (notch) notch.classList.remove('has-notice');
      syncNotchSizeClasses();
    }

    // =========================================================================
    // 7. RENDERIZADORES SEGUROS DEL DOM
    // =========================================================================
    function createEl(tag, className = '', text = null) {
      const el = document.createElement(tag);
      if (className) el.className = className;
      if (text !== null && text !== undefined) el.textContent = String(text);
      return el;
    }

    function formatDeadlineShort(isoStr) {
      if (!isoStr) return 'Sin fecha límite';
      const d = new Date(isoStr);
      if (Number.isNaN(d.getTime())) return isoStr;
      const day = d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
      const time = d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });
      return `${day} · ${time}`;
    }

    function formatTime(sec) {
      const safeSec = Math.max(0, Math.round(sec));
      return `${String(Math.floor(safeSec / 60)).padStart(2, '0')}:${String(safeSec % 60).padStart(2, '0')}`;
    }

    function getCourseCatalogOptions() {
      const seen = new Map();
      DEFAULT_CURRICULUM.forEach(c => seen.set(c.code, `${c.code} · ${c.name}`));
      DAY_KEYS.forEach(k => {
        ((appState.schedule && appState.schedule.days && appState.schedule.days[k]) || []).forEach(b => {
          if (b.code && !seen.has(b.code)) seen.set(b.code, `${b.code} · ${b.name}`);
        });
      });
      return [...seen.entries()].map(([code, label]) => ({ code, label }));
    }

    function syncCourseDropdowns() {
      const options = getCourseCatalogOptions();
      const taskCourseSel = document.getElementById('newTaskCourse');
      if (taskCourseSel) {
        const cur = taskCourseSel.value;
        taskCourseSel.replaceChildren(createEl('option', '', 'Sin curso'));
        taskCourseSel.firstChild.value = '';
        options.forEach(o => {
          const opt = createEl('option', '', o.label);
          opt.value = o.code;
          taskCourseSel.appendChild(opt);
        });
        taskCourseSel.value = cur;
      }

      const focusSel = document.getElementById('focusTargetTaskSelect');
      if (focusSel) {
        focusSel.replaceChildren();
        const noneOpt = createEl('option', '', 'Estudio libre (sin tarea vinculada)');
        noneOpt.value = '';
        focusSel.appendChild(noneOpt);
        appState.tasks.filter(t => !t.done).forEach(t => {
          const opt = createEl('option', '', `${t.courseCode ? `[${t.courseCode}] ` : ''}${t.title}`);
          opt.value = String(t.id);
          focusSel.appendChild(opt);
        });
        focusSel.value = appState.focusTargetTaskId ? String(appState.focusTargetTaskId) : '';
      }
    }

    function syncHoySection() {
      const ref = getCurrentReferenceTime();
      const pendingList = appState.tasks.filter(t => !t.done);
      const overdueCount = pendingList.filter(t => LyraCore.tasks.getTaskDueStatus(t, ref) === 'overdue').length;
      const highCount = pendingList.filter(t => t.priority === 'alta').length;

      const hr = Math.floor(ref.minutesOfDay / 60);
      const greeting = hr < 12 ? 'Hoy · Buenos días' : (hr < 19 ? 'Hoy · Buenas tardes' : 'Hoy · Buenas noches');
      document.getElementById('hoyGreetingTitle').textContent = greeting;
      document.getElementById('hoyPendingNumber').textContent = String(pendingList.length);
      document.getElementById('taskCounterBadge').textContent = String(pendingList.length);
      document.getElementById('hoyPendingBreakdown').textContent = overdueCount > 0
        ? `${overdueCount} vencida(s) · ${highCount} alta`
        : (pendingList.length === 0 ? 'Todo al día' : `${highCount} alta`);
      document.getElementById('hoyDailyFocusChip').textContent = `${appState.dailyStudiedMinutes}/${appState.dailyGoalMinutes}m Focus`;
      document.getElementById('hoyClockReferenceChip').textContent = `${ref.isSimulated ? 'Sim' : 'Ref'} · ${DAY_FULL_NAMES[ref.dayKey]} ${ref.timeLabel}`;

      // Badge urgente en Nivel 1
      const urgentBadge1 = document.getElementById('urgentBadgeLevel1');
      if (urgentBadge1) {
        const urgentCount = pendingList.filter(t => ['overdue', 'today'].includes(LyraCore.tasks.getTaskDueStatus(t, ref))).length;
        urgentBadge1.textContent = `${urgentCount} URG`;
        urgentBadge1.classList.toggle('hidden', urgentCount === 0);
      }

      const nextTask = LyraCore.tasks.getNextPriorityDeadlineTask(appState.tasks);
      const titleEl = document.getElementById('hoyNextTaskTitle');
      const deadlineEl = document.getElementById('hoyNextTaskDeadline');
      const badgeEl = document.getElementById('hoyNextTaskPriorityBadge');
      const btnFocusNext = document.getElementById('btnHoyFocusNextTask');

      if (nextTask) {
        const dueState = LyraCore.tasks.getTaskDueStatus(nextTask, ref);
        titleEl.textContent = nextTask.title;
        titleEl.title = nextTask.title;
        deadlineEl.textContent = (dueState === 'overdue' ? 'Vencida · ' : dueState === 'today' ? 'Hoy · ' : '') + formatDeadlineShort(nextTask.deadline);
        deadlineEl.className = dueState === 'overdue' ? 'hoy-card-meta rose' : 'hoy-card-meta';
        badgeEl.classList.remove('hidden', 'prio-alta', 'prio-media', 'prio-baja');
        badgeEl.classList.add(`prio-${nextTask.priority}`);
        badgeEl.textContent = nextTask.priority.toUpperCase();
        btnFocusNext.classList.remove('hidden');
      } else {
        titleEl.textContent = 'Sin entregas con fecha límite';
        titleEl.removeAttribute('title');
        deadlineEl.textContent = '—';
        deadlineEl.className = 'hoy-card-meta';
        badgeEl.classList.add('hidden');
        btnFocusNext.classList.add('hidden');
      }

      const classStatus = LyraCore.schedule.computeNextClassStatus(visibleSchedule(), ref);
      const classTitle = document.getElementById('hoyNextClassName');
      classTitle.textContent = classStatus.title;
      classTitle.title = classStatus.title;
      const clsTimeEl = document.getElementById('hoyNextClassTime');
      clsTimeEl.textContent = classStatus.timeText;
      clsTimeEl.className = (classStatus.status === 'finished' || classStatus.status === 'empty') ? 'hoy-card-meta' : 'hoy-card-meta emerald';
      document.getElementById('hoyNextClassDot').className = classStatus.status === 'ongoing' ? 'status-dot dot-lime' : (classStatus.status === 'upcoming' ? 'status-dot dot-emerald' : 'status-dot dot-zinc');
      const clsSubEl = document.getElementById('hoyNextClassSubnote');
      if (classStatus.subnote) { clsSubEl.textContent = classStatus.subnote; clsSubEl.classList.remove('hidden'); }
      else { clsSubEl.textContent = ''; clsSubEl.classList.add('hidden'); }

      const progWrap = document.getElementById('hoyNextClassProgressWrap');
      const progBar = document.getElementById('hoyNextClassProgressBar');
      if (classStatus.status === 'ongoing') {
        progWrap.classList.remove('hidden');
        progBar.style.width = `${classStatus.progressPct}%`;
      } else {
        progWrap.classList.add('hidden');
      }

      // Franja Pulso del día (huecos libres futuros + clases restantes)
      const pulseContent = document.getElementById('hoyTimelineContent');
      const btnGapFocus = document.getElementById('btnHoyStartGapFocus');
      if (pulseContent) {
        pulseContent.replaceChildren();
        const gaps = LyraCore.schedule.computeFreeGapsToday(visibleSchedule(), ref, 30);
        const todayClasses = LyraCore.schedule.getClassesForDay(visibleSchedule(), ref.dayKey, ref.dateISO);
        const ownCard = pulseContent.parentElement.classList.contains('notch-gap-card');
        if (!ownCard) pulseContent.appendChild(createEl('span', 'chip-mono', `${todayClasses.length} clase(s) hoy`));
        if (gaps.length > 0) {
          pulseContent.appendChild(createEl('span', 'chip-mono', `${ownCard ? '' : 'Hueco libre: '}${gaps[0].start}–${gaps[0].end} (${gaps[0].minutes}m)`));
          btnGapFocus.classList.remove('hidden');
        } else {
          pulseContent.appendChild(createEl('span', 'chip-mono', 'Sin huecos libres restantes hoy'));
          btnGapFocus.classList.add('hidden');
        }
      }

      document.getElementById('summaryLevel1').textContent = appState.pomodoroRunning
        ? `${appState.focusPhase === 'break_mid' ? 'Descanso ☕' : 'Focus activo'} · ${formatTime(appState.focusPhaseRemainingSeconds)} restantes`
        : `${classStatus.title} · ${classStatus.timeText}`;
      applyStateVisualBadges(animMachine.currentState);
      window.LyraDesktop?.focusUpdate();
    }

    function renderTasks() {
      syncCourseDropdowns();
      syncHoySection();
      const list = document.getElementById('taskList');
      if (!list) return;
      if (appState.notchLevel === 2 && appState.activeTab === 'tareas') requestAnimationFrame(() => applyL2Dims());
      list.replaceChildren();
      const insight = document.getElementById('taskInsight');
      if (insight) {
        const rc = getCurrentReferenceTime();
        const pend = appState.tasks.filter(t => !t.done);
        const urg = pend.filter(t => ['overdue', 'today'].includes(LyraCore.tasks.getTaskDueStatus(t, rc))).length;
        insight.textContent = `${pend.length} ${pend.length === 1 ? 'pendiente' : 'pendientes'}` + (urg ? ` · ${urg} urgente${urg === 1 ? '' : 's'}` : '');
      }

      const hasDone = appState.tasks.some(t => t.done);
      document.getElementById('btnClearDoneTasks').classList.toggle('hidden', !hasDone);
      document.querySelectorAll('#taskFilterGroup .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.tfilter === appState.taskFilter));

      const refCtx = getCurrentReferenceTime();
      const visible = LyraCore.tasks.filterAndSortTasks(appState.tasks, {
        filter: appState.taskFilter, search: appState.taskSearch, sortBy: appState.taskSort, refCtx
      });

      if (visible.length === 0) {
        const empty = createEl('div', '', appState.tasks.length === 0 ? 'No tienes tareas registradas. Añade una arriba.' : 'No hay tareas que coincidan con este filtro.');
        empty.style.cssText = 'padding:16px;text-align:center;font-size:12px;color:var(--text-muted);';
        list.appendChild(empty);
        return;
      }

      const frag = document.createDocumentFragment();
      visible.forEach(task => {
        const row = createEl('div', 'task-item-row');

        if (appState.editingTaskId === task.id) {
          const editRow = createEl('div', 'form-row');
          const inpTitle = createEl('input', 'lyra-input');
          inpTitle.type = 'text'; inpTitle.value = task.title; inpTitle.setAttribute('data-edit-title', '1');
          const selPrio = createEl('select', 'lyra-select');
          selPrio.setAttribute('data-edit-prio', '1');
          ['alta', 'media', 'baja'].forEach(p => {
            const o = createEl('option', '', p.toUpperCase());
            o.value = p; if (p === task.priority) o.selected = true;
            selPrio.appendChild(o);
          });
          const inpDate = createEl('input', 'lyra-input font-mono-tech');
          inpDate.type = 'datetime-local'; inpDate.value = task.deadline || ''; inpDate.setAttribute('data-edit-deadline', '1');
          inpDate.style.maxWidth = '175px';

          const saveBtn = createEl('button', 'btn-primary', 'Guardar');
          saveBtn.type = 'button'; saveBtn.dataset.action = 'save-edit-task'; saveBtn.dataset.taskId = String(task.id);
          const cancelBtn = createEl('button', 'btn-secondary', 'Cancelar');
          cancelBtn.type = 'button'; cancelBtn.dataset.action = 'cancel-edit-task'; cancelBtn.dataset.taskId = String(task.id);

          const selCourse = createEl('select', 'lyra-select');
          selCourse.setAttribute('data-edit-course', '1'); selCourse.setAttribute('aria-label', 'Curso vinculado');
          [...document.getElementById('newTaskCourse').options].forEach(o => selCourse.add(new Option(o.text, o.value)));
          if (task.courseCode && ![...selCourse.options].some(o => o.value === task.courseCode)) selCourse.add(new Option(task.courseCode, task.courseCode));
          selCourse.value = task.courseCode || '';

          editRow.append(inpTitle, selPrio, selCourse, inpDate, saveBtn, cancelBtn);
          row.appendChild(editRow);
          frag.appendChild(row);
          return;
        }

        const dueState = LyraCore.tasks.getTaskDueStatus(task, refCtx);
        const prio = task.priority || 'media';
        const tone = task.done ? '#71717a' : dueState === 'overdue' ? '#fb7185' : ({ alta: '#fb7185', media: '#fbbf24', baja: '#60a5fa' }[prio] || '#a1a1aa');
        row.style.setProperty('--c', tone);
        row.classList.toggle('is-done', !!task.done);
        const toggleBtn = createEl('button', 'task-toggle-area');
        toggleBtn.type = 'button'; toggleBtn.dataset.action = 'toggle-task'; toggleBtn.dataset.taskId = String(task.id);
        toggleBtn.setAttribute('aria-label', (task.done ? 'Reabrir: ' : 'Completar: ') + task.title);
        const ring = createEl('span', task.done ? 'nt-check on' : 'nt-check');
        if (task.done) ring.innerHTML = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5L20 7"/></svg>';
        const textWrap = createEl('div', 'task-text');
        textWrap.append(createEl('div', task.done ? 'task-title-text done' : 'task-title-text', task.title));
        const sub = [task.courseCode, dueState === 'overdue' && !task.done ? 'Vencida' : '', task.focusMinutesSpent > 0 ? `⏱ ${task.focusMinutesSpent}m` : ''].filter(Boolean).join(' · ');
        if (sub) textWrap.append(createEl('div', 'task-sub', sub));
        toggleBtn.append(ring, textWrap);
        let when = '';
        if (task.deadline) {
          const hhmm = String(task.deadline).slice(11, 16), dt = new Date(task.deadline);
          when = dueState === 'today' ? hhmm : dt.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' }).replace('.', '') + (hhmm ? ' ' + hhmm : '');
        }
        const right = createEl('div', 'task-right');
        right.appendChild(createEl('span', 'nt-time', when));
        const actions = createEl('div', 'task-row-actions');
        if (!task.done) {
          const focusBtn = createEl('button', 'btn-task-mini', '🎯');
          focusBtn.type = 'button'; focusBtn.title = 'Trabajar esta tarea en Mod Focus';
          focusBtn.dataset.action = 'focus-task'; focusBtn.dataset.taskId = String(task.id);
          actions.appendChild(focusBtn);
        }
        const editBtn = createEl('button', 'btn-task-mini', '✎');
        editBtn.type = 'button'; editBtn.title = 'Editar tarea';
        editBtn.dataset.action = 'edit-task'; editBtn.dataset.taskId = String(task.id);
        const delBtn = createEl('button', 'btn-task-mini del', '✕');
        delBtn.type = 'button'; delBtn.title = 'Eliminar tarea';
        delBtn.dataset.action = 'delete-task'; delBtn.dataset.taskId = String(task.id);
        actions.append(editBtn, delBtn);
        right.appendChild(actions);
        row.append(toggleBtn, right);
        frag.appendChild(row);
      });
      list.appendChild(frag);
      list.querySelector('[data-edit-title]')?.focus();
    }

    // Mantiene el notch abierto mientras se está editando o escribiendo una tarea
    function isTaskBusy() {
      if (appState.activeTab !== 'tareas') return false;
      return appState.editingTaskId != null
        || document.getElementById('newTaskInput').value.trim() !== ''
        || !!document.activeElement?.closest('#tab-tareas input, #tab-tareas select');
    }

    function renderScheduleDayPicker() {
      const picker = document.getElementById('scheduleDayPicker');
      if (!picker) return;
      picker.replaceChildren();
      DAY_KEYS.forEach(k => {
        const btn = createEl('button', 'seg-btn' + (k === appState.selectedScheduleDay ? ' active' : ''), k);
        btn.type = 'button';
        btn.dataset.sday = k;
        picker.appendChild(btn);
      });
    }

    function openManualClassForm(classObj = null, dayKey = null, index = null) {
      const box = document.getElementById('manualAddClassBox');
      appState.editingClassRef = (classObj && dayKey !== null && index !== null) ? { dayKey, index } : null;
      document.getElementById('manualClassCode').value = classObj ? (classObj.code || '') : '';
      document.getElementById('manualClassName').value = classObj ? (classObj.name || '') : '';
      document.getElementById('manualClassRoom').value = classObj ? (classObj.room || '') : '';
      document.getElementById('manualClassDay').value = dayKey || appState.selectedScheduleDay || getCurrentReferenceTime().dayKey;
      document.getElementById('manualClassStart').value = classObj ? (classObj.start || '14:00') : '14:00';
      document.getElementById('manualClassEnd').value = classObj ? (classObj.end || '16:00') : '16:00';
      document.getElementById('btnDeleteManualClass').classList.toggle('hidden', !appState.editingClassRef);
      box.classList.remove('hidden');
    }

    function renderScheduleContent() {
      const container = document.getElementById('scheduleContent');
      const schedule = visibleSchedule();
      const fileBadge = document.getElementById('activeScheduleFileBadge');
      if (fileBadge) fileBadge.textContent = schedule.sourceLabel || 'Horario Base ESAN';
      if (!container) return;
      if (appState.notchLevel === 2 && appState.activeTab === 'horario') requestAnimationFrame(() => applyL2Dims());
      container.replaceChildren();

      document.getElementById('scheduleDayPickerRow').classList.toggle('hidden', appState.scheduleView !== 'day');
      document.getElementById('scheduleMonthNavRow').classList.toggle('hidden', appState.scheduleView !== 'month');
      renderScheduleDayPicker();

      const ref = getCurrentReferenceTime();
      const conflicts = LyraCore.schedule.detectScheduleConflicts(schedule, ref);
      const dateFor = day => schedule.nextDate?.(ref.dateISO, DAY_KEYS.indexOf(day) - DAY_KEYS.indexOf(ref.dayKey));

      if (conflicts.length > 0 && appState.scheduleView !== 'month') {
        const warn = createEl('div', 'schedule-banner err', `⚠️ Conflicto de horario: ${conflicts.length} traslape(s) detectado(s) (ej. ${conflicts[0].dayKey}: ${conflicts[0].a.name} y ${conflicts[0].b.name})`);
        warn.style.marginBottom = '8px';
        container.appendChild(warn);
      }

      if (appState.scheduleView === 'day') {
        const dayKey = appState.selectedScheduleDay || ref.dayKey;
        const isToday = dayKey === ref.dayKey;
        const list = LyraCore.schedule.getClassesForDay(schedule, dayKey, dateFor(dayKey));
        const gaps = isToday ? LyraCore.schedule.computeFreeGapsToday(visibleSchedule(), ref, 30) : [];

        if (list.length === 0) {
          const empty = createEl('div', '', `No hay clases programadas para ${DAY_FULL_NAMES[dayKey]}.`);
          empty.style.cssText = 'padding:18px;border-radius:14px;background:var(--bg-card);border:1px solid var(--border-subtle);text-align:center;font-size:12px;color:var(--text-muted);';
          container.appendChild(empty);
          return;
        }

        const frag = document.createDocumentFragment();
        list.forEach((cls, idx) => {
          const sMin = LyraCore.time.parseHHMMToMinutes(cls.start);
          const eMin = LyraCore.time.parseHHMMToMinutes(cls.end);
          const isOngoing = isToday && sMin !== null && eMin !== null && ref.minutesOfDay >= sMin && ref.minutesOfDay < eMin;

          const card = createEl('div', isOngoing ? 'day-class-card is-ongoing' : 'day-class-card');
          if (!schedule.readOnly) {
            card.style.cursor = 'pointer';
            card.title = 'Clic para editar o eliminar bloque';
            card.addEventListener('click', () => openManualClassForm(cls, dayKey, idx));
          }

          const left = createEl('div');
          left.style.cssText = 'display:flex;align-items:center;gap:11px;min-width:0;';
          const bar = createEl('span');
          bar.style.cssText = `width:5px;height:30px;border-radius:9999px;background:${isOngoing ? 'var(--accent-lime)' : 'var(--accent-emerald)'};flex-shrink:0;`;

          const info = createEl('div');
          info.style.minWidth = '0';
          const nameEl = createEl('div', '', cls.name + (isOngoing ? ' · EN CURSO' : ''));
          nameEl.style.cssText = 'font-size:12px;font-weight:600;color:var(--text-primary);';
          const timeEl = createEl('div', 'font-mono-tech', `${cls.start} – ${cls.end}${cls.room ? ` · ${cls.room}` : ''}`);
          timeEl.style.cssText = 'font-size:10.5px;color:var(--text-muted);margin-top:2px;';
          info.append(nameEl, timeEl);
          left.append(bar, info);

          card.append(left, createEl('span', 'chip-mono', cls.code || dayKey));
          frag.appendChild(card);

          // Insertar hueco libre inmediatamente después si existe
          const gapAfter = gaps.find(g => g.startMin >= eMin && (!list[idx + 1] || g.endMin <= (LyraCore.time.parseHHMMToMinutes(list[idx + 1].start) || 9999)));
          if (gapAfter && gapAfter.minutes < 360) {
            const gapCard = createEl('div', 'day-gap-card');
            gapCard.appendChild(createEl('span', 'font-mono-tech', `Hueco libre ${gapAfter.start}–${gapAfter.end} (${gapAfter.minutes} min)`));
            const btnF = createEl('button', 'btn-add-suggestion', '▶ Focus 30m');
            btnF.type = 'button';
            btnF.addEventListener('click', () => launchFocusWithPreset(Math.min(30, gapAfter.minutes), null));
            gapCard.appendChild(btnF);
            frag.appendChild(gapCard);
          }
        });
        container.appendChild(frag);
      } else if (appState.scheduleView === 'week') {
        const conflictKeys = new Set();
        conflicts.forEach(c => {
          conflictKeys.add(`${c.dayKey}|${c.a.code}|${c.a.start}`);
          conflictKeys.add(`${c.dayKey}|${c.b.code}|${c.b.start}`);
        });

        const grid = createEl('div', 'week-grid');
        DAY_KEYS.forEach(dayKey => {
          const blocks = LyraCore.schedule.getClassesForDay(schedule, dayKey, dateFor(dayKey));
          const col = createEl('div', dayKey === ref.dayKey ? 'week-day-col is-today' : 'week-day-col');
          const head = createEl('div', 'week-day-head');
          head.append(createEl('span', '', dateFor(dayKey) ? dayKey + ' ' + dateFor(dayKey).slice(8) : dayKey), createEl('span', '', String(blocks.length)));
          col.appendChild(head);

          if (blocks.length === 0) {
            const freeEl = createEl('div', '', 'Libre');
            freeEl.style.cssText = 'font-size:10px;color:var(--text-dim);padding:6px 2px;';
            col.appendChild(freeEl);
          } else {
            blocks.forEach((b, idx) => {
              const isConf = conflictKeys.has(`${dayKey}|${b.code}|${b.start}`);
              const pill = createEl(schedule.readOnly ? 'div' : 'button', isConf ? 'week-block-pill conflict' : 'week-block-pill');
              pill.title = `${b.name} (${b.start}–${b.end})`;
              if (!schedule.readOnly) {
                pill.type = 'button';
                pill.addEventListener('click', () => openManualClassForm(b, dayKey, idx));
              }
              const bName = createEl('div', '', b.name);
              bName.style.cssText = 'font-size:10.5px;font-weight:500;color:var(--text-secondary);line-height:1.28;';
              const bTime = createEl('div', 'font-mono-tech', `${b.start}–${b.end}`);
              bTime.style.cssText = `font-size:9.5px;color:${isConf ? '#fda4af' : '#6ee7b7'};margin-top:2px;`;
              pill.append(bName, bTime);
              col.appendChild(pill);
            });
          }
          grid.appendChild(col);
        });
        container.appendChild(grid);
      } else {
        const cal = LyraCore.time.buildMonthCalendarMatrix(appState.calendarYear, appState.calendarMonth, schedule, appState.tasks, new Date(ref.year, ref.monthIndex, ref.dayOfMonth));
        document.getElementById('scheduleMonthLabel').textContent = cal.monthLabel;

        const wrap = createEl('div');
        wrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
        const headRow = createEl('div', 'month-grid font-mono-tech');
        headRow.style.cssText = 'text-align:center;font-size:10px;color:var(--text-dim);';
        DAY_KEYS.forEach(h => headRow.appendChild(createEl('div', '', h)));

        const grid = createEl('div', 'month-grid');
        cal.cells.forEach(c => {
          if (!c.isCurrentMonth) {
            grid.appendChild(createEl('div', 'month-cell out'));
            return;
          }
          const isSel = c.dateISO === appState.selectedCalendarDateISO;
          const cell = createEl('button', `month-cell${c.isToday ? ' today' : ''}${isSel ? ' selected' : ''}`);
          cell.type = 'button';
          cell.addEventListener('click', () => { appState.selectedCalendarDateISO = c.dateISO; renderScheduleContent(); });

          const num = createEl('span', 'font-mono-tech', String(c.day));
          num.style.cssText = `font-size:11px;${c.isToday ? 'font-weight:700;color:#fff;' : 'color:var(--text-muted);'}`;
          const dots = createEl('div');
          dots.style.cssText = 'display:flex;gap:4px;margin-top:4px;';
          if (c.classesCount > 0) {
            const dCls = createEl('span', 'status-dot dot-emerald'); dCls.style.cssText = 'width:5px;height:5px;';
            dots.appendChild(dCls);
          }
          if (c.tasksDue.length > 0) {
            const dTsk = createEl('span', 'status-dot dot-rose'); dTsk.style.cssText = 'width:5px;height:5px;';
            dots.appendChild(dTsk);
          }
          cell.append(num, dots);
          grid.appendChild(cell);
        });
        wrap.append(headRow, grid);

        // Agenda del día seleccionado en Mes
        const selCell = cal.cells.find(c => c.dateISO === appState.selectedCalendarDateISO) || cal.cells.find(c => c.isToday) || cal.cells.find(c => c.isCurrentMonth);
        if (selCell) {
          const detail = createEl('div', 'form-box');
          const dayBlocks = LyraCore.schedule.getClassesForDay(schedule, selCell.weekdayKey, selCell.dateISO);
          const lbl = createEl('div', 'font-mono-tech', `${selCell.dateISO} (${DAY_FULL_NAMES[selCell.weekdayKey]}) · ${dayBlocks.length} clase(s) · ${selCell.tasksDue.length} entrega(s)`);
          lbl.style.cssText = 'font-size:10.5px;color:#bae6fd;';
          detail.appendChild(lbl);
          dayBlocks.forEach(b => detail.appendChild(createEl('div', '', `📅 ${b.start}–${b.end} · ${b.name}`)));
          selCell.tasksDue.forEach(t => detail.appendChild(createEl('div', '', `✓ Entrega (${t.priority.toUpperCase()}): ${t.title}`)));
          wrap.appendChild(detail);
        }

        container.appendChild(wrap);
      }
    }

    // ---- Malla Curricular Interactiva ----
    function renderCurriculum() {
      if (window.LyraPreview?.renderCurriculum() || window.LyraDesktop?.showConnectedCurriculum()) return;
      const plan = appState.importedCurriculum;
      const demo = document.getElementById('demoCurriculum');
      const imported = document.getElementById('importedLyraCurriculum');
      const restore = document.getElementById('btnRestoreDemoCurriculum');
      const subtitle = document.getElementById('mallaNodeInsight');
      demo.classList.toggle('hidden', Boolean(plan));
      imported.classList.toggle('hidden', !plan);
      restore.classList.toggle('hidden', !plan);
      if (!plan) {
        imported.replaceChildren();
        subtitle.textContent = 'Plan de ejemplo · Ingeniería en Inteligencia Artificial';
        renderCurriculumGraph();
        return;
      }

      subtitle.textContent = 'Malla local · ' + plan.name;
      const cycles = Map.groupBy(plan.rows, course => Number(course.cycle));
      const total = plan.rows.reduce((sum, course) => sum + Number(course.credits), 0);
      document.getElementById('mallaProgressLabel').textContent = `${plan.rows.length} cursos · ${total.toLocaleString('es-PE')} cr`;
      imported.replaceChildren();
      for (const [cycle, courses] of [...cycles].sort(([a], [b]) => a - b)) {
        const group = createEl('details', 'malla-cycle');
        group.open = cycles.size === 1;
        const name = cycle === 0 ? 'Formación adicional' : `Ciclo ${cycle}`;
        const list = createEl('ul', 'malla-course-list');
        for (const course of courses) {
          const item = createEl('li', '', course.code ? `${course.code} · ${course.name}` : course.name);
          const requirement = course.requirements || 'Requisitos por verificar';
          item.append(createEl('span', 'malla-course-meta', `${course.credits} cr · ${requirement}`));
          list.append(item);
        }
        group.append(createEl('summary', '', `${name} · ${courses.length}`), list);
        imported.append(group);
      }
    }

    function renderCurriculumGraph() {
      const svg = document.getElementById('curriculumGraph');
      if (!svg) return;
      svg.replaceChildren();

      const state = LyraCore.curriculum.computeCurriculumState(DEFAULT_CURRICULUM, appState.curriculumStatuses);
      document.getElementById('mallaProgressLabel').textContent = `${state.approvedCredits}/${state.totalCredits} cr · ${state.progressPct}%`;
      document.getElementById('mallaProgressBarFill').style.width = `${state.progressPct}%`;
      document.querySelectorAll('#mallaFilterGroup .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.mfilter === appState.curriculumFilter));

      const NS = 'http://www.w3.org/2000/svg';
      const defs = document.createElementNS(NS, 'defs');
      const marker = document.createElementNS(NS, 'marker');
      marker.setAttribute('id', 'arrowNode');
      marker.setAttribute('viewBox', '0 0 10 10');
      marker.setAttribute('refX', '8');
      marker.setAttribute('refY', '5');
      marker.setAttribute('markerWidth', '5');
      marker.setAttribute('markerHeight', '5');
      marker.setAttribute('orient', 'auto-start-reverse');
      const mPath = document.createElementNS(NS, 'path');
      mPath.setAttribute('d', 'M 0 1 L 10 5 L 0 9 z');
      mPath.setAttribute('fill', 'rgba(248,250,252,0.38)');
      marker.appendChild(mPath);
      defs.appendChild(marker);
      svg.appendChild(defs);

      const nodeMap = {};
      state.nodes.forEach(n => { nodeMap[n.code] = n; });

      // Dibujar aristas
      state.nodes.forEach(node => {
        node.prereqs.forEach(prCode => {
          const src = nodeMap[prCode];
          if (!src) return;
          const x1 = src.x + 114, y1 = src.y + 22;
          const x2 = node.x - 2, y2 = node.y + 22;
          const midX = (x1 + x2) * 0.5;
          const edge = document.createElementNS(NS, 'path');
          edge.setAttribute('d', `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`);
          const activeLink = appState.selectedCourseCode && (appState.selectedCourseCode === node.code || appState.selectedCourseCode === src.code);
          edge.setAttribute('stroke', activeLink ? '#38bdf8' : 'rgba(248,250,252,0.22)');
          edge.setAttribute('stroke-width', activeLink ? '2' : '1.3');
          if (node.effectiveStatus === 'locked') edge.setAttribute('stroke-dasharray', '3 3');
          edge.setAttribute('fill', 'none');
          edge.setAttribute('marker-end', 'url(#arrowNode)');
          svg.appendChild(edge);
        });
      });

      const statusPalette = {
        approved:    { fill: '#14201c', stroke: 'rgba(52,211,153,0.65)', tag: 'APROB', tagColor: '#6ee7b7' },
        in_progress: { fill: '#191c2b', stroke: 'rgba(129,140,248,0.72)', tag: 'CURSO', tagColor: '#a5b4fc' },
        available:   { fill: '#121a24', stroke: 'rgba(56,189,248,0.65)', tag: 'DISP',  tagColor: '#7dd3fc' },
        locked:      { fill: '#101218', stroke: 'rgba(255,255,255,0.18)', tag: 'BLOQ',  tagColor: '#71717a' }
      };

      state.nodes.forEach(node => {
        const pal = statusPalette[node.effectiveStatus] || statusPalette.locked;
        const dimmed = appState.curriculumFilter !== 'all' && node.effectiveStatus !== appState.curriculumFilter;
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('class', 'malla-node');
        g.setAttribute('data-code', node.code);
        g.setAttribute('data-effective', node.effectiveStatus);
        g.setAttribute('transform', `translate(${node.x}, ${node.y})`);
        g.style.cursor = 'pointer';
        if (dimmed) g.style.opacity = '0.28';

        const rect = document.createElementNS(NS, 'rect');
        rect.setAttribute('width', '114');
        rect.setAttribute('height', '44');
        rect.setAttribute('rx', '9');
        rect.setAttribute('fill', pal.fill);
        rect.setAttribute('stroke', appState.selectedCourseCode === node.code ? '#f8fafc' : pal.stroke);
        rect.setAttribute('stroke-width', appState.selectedCourseCode === node.code ? '2.2' : '1.4');
        if (node.effectiveStatus === 'locked') rect.setAttribute('stroke-dasharray', '4 3');

        const tCode = document.createElementNS(NS, 'text');
        tCode.setAttribute('x', '9'); tCode.setAttribute('y', '16');
        tCode.setAttribute('fill', pal.tagColor);
        tCode.setAttribute('font-family', 'Cascadia Code, monospace');
        tCode.setAttribute('font-size', '8.2');
        tCode.textContent = `${node.code} · ${pal.tag}`;

        const tName = document.createElementNS(NS, 'text');
        tName.setAttribute('x', '9'); tName.setAttribute('y', '31');
        tName.setAttribute('fill', node.effectiveStatus === 'locked' ? '#a1a1aa' : '#f8fafc');
        tName.setAttribute('font-family', 'Segoe UI, sans-serif');
        tName.setAttribute('font-size', '9.6');
        tName.setAttribute('font-weight', '600');
        tName.textContent = node.name.length > 16 ? node.name.slice(0, 15) + '…' : node.name;

        g.append(rect, tCode, tName);
        g.addEventListener('mouseenter', () => {
          document.getElementById('mallaNodeInsight').textContent = `${node.code} · ${node.name} (${node.credits} cr · Ciclo ${node.cycle})`;
          appState.overrideGazeX = ((node.x + 57) / 710) * 1.4 - 0.7;
          appState.overrideGazeY = ((node.y + 22) / 245) * 1.0 - 0.5;
          wakeRenderLoop();
        });
        g.addEventListener('click', () => {
          appState.selectedCourseCode = node.code;
          renderCurriculumGraph();
          renderCurriculumInspector(node);
        });
        svg.appendChild(g);
      });

      if (appState.selectedCourseCode && nodeMap[appState.selectedCourseCode]) {
        renderCurriculumInspector(nodeMap[appState.selectedCourseCode]);
      }
    }

    function renderCurriculumInspector(node) {
      const title = document.getElementById('mallaInspectorTitle');
      const meta = document.getElementById('mallaInspectorMeta');
      const actions = document.getElementById('mallaInspectorActions');
      if (!node || !title || !meta || !actions) return;

      title.textContent = `${node.code} · ${node.name} (${node.credits} créditos · Ciclo ${node.cycle})`;
      const reqStr = node.prereqs.length ? `Requiere: ${node.prereqs.join(', ')}` : 'Sin prerrequisitos';
      const unlStr = node.unlocks.length ? `Abre: ${node.unlocks.join(', ')}` : 'Curso terminal';
      const blkStr = node.blockedBy.length ? ` · Faltan: ${node.blockedBy.join(', ')}` : '';
      meta.textContent = `${reqStr} · ${unlStr}${blkStr}`;
      actions.classList.remove('hidden');
    }

    // ---- Chat Study Advisor ----
    const AI_MOODS = {
      idle: 'Listo para ayudarte', typing: 'Te leo…', thinking: 'Pensando…', calm_wake: 'Aquí tienes',
      urgent: '¡Ojo con esto!', coffee: 'Mira tus ratos libres', reading: 'Revisando tus cursos',
      focus: 'Vamos a enfocarnos', celebrate: '¡Bien hecho!', cozy: 'Aquí estoy contigo',
      drowsy: 'Me dio sueñito…', startled: '¡Uy! Algo falló', offline: 'Sin conexión'
    };
    let aiPending = null;
    const AI_GREETING = '¿En qué te ayudo hoy?';
    // Declaradas como funciones porque el estado inicial las usa antes de llegar aquí.
    function isAccountThread(thread) { return thread.mode === 'personal' || thread.mode === 'system'; }
    function newThreadId() { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`; }

    function restoredThreads(list) {
      if (!Array.isArray(list)) return [];
      return list.filter(t => t && typeof t.id === 'string' && Array.isArray(t.messages)
        && (t.mode === 'basic' || t.mode === 'local')).slice(0, 20);
    }

    function saveChatThread(mode, id, messages, turns = 0) {
      const first = messages.find(m => m.role === 'user');
      if (!first) return;
      appState.chatThreads = [{
        id, mode, turns, updatedAt: Date.now(), title: first.text.slice(0, 70), messages: messages.slice(-30)
      }, ...appState.chatThreads.filter(t => t.id !== id)].slice(0, 20);
      persistAppState();
    }

    // Conserva una conversación guardada por la versión anterior.
    function keepCurrentChat() {
      if (!appState.chatThreads.some(t => t.id === appState.chatThreadId))
        saveChatThread('basic', appState.chatThreadId, appState.chatHistory);
    }

    function activeThreadId() {
      return window.LyraAssistant?.threadId() ?? appState.chatThreadId;
    }

    function startNewChat() {
      endAiThinking();
      keepCurrentChat();
      showChatHistoryList(false);
      if (window.LyraAssistant?.clear()) return;
      appState.chatThreadId = newThreadId();
      appState.chatHistory = [{ role: 'ai', text: AI_GREETING, actions: [] }];
      persistAppState();
      renderChatHistory();
    }

    function openChatThread(thread) {
      endAiThinking();
      keepCurrentChat();
      if (thread.mode === 'basic') {
        appState.chatHistory = thread.messages.slice();
        appState.chatThreadId = thread.id;
        persistAppState();
      }
      window.LyraAssistant?.restore(thread);
      showChatHistoryList(false);
      renderChatHistory();
    }

    function deleteChatThread(id) {
      const wasActive = id === activeThreadId();
      if (id === appState.chatThreadId) {
        appState.chatThreadId = newThreadId();
        appState.chatHistory = [{ role: 'ai', text: AI_GREETING, actions: [] }];
      }
      appState.chatThreads = appState.chatThreads.filter(t => t.id !== id);
      if (wasActive) window.LyraAssistant?.clear();
      persistAppState();
      renderChatHistory();
      renderChatThreadList();
    }

    function chatDateLabel(time) {
      const date = new Date(time);
      const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(time).setHours(0, 0, 0, 0)) / 86400000);
      if (days === 0) return `Hoy ${date.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false })}`;
      if (days === 1) return 'Ayer';
      return date.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' });
    }

    function renderChatThreadList() {
      const list = document.getElementById('aiHistoryList');
      list.replaceChildren();
      if (!appState.chatThreads.length) list.appendChild(createEl('p', 'ai-history-empty', 'Aún no tienes chats guardados.'));
      const modeNames = { local: 'Modelo local', personal: 'Mi clave API', system: 'Servicio de Lyra' };
      for (const thread of appState.chatThreads) {
        const row = createEl('div', 'ai-history-row');
        const open = createEl('button', 'ai-history-open');
        open.type = 'button';
        if (thread.id === activeThreadId()) open.setAttribute('aria-current', 'true');
        const meta = [chatDateLabel(thread.updatedAt), modeNames[thread.mode]].filter(Boolean).join(' · ');
        open.append(createEl('span', 'ai-history-title', thread.title), createEl('span', 'ai-history-meta', meta));
        open.addEventListener('click', () => openChatThread(thread));
        const remove = createEl('button', 'ai-history-delete', '✕');
        remove.type = 'button';
        remove.setAttribute('aria-label', `Borrar chat: ${thread.title}`);
        remove.addEventListener('click', () => {
          if (remove.dataset.confirm) return deleteChatThread(thread.id);
          remove.dataset.confirm = '1';
          remove.textContent = '¿Borrar?';
        });
        remove.addEventListener('blur', () => { delete remove.dataset.confirm; remove.textContent = '✕'; });
        row.append(open, remove);
        list.appendChild(row);
      }
    }

    function showChatHistoryList(open) {
      const panel = document.getElementById('tab-asistente');
      panel.classList.toggle('show-history', open);
      document.getElementById('btnChatHistory').setAttribute('aria-pressed', String(open));
      document.getElementById('aiHistory').hidden = !open;
      if (open) { keepCurrentChat(); renderChatThreadList(); }
    }

    // El gato reacciona según lo que se pidió y lo que se respondió.
    function aiReactionFor(prompt, answer = '') {
      const plain = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const q = plain(prompt);
      if (/cansad|estres|triste|abrumad|ansios|agotad|no puedo mas/.test(q)) return 'cozy';
      if (/dormir|sueno|siesta/.test(q)) return 'drowsy';
      if (/gracias|genial|excelente|termine|aprobe|lo logre|complete/.test(q)) return 'celebrate';
      if (/vencida|choque\(s\)|¡ojo/.test(String(answer).toLowerCase())) return 'urgent';
      if (/hueco|libre|descans|cafe|ventana/.test(q)) return 'coffee';
      if (/malla|curso|credito|horario|semana|carga|clase/.test(q)) return 'reading';
      if (/focus|enfo|concentr|estudi|prioriz|priorid|entrega|tarea/.test(q)) return 'focus';
      return 'calm_wake';
    }

    // Frases sueltas (saludo, gracias, cansancio) sin consulta académica.
    function aiSmallTalk(prompt) {
      const q = prompt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      if (/tarea|entrega|prioriz|hueco|libre|malla|curso|horario|semana|carga|clase|focus|estudi|credito/.test(q)) return null;
      const reply = (text, actions = []) => ({ text, actions });
      if (/cansad|estres|triste|abrumad|ansios|agotad|no puedo mas/.test(q))
        return reply('Va, sin presión. Un bloque corto o una pausa también cuentan.',
          [{ type: 'start-focus', label: '▶ Solo 10 minutos', payload: { minutes: 10 } }]);
      if (/dormir|sueno|siesta/.test(q)) return reply('Descansar también es parte del plan. Mañana lo retomamos.');
      if (/gracias|genial|excelente|termine|aprobe|lo logre|complete/.test(q)) return reply('¡Bien! Aquí estoy para lo que sigue.');
      if (/^\W*(hola|buenas|buenos dias|hey|miau)\W*$/.test(q)) return reply('¡Hola! ¿Vemos tus pendientes, un hueco libre o tu malla?');
      return null;
    }

    function setAiMoodUI(stateName) {
      const panel = document.getElementById('tab-asistente');
      const text = document.getElementById('aiMoodText');
      if (!panel || !text) return;
      const mood = stateName === 'idle' && appState.isInputFocused ? 'typing' : (AI_MOODS[stateName] ? stateName : 'idle');
      panel.dataset.mood = mood;
      if (text.textContent !== AI_MOODS[mood]) text.textContent = AI_MOODS[mood];
    }

    function forceCatState(state, options = {}) {
      animMachine.lockUntil = 0;
      animMachine.queuedState = null;
      animMachine.onCompleteCallback = null;
      requestCatState(state, { forceOverrideSleep: true, ...options });
    }

    function beginAiThinking(prompt = null) {
      showChatHistoryList(false);
      aiPending = { prompt };
      forceCatState('thinking', { lockMs: 180000 });
      renderChatHistory();
    }

    function endAiThinking(reaction) {
      if (!aiPending) return;
      aiPending = null;
      renderChatHistory();
      if (reaction) forceCatState(reaction, { lockMs: 4200 });
      else forceCatState(resolveDefaultRestingState());
    }

    function renderChatHistory() {
      const box = document.getElementById('chatMessages');
      if (!box) return;
      box.replaceChildren();
      const messages = window.LyraAssistant?.messages() ?? appState.chatHistory;
      messages.forEach(msg => appendChatMessageNode(box, msg.role, msg.text, msg.actions || []));
      if (!messages.length && !aiPending) appendChatMessageNode(box, 'ai', AI_GREETING);
      if (aiPending) {
        if (aiPending.prompt) appendChatMessageNode(box, 'user', aiPending.prompt);
        box.appendChild(createEl('div', 'ai-thinking ai-shimmer', 'Pensando…'));
        wakeRenderLoop();
      }
      box.scrollTop = box.scrollHeight;
    }

    function appendChatMessageNode(container, role, plainText, actions = []) {
      if (role === 'user') {
        const wrap = createEl('div', 'chat-msg-user-wrap');
        wrap.appendChild(createEl('div', 'chat-bubble-user', plainText));
        container.appendChild(wrap);
        return;
      }
      const wrap = createEl('div', 'chat-msg-ai-wrap');
      const bubble = createEl('div', 'chat-bubble-ai');
      bubble.appendChild(createEl('div', '', plainText));

      if (Array.isArray(actions) && actions.length > 0) {
        const row = createEl('div', 'chat-actions-row');
        actions.forEach(act => {
          const btn = createEl('button', 'btn-add-suggestion', act.label);
          btn.type = 'button';
          btn.dataset.advisorAct = act.type;
          btn.dataset.advisorPayload = JSON.stringify(act.payload || {});
          row.appendChild(btn);
        });
        bubble.appendChild(row);
      }
      wrap.appendChild(bubble);
      container.appendChild(wrap);
    }

    // =========================================================================
    // 8. MOD FOCUS PERSONALIZABLE + VINCULACIÓN CON TAREAS
    // =========================================================================
    function setFocusProactiveAlert(message, isSuper = false) {
      if (window.LyraQuickSettings?.isQuiet()) return;
      appState.focusAlertCalloutText = message;
      appState.focusAlertCalloutSuper = isSuper;
      const box = document.getElementById('focusProactiveAlertBox');
      const dot = document.getElementById('focusProactiveAlertDot');
      const txt = document.getElementById('focusProactiveAlertText');
      if (!box || !dot || !txt) return;
      if (!message || !appState.showCatComments) { box.classList.add('hidden'); return; }
      box.classList.remove('hidden', 'super');
      if (isSuper) box.classList.add('super');
      dot.className = `status-dot ${isSuper ? 'dot-lime' : 'dot-amber'}`;
      txt.textContent = message;
    }

    function updateFocusBorderProgress() {
      window.LyraDesktop?.focusUpdate();
      const svg = document.getElementById('focusBorderSvg');
      const path = document.getElementById('focusBorderProgressPath');
      if (!svg || !path) return;
      const isBreak = appState.focusPhase === 'break_mid';
      const isActive = appState.pomodoroRunning || appState.focusPhaseRemainingSeconds < appState.focusPhaseTotalSeconds;
      if (!isActive) { svg.classList.add('hidden'); return; }
      svg.classList.remove('hidden');
      const len = path.getTotalLength ? path.getTotalLength() : 250;
      const ratio = appState.focusPhaseTotalSeconds > 0 ? Math.max(0, Math.min(1, appState.focusPhaseRemainingSeconds / appState.focusPhaseTotalSeconds)) : 0;
      path.style.strokeDasharray = `${len}`;
      path.style.strokeDashoffset = `${len * (1 - ratio)}`;
      path.style.stroke = isBreak ? '#fbbf24' : '#a3e635';
    }

    function updatePomodoroDisplay() {
      const { plan, remainingCycle } = LyraCore.focus.computeFocusDisplayState(appState);
      const formattedPhaseTime = formatTime(appState.focusPhaseRemainingSeconds);
      const formattedCycleRem = formatTime(remainingCycle);

      document.getElementById('pomodoroDisplay').textContent = formattedPhaseTime;
      document.getElementById('focusNavMini').textContent = formattedPhaseTime;
      document.getElementById('focusCycleRemainingChip').textContent = `Restante ciclo: ${formattedCycleRem}`;

      // Nivel 1 & Barra de tareas live progress
      const l1Btn = document.getElementById('btnLevel1QuickFocus');
      const l1Track = document.getElementById('level1FocusMiniTrack');
      const l1Fill = document.getElementById('level1FocusMiniProgress');
      const tbChip = document.getElementById('taskbarFocusChip');
      if (l1Btn) {
        l1Btn.classList.toggle('active-lime', appState.pomodoroRunning);
        l1Btn.textContent = appState.pomodoroRunning ? `⏸ ${formattedPhaseTime}` : '▶ Focus';
      }
      if (l1Track && l1Fill) {
        const showTrack = appState.pomodoroRunning || appState.focusPhaseRemainingSeconds < appState.focusPhaseTotalSeconds;
        l1Track.classList.toggle('hidden', !showTrack);
        const pct = appState.focusPhaseTotalSeconds > 0 ? Math.round(((appState.focusPhaseTotalSeconds - appState.focusPhaseRemainingSeconds) / appState.focusPhaseTotalSeconds) * 100) : 0;
        l1Fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      }
      if (tbChip) {
        tbChip.classList.toggle('hidden', !appState.pomodoroRunning);
        tbChip.textContent = `${appState.focusPhase === 'break_mid' ? '☕' : '⏱'} ${formattedPhaseTime}`;
      }

      document.querySelectorAll('#studyPresetsRow .focus-preset-chip').forEach(b => b.classList.toggle('active', Number(b.dataset.studyMin) === appState.focusStudyMinutes));
      const studyInput = document.getElementById('customStudyMinutesInput');
      if (studyInput && Number(studyInput.value) !== appState.focusStudyMinutes) studyInput.value = String(appState.focusStudyMinutes);

      const breakToggleBtn = document.getElementById('breakOptionalToggleBtn');
      const breakStateLabel = document.getElementById('breakOptionalStateLabel');
      const breakInput = document.getElementById('customBreakMinutesInput');
      if (breakToggleBtn) breakToggleBtn.classList.toggle('on', appState.focusBreakEnabled);
      if (breakStateLabel) {
        breakStateLabel.textContent = appState.focusBreakEnabled ? 'Opcional · ON' : 'Opcional · OFF';
        breakStateLabel.style.color = appState.focusBreakEnabled ? '#fde68a' : 'var(--text-dim)';
      }
      document.querySelectorAll('#breakPresetsRow .focus-preset-chip').forEach(b => {
        b.disabled = !appState.focusBreakEnabled;
        b.style.opacity = appState.focusBreakEnabled ? '1' : '0.4';
        b.classList.toggle('active', appState.focusBreakEnabled && Number(b.dataset.breakMin) === appState.focusBreakMinutes);
      });
      if (breakInput) {
        breakInput.disabled = !appState.focusBreakEnabled;
        if (Number(breakInput.value) !== appState.focusBreakMinutes) breakInput.value = String(appState.focusBreakMinutes);
      }

      const splitBadge = document.getElementById('studySplitBadge');
      const formulaText = document.getElementById('focusTotalFormulaText');
      const distHint = document.getElementById('focusDistributionHint');
      const slotPart1 = document.getElementById('segSlotPart1');
      const slotBreak = document.getElementById('segSlotBreak');
      const slotPart2 = document.getElementById('segSlotPart2');
      const fillPart1 = document.getElementById('segFillPart1');
      const fillBreak = document.getElementById('segFillBreak');
      const fillPart2 = document.getElementById('segFillPart2');
      const legPart1 = document.getElementById('legendPart1');
      const legBreak = document.getElementById('legendBreak');
      const legPart2 = document.getElementById('legendPart2');

      if (plan.hasBreak) {
        splitBadge.textContent = `${formatTime(plan.part1Sec)} + ${formatTime(plan.part2Sec)}`;
        formulaText.textContent = `Estudio (${appState.focusStudyMinutes} min) + Descanso (${appState.focusBreakMinutes} min) = Total: ${appState.focusStudyMinutes + appState.focusBreakMinutes} min`;
        distHint.textContent = `Uniforme: ${formatTime(plan.part1Sec)} estudio → ${formatTime(plan.breakSec)} café → ${formatTime(plan.part2Sec)} estudio`;
        slotPart1.style.flexGrow = String(Math.max(1, plan.part1Sec));
        slotBreak.classList.remove('hidden'); slotBreak.style.flexGrow = String(Math.max(1, plan.breakSec));
        slotPart2.classList.remove('hidden'); slotPart2.style.flexGrow = String(Math.max(1, plan.part2Sec));

        const p1Prog = appState.focusPhase === 'study_part1' ? ((plan.part1Sec - appState.focusPhaseRemainingSeconds) / Math.max(1, plan.part1Sec)) * 100 : 100;
        const brkProg = appState.focusPhase === 'study_part1' ? 0 : (appState.focusPhase === 'break_mid' ? ((plan.breakSec - appState.focusPhaseRemainingSeconds) / Math.max(1, plan.breakSec)) * 100 : 100);
        const p2Prog = appState.focusPhase === 'study_part2' ? ((plan.part2Sec - appState.focusPhaseRemainingSeconds) / Math.max(1, plan.part2Sec)) * 100 : 0;

        fillPart1.style.width = `${Math.max(0, Math.min(100, p1Prog))}%`;
        fillBreak.style.width = `${Math.max(0, Math.min(100, brkProg))}%`;
        fillPart2.style.width = `${Math.max(0, Math.min(100, p2Prog))}%`;
        legPart1.textContent = `1ª mitad: ${formatTime(plan.part1Sec)}`;
        legBreak.classList.remove('hidden'); legBreak.textContent = `☕ Descanso: ${formatTime(plan.breakSec)}`;
        legPart2.classList.remove('hidden'); legPart2.textContent = `2ª mitad: ${formatTime(plan.part2Sec)}`;
      } else {
        splitBadge.textContent = 'Continuo';
        formulaText.textContent = `Estudio continuo (${appState.focusStudyMinutes} min) · Sin descanso`;
        distHint.textContent = `Bloque uniforme continuo de ${formatTime(plan.studyTotalSec)}`;
        slotPart1.style.flexGrow = '1';
        slotBreak.classList.add('hidden'); slotPart2.classList.add('hidden');
        const singleProg = ((plan.studyTotalSec - appState.focusPhaseRemainingSeconds) / Math.max(1, plan.studyTotalSec)) * 100;
        fillPart1.style.width = `${Math.max(0, Math.min(100, singleProg))}%`;
        legPart1.textContent = `Estudio continuo: ${formatTime(plan.studyTotalSec)}`;
        legBreak.classList.add('hidden'); legPart2.classList.add('hidden');
      }

      const phasePill = document.getElementById('focusActivePhasePill');
      const phaseDot = document.getElementById('focusActivePhaseDot');
      const phaseLabel = document.getElementById('focusActivePhaseLabel');
      const skipBreakBtn = document.getElementById('pomodoroSkipBreakBtn');
      phasePill.classList.remove('study', 'coffee');
      if (appState.focusPhase === 'break_mid') {
        phasePill.classList.add('coffee'); phaseDot.className = 'status-dot dot-amber';
        phaseLabel.textContent = 'Fase 2/3 · Descanso libre (Mitad)'; skipBreakBtn.classList.remove('hidden');
      } else if (appState.focusPhase === 'study_part1') {
        phasePill.classList.add('study'); phaseDot.className = 'status-dot dot-lime';
        phaseLabel.textContent = 'Fase 1/3 · Estudio (1ª mitad)'; skipBreakBtn.classList.add('hidden');
      } else if (appState.focusPhase === 'study_part2') {
        phasePill.classList.add('study'); phaseDot.className = 'status-dot dot-lime';
        phaseLabel.textContent = 'Fase 3/3 · Estudio (2ª mitad)'; skipBreakBtn.classList.add('hidden');
      } else {
        phasePill.classList.add('study'); phaseDot.className = 'status-dot dot-lime';
        phaseLabel.textContent = 'Bloque único · Estudio continuo'; skipBreakBtn.classList.add('hidden');
      }

      const dailyPct = Math.min(100, Math.round((appState.dailyStudiedMinutes / Math.max(1, appState.dailyGoalMinutes)) * 100));
      document.getElementById('dailyStudyProgressText').textContent = `Hoy: ${appState.dailyStudiedMinutes}/${appState.dailyGoalMinutes}m`;
      document.getElementById('dailyStudyProgressFill').style.width = `${dailyPct}%`;
      document.querySelectorAll('#dailyGoalPresetsGroup .seg-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.goalMin) === appState.dailyGoalMinutes));

      document.getElementById('focusSoundToggleBtn').textContent = appState.focusSoundEnabled ? '🔊' : '🔇';
      document.getElementById('focusSpeedActiveChip').classList.toggle('hidden', appState.focusSpeedMultiplier === 1);
      document.getElementById('focusSpeed1xBtn').classList.toggle('active', appState.focusSpeedMultiplier === 1);
      document.getElementById('focusSpeed30xBtn').classList.toggle('active', appState.focusSpeedMultiplier === 30);

      const histEl = document.getElementById('focusHistoryList');
      const today = appState.focusHistory.filter(item => item.date === appState.focusDay);
      histEl.textContent = today.length > 0
        ? `Sesiones hoy (${appState.completedSessions}): ${today.slice(0, 3).map(h => `${h.minutes}m${h.taskTitle ? ` (${String(h.taskTitle).slice(0, 14)})` : ''}`).join(' · ')}`
        : 'Aún no has completado una sesión hoy.';

      updateFocusBorderProgress();
      applyStateVisualBadges(animMachine.currentState);
    }

    function resetFocusCycleToStart(keepPaused = true) {
      if (keepPaused) stopPomodoroTimer();
      const plan = LyraCore.focus.getFocusPlanBreakdown(appState.focusStudyMinutes, appState.focusBreakEnabled, appState.focusBreakMinutes);
      appState.focusPhase = plan.hasBreak ? 'study_part1' : 'study_single';
      appState.focusPhaseTotalSeconds = plan.part1Sec;
      appState.focusPhaseRemainingSeconds = plan.part1Sec;
      appState.focusAlertSentForPhase = false;
      appState.focusResetConfirmArmed = false;
      document.getElementById('pomodoroResetBtn').textContent = 'Reiniciar';
      setFocusProactiveAlert('');
      document.getElementById('pomodoroToggleBtn').textContent = appState.pomodoroRunning ? 'Pausar' : 'Iniciar';
      updatePomodoroDisplay();
    }

    function applyCustomFocusConfig({ studyMinutes, breakEnabled, breakMinutes }) {
      if (typeof studyMinutes === 'number' && Number.isFinite(studyMinutes)) appState.focusStudyMinutes = Math.max(1, Math.min(180, Math.round(studyMinutes)));
      if (typeof breakEnabled === 'boolean') appState.focusBreakEnabled = breakEnabled;
      if (typeof breakMinutes === 'number' && Number.isFinite(breakMinutes)) appState.focusBreakMinutes = Math.max(1, Math.min(60, Math.round(breakMinutes)));
      persistAppState();
      resetFocusCycleToStart(true);
      if (appState.activeTab === 'focus') requestCatState('focus', { forceOverrideSleep: true });
    }

    function stopPomodoroTimer() {
      if (appState.pomodoroInterval) { clearInterval(appState.pomodoroInterval); appState.pomodoroInterval = null; }
      appState.pomodoroRunning = false;
      updateFocusBorderProgress();
      updatePomodoroDisplay();
    }

    function triggerProactiveFocusPhaseCheck() {
      const D = appState.focusPhaseTotalSeconds;
      const rem = appState.focusPhaseRemainingSeconds;
      if (rem <= 0) return;
      const warnThreshold = D >= 180 ? 60 : Math.max(6, Math.floor(D * 0.25));
      if (!appState.focusAlertSentForPhase && rem <= warnThreshold) {
        appState.focusAlertSentForPhase = true;
        if (appState.focusPhase === 'study_part1') {
          setFocusProactiveAlert(`¡Se acerca tu descanso de mitad! (${formatTime(rem)})`, false);
          if (!window.LyraQuickSettings?.isQuiet()) showNotchFeedback('El descanso de mitad empieza pronto', false, { title: 'Prepárate', icon: '☕' });
          requestCatState('urgent', { lockMs: 2200, forceOverrideSleep: true, customCaption: '¡Ya casi toca descanso! ☕', nextAfterLock: 'focus' });
        } else if (appState.focusPhase === 'break_mid') {
          setFocusProactiveAlert(`¡El descanso termina pronto! Vuelve el estudio en ${formatTime(rem)}`, false);
          if (!window.LyraQuickSettings?.isQuiet()) showNotchFeedback('Ya casi reinicia la 2ª mitad', false, { title: 'Prepárate', icon: '📖' });
          requestCatState('urgent', { lockMs: 2100, forceOverrideSleep: true, customCaption: '¡Vuelve el estudio pronto!', nextAfterLock: 'coffee' });
        } else {
          setFocusProactiveAlert(`¡Recta final! Ya casi completas tus ${appState.focusStudyMinutes} min`, false);
          if (!window.LyraQuickSettings?.isQuiet()) showNotchFeedback('Último esfuerzo, ya casi terminas', false, { title: 'Recta final', icon: '🔥' });
          requestCatState('urgent', { lockMs: 2300, forceOverrideSleep: true, customCaption: '¡Recta final! 🔥', nextAfterLock: 'focus' });
        }
      }
    }

    function advanceFocusPhaseOrComplete() {
      const plan = LyraCore.focus.getFocusPlanBreakdown(appState.focusStudyMinutes, appState.focusBreakEnabled, appState.focusBreakMinutes);
      appState.focusAlertSentForPhase = false;

      if (appState.focusPhase === 'study_part1' && plan.hasBreak) {
        appState.focusPhase = 'break_mid';
        appState.focusPhaseTotalSeconds = plan.breakSec;
        appState.focusPhaseRemainingSeconds = plan.breakSec;
        playFocusChime('phase');
        setFocusProactiveAlert(`☕ Mitad alcanzada · Disfruta ${appState.focusBreakMinutes} min de descanso`, false);
        if (!window.LyraQuickSettings?.isQuiet()) showNotchFeedback(`Descanso libre de ${appState.focusBreakMinutes} min`, false, { title: 'Mitad alcanzada', icon: '☕' });
        requestCatState('coffee', { forceOverrideSleep: true, customCaption: 'Mitad alcanzada · Descanso ☕' });
        window.LyraDesktop?.phaseAlert('Hora de descansar');
        updatePomodoroDisplay();
        return;
      }
      if (appState.focusPhase === 'break_mid') {
        appState.focusPhase = 'study_part2';
        appState.focusPhaseTotalSeconds = plan.part2Sec;
        appState.focusPhaseRemainingSeconds = plan.part2Sec;
        playFocusChime('phase');
        setFocusProactiveAlert(`💪 ¡Descanso terminado! Comienza la 2ª mitad (${formatTime(plan.part2Sec)})`, false);
        if (!window.LyraQuickSettings?.isQuiet()) showNotchFeedback('Empieza la 2ª mitad de estudio', false, { title: 'Vuelta al estudio', icon: '💪' });
        requestCatState('urgent', { lockMs: 1900, forceOverrideSleep: true, customCaption: '¡Empieza 2ª mitad!', nextAfterLock: 'focus' });
        window.LyraDesktop?.phaseAlert('Hora de continuar');
        updatePomodoroDisplay();
        return;
      }

      stopPomodoroTimer();
      document.getElementById('pomodoroToggleBtn').textContent = 'Iniciar';
      playFocusChime('complete');

      const now = new Date();
      refreshFocusDay(now);
      const studiedNow = appState.focusStudyMinutes;
      appState.completedSessions += 1;
      appState.dailyStudiedMinutes += studiedNow;

      let targetTask = appState.focusTargetTaskId ? appState.tasks.find(t => t.id === appState.focusTargetTaskId) : null;
      if (targetTask) targetTask.focusMinutesSpent = (targetTask.focusMinutesSpent || 0) + studiedNow;
      appState.focusHistory.unshift({
        minutes: studiedNow, taskTitle: targetTask?.title || '', date: appState.focusDay,
        at: LyraCore.time.minutesToHHMM(now.getHours() * 60 + now.getMinutes())
      });

      appState.focusPhase = plan.hasBreak ? 'study_part1' : 'study_single';
      appState.focusPhaseTotalSeconds = plan.part1Sec;
      appState.focusPhaseRemainingSeconds = plan.part1Sec;
      persistAppState();
      renderTasks();

      window.LyraDesktop?.phaseAlert('Sesión completada');
      const isOver25 = studiedNow > 25;
      const doneAction = (targetTask && !targetTask.done) ? {
        actionLabel: 'Marcar hecha',
        onAction: () => { targetTask.done = true; persistAppState(); renderTasks(); hideNotchFeedback(); }
      } : {};

      if (isOver25) {
        setFocusProactiveAlert(`🎉 ¡OBJETIVO +25 MIN CUMPLIDO! (${studiedNow}m) · Cat_v2 está saltando de emoción`, true);
        if (!window.LyraQuickSettings?.isQuiet()) showNotchFeedback(`${studiedNow} min acumulados hoy`, false, { title: '¡Meta +25 min lograda!', icon: '🎉', ...doneAction });
        requestCatState('celebrate', { lockMs: 4200, forceOverrideSleep: true, superCelebrate: true, customCaption: `¡META +25 MIN LOGRADA! (${studiedNow}m) 🎉`, nextAfterLock: resolveDefaultRestingState() });
      } else {
        setFocusProactiveAlert(`✨ ¡Sesión de ${studiedNow} min completada!`, false);
        if (!window.LyraQuickSettings?.isQuiet()) showNotchFeedback(`${studiedNow} min completados`, false, { title: 'Bloque completado', icon: '✨', ...doneAction });
        requestCatState('celebrate', { lockMs: 2200, forceOverrideSleep: true, superCelebrate: false, customCaption: `¡Bloque de ${studiedNow}m completado! ✨`, nextAfterLock: resolveDefaultRestingState() });
      }
      updatePomodoroDisplay();
    }

    function startPomodoroTimer() {
      if (appState.pomodoroRunning) return;
      clearSleepBridgeTimers();
      appState.pomodoroRunning = true;
      document.getElementById('pomodoroToggleBtn').textContent = 'Pausar';
      if (appState.focusPhase === 'break_mid') {
        setFocusProactiveAlert('☕ Descanso activo en la mitad de tu sesión', false);
        requestCatState('coffee', { forceOverrideSleep: true });
      } else {
        setFocusProactiveAlert(appState.focusPhase === 'study_part1' ? 'Enfoque activo · 1ª mitad' : (appState.focusPhase === 'study_part2' ? 'Enfoque activo · 2ª mitad' : 'Enfoque continuo activo'), false);
        requestCatState('focus', { forceOverrideSleep: true });
      }
      updatePomodoroDisplay();

      appState.pomodoroInterval = setInterval(() => {
        const step = appState.focusSpeedMultiplier;
        for (let i = 0; i < step; i++) {
          if (!appState.pomodoroRunning) break;
          if (appState.focusPhaseRemainingSeconds > 1) {
            appState.focusPhaseRemainingSeconds -= 1;
            triggerProactiveFocusPhaseCheck();
          } else {
            appState.focusPhaseRemainingSeconds = 0;
            advanceFocusPhaseOrComplete();
            break;
          }
        }
        updatePomodoroDisplay();
      }, 1000);
    }

    function launchFocusWithPreset(minutes, taskId = null) {
      if (taskId) appState.focusTargetTaskId = Number(taskId);
      setNotchLevel(2);
      switchTab('focus');
      applyCustomFocusConfig({ studyMinutes: minutes });
      startPomodoroTimer();
    }

    // =========================================================================
    // 9. IMPORTACIÓN DE ARCHIVOS, NAVEGACIÓN, PALETA DE COMANDOS Y DRAG & DROP
    // =========================================================================
    async function processImportedScheduleFile(fileName, fileObj = null, simulatedText = null) {
      const lower = (fileName || '').toLowerCase();
      const isCsvOrTsv = lower.endsWith('.csv') || lower.endsWith('.tsv');
      const isXlsx = lower.endsWith('.xlsx') || lower.endsWith('.xls');
      const banner = document.getElementById('scheduleImportBanner');
      const bannerText = document.getElementById('scheduleImportText');

      if (!isCsvOrTsv && !isXlsx) {
        if (appState.notchLevel === 0) setNotchLevel(1);
        showNotchFeedback(`${fileName} · solo se admiten .xlsx o .csv`, true, { title: 'Formato no admitido', icon: '⚠️' });
        requestCatState('mischief', { lockMs: 2100, forceOverrideSleep: true, customCaption: 'Formato no soportado', nextAfterLock: resolveDefaultRestingState() });
        return;
      }

      setNotchLevel(2);
      switchTab('horario');
      if (banner && bannerText) {
        banner.classList.remove('hidden', 'ok', 'err'); banner.classList.add('ok');
        bannerText.textContent = `Analizando "${fileName}"...`;
      }

      requestCatState('reading', {
        lockMs: 1200, forceOverrideSleep: true,
        onComplete: async () => {
          try {
            let matrix = [];
            if (simulatedText !== null) matrix = LyraCore.importer.parseRFC4180Csv(simulatedText);
            else if (fileObj && isCsvOrTsv) matrix = LyraCore.importer.parseRFC4180Csv(await fileObj.text());
            else if (fileObj && isXlsx) matrix = await LyraCore.importer.extractRowsFromXlsxBuffer(await fileObj.arrayBuffer());
            else throw new Error('No se recibió contenido legible del archivo.');

            const { schedule, importedCount } = LyraCore.importer.normalizeMatrixToScheduleDays(matrix, fileName);
            appState.schedule = schedule;
            persistAppState();
            renderScheduleContent();
            syncCourseDropdowns();
            syncHoySection();

            if (banner && bannerText) {
              banner.classList.remove('hidden', 'err'); banner.classList.add('ok');
              bannerText.textContent = `Sincronizado "${fileName}": ${importedCount} bloque(s) importados.`;
            }
            showNotchFeedback(`${importedCount} bloques importados en tu semana`, false, { title: 'Horario sincronizado', icon: '📅' });
            requestCatState('celebrate', { lockMs: 2000, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
          } catch (err) {
            const errMsg = err && err.message ? err.message : 'Error al procesar el archivo.';
            if (banner && bannerText) {
              banner.classList.remove('hidden', 'ok'); banner.classList.add('err');
              bannerText.textContent = `Error en "${fileName}": ${errMsg}`;
            }
            showNotchFeedback(`${errMsg}`, true, { title: 'No se pudo importar', icon: '⚠️' });
            requestCatState('urgent', { lockMs: 2000, forceOverrideSleep: true, customCaption: 'Archivo inválido', nextAfterLock: resolveDefaultRestingState() });
          }
        }
      });
    }

    function downloadTextFile(fileName, content, mimeType) {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = fileName;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    }

    function switchTab(tabName) {
      if (!document.getElementById(`tab-${tabName}`)) return;
      const previousTab = appState.activeTab;
      appState.activeTab = tabName;
      document.querySelector('.level2-topbar').dataset.tab = tabName;
      hideCatContextMenu();
      document.querySelectorAll('#sidebarNav .nav-btn, #compactTabStrip .tab-strip-btn').forEach(btn => {
        const selected = btn.dataset.tab === tabName;
        btn.classList.toggle('active', selected);
        if (selected) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      });
      document.querySelectorAll('.tab-panel').forEach(panel => panel.classList.add('hidden'));
      const targetPanel = document.getElementById(`tab-${tabName}`);
      if (targetPanel) targetPanel.classList.remove('hidden');

      const mainScroller = document.querySelector('.notch-main');
      if (mainScroller) mainScroller.scrollTop = 0;

      if (tabName === 'hoy') syncHoySection();
      if (tabName === 'tareas') renderTasks();
      if (tabName === 'horario') renderScheduleContent();
      if (tabName === 'focus') { syncCourseDropdowns(); updatePomodoroDisplay(); }
      if (tabName === 'malla') renderCurriculum();
      if (tabName === 'asistente') renderChatHistory();
      syncNotchSizeClasses();
      window.LyraDesktop?.sectionChanged(tabName);
      window.LyraPreview?.section(tabName);
      if (animMachine.lockUntil === 0) requestCatState(resolveDefaultRestingState());
      if (appState.notchLevel === 2 && previousTab !== tabName && !appState.isSessionLocked) reactCat('curious', 680);
      refreshViewportCache();
    }

    function setDragDropOverlayActive(overWindow, overNotch) {
      appState.isDraggingOverWindow = overWindow;
      appState.isDraggingOverNotch = overNotch;
      const notch = document.getElementById('lyraNotch');
      const compactDrop = document.getElementById('viewDragDropCompact');
      const l2Banner = document.getElementById('level2DropBanner');
      const v0 = document.getElementById('viewLevel0');
      const v1 = document.getElementById('viewLevel1');

      if (overWindow || overNotch) {
        clearSleepBridgeTimers();
        if (appState.notchLevel < 2) {
          notch.classList.add('drag-magnetic');
          notch.classList.toggle('drag-hover-active', overNotch);
          v0.classList.add('hidden'); v1.classList.add('hidden');
          compactDrop.classList.remove('hidden');
        } else {
          l2Banner.classList.remove('hidden');
        }
        requestCatState('reading', { forceOverrideSleep: true });
      } else {
        notch.classList.remove('drag-magnetic', 'drag-hover-active');
        compactDrop.classList.add('hidden');
        l2Banner.classList.add('hidden');
        setNotchLevel(appState.notchLevel);
        if (animMachine.lockUntil === 0) requestCatState(resolveDefaultRestingState());
      }
    }

    function setupDragAndDrop() {
      const sampleCsv = [
        'Codigo,Curso,Dia,Inicio,Fin,Aula',
        'AIA-301,"Inteligencia Artificial Aplicada, Sec. A",Lunes,0.583333,0.666667,Aula C-304',
        'GPT-305,"Gestión de Proyectos TI",Lunes,16:30,18:30,Lab. B-202',
        'IOP-302,"Investigación Operativa",Martes,9:00 am,11:00 am,Aula A-101',
        'AND-308,"Analítica de Datos",Miércoles,14:00,16:00,Aula D-105',
        'VIS-306,"Lab. Visión Computacional",Jueves,16:00,18:00,Lab. IA-01',
        'SEM-310,"Seminario de Innovación ESAN",Viernes,10:00,12:00,Auditorio'
      ].join('\r\n');

      document.querySelectorAll('.desktop-file-item[draggable="true"]').forEach(item => {
        item.addEventListener('dragstart', (e) => {
          appState.simulatedDragFileName = item.dataset.simFile || 'Horario_ESAN_2026_2.csv';
          item.classList.add('is-dragging');
          if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', appState.simulatedDragFileName); }
          setDragDropOverlayActive(true, false);
        });
        item.addEventListener('dragend', () => {
          item.classList.remove('is-dragging');
          appState.simulatedDragFileName = null; appState.windowDragDepth = 0; appState.notchDragDepth = 0;
          setDragDropOverlayActive(false, false);
        });
      });

      window.addEventListener('dragenter', (e) => { e.preventDefault(); appState.windowDragDepth += 1; setDragDropOverlayActive(true, appState.isDraggingOverNotch); });
      window.addEventListener('dragover', (e) => e.preventDefault());
      window.addEventListener('dragleave', () => {
        appState.windowDragDepth = Math.max(0, appState.windowDragDepth - 1);
        if (appState.windowDragDepth === 0) { appState.notchDragDepth = 0; setDragDropOverlayActive(false, false); }
      });
      window.addEventListener('drop', (e) => { e.preventDefault(); appState.windowDragDepth = 0; appState.notchDragDepth = 0; setDragDropOverlayActive(false, false); });

      const notchEl = document.getElementById('lyraNotch');
      notchEl.addEventListener('dragenter', (e) => { e.preventDefault(); e.stopPropagation(); appState.notchDragDepth += 1; setDragDropOverlayActive(true, true); });
      notchEl.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; });
      notchEl.addEventListener('dragleave', (e) => {
        e.stopPropagation();
        appState.notchDragDepth = Math.max(0, appState.notchDragDepth - 1);
        if (appState.notchDragDepth === 0) setDragDropOverlayActive(appState.isDraggingOverWindow, false);
      });
      notchEl.addEventListener('drop', (e) => {
        e.preventDefault(); e.stopPropagation();
        const simName = appState.simulatedDragFileName;
        appState.simulatedDragFileName = null; appState.windowDragDepth = 0; appState.notchDragDepth = 0;
        setDragDropOverlayActive(false, false);
        if (visibleSchedule().readOnly) return;
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          const f = e.dataTransfer.files[0];
          processImportedScheduleFile(f.name, f, null);
          return;
        }
        if (simName) processImportedScheduleFile(simName, null, simName.toLowerCase().endsWith('.csv') ? sampleCsv : null);
      });
    }

    // ---- Paleta de Comandos Rápidos (Ctrl+K / Alt+K) ----
    function getCommandCatalog() {
      return [
        { label: 'Ir a Hoy', hint: 'Alt+1', run: () => switchTab('hoy') },
        { label: 'Ir a Tareas', hint: 'Alt+2', run: () => switchTab('tareas') },
        { label: 'Ir a Mod Focus', hint: 'Alt+3', run: () => switchTab('focus') },
        { label: 'Ir a Horario', hint: 'Alt+4', run: () => switchTab('horario') },
        { label: 'Ir a Malla curricular', hint: 'Alt+5', run: () => switchTab('malla') },
        { label: 'Ir a Asistente IA', hint: 'Alt+6', run: () => switchTab('asistente') },
        { label: 'Ir a Ajustes', hint: 'Alt+7', run: () => switchTab('ajustes') },
        { label: 'Focus rápido: 25 min', hint: 'Pomodoro', run: () => launchFocusWithPreset(25, null) },
        { label: 'Focus meta +25m: 30 min', hint: 'Euforia', run: () => launchFocusWithPreset(30, null) },
        { label: appState.pomodoroRunning ? 'Pausar temporizador Focus' : 'Iniciar temporizador Focus', hint: 'Focus', run: () => (appState.pomodoroRunning ? stopPomodoroTimer() : startPomodoroTimer()) },
        { label: 'Cambiar vista lateral (Completa / Compacta / Solo gato)', hint: 'Layout', run: () => cycleSidebarMode() },
        { label: 'Tamaño Mini (500×320)', hint: 'Escala', run: () => { appState.notchSize = 'mini'; persistAppState(); syncNotchSizeClasses(); } },
        { label: 'Tamaño Equilibrado (820×465)', hint: 'Escala', run: () => { appState.notchSize = 'balanced'; persistAppState(); syncNotchSizeClasses(); } },
        { label: 'Bloquear sesión por privacidad', hint: 'Seguridad', run: () => lockSessionNow() },
        { label: 'Abrir Lab / Pruebas QA', hint: 'QA', run: () => { switchTab('ajustes'); setQaLabOpen(true); } }
      ];
    }

    function openCommandPalette() {
      if (appState.notchLevel < 2) setNotchLevel(2);
      appState.commandPaletteOpen = true;
      appState.cmdSelectedIdx = 0;
      const overlay = document.getElementById('commandPaletteOverlay');
      const input = document.getElementById('commandPaletteInput');
      overlay.classList.remove('hidden');
      input.value = '';
      renderCommandPaletteList('');
      setTimeout(() => input.focus(), 20);
    }

    function closeCommandPalette() {
      appState.commandPaletteOpen = false;
      const overlay = document.getElementById('commandPaletteOverlay');
      if (overlay) overlay.classList.add('hidden');
    }

    function renderCommandPaletteList(query) {
      const list = document.getElementById('commandPaletteList');
      if (!list) return;
      list.replaceChildren();
      const q = (query || '').trim().toLowerCase();
      const items = getCommandCatalog().filter(c => !q || c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q));
      if (appState.cmdSelectedIdx >= items.length) appState.cmdSelectedIdx = Math.max(0, items.length - 1);

      items.forEach((cmd, idx) => {
        const btn = createEl('button', `cmd-item-btn${idx === appState.cmdSelectedIdx ? ' selected' : ''}`);
        btn.type = 'button';
        btn.append(createEl('span', '', cmd.label), createEl('span', 'kbd-chip', cmd.hint));
        btn.addEventListener('click', () => { closeCommandPalette(); cmd.run(); });
        list.appendChild(btn);
      });
    }

    // ---- Privacidad e Inactividad Real ----
    function lockSessionNow(reasonText = 'Tus datos académicos están ocultos y Cat_v2 entró en reposo de 0% CPU.') {
      appState.isSessionLocked = true;
      document.getElementById('sessionLockedSubtitle').textContent = reasonText;
      document.getElementById('sessionLockedOverlay').classList.remove('hidden');
      appState.sleepStartedAt = Date.now();
      requestCatState('sleep', { forceOverrideSleep: true });
      applyStateVisualBadges('sleep');
    }

    function resetInactivityWatchdog() {
      if (appState.inactivityTimer) { clearTimeout(appState.inactivityTimer); appState.inactivityTimer = null; }
      if (!appState.inactivityMinutes || appState.inactivityMinutes <= 0 || appState.isSessionLocked) return;
      appState.inactivityTimer = setTimeout(() => {
        lockSessionNow(`Sesión oculta tras ${appState.inactivityMinutes} min sin actividad.`);
      }, appState.inactivityMinutes * 60 * 1000);
    }

    function setQaLabOpen(open) {
      appState.qaLabOpen = Boolean(open);
      document.getElementById('qaLabPanel').classList.toggle('hidden', !appState.qaLabOpen);
      document.getElementById('qaLabToggleBtn').setAttribute('aria-expanded', appState.qaLabOpen ? 'true' : 'false');
      if (appState.activeTab === 'ajustes' && appState.notchLevel === 2) applyL2Dims();
      document.getElementById('qaLabChevron').textContent = appState.qaLabOpen ? 'Ocultar ▴' : 'Mostrar ▾';
    }

    function hideCatContextMenu() {
      const m = document.getElementById('catContextMenu');
      if (m) m.classList.add('hidden');
    }

    function syncNetworkStatus() {
      appState.isOffline = navigator.onLine === false;
      const status = document.getElementById('networkStatus');
      const label = appState.isOffline ? 'Sin conexión de red' : 'Conexión de red disponible';
      status.title = label;
      status.setAttribute('aria-label', label);
      document.getElementById('taskbarWifiIcon').setAttribute('stroke', appState.isOffline ? '#71717a' : '#34d399');
    }

    function updateWindowsClock() {
      const now = new Date();
      window.LyraPreview?.updateClock(now);
      if (refreshFocusDay(now)) updatePomodoroDisplay();
      const timePart = now.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });
      const dayPart = now.toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short' });
      const datePart = now.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
      const fullDatePart = now.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
      document.getElementById('winClockTime').textContent = `${dayPart} ${timePart}`;
      document.getElementById('winClockDate').textContent = datePart;
      const sub = document.getElementById('hoyDateSubtitle');
      if (sub) sub.textContent = `${fullDatePart.charAt(0).toUpperCase() + fullDatePart.slice(1)}`;
      syncHoySection();
    }

    // =========================================================================
    // 10. EVENTOS E INICIALIZACIÓN
    // =========================================================================
    function bindAllEvents() {
      const notch = document.getElementById('lyraNotch');
      const syncPinUI = () => {
        const btn = document.getElementById('pinNotchBtn');
        const lbl = document.getElementById('pinNotchLabel');
        btn.classList.toggle('is-pinned', appState.isPinned);
        lbl.textContent = appState.isPinned ? 'Fijado' : 'Anclar';
      };

      // Inactividad watchdog
      ['mousemove', 'keydown', 'mousedown', 'wheel'].forEach(ev => document.addEventListener(ev, resetInactivityWatchdog, { passive: true }));

      notch.addEventListener('mouseenter', () => {
        if (appState.hoverLeaveTimer) { clearTimeout(appState.hoverLeaveTimer); appState.hoverLeaveTimer = null; }
        if (window.lyraNativeHost || window.LyraPreview) return;
        if (!appState.showCatComments && appState.notchLevel === 0 && !appState.isDraggingOverWindow) { notch.classList.add('peek'); return; }
        if (appState.notchLevel === 0 && !appState.isDraggingOverWindow && !appState.hoverEnterTimer) {
          appState.hoverEnterTimer = setTimeout(() => {
            appState.hoverEnterTimer = null;
            if (appState.notchLevel === 0 && !appState.isDraggingOverWindow) setNotchLevel(1);
          }, 90);
        }
      });

      notch.addEventListener('mouseleave', () => {
        if (window.lyraNativeHost || window.LyraPreview) return;
        notch.classList.remove('peek');
        if (appState.hoverEnterTimer) { clearTimeout(appState.hoverEnterTimer); appState.hoverEnterTimer = null; }
        if (appState.isPinned || appState.isInputFocused || isTaskBusy() || appState.isDraggingOverWindow || !appState.autoCollapse) return;
        appState.hoverLeaveTimer = setTimeout(() => {
          if (!appState.isPinned && !appState.isInputFocused && appState.notchLevel > 0) setNotchLevel(0);
        }, 380);
      });

      notch.addEventListener('click', (e) => {
        if (!e.target.closest('#catContextMenu')) hideCatContextMenu();
        if (e.target.closest('button, input, select, a, .malla-node')) return;
        if (appState.notchLevel < 2) setNotchLevel(2);
      });

      notch.addEventListener('keydown', (e) => {
        if (e.target !== notch) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setNotchLevel(appState.notchLevel === 2 ? 0 : 2); }
      });

      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey || e.altKey) && (e.key === 'k' || e.key === 'K')) {
          e.preventDefault();
          if (appState.commandPaletteOpen) closeCommandPalette();
          else openCommandPalette();
          return;
        }
        if (e.altKey && (e.key === 'l' || e.key === 'L')) {
          e.preventDefault();
          setNotchLevel(appState.notchLevel === 2 ? 0 : 2);
          return;
        }
        if (e.altKey && ['1', '2', '3', '4', '5', '6', '7'].includes(e.key)) {
          e.preventDefault();
          const tabs = ['hoy', 'tareas', 'focus', 'horario', 'malla', 'asistente', 'ajustes'];
          if (appState.notchLevel < 2) setNotchLevel(2);
          switchTab(tabs[Number(e.key) - 1]);
          return;
        }
        if (e.key === 'Escape') {
          if (appState.commandPaletteOpen) { e.preventDefault(); closeCommandPalette(); return; }
          if (!document.getElementById('catContextMenu').classList.contains('hidden')) { hideCatContextMenu(); return; }
          if (appState.notchLevel > 0) {
            e.preventDefault();
            appState.isPinned = false; syncPinUI(); setNotchLevel(0);
          }
        }
      });

      // Nivel 1 acciones rápidas
      document.getElementById('btnLevel1QuickFocus').addEventListener('click', (e) => {
        e.stopPropagation();
        if (appState.pomodoroRunning) stopPomodoroTimer();
        else startPomodoroTimer();
      });
      document.getElementById('btnPinFromLevel1').addEventListener('click', (e) => {
        e.stopPropagation();
        appState.isPinned = true; syncPinUI(); setNotchLevel(2);
      });

      // Topbar controles
      document.getElementById('btnCommandPalette').addEventListener('click', (e) => { e.stopPropagation(); openCommandPalette(); });
      document.getElementById('btnSidebarMode').addEventListener('click', (e) => { e.stopPropagation(); cycleSidebarMode(); });
      document.getElementById('btnQuickLock').addEventListener('click', (e) => { e.stopPropagation(); lockSessionNow(); });
      document.getElementById('pinNotchBtn').addEventListener('click', (e) => { e.stopPropagation(); appState.isPinned = !appState.isPinned; syncPinUI(); });
      document.getElementById('btnCollapseNotch').addEventListener('click', (e) => { e.stopPropagation(); appState.isPinned = false; syncPinUI(); setNotchLevel(0); });

      // Notificación botón acción (Deshacer / Marcar hecha)
      document.getElementById('noticeActionBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof appState.noticeActionCallback === 'function') appState.noticeActionCallback();
      });

      // Paleta de comandos eventos
      const cmdOverlay = document.getElementById('commandPaletteOverlay');
      const cmdInput = document.getElementById('commandPaletteInput');
      cmdOverlay.addEventListener('click', (e) => { if (e.target === cmdOverlay) closeCommandPalette(); });
      cmdInput.addEventListener('input', () => { appState.cmdSelectedIdx = 0; renderCommandPaletteList(cmdInput.value); });
      cmdInput.addEventListener('keydown', (e) => {
        const items = document.querySelectorAll('#commandPaletteList .cmd-item-btn');
        if (e.key === 'ArrowDown' && items.length) {
          e.preventDefault(); appState.cmdSelectedIdx = (appState.cmdSelectedIdx + 1) % items.length;
          renderCommandPaletteList(cmdInput.value);
        } else if (e.key === 'ArrowUp' && items.length) {
          e.preventDefault(); appState.cmdSelectedIdx = (appState.cmdSelectedIdx - 1 + items.length) % items.length;
          renderCommandPaletteList(cmdInput.value);
        } else if (e.key === 'Enter' && items[appState.cmdSelectedIdx]) {
          e.preventDefault(); items[appState.cmdSelectedIdx].click();
        }
      });

      // Lateral: scroll suave con actualización de máscara y navegación directa
      document.getElementById('toggleOptionsBarBtn').addEventListener('click', () => {
        appState.optionsBarExpanded = !appState.optionsBarExpanded;
        applyL2Dims(true);
        persistAppState();
      });
      const sidebarNav = document.getElementById('sidebarNav');
      sidebarNav.addEventListener('scroll', updateSidebarScrollMasks, { passive: true });
      sidebarNav.addEventListener('click', (e) => {
        const btn = e.target.closest('.nav-btn');
        if (btn && btn.dataset.tab) switchTab(btn.dataset.tab);
      });
      document.getElementById('compactTabStrip').addEventListener('click', (e) => {
        const btn = e.target.closest('.tab-strip-btn');
        if (btn && btn.dataset.tab) switchTab(btn.dataset.tab);
      });

      // Interacción directa con Cat_v2 (hover purr, shake dizzy, click wake/celebrate, dblclick cozy, contextmenu)
      const bumpBond = () => {
        appState.catBondCount += 1;
        const chip = document.getElementById('catBondChip');
        if (chip) {
          chip.textContent = `♥ ${appState.catBondCount}`;
          chip.classList.add('show');
          clearTimeout(chip._hideTimer);
          chip._hideTimer = setTimeout(() => chip.classList.remove('show'), 1800);
        }
        persistAppState();
      };

      const mainCatSlot = document.getElementById('catCanvasMainSlot');
      const assistantCat = document.getElementById('aiCatHeader');
      assistantCat.addEventListener('click', () => mainCatSlot.click());
      mainCatSlot.addEventListener('mouseenter', () => {
        appState.isPettingCat = true;
        wakeRenderLoop();
        applyStateVisualBadges(animMachine.currentState);
      });
      mainCatSlot.addEventListener('mouseleave', () => {
        appState.isPettingCat = false; appState.shakeLastX = null; appState.shakeDirectionChanges = 0;
        applyStateVisualBadges(animMachine.currentState);
      });
      mainCatSlot.addEventListener('mousemove', (e) => {
        if (appState.shakeLastX !== null) {
          const dx = e.clientX - appState.shakeLastX;
          if (Math.abs(dx) > 4) {
            const dir = dx > 0 ? 1 : -1;
            if (appState.shakeLastDir !== 0 && dir !== appState.shakeLastDir) {
              appState.shakeDirectionChanges += 1;
              if (appState.shakeResetTimer) clearTimeout(appState.shakeResetTimer);
              appState.shakeResetTimer = setTimeout(() => { appState.shakeDirectionChanges = 0; appState.shakeLastDir = 0; }, 480);
              if (appState.shakeDirectionChanges >= 4 && animMachine.lockUntil === 0) {
                appState.shakeDirectionChanges = 0; appState.shakeLastDir = 0;
                requestCatState('dizzy', { lockMs: 1700, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
              }
            }
            appState.shakeLastDir = dir;
          }
        }
        appState.shakeLastX = e.clientX;
      });
      mainCatSlot.addEventListener('click', (e) => {
        e.stopPropagation();
        hideCatContextMenu();
        if (animMachine.currentState === 'sleep') handleWakeUpOnNotchOpen();
        else {
          bumpBond();
          requestCatState('celebrate', { lockMs: 1500, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
        }
      });
      mainCatSlot.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        bumpBond();
        requestCatState('cozy', { lockMs: 2800, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
      });
      mainCatSlot.addEventListener('contextmenu', (e) => {
        e.preventDefault(); e.stopPropagation();
        const menu = document.getElementById('catContextMenu');
        const panel = document.getElementById('viewLevel2').getBoundingClientRect();
        const cat = mainCatSlot.getBoundingClientRect();
        menu.classList.remove('hidden');
        menu.style.left = `${Math.max(6, Math.min(cat.left - panel.left, panel.width - menu.offsetWidth - 6))}px`;
        menu.style.top = `${cat.bottom - panel.top + 6}px`;
      });

      document.getElementById('catContextMenu').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cat-cmd]');
        if (!btn) return;
        hideCatContextMenu();
        const cmd = btn.dataset.catCmd;
        if (cmd === 'pet') { bumpBond(); requestCatState('calm_wake', { lockMs: 1600, forceOverrideSleep: true, customCaption: 'Ronroneando feliz ~', nextAfterLock: resolveDefaultRestingState() }); }
        else if (cmd === 'cozy') requestCatState('cozy', { lockMs: 2800, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
        else if (cmd === 'sleep') { appState.sleepStartedAt = Date.now(); requestCatState('sleep', { forceOverrideSleep: true }); }
        else if (cmd === 'focus25') launchFocusWithPreset(25, null);
        else if (cmd === 'sidebar') cycleSidebarMode();
      });

      // Nivel 0/1 clic en mini gato
      document.getElementById('catCanvasMiniSlot').addEventListener('click', (e) => {
        if (animMachine.currentState === 'sleep') { e.stopPropagation(); handleWakeUpOnNotchOpen(); }
      });
      document.getElementById('catCanvasHoverSlot').addEventListener('mouseenter', () => {
        appState.isPettingCat = true; wakeRenderLoop(); applyStateVisualBadges(animMachine.currentState);
      });
      document.getElementById('catCanvasHoverSlot').addEventListener('mouseleave', () => {
        appState.isPettingCat = false; applyStateVisualBadges(animMachine.currentState);
      });

      // HOY
      document.getElementById('cardHoyPending').addEventListener('click', () => switchTab('tareas'));
      document.getElementById('cardHoyNextClass').addEventListener('click', () => switchTab('horario'));
      document.getElementById('cardHoyNextTask').addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        switchTab('tareas');
      });
      document.getElementById('btnHoyFocusNextTask').addEventListener('click', (e) => {
        e.stopPropagation();
        const t = LyraCore.tasks.getNextPriorityDeadlineTask(appState.tasks);
        if (t) launchFocusWithPreset(30, t.id);
      });
      document.getElementById('btnHoyStartGapFocus').addEventListener('click', () => launchFocusWithPreset(30, null));

      // TAREAS
      const newTaskInput = document.getElementById('newTaskInput');
      const newTaskPriority = document.getElementById('newTaskPriority');
      const newTaskDeadline = document.getElementById('newTaskDeadline');
      const newTaskCourse = document.getElementById('newTaskCourse');

      [newTaskInput, newTaskPriority, newTaskDeadline, newTaskCourse].forEach(el => {
        el.addEventListener('focus', () => { appState.isInputFocused = true; if (animMachine.lockUntil === 0) requestCatState('thinking', { forceOverrideSleep: true }); });
        el.addEventListener('blur', () => { appState.isInputFocused = false; if (animMachine.lockUntil === 0) requestCatState(resolveDefaultRestingState()); });
      });

      const addTaskFromForm = (e) => {
        e.preventDefault();
        const title = newTaskInput.value.trim();
        if (!title) { newTaskInput.focus(); return; }
        appState.tasks.unshift({
          id: Date.now(), title, priority: newTaskPriority.value || 'media',
          deadline: newTaskDeadline.value || '', courseCode: newTaskCourse.value || '', done: false, focusMinutesSpent: 0
        });
        persistAppState();
        newTaskInput.value = ''; newTaskDeadline.value = '';
        // Si el filtro o la búsqueda ocultan la tarea nueva, volver a Pendientes
        const added = appState.tasks[0];
        const shown = LyraCore.tasks.filterAndSortTasks(appState.tasks, { filter: appState.taskFilter, search: appState.taskSearch, sortBy: appState.taskSort, refCtx: getCurrentReferenceTime() });
        if (!shown.includes(added)) {
          appState.taskFilter = 'pending'; appState.taskSearch = '';
          document.getElementById('taskSearchInput').value = '';
        }
        renderTasks();
        document.querySelector(`#taskList [data-task-id="${added.id}"]`)?.closest('.task-item-row').scrollIntoView({ block: 'nearest' });
        requestCatState('celebrate', { lockMs: 1650, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
      };
      document.getElementById('addTaskForm').addEventListener('submit', addTaskFromForm);
      document.getElementById('btnAddTask').addEventListener('click', addTaskFromForm);
      newTaskInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) addTaskFromForm(e); });

      // Edición con teclado: Enter guarda, Esc cancela (sin cerrar el notch)
      document.getElementById('taskList').addEventListener('keydown', (e) => {
        if (!e.target.matches('[data-edit-title], [data-edit-prio], [data-edit-course], [data-edit-deadline]')) return;
        const action = e.key === 'Enter' ? 'save-edit-task' : e.key === 'Escape' ? 'cancel-edit-task' : '';
        if (!action) return;
        e.preventDefault(); e.stopPropagation();
        e.target.closest('.task-item-row').querySelector(`[data-action="${action}"]`).click();
      });

      document.getElementById('taskFilterGroup').addEventListener('click', (e) => {
        const b = e.target.closest('.seg-btn');
        if (!b || !b.dataset.tfilter) return;
        appState.taskFilter = b.dataset.tfilter;
        renderTasks();
      });
      document.getElementById('taskSearchInput').addEventListener('input', (e) => { appState.taskSearch = e.target.value; renderTasks(); });
      document.getElementById('taskSortSelect').addEventListener('change', (e) => { appState.taskSort = e.target.value; renderTasks(); });
      document.getElementById('btnClearDoneTasks').addEventListener('click', () => {
        appState.tasks = appState.tasks.filter(t => !t.done);
        persistAppState(); renderTasks();
      });

      document.getElementById('taskList').addEventListener('click', (e) => {
        const actionEl = e.target.closest('[data-action]');
        if (!actionEl) return;
        const id = Number(actionEl.dataset.taskId);
        const action = actionEl.dataset.action;
        const item = appState.tasks.find(t => t.id === id);

        if (action === 'toggle-task' && item) {
          item.done = !item.done;
          persistAppState(); renderTasks();
          if (item.done) requestCatState('celebrate', { lockMs: 1850, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
        } else if (action === 'edit-task' && item) {
          appState.editingTaskId = item.id;
          renderTasks();
        } else if (action === 'cancel-edit-task') {
          appState.editingTaskId = null;
          renderTasks();
        } else if (action === 'save-edit-task' && item) {
          const row = actionEl.closest('.task-item-row');
          const tVal = row.querySelector('[data-edit-title]').value.trim();
          if (tVal) item.title = tVal;
          item.priority = row.querySelector('[data-edit-prio]').value;
          item.deadline = row.querySelector('[data-edit-deadline]').value;
          item.courseCode = row.querySelector('[data-edit-course]').value;
          appState.editingTaskId = null;
          persistAppState(); renderTasks();
        } else if (action === 'focus-task' && item) {
          appState.focusTargetTaskId = item.id;
          persistAppState();
          switchTab('focus');
          showNotchFeedback(`Objetivo Focus: "${item.title}"`, false, { title: 'Tarea vinculada', icon: '🎯' });
        } else if (action === 'delete-task' && item) {
          const backupIdx = appState.tasks.findIndex(t => t.id === id);
          const removed = { ...item };
          appState.tasks = appState.tasks.filter(t => t.id !== id);
          persistAppState(); renderTasks();
          showNotchFeedback(`"${removed.title}" eliminada`, false, {
            title: 'Tarea eliminada', icon: '✕', actionLabel: 'Deshacer',
            onAction: () => {
              appState.tasks.splice(Math.min(backupIdx, appState.tasks.length), 0, removed);
              persistAppState(); renderTasks(); hideNotchFeedback();
            }
          });
        }
      });

      // MOD FOCUS
      document.getElementById('focusTargetTaskSelect').addEventListener('change', (e) => {
        appState.focusTargetTaskId = e.target.value ? Number(e.target.value) : null;
        persistAppState();
      });
      document.getElementById('focusDailyGoalBtn').addEventListener('click', () => {
        document.getElementById('dailyGoalEditorRow').classList.toggle('hidden');
      });
      document.getElementById('dailyGoalPresetsGroup').addEventListener('click', (e) => {
        const b = e.target.closest('[data-goal-min]');
        if (!b) return;
        appState.dailyGoalMinutes = Number(b.dataset.goalMin);
        persistAppState(); updatePomodoroDisplay(); syncHoySection();
        document.getElementById('dailyGoalEditorRow').classList.add('hidden');
      });
      document.getElementById('focusSoundToggleBtn').addEventListener('click', () => {
        appState.focusSoundEnabled = !appState.focusSoundEnabled;
        document.getElementById('focusSoundSettingBtn').classList.toggle('on', appState.focusSoundEnabled);
        persistAppState(); updatePomodoroDisplay();
      });

      document.getElementById('studyPresetsRow').addEventListener('click', (e) => {
        const chip = e.target.closest('.focus-preset-chip');
        if (chip && chip.dataset.studyMin) applyCustomFocusConfig({ studyMinutes: Number(chip.dataset.studyMin) });
      });
      const customStudyInput = document.getElementById('customStudyMinutesInput');
      customStudyInput.addEventListener('focus', () => { appState.isInputFocused = true; });
      customStudyInput.addEventListener('blur', () => { appState.isInputFocused = false; });
      customStudyInput.addEventListener('change', () => {
        const val = Number(customStudyInput.value);
        if (Number.isFinite(val) && val >= 1) applyCustomFocusConfig({ studyMinutes: val });
        else customStudyInput.value = String(appState.focusStudyMinutes);
      });

      document.getElementById('breakOptionalToggleBtn').addEventListener('click', () => applyCustomFocusConfig({ breakEnabled: !appState.focusBreakEnabled }));
      document.getElementById('breakPresetsRow').addEventListener('click', (e) => {
        const chip = e.target.closest('.focus-preset-chip');
        if (chip && chip.dataset.breakMin && appState.focusBreakEnabled) applyCustomFocusConfig({ breakMinutes: Number(chip.dataset.breakMin) });
      });
      const customBreakInput = document.getElementById('customBreakMinutesInput');
      customBreakInput.addEventListener('focus', () => { appState.isInputFocused = true; });
      customBreakInput.addEventListener('blur', () => { appState.isInputFocused = false; });
      customBreakInput.addEventListener('change', () => {
        const val = Number(customBreakInput.value);
        if (Number.isFinite(val) && val >= 1) applyCustomFocusConfig({ breakMinutes: val });
        else customBreakInput.value = String(appState.focusBreakMinutes);
      });

      document.getElementById('pomodoroToggleBtn').addEventListener('click', () => {
        if (appState.pomodoroRunning) { stopPomodoroTimer(); document.getElementById('pomodoroToggleBtn').textContent = 'Reanudar'; setFocusProactiveAlert('Temporizador en pausa', false); }
        else startPomodoroTimer();
      });
      document.getElementById('pomodoroAdd5Btn').addEventListener('click', () => {
        appState.focusPhaseTotalSeconds += 300;
        appState.focusPhaseRemainingSeconds += 300;
        updatePomodoroDisplay();
        showNotchFeedback('+5 minutos añadidos a la fase actual', false, { title: 'Mod Focus extendido', icon: '⏱' });
      });
      document.getElementById('pomodoroSkipBreakBtn').addEventListener('click', () => { if (appState.focusPhase === 'break_mid') advanceFocusPhaseOrComplete(); });
      document.getElementById('pomodoroResetBtn').addEventListener('click', () => {
        const elapsed = appState.focusPhaseTotalSeconds - appState.focusPhaseRemainingSeconds;
        if (elapsed > 10 && !appState.focusResetConfirmArmed) {
          appState.focusResetConfirmArmed = true;
          document.getElementById('pomodoroResetBtn').textContent = '¿Seguro?';
          setTimeout(() => {
            if (appState.focusResetConfirmArmed) {
              appState.focusResetConfirmArmed = false;
              document.getElementById('pomodoroResetBtn').textContent = 'Reiniciar';
            }
          }, 3000);
          return;
        }
        resetFocusCycleToStart(true);
        if (animMachine.lockUntil === 0) requestCatState(resolveDefaultRestingState());
      });
      document.getElementById('btnFocusConfigToggle').addEventListener('click', () => {
        appState.focusConfigCollapsed = !isFocusConfigCollapsed();
        syncFocusConfigCollapsedUI();
        applyL2Dims();
        persistAppState();
      });

      // HORARIO
      document.getElementById('scheduleViewSwitcher').addEventListener('click', (e) => {
        const btn = e.target.closest('.seg-btn');
        if (!btn || !btn.dataset.sview) return;
        appState.scheduleView = btn.dataset.sview;
        document.querySelectorAll('#scheduleViewSwitcher .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.sview === appState.scheduleView));
        const labelsMap = { day: 'Día', week: 'Semana', month: 'Mes' };
        const subsMap = { day: 'Vista del día y huecos libres', week: 'Semana completa (clic en bloque para editar)', month: 'Calendario real con clases y entregas' };
        document.getElementById('scheduleModeTag').textContent = labelsMap[appState.scheduleView];
        document.getElementById('scheduleSubtitle').textContent = subsMap[appState.scheduleView];
        syncNotchSizeClasses();
        renderScheduleContent();
      });
      document.getElementById('scheduleDayPicker').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-sday]');
        if (!btn) return;
        appState.selectedScheduleDay = btn.dataset.sday;
        renderScheduleContent();
      });
      document.getElementById('btnScheduleTodayDay').addEventListener('click', () => {
        appState.selectedScheduleDay = getCurrentReferenceTime().dayKey;
        renderScheduleContent();
      });
      document.getElementById('btnPrevMonth').addEventListener('click', () => {
        appState.calendarMonth -= 1;
        if (appState.calendarMonth < 0) { appState.calendarMonth = 11; appState.calendarYear -= 1; }
        renderScheduleContent();
      });
      document.getElementById('btnNextMonth').addEventListener('click', () => {
        appState.calendarMonth += 1;
        if (appState.calendarMonth > 11) { appState.calendarMonth = 0; appState.calendarYear += 1; }
        renderScheduleContent();
      });
      document.getElementById('btnResetCurrentMonth').addEventListener('click', () => {
        const now = new Date();
        appState.calendarYear = now.getFullYear(); appState.calendarMonth = now.getMonth();
        appState.selectedCalendarDateISO = LyraCore.time.toLocalDateISO(now);
        renderScheduleContent();
      });

      document.getElementById('btnToggleAddClassForm').addEventListener('click', () => {
        const box = document.getElementById('manualAddClassBox');
        if (box.classList.contains('hidden')) openManualClassForm(null, appState.selectedScheduleDay, null);
        else box.classList.add('hidden');
      });
      document.getElementById('btnCancelManualClass').addEventListener('click', () => {
        appState.editingClassRef = null;
        document.getElementById('manualAddClassBox').classList.add('hidden');
      });
      document.getElementById('btnSaveManualClass').addEventListener('click', () => {
        const name = document.getElementById('manualClassName').value.trim();
        const code = document.getElementById('manualClassCode').value.trim() || 'CUR-100';
        const room = document.getElementById('manualClassRoom').value.trim();
        const dayKey = document.getElementById('manualClassDay').value;
        const start = document.getElementById('manualClassStart').value;
        const end = document.getElementById('manualClassEnd').value;
        const sMin = LyraCore.time.parseHHMMToMinutes(start), eMin = LyraCore.time.parseHHMMToMinutes(end);
        if (!name || sMin === null || eMin === null || eMin <= sMin) {
          showNotchFeedback('Ingresa nombre y hora de fin mayor a inicio', true, { title: 'Datos de clase inválidos', icon: '⚠️' });
          return;
        }
        if (appState.editingClassRef) {
          const oldList = LyraCore.schedule.getClassesForDay(appState.schedule, appState.editingClassRef.dayKey);
          const targetObj = oldList[appState.editingClassRef.index];
          if (targetObj) {
            const arr = appState.schedule.days[appState.editingClassRef.dayKey];
            const rawIdx = arr.indexOf(targetObj);
            if (rawIdx !== -1) arr.splice(rawIdx, 1);
          }
        }
        if (!appState.schedule.days[dayKey]) appState.schedule.days[dayKey] = [];
        appState.schedule.days[dayKey].push({ code, name, start, end, room });
        appState.schedule.days[dayKey].sort((a, b) => (LyraCore.time.parseHHMMToMinutes(a.start) || 0) - (LyraCore.time.parseHHMMToMinutes(b.start) || 0));
        appState.editingClassRef = null;
        appState.selectedScheduleDay = dayKey;
        document.getElementById('manualAddClassBox').classList.add('hidden');
        persistAppState(); renderScheduleContent(); syncCourseDropdowns(); syncHoySection();
        showNotchFeedback(`${name} guardada en ${DAY_FULL_NAMES[dayKey]}`, false, { title: 'Horario actualizado', icon: '📅' });
      });
      document.getElementById('btnDeleteManualClass').addEventListener('click', () => {
        if (!appState.editingClassRef) return;
        const { dayKey, index } = appState.editingClassRef;
        const sorted = LyraCore.schedule.getClassesForDay(appState.schedule, dayKey);
        const target = sorted[index];
        if (target) {
          const arr = appState.schedule.days[dayKey];
          const rawIdx = arr.indexOf(target);
          if (rawIdx !== -1) arr.splice(rawIdx, 1);
        }
        appState.editingClassRef = null;
        document.getElementById('manualAddClassBox').classList.add('hidden');
        persistAppState(); renderScheduleContent(); syncHoySection();
      });

      document.getElementById('btnExportCsvSchedule').addEventListener('click', () => {
        const csv = LyraCore.importer.exportScheduleToCsv(appState.schedule);
        downloadTextFile('Horario_Lyra_Export.csv', csv, 'text/csv;charset=utf-8;');
        showNotchFeedback('Horario exportado en formato CSV', false, { title: 'Exportación lista', icon: '↓' });
      });

      const fileInput = document.getElementById('excelFileInput');
      document.getElementById('btnTriggerExcelPicker').addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) { processImportedScheduleFile(e.target.files[0].name, e.target.files[0], null); e.target.value = ''; }
      });

      // MALLA CURRICULAR
      let curriculumWrite = 0;
      const curriculumInput = document.getElementById('lyraCurriculumFile');
      const curriculumNotice = document.getElementById('lyraCurriculumNotice');
      document.getElementById('btnImportLyraCurriculum').addEventListener('click', () => curriculumInput.click());
      curriculumInput.addEventListener('change', async () => {
        const file = curriculumInput.files[0];
        if (!file) return;
        const request = ++curriculumWrite;
        curriculumInput.value = '';
        try {
          if (file.size > portalCurriculum.MAX_SOURCE * 4) throw new Error('El archivo Markdown es demasiado grande.');
          const rows = readPortalCurriculum(await file.text());
          if (request !== curriculumWrite) return;
          appState.importedCurriculum = { name: file.name, rows };
          persistAppState();
          renderCurriculum();
          curriculumNotice.textContent = 'Malla importada en este dispositivo.';
          curriculumNotice.classList.remove('error');
        } catch (err) {
          if (request !== curriculumWrite) return;
          curriculumNotice.textContent = err.message;
          curriculumNotice.classList.add('error');
        }
      });
      document.getElementById('btnRestoreDemoCurriculum').addEventListener('click', () => {
        curriculumWrite++;
        appState.importedCurriculum = null;
        curriculumNotice.textContent = '';
        curriculumNotice.classList.remove('error');
        persistAppState();
        renderCurriculum();
      });
      document.getElementById('mallaFilterGroup').addEventListener('click', (e) => {
        const b = e.target.closest('[data-mfilter]');
        if (!b) return;
        appState.curriculumFilter = b.dataset.mfilter;
        renderCurriculumGraph();
      });
      document.getElementById('mallaInspectorActions').addEventListener('click', (e) => {
        const stBtn = e.target.closest('[data-set-status]');
        if (!stBtn || !appState.selectedCourseCode) return;
        appState.curriculumStatuses[appState.selectedCourseCode] = stBtn.dataset.setStatus;
        persistAppState();
        renderCurriculumGraph();
        if (stBtn.dataset.setStatus === 'approved') {
          requestCatState('celebrate', { lockMs: 1600, forceOverrideSleep: true, customCaption: `¡${appState.selectedCourseCode} aprobado!`, nextAfterLock: resolveDefaultRestingState() });
        }
      });
      document.getElementById('btnMallaCreateTask').addEventListener('click', () => {
        if (!appState.selectedCourseCode) return;
        const c = DEFAULT_CURRICULUM.find(x => x.code === appState.selectedCourseCode);
        if (!c) return;
        appState.tasks.unshift({ id: Date.now(), title: `Estudiar ${c.name}`, priority: 'media', deadline: '', courseCode: c.code, done: false, focusMinutesSpent: 0 });
        persistAppState(); renderTasks();
        showNotchFeedback(`Tarea de ${c.code} añadida`, false, { title: 'Malla → Tareas', icon: '✓' });
      });
      document.getElementById('curriculumGraph').addEventListener('mouseleave', () => {
        if (!appState.importedCurriculum) document.getElementById('mallaNodeInsight').textContent = 'Plan de ejemplo · Ingeniería en Inteligencia Artificial';
        appState.overrideGazeX = null; appState.overrideGazeY = null;
      });

      // ASISTENTE IA
      const assistantInput = document.getElementById('assistantInput');
      assistantInput.addEventListener('focus', () => { appState.isInputFocused = true; if (animMachine.lockUntil === 0) requestCatState(resolveDefaultRestingState(), { forceOverrideSleep: true }); });
      assistantInput.addEventListener('blur', () => { appState.isInputFocused = false; if (animMachine.lockUntil === 0) requestCatState(resolveDefaultRestingState()); });

      const sendAdvisorPrompt = (promptText) => {
        const clean = (promptText || '').trim();
        if (!clean || aiPending || window.LyraAssistant?.send(clean)) return;
        appState.chatHistory.push({ role: 'user', text: clean });
        saveChatThread('basic', appState.chatThreadId, appState.chatHistory);
        assistantInput.value = '';
        beginAiThinking();
        const request = aiPending;

        setTimeout(() => {
          if (aiPending !== request) return;
          const snapshot = {
            isOffline: appState.isOffline,
            refCtx: getCurrentReferenceTime(),
            tasks: appState.tasks,
            schedule: visibleSchedule(),
            importedCurriculum: Boolean(appState.importedCurriculum),
            curriculum: LyraCore.curriculum.computeCurriculumState(DEFAULT_CURRICULUM, appState.curriculumStatuses),
            focus: { dailyStudiedMinutes: appState.dailyStudiedMinutes, dailyGoalMinutes: appState.dailyGoalMinutes }
          };
          const payload = aiSmallTalk(clean) || LyraCore.advisor.computeStudyAdvisorResponse(clean, snapshot);
          const mood = aiReactionFor(clean, payload.text);
          appState.chatHistory.push({ role: 'ai', text: payload.text, actions: payload.actions });
          saveChatThread('basic', appState.chatThreadId, appState.chatHistory);
          endAiThinking(mood);
        }, 1100);
      };

      document.getElementById('assistantForm').addEventListener('submit', (e) => { e.preventDefault(); sendAdvisorPrompt(assistantInput.value); });
      document.getElementById('advisorChipsRow').addEventListener('click', (e) => {
        const btn = e.target.closest('.chip-prompt-btn');
        if (btn && btn.dataset.prompt) sendAdvisorPrompt(btn.dataset.prompt);
      });
      document.getElementById('btnClearChat').addEventListener('click', startNewChat);
      document.getElementById('btnChatHistory').addEventListener('click', () => {
        showChatHistoryList(!document.getElementById('tab-asistente').classList.contains('show-history'));
      });
      document.getElementById('btnAiOptions').addEventListener('click', (e) => {
        const controls = document.querySelector('.assistant-controls');
        if (!controls) return;
        controls.hidden = !controls.hidden;
        e.currentTarget.setAttribute('aria-expanded', String(!controls.hidden));
      });
      document.getElementById('chatMessages').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-advisor-act]');
        if (!btn) return;
        const act = btn.dataset.advisorAct;
        let payload = {};
        try { payload = JSON.parse(btn.dataset.advisorPayload || '{}'); } catch (_) {}
        if (act === 'add-task') {
          appState.tasks.unshift({ id: Date.now(), title: payload.title || 'Tarea sugerida', priority: payload.priority || 'media', deadline: '', courseCode: '', done: false, focusMinutesSpent: 0 });
          persistAppState(); renderTasks();
          showNotchFeedback('Añadida a tu lista de tareas', false, { title: 'Tarea creada', icon: '✓' });
          requestCatState('celebrate', { lockMs: 1500, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
        } else if (act === 'start-focus') {
          launchFocusWithPreset(payload.minutes || 25, payload.taskId || null);
        } else if (act === 'open-tab' && payload.tab) {
          switchTab(payload.tab);
        }
      });

      // AJUSTES Y LAB QA
      document.getElementById('sizePresetsContainer').addEventListener('click', (e) => {
        const btn = e.target.closest('.size-preset-btn');
        if (!btn || !SIZE_PRESETS[btn.dataset.sizepreset]) return;
        appState.notchSize = btn.dataset.sizepreset;
        persistAppState(); syncNotchSizeClasses();
      });
      document.getElementById('sidebarModeGroup').addEventListener('click', (e) => {
        const btn = e.target.closest('.seg-btn');
        if (!btn || !SIDEBAR_MODES.includes(btn.dataset.sidebarMode)) return;
        appState.sidebarMode = btn.dataset.sidebarMode;
        syncNotchSizeClasses(); persistAppState();
      });
      document.getElementById('catSizeGroup').addEventListener('click', (e) => {
        const btn = e.target.closest('.seg-btn');
        if (!btn || !CAT_SIZES.includes(btn.dataset.catSize)) return;
        appState.catSize = btn.dataset.catSize;
        syncNotchSizeClasses(); persistAppState();
      });

      const catCommentsBtn = document.getElementById('catCommentsToggleBtn');
      catCommentsBtn.classList.toggle('on', appState.showCatComments);
      syncMinimalMode(true);
      catCommentsBtn.addEventListener('click', () => {
        appState.showCatComments = !appState.showCatComments;
        catCommentsBtn.classList.toggle('on', appState.showCatComments);
        syncMinimalMode(); applyStateVisualBadges(animMachine.currentState);
        setFocusProactiveAlert(appState.focusAlertCalloutText, appState.focusAlertCalloutSuper);
        persistAppState();
      });

      document.getElementById('sizeModeGroup').addEventListener('click', (e) => {
        const b = e.target.closest('.seg-btn'); if (!b) return;
        appState.dynamicSize = b.dataset.dyn === '1';
        syncNotchSizeClasses(); persistAppState();
      });

      const autoCollapseBtn = document.getElementById('autoCollapseToggleBtn');
      autoCollapseBtn.classList.toggle('on', appState.autoCollapse);
      autoCollapseBtn.addEventListener('click', () => { appState.autoCollapse = !appState.autoCollapse; autoCollapseBtn.classList.toggle('on', appState.autoCollapse); persistAppState(); });

      const reducedMotionBtn = document.getElementById('reducedMotionToggleBtn');
      document.body.classList.toggle('reduced-motion', appState.reducedMotion);
      reducedMotionBtn.classList.toggle('on', appState.reducedMotion);
      reducedMotionBtn.addEventListener('click', () => {
        appState.reducedMotion = !appState.reducedMotion;
        document.body.classList.toggle('reduced-motion', appState.reducedMotion);
        reducedMotionBtn.classList.toggle('on', appState.reducedMotion);
        persistAppState(); wakeRenderLoop();
      });

      const focusSoundSetBtn = document.getElementById('focusSoundSettingBtn');
      focusSoundSetBtn.classList.toggle('on', appState.focusSoundEnabled);
      focusSoundSetBtn.addEventListener('click', () => {
        appState.focusSoundEnabled = !appState.focusSoundEnabled;
        focusSoundSetBtn.classList.toggle('on', appState.focusSoundEnabled);
        persistAppState(); updatePomodoroDisplay();
      });

      const inactSelect = document.getElementById('inactivityTimeoutSelect');
      inactSelect.value = String(appState.inactivityMinutes);
      inactSelect.addEventListener('change', (e) => {
        appState.inactivityMinutes = Number(e.target.value);
        persistAppState(); resetInactivityWatchdog();
      });

      // Respaldo JSON
      document.getElementById('btnExportJsonBackup').addEventListener('click', () => {
        persistAppState();
        const raw = localStorage.getItem(STORAGE_STATE_KEY) || '{}';
        downloadTextFile('Lyra_Campus_Backup.json', raw, 'application/json');
        showNotchFeedback('Respaldo JSON descargado', false, { title: 'Respaldo exportado', icon: '↓' });
      });
      const jsonInput = document.getElementById('jsonBackupInput');
      document.getElementById('btnImportJsonBackup').addEventListener('click', () => jsonInput.click());
      jsonInput.addEventListener('change', async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        try {
          const parsed = JSON.parse(await f.text());
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Respaldo inválido');
          const imported = restoredCurriculum(parsed.importedCurriculum);
          if (parsed.importedCurriculum != null && !imported) throw new Error('Malla inválida');
          if (Array.isArray(parsed.tasks)) appState.tasks = parsed.tasks;
          if (parsed.schedule && parsed.schedule.days) appState.schedule = parsed.schedule;
          if (parsed.curriculumStatuses) appState.curriculumStatuses = parsed.curriculumStatuses;
          if (Object.hasOwn(parsed, 'importedCurriculum')) {
            curriculumWrite++;
            appState.importedCurriculum = imported;
          }
          persistAppState();
          renderTasks(); renderScheduleContent(); renderCurriculum(); syncHoySection();
          showNotchFeedback('Datos restaurados desde JSON', false, { title: 'Respaldo importado', icon: '✓' });
        } catch (_) {
          showNotchFeedback('Archivo JSON inválido', true, { title: 'Error de respaldo', icon: '⚠️' });
        }
        e.target.value = '';
      });

      // Lab QA colapsable
      document.getElementById('qaLabToggleBtn').addEventListener('click', () => setQaLabOpen(!appState.qaLabOpen));
      document.getElementById('ctxModeGroup').addEventListener('click', (e) => {
        const b = e.target.closest('.seg-btn'); if (!b) return;
        window.lyraSetContext(b.dataset.ctx === 'app');
      });
      document.getElementById('simulatedClockSelect').addEventListener('change', (e) => {
        appState.simulatedClock = e.target.value; syncHoySection(); renderScheduleContent();
      });
      document.getElementById('simulatedDaySelect').addEventListener('change', (e) => {
        appState.simulatedDayKey = e.target.value;
        appState.selectedScheduleDay = getCurrentReferenceTime().dayKey;
        syncHoySection(); renderScheduleContent();
      });
      document.getElementById('focusSpeed1xBtn').addEventListener('click', () => { appState.focusSpeedMultiplier = 1; updatePomodoroDisplay(); });
      document.getElementById('focusSpeed30xBtn').addEventListener('click', () => {
        appState.focusSpeedMultiplier = 30;
        showNotchFeedback('Avisos y descansos acelerados 30x', false, { title: 'Modo Demo 30x', icon: '⚡' });
        updatePomodoroDisplay();
      });
      document.getElementById('btnSim25m').addEventListener('click', () => {
        requestCatState('drowsy', { lockMs: 2400, forceOverrideSleep: true, customCaption: 'Aviso 25m: ¿Sigues ahí?', nextAfterLock: resolveDefaultRestingState() });
      });
      document.getElementById('btnSim30m').addEventListener('click', () => lockSessionNow('Simulación 30m: tus datos académicos se ocultaron por inactividad.'));
      document.getElementById('btnReactivateSession').addEventListener('click', () => {
        appState.isSessionLocked = false; appState.sleepStartedAt = null;
        document.getElementById('sessionLockedOverlay').classList.add('hidden');
        resetInactivityWatchdog();
        requestCatState('calm_wake', { lockMs: 1800, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
      });

      const toggleDesktopHelper = () => {
        document.getElementById('desktopHelperBar').classList.toggle('hidden');
      };
      document.getElementById('btnToggleDesktopHelper').addEventListener('click', toggleDesktopHelper);

      document.getElementById('btnResetDemoData').addEventListener('click', () => {
        curriculumWrite++;
        localStorage.removeItem(STORAGE_STATE_KEY);
        LEGACY_KEYS.forEach(key => localStorage.removeItem(key));
        appState.tasks = createDefaultTasks();
        appState.schedule = createDefaultSchedule();
        appState.curriculumStatuses = createDefaultCurriculumStatuses();
        appState.importedCurriculum = null;
        curriculumNotice.textContent = '';
        curriculumNotice.classList.remove('error');
        appState.notchSize = 'balanced'; appState.sidebarMode = 'auto'; appState.catSize = 'auto';
        appState.focusConfigCollapsed = null; appState.showCatComments = true; appState.ctxApp = false;
        appState.optionsBarExpanded = true;
        appState.dynamicSize = true; appState.autoCollapse = true; appState.focusSoundEnabled = true;
        appState.simulatedClock = 'realtime'; appState.simulatedDayKey = 'realtime';
        appState.dailyStudiedMinutes = 0; appState.dailyGoalMinutes = 60; appState.completedSessions = 0; appState.focusHistory = [];
        appState.focusDay = LyraCore.time.toLocalDateISO(new Date());
        appState.focusTargetTaskId = null;
        document.getElementById('simulatedClockSelect').value = 'realtime';
        document.getElementById('simulatedDaySelect').value = 'realtime';
        catCommentsBtn.classList.add('on'); autoCollapseBtn.classList.add('on'); focusSoundSetBtn.classList.add('on');
        syncMinimalMode(); applyCustomFocusConfig({ studyMinutes: 30, breakEnabled: true, breakMinutes: 6 });
        syncNotchSizeClasses(); renderTasks(); renderScheduleContent(); renderCurriculum(); syncHoySection();
        showNotchFeedback('Datos y ajustes restablecidos', false, { title: 'Demo restaurada', icon: '↺' });
      });

      // Escritorio Windows 11, Menú Inicio y Barra de Tareas
      document.querySelectorAll('.desktop-file-item').forEach(el => {
        el.addEventListener('click', () => {
          const action = el.dataset.desktopAction;
          if (action === 'open-hoy') { setNotchLevel(2); switchTab('hoy'); }
          else if (action === 'open-horario') { setNotchLevel(2); switchTab('horario'); }
        });
      });

      const sampleCsvTemplate = [
        'Codigo,Curso,Dia,Inicio,Fin,Aula',
        'AIA-301,"Inteligencia Artificial Aplicada, Sec. A",Lunes,0.583333,0.666667,Aula C-304',
        'GPT-305,"Gestión de Proyectos TI",Lunes,16:30,18:30,Lab. B-202',
        'IOP-302,"Investigación Operativa",Martes,9:00 am,11:00 am,Aula A-101',
        'AND-308,"Analítica de Datos",Miércoles,14:00,16:00,Aula D-105',
        'VIS-306,"Lab. Visión Computacional",Jueves,16:00,18:00,Lab. IA-01',
        'SEM-310,"Seminario de Innovación ESAN",Viernes,10:00,12:00,Auditorio'
      ].join('\r\n');

      document.getElementById('btnDownloadCsvTemplate').addEventListener('click', () => downloadTextFile('Plantilla_Horario_ESAN.csv', sampleCsvTemplate, 'text/csv;charset=utf-8;'));
      document.getElementById('btnSimulateValidDrop').addEventListener('click', () => processImportedScheduleFile('Horario_ESAN_2026_2.csv', null, sampleCsvTemplate));
      document.getElementById('btnSimulateInvalidDrop').addEventListener('click', () => processImportedScheduleFile('Apuntes_Sin_Horario.pdf', null, null));

      const startMenu = document.getElementById('win11StartMenu');
      document.getElementById('btnTaskbarStart').addEventListener('click', (e) => {
        e.stopPropagation(); appState.startMenuOpen = !appState.startMenuOpen; startMenu.classList.toggle('hidden', !appState.startMenuOpen);
      });
      document.getElementById('startMenuGrid').addEventListener('click', (e) => {
        const btn = e.target.closest('.start-tile-btn'); if (!btn) return;
        appState.startMenuOpen = false; startMenu.classList.add('hidden');
        setNotchLevel(2); switchTab(btn.dataset.startTab || 'hoy');
      });
      document.getElementById('btnTaskbarSearch').addEventListener('click', () => { setNotchLevel(2); switchTab('asistente'); });
      document.getElementById('btnTaskbarLyra').addEventListener('click', () => setNotchLevel(appState.notchLevel === 2 ? 0 : 2));
      document.getElementById('taskbarFocusChip').addEventListener('click', () => { setNotchLevel(2); switchTab('focus'); });
      document.getElementById('win11DesktopArea').addEventListener('click', () => {
        if (appState.startMenuOpen) { appState.startMenuOpen = false; startMenu.classList.add('hidden'); }
        hideCatContextMenu();
      });
    }

    window.onload = function () {
      window.LyraDesktop?.init();
      window.LyraPreview?.init();
      refreshViewportCache();
      buildCompactTabStrip();
      bindAllEvents();
      syncNetworkStatus();
      window.addEventListener('online', syncNetworkStatus);
      window.addEventListener('offline', syncNetworkStatus);
      setupDragAndDrop();
      syncNotchSizeClasses();
      renderTasks();
      renderScheduleContent();
      renderCurriculum();
      renderChatHistory();
      updatePomodoroDisplay();
      updateWindowsClock();
      setInterval(updateWindowsClock, 15000);
      resetInactivityWatchdog();
      wakeRenderLoop();
      if (typeof ResizeObserver !== 'undefined') {
        let fitFrame = 0;
        const observer = new ResizeObserver(() => {
          cancelAnimationFrame(fitFrame);
          fitFrame = requestAnimationFrame(() => {
            if (appState.notchLevel === 2 && (['tareas', 'horario'].includes(appState.activeTab) || (appState.dynamicSize && SHORT_TABS.includes(appState.activeTab)))) applyL2Dims();
          });
        });
        [...SHORT_TABS, 'horario'].forEach(tab => { const el = document.getElementById(`tab-${tab}`); if (el) observer.observe(el); });
      }
    };
