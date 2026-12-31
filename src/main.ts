import './style.css';
import { h, icon } from './dom.ts';
import { centerBigNumber } from './big-number.ts';
import {
  solarToLunar, lunarToSolar, yearCanChi, monthCanChi, dayCanChi, hourCanChi, tietKhi, gioHoangDao,
  lunarMonthName, leapMonthOfYear, jdFromDate, jdToDate,
} from './lunar.ts';
import { HOLIDAYS } from './holidays.ts';
import {
  dayInfo, itemsOn, upcoming, eventOccursOn, eventDateLabel, eventAge, type DayInfo,
  isRepeating, noteOccursOn, nextNoteDate, noteRepeatLabel,
} from './reminders.ts';
import {
  uid, pad, isoDate, parseIso, DATA_VERSION, DEFAULT_SETTINGS, normalize, cleanTimes, eventTimes, noteTimes, noteLeads, leadLabel, MAX_LEAD, holidayTimes, ramTimes, type AppData, type PersonalEvent, type Note, type Repeat, type CalendarKind,
  type NoteRepeat, type NoteRepeatKind, type Priority, PRIORITY_LABEL,
} from './model.ts';
import { loadData, saveData, Scheduler, desktop, platformName, isNative, ensureNotifyPermission, type WidgetPrefs } from './platform.ts';
import { App } from '@capacitor/app';
import { renderHelp, renderAbout, APP_NAME, APP_AUTHOR, APP_COPYRIGHT } from './info.ts';
import { fetchLatest, installUpdate, compareVersions, RELEASES_PAGE, type UpdateInfo } from './update.ts';
import { quoteOfDay } from './content/quotes.ts';
import { timeInput, closePop } from './timepicker.ts';
import { dateInput, closeDatePop } from './datepicker.ts';
import { CloudSync, viError, type SyncStatus } from './sync.ts';
import { applyAppColors, widgetSize, widgetLayout, migrateZeroRows, SIZE_LIMITS, type ThemeMode, type WidgetLayout, type WidgetSize } from './theme.ts';
import { colorCard } from './color-editor.ts';
import { layoutCard, refreshWidgetPreviews } from './layout-editor.ts';
import { updateAndroidWidget, onAndroidWidgetOpen, openAndroidLocationSettings, refreshAndroidWeather, canPinAndroidWidget, pinAndroidWidget, openAndroidAppPermissions, androidWeatherStatus, requestAndroidLocation, type WeatherStatus } from './android-widget.ts';
import { WIDGET_MENU, menuShown, type WidgetAction } from './widget-menu.ts';
import { widgetLook, setWidgetLook, setWidgetSync } from './widget-look.ts';
import { guideFor, MUNG1_RAM, GIO, type DayGuide } from './content/customs.ts';
import { appIconUrl, applyFavicon } from './app-icon.ts';

type View = 'calendar' | 'events' | 'notes' | 'settings' | 'help' | 'about';

let appVersion = __APP_VERSION__;

const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const WD_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

let data: AppData;
let view: View = 'calendar';
const now0 = new Date();
let selected: DayInfo = dayInfo(now0.getDate(), now0.getMonth() + 1, now0.getFullYear());
let shownMonth = { month: selected.month, year: selected.year };
let noteFilter: 'open' | 'important' | 'all' | 'done' = 'open';
let noteSearch = '';
/** Phân trang danh sách Ngày quan trọng / Nhắc nhở: 10 mục mỗi trang. */
const PAGE_SIZE = 10;
let eventsPage = 1;
let notesPage = 1;
let saveTimer: number | undefined;
let scheduler: Scheduler;
let cloud: CloudSync | undefined;

const root = document.getElementById('app')!;

function todayInfo(): DayInfo {
  const n = new Date();
  return dayInfo(n.getDate(), n.getMonth() + 1, n.getFullYear());
}

function sameDay(a: { day: number; month: number; year: number }, b: { day: number; month: number; year: number }) {
  return a.day === b.day && a.month === b.month && a.year === b.year;
}

function weekday(d: { day: number; month: number; year: number }): number {
  return new Date(d.year, d.month - 1, d.day).getDay();
}

// ================= Việc từ menu chuột phải của widget Windows =================

function handleWidgetAction(a: WidgetAction) {
  const now = new Date();
  const iso = (d: Date) => isoDate(d.getDate(), d.getMonth() + 1, d.getFullYear());
  const note = 'id' in a ? data.notes.find((n) => n.id === a.id) : undefined;
  switch (a.type) {
    case 'done':
      if (note && !note.done) toggleNoteDone(note);
      break;
    case 'postpone':
      if (note && !note.done && !isRepeating(note)) {
        note.date = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
        note.updatedAt = Date.now();
        changed();
      }
      break;
    case 'editNote':
      if (note) openNoteDialog(note);
      break;
    case 'editEvent': {
      const e = data.events.find((x) => x.id === a.id);
      if (e) openEventDialog(e);
      break;
    }
    case 'newNote': // bản cũ: ghi chú đã gộp vào nhắc nhở
    case 'newReminder':
      go('notes');
      newReminder();
      break;
    case 'newEvent':
      go('events');
      openEventDialog();
      break;
    case 'openDay': {
      document.querySelectorAll<HTMLButtonElement>('.overlay .dlg-head .icon-btn').forEach((x) => x.click());
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a.date ?? '');
      selected = m ? dayInfo(+m[3], +m[2], +m[1]) : todayInfo();
      shownMonth = { month: selected.month, year: selected.year };
      go('calendar');
      break;
    }
    case 'openNotes': go('notes'); break;
    case 'openEvents': go('events'); break;
    case 'openWidgetSettings':
      go('settings');
      setTimeout(() => document.getElementById('widget-card')?.scrollIntoView({ block: 'start' }), 50);
      break;
    case 'look':
      if (a.widgetLayout) setWidgetLook(data.settings, 'desktop', { layout: widgetLayout(a.widgetLayout as Partial<WidgetLayout>) });
      if (a.widgetDesktop) setWidgetLook(data.settings, 'desktop', { size: widgetSize(a.widgetDesktop as Partial<WidgetSize>, 'desktop') });
      lookChanged();
      if (view === 'settings') render();
      break;
  }
}

function persist() {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => saveData(data).catch((e) => toast('Lỗi lưu dữ liệu: ' + e)), 300);
}

function changed() {
  persist();
  scheduler.refresh();
  render();
  cloud?.localChanged();
}

function toast(msg: string) {
  const t = h('div', { class: 'toast' }, msg);
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 300);
  }, 2600);
}

/** Chế độ Sáng / Tối thật của app (theo cài đặt hoặc theo hệ thống). */
function themeMode(): ThemeMode {
  const t = data.settings.theme;
  return t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t;
}

/** Đang chỉnh bộ màu của chế độ còn lại trong thẻ Màu sắc: xem tạm app ở chế độ đó (chỉ trong trang Cài đặt). */
let themePreview: ThemeMode | null = null;

function applyTheme() {
  const mode = themePreview ?? themeMode();
  document.documentElement.dataset.theme = mode;
  applyAppColors(document.documentElement, data.settings.colors, mode);
}

/** Đổi màu / kích thước widget: lưu, đồng bộ, cập nhật widget mà không vẽ lại trang (giữ thanh kéo đang kéo). */
let lookTimer: number | undefined;
let lookSaveAt = 0;
let lookSaveTimer: number | undefined;
function lookChanged() {
  // Lưu dồn tối đa ~8 lần/giây (thay vì chờ ngừng tay) để widget trên màn hình nền đổi theo ngay khi đang kéo màu.
  window.clearTimeout(saveTimer);
  window.clearTimeout(lookSaveTimer);
  lookSaveTimer = window.setTimeout(() => {
    lookSaveAt = Date.now();
    saveData(data).catch((e) => toast('Lỗi lưu dữ liệu: ' + e));
  }, Math.max(0, 120 - (Date.now() - lookSaveAt)));
  refreshWidgetPreviews();
  cloud?.localChanged();
  window.clearTimeout(lookTimer);
  lookTimer = window.setTimeout(() => updateAndroidWidget(data), 400);
}

// ================= Khung chính =================

function render() {
  if (themePreview && view !== 'settings') { themePreview = null; applyTheme(); }
  const scrollEl = root.querySelector('.content');
  const scroll = scrollEl ? scrollEl.scrollTop : 0;
  root.replaceChildren(
    h('div', { class: 'shell' },
      renderHeader(),
      h('main', { class: `content view-${view}` },
        view === 'calendar' ? renderCalendarView()
          : view === 'events' ? renderEventsView()
            : view === 'notes' ? renderNotesView()
              : view === 'help' ? renderHelp(data.settings.guideSeen ? undefined : finishGuide)
                : view === 'about' ? renderAbout(appVersion, checkUpdate)
                  : renderSettingsView(),
      ),
    ),
  );
  const ns = root.querySelector('.content');
  if (ns) ns.scrollTop = scroll;
}

function go(v: View) {
  view = v;
  render();
  root.querySelector('.content')?.scrollTo(0, 0);
}

function finishGuide() {
  data.settings.guideSeen = true;
  persist();
  go('calendar');
}

function tabBtn(v: View, label: string, ic: 'calendar' | 'star' | 'bell' | 'gear', short?: string) {
  return h('button', {
    class: 'tab' + (view === v ? ' active' : ''),
    title: label,
    onclick: () => go(v),
  }, icon(ic, 20), short ? [h('span', { class: 'long' }, label), h('span', { class: 'short' }, short)] : h('span', null, label));
}

/** Thanh trên: logo + tên app, menu, đồng hồ + hướng dẫn trên cùng một hàng, căn giữa. */
function renderHeader() {
  return h('header', { class: 'topbar' },
    h('div', { class: 'topbar-inner' },
      h('button', { class: 'brand', title: 'Giới thiệu', onclick: () => go('about') },
        h('img', { src: appIconUrl(), alt: '', class: 'brand-logo' }),
        h('span', { class: 'brand-text' },
          h('span', { class: 'brand-name' }, APP_NAME),
          h('span', { class: 'brand-by' }, `by ${APP_AUTHOR}`),
        ),
      ),
      h('nav', { class: 'tabs' },
        tabBtn('calendar', 'Lịch', 'calendar'),
        tabBtn('events', 'Ngày quan trọng', 'star', 'Ngày nhớ'),
        tabBtn('notes', 'Nhắc nhở', 'bell'),
        tabBtn('settings', 'Cài đặt', 'gear'),
      ),
      h('div', { class: 'top-right' },
        h('div', { class: 'clock' }, h('span', { id: 'clock' }, clockText()), h('span', { class: 'clock-cc', id: 'clock-cc' }, clockCanChi())),
        h('button', { class: 'top-btn' + (view === 'help' ? ' on' : ''), title: 'Hướng dẫn sử dụng', onclick: () => go('help') }, icon('help', 20)),
      ),
    ),
  );
}

function clockText(): string {
  const n = new Date();
  return `${pad(n.getHours())}:${pad(n.getMinutes())}:${pad(n.getSeconds())}`;
}

function clockCanChi(): string {
  const n = new Date();
  return ` · giờ ${hourCanChi(n.getDate(), n.getMonth() + 1, n.getFullYear(), n.getHours())}`;
}

// ================= Lịch =================

/** Về trang chủ: tab Lịch, chọn ngày hôm nay, đóng hộp thoại đang mở. */
function goHome() {
  document.querySelectorAll<HTMLButtonElement>('.overlay .dlg-head .icon-btn').forEach((b) => b.click());
  const t = todayInfo();
  selected = t;
  shownMonth = { month: t.month, year: t.year };
  view = 'calendar';
  render();
  root.querySelector('.content')?.scrollTo(0, 0);
}

function renderWelcome() {
  if (data.settings.guideSeen) return null;
  const hide = () => { data.settings.guideSeen = true; persist(); render(); };
  return h('div', { class: 'welcome card' },
    h('span', { class: 'welcome-icon' }, icon('help', 20)),
    h('div', { class: 'welcome-text' }, h('b', null, `Chào mừng bạn đến với ${APP_NAME}!`), ' Xem nhanh cách dùng lịch, ngày lễ, ngày quan trọng và nhắc nhở.'),
    h('button', { class: 'btn small', onclick: () => go('help') }, 'Xem hướng dẫn'),
    h('button', { class: 'icon-btn', title: 'Ẩn', onclick: hide }, icon('x', 18)),
  );
}

function renderCalendarView() {
  return h('div', { class: 'cal-wrap' }, renderWelcome(), h('div', { class: 'cal-layout' },
    h('div', { class: 'cal-main' }, renderMonth(), renderUpcoming()),
    h('div', { class: 'cal-side' }, renderDayDetail()),
  ));
}

function goMonth(delta: number) {
  let m = shownMonth.month + delta;
  let y = shownMonth.year;
  if (m < 1) { m = 12; y--; }
  if (m > 12) { m = 1; y++; }
  shownMonth = { month: m, year: y };
  render();
}

function selectDay(d: DayInfo) {
  selected = d;
  shownMonth = { month: d.month, year: d.year };
  render();
}

function renderMonth() {
  const { month, year } = shownMonth;
  const today = todayInfo();
  const startMonday = data.settings.weekStartsMonday;
  const first = new Date(year, month - 1, 1).getDay();
  const lead = startMonday ? (first + 6) % 7 : first;
  const firstJd = jdFromDate(1, month, year) - lead;
  const daysInMonth = new Date(year, month, 0).getDate();
  const cellsCount = Math.ceil((lead + daysInMonth) / 7) * 7;

  const head = (startMonday ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6]).map((w) =>
    h('div', { class: 'wd' + (w === 0 ? ' sun' : w === 6 ? ' sat' : '') }, WD_SHORT[w]));

  const cells: HTMLElement[] = [];
  for (let i = 0; i < cellsCount; i++) {
    const s = jdToDate(firstJd + i);
    const d = dayInfo(s.day, s.month, s.year);
    const items = itemsOn(data, d);
    const wd = weekday(d);
    const outside = s.month !== month;
    const lunarLabel = d.lunar.day === 1 ? `${d.lunar.day}/${d.lunar.month}${d.lunar.leap ? 'N' : ''}` : String(d.lunar.day);
    const holiday = items.holidays[0];
    const cls = ['cell'];
    if (outside) cls.push('outside');
    if (wd === 0) cls.push('sun');
    if (wd === 6) cls.push('sat');
    if (sameDay(d, today)) cls.push('today');
    if (sameDay(d, selected)) cls.push('selected');
    if (items.holidays.some((x) => x.dayOff)) cls.push('dayoff');
    if (d.lunar.day === 1 || d.lunar.day === 15) cls.push('ram');
    cells.push(h('button', {
      class: cls.join(' '),
      title: holiday ? items.holidays.map((x) => x.name).join(', ') : undefined,
      onclick: () => selectDay(d),
    },
    h('span', { class: 'sd' }, s.day),
    h('span', { class: 'ld' }, lunarLabel),
    holiday ? h('span', { class: 'hname' }, holiday.name.replace(/\s*\(.*\)$/, '')) : null,
    h('span', { class: 'dots' },
      items.events.length ? h('i', { class: 'dot ev' }) : null,
      items.notes.length ? h('i', { class: 'dot nt' + (items.notes.every((n) => n.done) ? ' done' : '') }) : null,
    )));
  }

  const midLunar = solarToLunar(15, month, year);
  const grid = h('div', { class: 'grid' }, ...head, ...cells);
  let touchX = 0;
  grid.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  grid.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 60) goMonth(dx < 0 ? 1 : -1);
  });

  return h('section', { class: 'card month' },
    h('div', { class: 'month-head' },
      h('button', { class: 'icon-btn', title: 'Tháng trước', onclick: () => goMonth(-1) }, icon('left')),
      h('button', { class: 'month-title', title: 'Chọn nhanh tháng, năm', onclick: openMonthPicker },
        h('div', { class: 'mt-main' }, `Tháng ${month} / ${year}`, icon('down', 16)),
        h('div', { class: 'mt-sub' }, `Năm ${yearCanChi(midLunar.year)}`),
      ),
      h('button', { class: 'icon-btn', title: 'Tháng sau', onclick: () => goMonth(1) }, icon('right')),
      h('div', { class: 'month-tools' },
        h('button', { class: 'btn small soft', title: 'Về hôm nay', onclick: () => selectDay(todayInfo()) }, icon('calendar', 16), h('span', null, 'Hôm nay')),
        h('button', { class: 'btn small soft', title: 'Đổi ngày dương ↔ âm, đi tới ngày bất kỳ', onclick: openGotoDialog }, icon('repeat', 16), h('span', null, 'Đổi ngày')),
      ),
    ),
    grid,
  );
}

function renderDayDetail() {
  const d = selected;
  const l = d.lunar;
  const items = itemsOn(data, d);
  const wd = weekday(d);
  const hd = gioHoangDao(d.day, d.month, d.year);
  const today = todayInfo();
  const diff = jdFromDate(d.day, d.month, d.year) - jdFromDate(today.day, today.month, today.year);
  const rel = diff === 0 ? 'Hôm nay' : diff === 1 ? 'Ngày mai' : diff === -1 ? 'Hôm qua' : diff > 0 ? `${diff} ngày nữa` : `${-diff} ngày trước`;

  // Số ngày lớn căn giữa dòng ngắn hơn (thứ ở trên / tháng năm ở dưới).
  const dhWd = h('div', { class: 'dh-wd' }, `${WEEKDAYS[wd]} · ${rel}`), dhNum = h('div', { class: 'dh-num' }, d.day), dhMy = h('div', { class: 'dh-my' }, `Tháng ${d.month} Năm ${d.year}`);
  const dhLeft = h('div', { class: 'dh-left' }, dhWd, dhNum, dhMy);
  centerBigNumber(dhLeft, dhNum, [dhWd, dhMy]);
  return h('section', { class: 'card day' },
    h('div', { class: 'day-hero' + (wd === 0 || items.holidays.some((x) => x.dayOff) ? ' red' : '') },
      dhLeft,
      h('div', { class: 'dh-right' },
        h('div', { class: 'dh-lnum' }, l.day),
        h('div', { class: 'dh-lmonth' }, `Tháng ${lunarMonthName(l.month, l.leap)}`),
        h('div', { class: 'dh-lyear' }, `Năm ${yearCanChi(l.year)}`),
      ),
    ),
    h('dl', { class: 'facts' },
      h('dt', null, 'Ngày'), h('dd', null, dayCanChi(d.day, d.month, d.year)),
      h('dt', null, 'Tháng'), h('dd', null, monthCanChi(l.month, l.year) + (l.leap ? ' (nhuận)' : '')),
      h('dt', null, 'Tiết khí'), h('dd', null, tietKhi(d.day, d.month, d.year)),
      h('dt', null, 'Giờ hoàng đạo'),
      h('dd', { class: 'hd' }, hd.map((g) => h('span', { class: 'chip' }, `${g.chi} ${g.from}-${g.to}h`))),
    ),
    items.holidays.length || l.day === 1 || l.day === 15
      ? dayBox(items.holidays.length ? 'holiday' : 'ritual', items.holidays.length ? 'Ngày lễ' : l.day === 1 ? 'Mùng 1' : 'Ngày rằm',
        items.holidays.map((x) => {
          const g = guideFor(x.id);
          return h(g ? 'button' : 'div', { class: 'item holiday' + (g ? ' link' : ''), onclick: g ? () => openGuide(g) : undefined },
            icon('star', 16), h('span', null, x.name),
            x.dayOff ? h('em', null, 'Nghỉ lễ') : null,
            g ? h('small', { class: 'item-more' }, g.prayers?.length ? 'Ý nghĩa & văn khấn' : 'Ý nghĩa', icon('right', 14)) : null);
        }),
        // Mùng 1, ngày rằm hằng tháng (rằm đã có hướng dẫn riêng ở ngày lễ thì không lặp lại)
        (l.day === 1 || l.day === 15) && !items.holidays.some((x) => guideFor(x.id)?.prayers?.length)
          ? h('button', { class: 'item ritual link', onclick: () => openGuide(MUNG1_RAM) },
            icon('moon', 16), h('span', null, l.day === 1 ? `Mùng 1 tháng ${lunarMonthName(l.month, l.leap)}` : `Rằm tháng ${lunarMonthName(l.month, l.leap)}`),
            h('small', { class: 'item-more' }, 'Lễ vật & văn khấn', icon('right', 14)))
          : null)
      : null,
    items.events.length
      ? dayBox('event', 'Ngày quan trọng', items.events.map((e) => {
        const age = eventAge(e, d);
        const isGio = /giỗ/i.test(e.title);
        return h('div', { class: 'event-wrap' },
          h('button', { class: 'item event', onclick: () => openEventDialog(e) },
            icon('bell', 16), h('span', null, e.title + (age > 0 ? ` (${age} năm)` : '')), h('em', null, eventDateLabel(e))),
          isGio ? h('button', { class: 'item ritual link small', onclick: () => openGuide(GIO) }, icon('note', 14), h('span', null, 'Lễ vật & văn khấn ngày giỗ'), icon('right', 14)) : null);
      }))
      : null,
    items.notes.length
      ? dayBox('note', 'Nhắc nhở', items.notes.map((n) => noteRow(n, true)))
      : null,
    h('div', { class: 'day-actions btn-pair' },
      h('button', { class: 'btn', title: 'Thêm nhắc nhở cho ngày này', onclick: () => openNoteDialog(undefined, isoDate(d.day, d.month, d.year)) }, icon('bell', 17), h('span', null, 'Nhắc nhở')),
      h('button', { class: 'btn soft', title: 'Thêm ngày quan trọng (sinh nhật, ngày giỗ…) vào ngày này', onclick: () => openEventDialog(undefined, d) }, icon('star', 17), h('span', null, 'Ngày quan trọng')),
    ),
    renderQuote(d),
  );
}

/** Khung nổi bật cho mục trong ngày (ngày lễ / ngày quan trọng / nhắc nhở), cùng kiểu khung ca dao. */
function dayBox(kind: 'holiday' | 'ritual' | 'event' | 'note', title: string, ...children: (Node | Node[] | null)[]) {
  return h('div', { class: `quote day-box ${kind}` },
    h('div', { class: 'quote-head' }, h('span', { class: 'quote-kind' }, title)),
    h('div', { class: 'day-box-list' }, ...children.flat()),
  );
}

// ================= Lời hay mỗi ngày, hướng dẫn ngày lễ =================

let quoteOffset = 0;
let quoteDayKey = '';

function renderQuote(d: DayInfo) {
  const key = isoDate(d.day, d.month, d.year);
  if (key !== quoteDayKey) { quoteDayKey = key; quoteOffset = 0; }
  const q = quoteOfDay(jdFromDate(d.day, d.month, d.year), quoteOffset);
  const box = h('div', { class: 'quote' },
    h('div', { class: 'quote-head' },
      h('span', { class: 'quote-kind' }, q.kind),
      h('button', { class: 'icon-btn small', title: 'Câu khác', onclick: () => { quoteOffset++; box.replaceWith(renderQuote(d)); } }, icon('repeat', 16)),
    ),
    h('p', { class: 'quote-text' }, q.text),
    q.author ? h('p', { class: 'quote-author' }, '— ', q.author) : null,
    q.note ? h('p', { class: 'quote-note' }, q.note) : null,
  );
  return box;
}

function openGuide(g: DayGuide) {
  const list = (items: string[]) => h('ul', null, items.map((t) => h('li', null, t)));
  modal(g.title, h('div', { class: 'guide-dlg' },
    h('h4', null, 'Ý nghĩa'),
    ...g.about.map((p) => h('p', null, p)),
    g.customs?.length ? [h('h4', null, 'Phong tục'), list(g.customs)] : null,
    g.offerings?.length ? [h('h4', null, 'Lễ vật'), list(g.offerings)] : null,
    g.prayers?.length
      ? [
        h('h4', null, 'Văn khấn'),
        h('p', { class: 'muted small-note' }, 'Văn khấn tham khảo theo lối cổ truyền; mỗi vùng, mỗi nhà có thể khác. Thay dấu … bằng thông tin của gia đình.'),
        ...g.prayers.map((p, i) => {
          const copy = h('button', { class: 'btn small ghost', onclick: async (ev: Event) => {
            ev.preventDefault();
            try { await navigator.clipboard.writeText(p.text); toast('Đã sao chép văn khấn'); } catch { toast('Không sao chép được'); }
          } }, 'Sao chép');
          return h('details', { class: 'prayer', open: i === 0 },
            h('summary', null, h('span', null, p.title), icon('right', 16)),
            h('div', { class: 'prayer-text' }, p.text),
            h('div', { class: 'prayer-actions' }, copy));
        }),
      ]
      : null,
  ));
}

/** Số dòng "Sắp tới" đang hiện; bấm "Xem thêm" để tăng (giữ trong phiên dùng app). */
const UP_FIRST = 12, UP_STEP = 10;
let upLimit = UP_FIRST;
/** Đã bấm Xem thêm: tìm xa tới 1 năm thay vì 45 ngày. */
let upFar = false;

function renderUpcoming(): HTMLElement {
  const t = todayInfo();
  // Mặc định xem 45 ngày tới; khi người dùng muốn xem thêm thì tìm xa tới 1 năm.
  const span = upFar ? 365 : 45;
  const all = upcoming(data, t, span);
  const list = all.slice(0, upLimit);
  // Còn mục sau dòng cuối (trong 45 ngày) hoặc có thể còn mục xa hơn 45 ngày.
  const more = all.length > upLimit || !upFar;
  const redraw = (n: number, far: boolean) => {
    upLimit = n; upFar = far;
    const old = document.querySelector('section.upcoming');
    old?.replaceWith(renderUpcoming());
  };
  const moreBtn = more ? h('button', { class: 'btn soft', onclick: () => {
    const next = list.length + UP_STEP;
    // Tìm trong 1 năm mà không có thêm mục nào: báo cho người dùng biết.
    if (upcoming(data, t, 365).length <= list.length) { toast('Không còn sự kiện nào trong 1 năm tới'); return; }
    redraw(next, true);
  } }, icon('down', 16), h('span', null, 'Xem thêm')) : null;
  const lessBtn = upFar ? h('button', { class: 'btn ghost', onclick: () => {
    redraw(UP_FIRST, false);
    document.querySelector('section.upcoming')?.scrollIntoView({ block: 'nearest' });
  } }, icon('up', 16), h('span', null, 'Thu gọn')) : null;
  return h('section', { class: 'card upcoming' },
    h('h3', null, 'Sắp tới'),
    list.length
      ? h('div', { class: 'up-list' }, list.map((u) =>
        h('button', { class: 'up-row', onclick: () => selectDay(u.date) },
          h('span', { class: 'up-when' + (u.offset === 0 ? ' now' : '') }, u.offset === 0 ? 'Hôm nay' : u.offset === 1 ? 'Ngày mai' : `${u.offset} ngày`),
          h('span', { class: 'up-label ' + u.kind }, u.kind === 'note' ? icon('bell', 14) : null, u.label),
          h('span', { class: 'up-date' }, `${u.time ? u.time + ' · ' : ''}${u.date.day}/${u.date.month} · ${u.date.lunar.day}/${u.date.lunar.month} âm`),
        )))
      : h('p', { class: 'muted' }, `Không có sự kiện nào trong ${span === 45 ? '45 ngày' : '1 năm'} tới.`),
    moreBtn || lessBtn ? h('div', { class: 'up-more btn-pair' }, moreBtn, lessBtn) : null,
  );
}

/** Chọn nhanh tháng và năm: đổi năm bằng nút ‹ › hoặc gõ số năm, bấm tháng để chuyển tới. */
function openMonthPicker() {
  let year = shownMonth.year;
  const today = todayInfo();
  const yearIn = h('input', { type: 'number', class: 'mp-year-input', min: 1900, max: 2199, value: year });
  const yearSub = h('div', { class: 'mp-canchi' });
  const grid = h('div', { class: 'mp-grid' });
  const draw = () => {
    yearIn.value = String(year);
    yearSub.textContent = `Năm ${yearCanChi(year)}`;
    grid.replaceChildren(...Array.from({ length: 12 }, (_, i) => {
      const m = i + 1;
      const cls = ['mp-month'];
      if (m === shownMonth.month && year === shownMonth.year) cls.push('on');
      if (m === today.month && year === today.year) cls.push('now');
      return h('button', { class: cls.join(' '), onclick: () => pick(m) }, `Tháng ${m}`);
    }));
  };
  const pick = (m: number) => {
    // Giữ ngày đang chọn nếu tháng mới có ngày đó; tháng hiện tại thì về hôm nay.
    const last = new Date(year, m, 0).getDate();
    const d = m === today.month && year === today.year ? today.day : Math.min(selected.day, last);
    dlg.close();
    selectDay(dayInfo(d, m, year));
  };
  const setYear = (y: number) => {
    if (!Number.isFinite(y)) return;
    year = Math.min(2199, Math.max(1900, Math.round(y)));
    draw();
  };
  yearIn.addEventListener('change', () => setYear(+yearIn.value));
  yearIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') setYear(+yearIn.value); });
  const dlg = modal('Chọn tháng, năm',
    h('div', { class: 'month-picker' },
      h('div', { class: 'mp-year' },
        h('button', { class: 'icon-btn', title: 'Năm trước', onclick: () => setYear(year - 1) }, icon('left')),
        h('div', { class: 'mp-year-mid' }, yearIn, yearSub),
        h('button', { class: 'icon-btn', title: 'Năm sau', onclick: () => setYear(year + 1) }, icon('right')),
      ),
      grid,
    ),
    [
      h('button', { class: 'btn ghost', onclick: () => { dlg.close(); selectDay(todayInfo()); } }, 'Về hôm nay'),
      h('span', { class: 'spacer' }),
      h('button', { class: 'btn ghost', onclick: () => dlg.close() }, 'Đóng'),
    ]);
  draw();
}

function openGotoDialog() {
  const l = selected.lunar;
  const solarIn = dateInput(isoDate(selected.day, selected.month, selected.year), { mondayFirst: data.settings.weekStartsMonday, label: 'Ngày dương' });
  const lDay = h('input', { type: 'number', min: 1, max: 30, value: l.day });
  const lMonth = h('input', { type: 'number', min: 1, max: 12, value: l.month });
  const lYear = h('input', { type: 'number', min: 1900, max: 2199, value: l.year });
  const lLeap = h('input', { type: 'checkbox', checked: l.leap });
  const out = h('p', { class: 'muted' });
  const showSolar = () => {
    if (!solarIn.value) return;
    const p = parseIso(solarIn.value);
    const r = solarToLunar(p.day, p.month, p.year);
    out.textContent = `= ${r.day}/${r.month}${r.leap ? ' nhuận' : ''} năm ${yearCanChi(r.year)} (âm lịch)`;
  };
  solarIn.addEventListener('input', showSolar);
  showSolar();
  const dlg = modal('Đổi ngày âm ↔ dương',
    h('div', { class: 'form' },
      h('label', null, 'Ngày dương', solarIn),
      out,
      h('button', { class: 'btn', onclick: () => {
        if (!solarIn.value) return;
        const p = parseIso(solarIn.value);
        dlg.close();
        selectDay(dayInfo(p.day, p.month, p.year));
      } }, 'Xem ngày dương này'),
      h('hr'),
      h('div', { class: 'row3' },
        h('label', null, 'Ngày âm', lDay), h('label', null, 'Tháng âm', lMonth), h('label', null, 'Năm âm', lYear)),
      h('label', { class: 'check' }, lLeap, 'Tháng nhuận'),
      h('button', { class: 'btn', onclick: () => {
        const s = lunarToSolar(+lDay.value, +lMonth.value, +lYear.value, lLeap.checked);
        if (!s) { toast('Năm này không có tháng nhuận đó'); return; }
        const back = solarToLunar(s.day, s.month, s.year);
        if (back.day !== +lDay.value) { toast(`Tháng ${lMonth.value} âm năm này chỉ có 29 ngày`); return; }
        dlg.close();
        selectDay(dayInfo(s.day, s.month, s.year));
      } }, 'Xem ngày âm này'),
    ));
}

// ================= Ngày quan trọng =================

function nextOccurrence(e: PersonalEvent, from: DayInfo, maxDays = 800): { d: DayInfo; offset: number } | null {
  const startJd = jdFromDate(from.day, from.month, from.year);
  for (let i = 0; i <= maxDays; i++) {
    const s = jdToDate(startJd + i);
    const d = dayInfo(s.day, s.month, s.year);
    if (eventOccursOn(e, d)) return { d, offset: i };
  }
  return null;
}

function renderEventsView() {
  const t = todayInfo();
  const rows = data.events
    .map((e) => ({ e, next: nextOccurrence(e, t) }))
    .sort((a, b) => (a.next?.offset ?? 99999) - (b.next?.offset ?? 99999));
  eventsPage = clampPage(eventsPage, rows.length);
  const shown = rows.slice((eventsPage - 1) * PAGE_SIZE, eventsPage * PAGE_SIZE);
  return h('div', { class: 'page' },
    h('div', { class: 'page-head' },
      h('h2', null, 'Ngày quan trọng'),
      h('button', { class: 'btn', onclick: () => openEventDialog() }, icon('plus', 16), 'Thêm'),
    ),
    h('p', { class: 'muted' }, 'Giỗ, sinh nhật, kỷ niệm… Lặp theo âm lịch hoặc dương lịch, có nhắc trước.'),
    rows.length
      ? h('div', { class: 'list' }, shown.map(({ e, next }) =>
        h('div', { class: 'card ev-row' },
          h('div', { class: 'ev-badge ' + e.calendar }, e.calendar === 'lunar' ? 'Âm' : 'Dương'),
          h('div', { class: 'ev-main', onclick: () => openEventDialog(e) },
            h('div', { class: 'ev-title' }, e.title),
            h('div', { class: 'ev-sub' }, eventDateLabel(e) + ' · ' + repeatLabel(e.repeat)),
            next
              ? h('div', { class: 'ev-next' }, next.offset === 0 ? 'Hôm nay' : `Còn ${next.offset} ngày`,
                ` · ${WEEKDAYS[weekday(next.d)]}, ${next.d.day}/${next.d.month}/${next.d.year}`,
                eventAge(e, next.d) > 0 ? ` · ${eventAge(e, next.d)} năm` : '')
              : h('div', { class: 'ev-next muted' }, 'Đã qua'),
          ),
          h('button', { class: 'icon-btn', title: 'Sửa', onclick: () => openEventDialog(e) }, icon('edit', 18)),
          h('button', { class: 'icon-btn danger', title: 'Xóa', onclick: () => deleteEvent(e) }, icon('trash', 18)),
        )))
      : h('div', { class: 'empty card' }, 'Chưa có ngày quan trọng nào. Bấm “Thêm” để tạo, ví dụ “Giỗ ông nội – 10/3 âm lịch”.'),
    pager(eventsPage, rows.length, (p) => { eventsPage = p; render(); scrollContentTop(); }),
  );
}

/** Giữ số trang trong khoảng hợp lệ (xóa bớt mục thì trang cuối có thể không còn). */
function clampPage(page: number, total: number): number {
  return Math.min(Math.max(1, page), Math.max(1, Math.ceil(total / PAGE_SIZE)));
}

/** Thanh phân trang: ‹ 1 … 4 5 6 … 12 ›, kèm "11–20 / 115". Một trang thì không hiện. */
function pager(page: number, total: number, go: (p: number) => void): HTMLElement | null {
  const pages = Math.ceil(total / PAGE_SIZE);
  if (pages <= 1) return null;
  const nums: (number | 0)[] = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== 0) nums.push(0);
  }
  const btn = (p: number, body: Node | string, title: string, extra = '') =>
    h('button', { class: 'pg-btn' + extra, title, 'aria-label': title, disabled: p < 1 || p > pages, onclick: () => go(p) }, body);
  const from = (page - 1) * PAGE_SIZE + 1, to = Math.min(total, page * PAGE_SIZE);
  return h('nav', { class: 'pager', 'aria-label': 'Phân trang' },
    btn(page - 1, icon('left', 16), 'Trang trước'),
    ...nums.map((n) => n === 0 ? h('span', { class: 'pg-gap' }, '…')
      : btn(n, String(n), `Trang ${n}`, n === page ? ' on' : '')),
    btn(page + 1, icon('right', 16), 'Trang sau'),
    h('span', { class: 'pg-info' }, `${from}–${to} / ${total}`),
  );
}

function scrollContentTop() {
  (root.querySelector('.content') as HTMLElement | null)?.scrollTo({ top: 0 });
}

function repeatLabel(r: Repeat): string {
  return r === 'yearly' ? 'Hằng năm' : r === 'monthly' ? 'Hằng tháng' : 'Một lần';
}

function deleteEvent(e: PersonalEvent) {
  confirmDialog(`Xóa “${e.title}”?`, () => {
    data.events = data.events.filter((x) => x.id !== e.id);
    changed();
    toast('Đã xóa');
  });
}

function openEventDialog(existing?: PersonalEvent, fromDay?: DayInfo) {
  const base = fromDay ?? selected;
  const e: PersonalEvent = existing
    ? { ...existing, remindDays: [...existing.remindDays] }
    : {
      id: uid(), title: '', calendar: 'lunar', day: base.lunar.day, month: base.lunar.month, year: base.lunar.year,
      leap: false, repeat: 'yearly', remindDays: [0, 1], remindTime: '08:00', note: '',
    };

  const title = h('input', { type: 'text', value: e.title, placeholder: 'Ví dụ: Giỗ ông nội, Sinh nhật vợ…', maxlength: 120 });
  const calSel = h('select', null,
    h('option', { value: 'lunar', selected: e.calendar === 'lunar' }, 'Âm lịch'),
    h('option', { value: 'solar', selected: e.calendar === 'solar' }, 'Dương lịch'));
  const repSel = h('select', null,
    h('option', { value: 'yearly', selected: e.repeat === 'yearly' }, 'Hằng năm'),
    h('option', { value: 'monthly', selected: e.repeat === 'monthly' }, 'Hằng tháng'),
    h('option', { value: 'none', selected: e.repeat === 'none' }, 'Một lần'));
  const dayIn = h('input', { type: 'number', min: 1, max: 31, value: e.day });
  const monthIn = h('input', { type: 'number', min: 1, max: 12, value: e.month });
  const yearIn = h('input', { type: 'number', min: 1900, max: 2199, value: e.year });
  const leapIn = h('input', { type: 'checkbox', checked: !!e.leap });
  const leapWrap = h('label', { class: 'check' }, leapIn, 'Tháng nhuận');
  const yearHint = h('small', { class: 'muted' });
  const timeList = timeListEditor(eventTimes(e));
  const noteIn = h('textarea', { rows: 2, placeholder: 'Mô tả thêm (không bắt buộc)', value: e.note ?? '', maxlength: 2000 });
  const remindOpts = [0, 1, 3, 7];
  const remindChecks = remindOpts.map((k) => h('input', { type: 'checkbox', checked: e.remindDays.includes(k) }));
  const preview = h('div', { class: 'preview' });

  const sync = () => {
    const cal = calSel.value as CalendarKind;
    const rep = repSel.value as Repeat;
    leapWrap.style.display = cal === 'lunar' && rep === 'none' ? '' : 'none';
    monthIn.parentElement!.style.display = rep === 'monthly' ? 'none' : '';
    yearHint.textContent = rep === 'none' ? '' : 'Năm gốc dùng để tính số năm (giỗ, sinh nhật). Không biết thì để năm nay.';
    dayIn.max = cal === 'lunar' ? '30' : '31';
    const tmp = readForm();
    const next = nextOccurrence(tmp, todayInfo());
    preview.textContent = next
      ? `Lần tới: ${WEEKDAYS[weekday(next.d)]}, ${next.d.day}/${next.d.month}/${next.d.year} (${next.d.lunar.day}/${next.d.lunar.month} âm)${next.offset === 0 ? ' – hôm nay' : ` – còn ${next.offset} ngày`}`
      : 'Ngày này đã qua hoặc không có.';
  };
  const readForm = (): PersonalEvent => ({
    ...e,
    title: title.value.trim(),
    calendar: calSel.value as CalendarKind,
    repeat: repSel.value as Repeat,
    day: +dayIn.value || 1,
    month: +monthIn.value || 1,
    year: +yearIn.value || new Date().getFullYear(),
    leap: calSel.value === 'lunar' && repSel.value === 'none' && leapIn.checked,
    remindTime: timeList.read()[0],
    remindTimes: timeList.read(),
    remindDays: remindOpts.filter((_, i) => remindChecks[i].checked),
    note: noteIn.value.trim(),
  });
  // Đổi loại lịch: quy đổi ngày đang nhập sang lịch kia cho tiện.
  let lastCal = e.calendar;
  calSel.addEventListener('change', () => {
    const cur = readForm();
    if (calSel.value !== lastCal) {
      if (calSel.value === 'solar') {
        const s = lunarToSolar(cur.day, cur.month, cur.year, false);
        if (s) { dayIn.value = String(s.day); monthIn.value = String(s.month); yearIn.value = String(s.year); }
      } else {
        const l = solarToLunar(cur.day, cur.month, cur.year);
        dayIn.value = String(l.day); monthIn.value = String(l.month); yearIn.value = String(l.year);
      }
      lastCal = calSel.value as CalendarKind;
    }
    sync();
  });
  [repSel, dayIn, monthIn, yearIn, leapIn].forEach((x) => x.addEventListener('input', sync));
  repSel.addEventListener('change', sync);

  const dlg = modal(existing ? 'Sửa ngày quan trọng' : 'Thêm ngày quan trọng',
    h('div', { class: 'form' },
      h('label', null, 'Tên', title),
      h('div', { class: 'row2' }, h('label', null, 'Theo lịch', calSel), h('label', null, 'Lặp lại', repSel)),
      h('div', { class: 'row3' }, h('label', null, 'Ngày', dayIn), h('label', null, 'Tháng', monthIn), h('label', null, 'Năm', yearIn)),
      yearHint,
      leapWrap,
      preview,
      h('fieldset', null,
        h('legend', null, 'Nhắc'),
        h('div', { class: 'checks' }, remindOpts.map((k, i) =>
          h('label', { class: 'check' }, remindChecks[i], k === 0 ? 'Đúng ngày' : `Trước ${k} ngày`))),
        h('div', { class: 'inline' }, h('span', { class: 'time-label' }, 'Lúc'), timeList.el),
      ),
      h('label', null, 'Mô tả', noteIn),
    ),
    [
      existing ? h('button', { class: 'btn ghost danger', onclick: () => { dlg.close(); deleteEvent(existing); } }, 'Xóa') : null,
      h('span', { class: 'spacer' }),
      h('button', { class: 'btn ghost', onclick: () => dlg.close() }, 'Hủy'),
      h('button', { class: 'btn', onclick: () => {
        const v = readForm();
        if (!v.title) { toast('Nhập tên trước đã'); title.focus(); return; }
        if (v.day < 1 || v.day > (v.calendar === 'lunar' ? 30 : 31) || v.month < 1 || v.month > 12) { toast('Ngày tháng không hợp lệ'); return; }
        if (v.calendar === 'lunar' && v.leap && leapMonthOfYear(v.year) !== v.month) {
          toast(`Năm ${v.year} âm lịch không có tháng ${v.month} nhuận`); return;
        }
        const i = data.events.findIndex((x) => x.id === v.id);
        if (i >= 0) data.events[i] = v; else data.events.push(v);
        dlg.close();
        changed();
        toast('Đã lưu');
      } }, 'Lưu'),
    ]);
  sync();
  if (!existing) title.focus();
}

// ================= Ghi chú =================

function toggleNoteDone(n: Note) {
  n.updatedAt = Date.now();
  if (!n.done && isRepeating(n)) {
    // Việc lặp: hoàn thành lần này thì chuyển sang lần kế tiếp.
    const next = nextNoteDate(n);
    n.doneCount = (n.doneCount ?? 0) + 1;
    if (next) {
      n.date = next;
      const p = parseIso(next);
      toast(`Đã xong. Lần tới: ${WEEKDAYS[weekday(p)]}, ${p.day}/${p.month}/${p.year}`);
    } else {
      n.done = true;
      toast('Đã xong lần cuối cùng');
    }
  } else {
    n.done = !n.done;
  }
  changed();
}

function noteRow(n: Note, compact = false) {
  const due = n.date ? parseIso(n.date) : null;
  const rep = isRepeating(n);
  const prio = n.priority ?? 0;
  return h('div', {
    class: 'note-row' + (n.done ? ' done' : '') + (compact ? ' compact' : '') + (prio ? ` prio-${prio}` : ''),
    'data-id': n.id, 'data-pinned': n.pinned ? '1' : '0',
  },
    compact ? null : h('span', { class: 'drag-handle', title: 'Kéo để sắp xếp' }, icon('grip', 16)),
    h('button', {
      class: 'checkbox' + (n.done ? ' on' : ''),
      title: n.done ? 'Đánh dấu chưa xong' : rep ? 'Xong lần này, chuyển sang lần kế tiếp' : 'Đánh dấu đã xong',
      onclick: () => toggleNoteDone(n),
    }, n.done ? icon('check', 14) : null),
    h('div', { class: 'note-main', onclick: () => openNoteDialog(n) },
      h('div', { class: 'note-text' }, n.text),
      due || n.pinned || prio
        ? h('div', { class: 'note-meta' },
          prio ? h('span', { class: `tag prio prio-${prio}` }, icon('flag', 12), PRIORITY_LABEL[prio]) : null,
          n.pinned ? h('span', { class: 'tag' }, icon('pin', 12), 'Ghim') : null,
          due ? h('span', { class: 'tag' + (isOverdue(n) ? ' late' : '') }, icon(n.remind ? 'bell' : 'calendar', 12),
            `${rep && !n.done ? 'Lần tới ' : ''}${due.day}/${due.month}/${due.year}${n.time ? ' ' + n.time : ''}`) : null,
          rep ? h('span', { class: 'tag repeat' }, icon('repeat', 12), noteRepeatLabel(n)) : null,
          due && n.remind && noteLeads(n).some((x) => x > 0)
            ? h('span', { class: 'tag' }, 'Nhắc trước ' + noteLeads(n).filter((x) => x > 0).map(leadLabel).join(', ')) : null,
          rep && n.doneCount ? h('span', { class: 'tag' }, `Đã xong ${n.doneCount} lần`) : null)
        : null,
    ),
  );
}

function isOverdue(n: Note): boolean {
  if (!n.date || n.done) return false;
  const p = parseIso(n.date);
  const [hh, mm] = (n.time || '23:59').split(':').map(Number);
  return new Date(p.year, p.month - 1, p.day, hh, mm).getTime() < Date.now();
}

function renderNotesView() {
  const quick = h('input', { type: 'text', placeholder: 'Thêm nhanh việc cần làm… (Enter để lưu)', maxlength: 2000 });
  quick.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && quick.value.trim()) {
      const t = Date.now();
      ensureNoteOrder();
      data.notes.push({ id: uid(), text: quick.value.trim(), remind: false, done: false, order: topOrder(), createdAt: t, updatedAt: t });
      notesPage = 1; // việc mới nằm trên cùng
      changed();
      (root.querySelector('.quick input') as HTMLInputElement | null)?.focus();
    }
  });
  const search = h('input', { type: 'search', placeholder: 'Tìm nhắc nhở', value: noteSearch });
  search.addEventListener('input', () => {
    noteSearch = search.value;
    notesPage = 1;
    root.querySelector('.notes-wrap')?.replaceWith(notesList());
  });

  const counts = {
    open: data.notes.filter((n) => !n.done).length,
    important: data.notes.filter((n) => !n.done && (n.priority ?? 0) > 0).length,
    done: data.notes.filter((n) => n.done).length,
  };
  return h('div', { class: 'page' },
    h('div', { class: 'page-head' },
      h('h2', null, 'Nhắc nhở & việc cần làm'),
      h('button', { class: 'btn', onclick: () => newReminder() }, icon('plus', 16), 'Nhắc nhở mới'),
    ),
    h('div', { class: 'quick card' }, icon('plus', 18), quick),
    h('div', { class: 'filters' },
      h('div', { class: 'pills' },
        filterBtn('open', `Chưa xong (${counts.open})`),
        filterBtn('important', `Quan trọng (${counts.important})`),
        filterBtn('done', `Đã xong (${counts.done})`),
        filterBtn('all', 'Tất cả'),
      ),
      h('div', { class: 'search' }, icon('search', 16), search),
      h('label', { class: 'note-sort' }, 'Sắp xếp',
        h('select', { onchange: (e: Event) => { data.settings.noteSort = (e.target as HTMLSelectElement).value as 'date' | 'manual'; notesPage = 1; changed(); } },
          h('option', { value: 'date', selected: data.settings.noteSort !== 'manual' }, 'Theo ngày nhắc'),
          h('option', { value: 'manual', selected: data.settings.noteSort === 'manual' }, 'Tự kéo thả'))),
    ),
    notesList(),
  );
}

function filterBtn(f: typeof noteFilter, label: string) {
  return h('button', { class: 'pill' + (noteFilter === f ? ' active' : ''), onclick: () => { noteFilter = f; notesPage = 1; render(); } }, label);
}

/** Ghi chú cũ chưa có thứ tự: xếp theo cách cũ (ngày gần trước, rồi sửa gần nhất) rồi đánh số một lần. */
function ensureNoteOrder() {
  if (data.notes.every((n) => typeof n.order === 'number')) return;
  const legacy = [...data.notes].sort((a, b) => {
    if (typeof a.order === 'number' && typeof b.order === 'number') return a.order - b.order;
    if (a.date && b.date && a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (!!a.date !== !!b.date) return a.date ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });
  legacy.forEach((n, i) => { n.order = i; });
  persist();
}

/** Số thứ tự để ghi chú mới nằm trên cùng. */
function topOrder(): number {
  return data.notes.reduce((m, n) => Math.min(m, n.order ?? 0), 0) - 1;
}

function notesList() {
  ensureNoteOrder();
  const byDate = data.settings.noteSort !== 'manual';
  const q = noteSearch.trim().toLowerCase();
  const list = data.notes
    .filter((n) => noteFilter === 'all' ? true
      : noteFilter === 'done' ? n.done
        : noteFilter === 'important' ? !n.done && (n.priority ?? 0) > 0
          : !n.done)
    .filter((n) => !q || n.text.toLowerCase().includes(q))
    .sort((a, b) => {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      if (byDate) {
        // Theo ngày nhắc: ngày gần trước (cùng ngày thì giờ sớm trước); việc không có ngày xuống cuối.
        if (!!a.date !== !!b.date) return a.date ? -1 : 1;
        const ka = `${a.date ?? ''} ${noteTimes(a)[0] ?? ''}`, kb = `${b.date ?? ''} ${noteTimes(b)[0] ?? ''}`;
        if (ka !== kb) return ka < kb ? -1 : 1;
      }
      return (a.order ?? 0) - (b.order ?? 0);
    });
  notesPage = clampPage(notesPage, list.length);
  const shown = list.slice((notesPage - 1) * PAGE_SIZE, notesPage * PAGE_SIZE);
  const box = h('div', { class: 'notes-list card' + (byDate ? ' by-date' : '') },
    shown.length ? shown.map((n) => noteRow(n)) : h('p', { class: 'muted pad' }, q ? 'Không tìm thấy.' : 'Chưa có nhắc nhở nào ở đây.'));
  if (!byDate) enableDragSort(box);
  const wrap = h('div', { class: 'notes-wrap' }, box, pager(notesPage, list.length, (p) => {
    notesPage = p;
    wrap.replaceWith(notesList());
    scrollContentTop();
  }));
  return wrap;
}

/**
 * Kéo thả sắp xếp bằng tay cầm ⋮⋮ (chuột và cảm ứng). Chỉ đổi chỗ trong cùng nhóm (đã ghim / chưa ghim).
 * Khi thả: các ghi chú đang hiện nhận lại số thứ tự theo vị trí mới, ghi chú bị lọc ẩn giữ nguyên.
 */
function enableDragSort(box: HTMLElement) {
  box.addEventListener('pointerdown', (e) => {
    const handle = (e.target as HTMLElement).closest('.drag-handle');
    if (!handle) return;
    const row = handle.closest('.note-row') as HTMLElement;
    e.preventDefault();
    const group = row.dataset.pinned;
    const scroller = root.querySelector('.content') as HTMLElement;
    row.classList.add('dragging');
    box.classList.add('sorting');
    // Theo dõi trên cả cửa sổ: dời dòng trong DOM làm mất pointer capture nên không dựa vào capture.
    const pid = e.pointerId;
    let lastY = e.clientY;
    let raf = 0;

    const place = () => {
      const rows = [...box.querySelectorAll<HTMLElement>('.note-row')].filter((r) => r !== row && r.dataset.pinned === group);
      const before = rows.find((r) => { const b = r.getBoundingClientRect(); return lastY < b.top + b.height / 2; });
      if (before) { if (row.nextElementSibling !== before) box.insertBefore(row, before); }
      else if (rows.length) { const last = rows[rows.length - 1]; if (last.nextElementSibling !== row) last.after(row); }
      // Tự cuộn khi kéo gần mép trên/dưới
      const sb = scroller.getBoundingClientRect();
      if (lastY < sb.top + 50) scroller.scrollTop -= 12;
      else if (lastY > sb.bottom - 50) scroller.scrollTop += 12;
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      ev.preventDefault();
      lastY = ev.clientY;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(place);
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      cancelAnimationFrame(raf);
      if (ev.type === 'pointerup') { lastY = ev.clientY; place(); }
      row.classList.remove('dragging');
      box.classList.remove('sorting');
      const ids = [...box.querySelectorAll<HTMLElement>('.note-row')].map((r) => r.dataset.id!);
      const shown = ids.map((id) => data.notes.find((n) => n.id === id)!).filter(Boolean);
      const slots = shown.map((n) => n.order ?? 0).sort((a, b) => a - b);
      let moved = false;
      shown.forEach((n, i) => { if (n.order !== slots[i]) { n.order = slots[i]; moved = true; } });
      if (moved) changed();
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });
}

/** Nhắc nhở mới: gắn hôm nay, giờ tròn kế tiếp (qua nửa đêm thì sang ngày mai 08:00). Bỏ ngày thì thành việc cần làm không nhắc. */
function newReminder() {
  const now = new Date();
  const iso = (d: Date) => isoDate(d.getDate(), d.getMonth() + 1, d.getFullYear());
  const hNext = now.getHours() + 1;
  if (hNext <= 23) openNoteDialog(undefined, iso(now), `${pad(hNext)}:00`);
  else openNoteDialog(undefined, iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)), '08:00');
}

function openNoteDialog(existing?: Note, date?: string, time?: string) {
  const t = Date.now();
  const n: Note = existing ? { ...existing } : { id: uid(), text: '', date, time: date ? time ?? '08:00' : undefined, remind: !!date, done: false, createdAt: t, updatedAt: t };
  const text = h('textarea', { rows: 5, placeholder: 'Nội dung nhắc nhở…', value: n.text, maxlength: 10000 });
  const dateIn = dateInput(n.date ?? '', { allowClear: true, placeholder: 'Không gắn ngày', mondayFirst: data.settings.weekStartsMonday });
  const timeList = timeListEditor(n.date ? noteTimes(n) : ['08:00']);
  const leadList = leadEditor(noteLeads(n));
  const remindIn = h('input', { type: 'checkbox', checked: n.remind });
  const pinIn = h('input', { type: 'checkbox', checked: !!n.pinned });
  let prio: Priority = n.priority ?? 0;
  const prioBtns = ([0, 1, 2] as Priority[]).map((p) => {
    const b = h('button', { type: 'button', class: `seg-btn prio-${p}` + (p === prio ? ' on' : '') }, p ? icon('flag', 14) : null, PRIORITY_LABEL[p]);
    b.addEventListener('click', () => { prio = p; prioBtns.forEach((x, i) => x.classList.toggle('on', i === p)); });
    return b;
  });
  const prioRow = h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Mức độ quan trọng'), h('div', { class: 'seg' }, prioBtns));
  const doneIn = h('input', { type: 'checkbox', checked: n.done });
  const lunarHint = h('small', { class: 'muted' });

  // --- Lặp lại ---
  const r: NoteRepeat = n.repeat ? { ...n.repeat, weekdays: [...(n.repeat.weekdays ?? [])] } : { kind: 'none' };
  const repSel = h('select', null,
    ([['none', 'Không lặp'], ['daily', 'Hằng ngày'], ['weekly', 'Hằng tuần'], ['everyN', 'Sau mỗi … ngày'],
      ['monthly', 'Hằng tháng (dương lịch)'], ['lunarMonthly', 'Hằng tháng (âm lịch)'], ['yearly', 'Hằng năm']] as [NoteRepeatKind, string][])
      .map(([v, label]) => h('option', { value: v, selected: r.kind === v }, label)));
  const intervalIn = h('input', { type: 'number', min: 1, max: 3650, value: r.interval ?? 2 });
  const untilIn = dateInput(r.until ?? '', { allowClear: true, placeholder: 'Lặp mãi', mondayFirst: data.settings.weekStartsMonday, label: 'Đến ngày' });
  const wdBtns = [1, 2, 3, 4, 5, 6, 0].map((w) => {
    const b = h('button', { type: 'button', class: 'wd-btn', 'data-wd': w }, WD_SHORT[w]);
    b.addEventListener('click', () => { b.classList.toggle('on'); sync(); });
    return b;
  });
  const wdRow = h('div', { class: 'wd-row' }, wdBtns);
  const intervalRow = h('label', { class: 'inline' }, 'Lặp lại sau mỗi', intervalIn, 'ngày');
  const untilRow = h('label', { class: 'inline' }, 'Đến ngày', untilIn, h('small', { class: 'muted' }, '(trống = lặp mãi)'));
  const repPreview = h('div', { class: 'preview' });
  const repBox = h('fieldset', null, h('legend', null, 'Lặp lại'), repSel, wdRow, intervalRow, untilRow, repPreview);
  const initWeekdays = () => {
    let wds = r.weekdays && r.weekdays.length ? r.weekdays : [];
    if (!wds.length && dateIn.value) wds = [weekday(parseIso(dateIn.value))];
    wdBtns.forEach((b) => b.classList.toggle('on', wds.includes(+b.dataset.wd!)));
  };
  initWeekdays();

  const readRepeat = (): NoteRepeat | undefined => {
    const kind = repSel.value as NoteRepeatKind;
    if (kind === 'none') return undefined;
    const out: NoteRepeat = { kind };
    if (kind === 'weekly') out.weekdays = wdBtns.filter((b) => b.classList.contains('on')).map((b) => +b.dataset.wd!);
    if (kind === 'everyN') out.interval = Math.min(3650, Math.max(1, Math.floor(+intervalIn.value || 1)));
    if (untilIn.value) out.until = untilIn.value;
    return out;
  };

  /** Với việc lặp, ngày bắt đầu phải là một ngày đúng lịch lặp (ví dụ đúng thứ đã chọn). */
  const firstOccurrence = (date: string, rep: NoteRepeat | undefined): string | null => {
    if (!rep) return date;
    const probe: Note = { ...n, date, repeat: rep };
    const p = parseIso(date);
    if (noteOccursOn(probe, dayInfo(p.day, p.month, p.year))) return date;
    return nextNoteDate(probe);
  };

  const sync = () => {
    const kind = repSel.value as NoteRepeatKind;
    if (kind !== 'none' && !dateIn.value) {
      const t = todayInfo();
      dateIn.value = isoDate(t.day, t.month, t.year);
      remindIn.checked = true;
    }
    const has = !!dateIn.value;
    timeList.setDisabled(!has);
    remindIn.disabled = !has;
    if (!has) remindIn.checked = false;
    leadList.setDisabled(!has || !remindIn.checked);
    if (has) {
      const p = parseIso(dateIn.value);
      const l = solarToLunar(p.day, p.month, p.year);
      lunarHint.textContent = `Âm lịch: ${l.day}/${l.month}${l.leap ? ' nhuận' : ''} năm ${yearCanChi(l.year)}`;
    } else lunarHint.textContent = 'Để trống ngày nếu là việc cần làm không hẹn ngày.';
    wdRow.style.display = kind === 'weekly' ? '' : 'none';
    intervalRow.style.display = kind === 'everyN' ? '' : 'none';
    untilRow.style.display = kind === 'none' ? 'none' : '';
    repPreview.style.display = kind === 'none' ? 'none' : '';
    if (kind !== 'none' && has) {
      const rep = readRepeat()!;
      if (kind === 'weekly' && !rep.weekdays!.length) { repPreview.textContent = 'Chọn ít nhất một thứ trong tuần.'; return; }
      const first = firstOccurrence(dateIn.value, rep);
      if (!first) { repPreview.textContent = 'Không có lần nào trước ngày kết thúc.'; return; }
      const list = [first];
      let probe: Note = { ...n, date: first, repeat: rep };
      while (list.length < 4) {
        const nx = nextNoteDate(probe);
        if (!nx) break;
        list.push(nx);
        probe = { ...probe, date: nx };
      }
      repPreview.textContent = 'Các lần tới: ' + list.map((x) => { const p = parseIso(x); return `${WD_SHORT[weekday(p)]} ${p.day}/${p.month}`; }).join(' · ') + (list.length === 4 ? ' …' : '');
    }
  };
  dateIn.addEventListener('input', () => {
    if (dateIn.value && !existing?.date) remindIn.checked = true;
    if (repSel.value === 'weekly' && !wdBtns.some((b) => b.classList.contains('on'))) initWeekdays();
    sync();
  });
  repSel.addEventListener('change', () => { if (repSel.value === 'weekly') initWeekdays(); sync(); });
  [intervalIn, untilIn].forEach((x) => x.addEventListener('input', sync));
  remindIn.addEventListener('change', sync);

  const dlg = modal(existing ? 'Sửa nhắc nhở' : 'Nhắc nhở mới',
    h('div', { class: 'form' },
      text,
      prioRow,
      h('label', null, 'Ngày', dateIn),
      lunarHint,
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Giờ (có thể đặt nhiều giờ nhắc trong ngày)'), timeList.el),
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Nhắc trước (chọn được nhiều mốc)'), leadList.el),
      repBox,
      h('div', { class: 'checks' },
        h('label', { class: 'check' }, remindIn, 'Nhắc tôi'),
        h('label', { class: 'check' }, pinIn, 'Ghim lên đầu'),
        existing ? h('label', { class: 'check' }, doneIn, 'Đã xong') : null),
    ),
    [
      existing ? h('button', { class: 'btn ghost danger', onclick: () => {
        dlg.close();
        confirmDialog('Xóa nhắc nhở này?', () => { data.notes = data.notes.filter((x) => x.id !== n.id); changed(); });
      } }, 'Xóa') : null,
      h('span', { class: 'spacer' }),
      h('button', { class: 'btn ghost', onclick: () => dlg.close() }, 'Hủy'),
      h('button', { class: 'btn', onclick: async () => {
        const rep = dateIn.value ? readRepeat() : undefined;
        if (rep?.kind === 'weekly' && !rep.weekdays!.length) { toast('Chọn ít nhất một thứ trong tuần'); return; }
        const date = dateIn.value ? firstOccurrence(dateIn.value, rep) : null;
        if (dateIn.value && !date) { toast('Ngày kết thúc phải sau ngày bắt đầu'); return; }
        if (rep && date) {
          // Giữ ngày gốc nếu chỉ sửa nội dung; đổi ngày hoặc kiểu lặp thì bắt đầu chuỗi mới.
          const same = existing?.repeat && existing.repeat.kind === rep.kind && existing.date === date;
          rep.start = same ? existing!.repeat!.start ?? date : date;
        }
        const v: Note = {
          ...n,
          text: text.value.trim(),
          date: date || undefined,
          repeat: rep,
          time: dateIn.value ? timeList.read()[0] : undefined,
          times: dateIn.value ? timeList.read() : undefined,
          leads: dateIn.value && leadList.read().join() !== '0' ? leadList.read() : undefined,
          remind: !!dateIn.value && remindIn.checked,
          pinned: pinIn.checked,
          done: doneIn.checked,
          priority: prio,
          updatedAt: Date.now(),
        };
        if (!v.text) { toast('Nhắc nhở đang trống'); return; }
        if (typeof v.order !== 'number') { ensureNoteOrder(); v.order = topOrder(); }
        if (v.remind) await ensureNotifyPermission().catch(() => false);
        const i = data.notes.findIndex((x) => x.id === v.id);
        if (i >= 0) data.notes[i] = v; else data.notes.push(v);
        dlg.close();
        changed();
      } }, 'Lưu'),
    ]);
  sync();
  text.focus();
}

/** Tên ngày lễ kèm nhãn; chữ cuối và nhãn dính liền nhau để nhãn không bị rớt xuống dòng riêng. */
function holidayName(name: string, tag: 'off' | 'big' | null) {
  if (!tag) return h('span', { class: 'hol-name' }, name);
  const cut = name.lastIndexOf(' ');
  const head = cut > 0 ? name.slice(0, cut + 1) : '';
  const last = cut > 0 ? name.slice(cut + 1) : name;
  return h('span', { class: 'hol-name' }, head,
    h('span', { class: 'nowrap' }, last, h('span', { class: `hol-tag ${tag}` }, tag === 'off' ? 'Nghỉ' : 'Lớn')));
}

// ================= Ô nhập nhiều giờ nhắc =================

const MAX_TIMES = 8;

/** Danh sách giờ nhắc: mỗi giờ một ô, nút ✕ để bỏ, nút "+ Thêm giờ" để thêm (tối đa 8 giờ/ngày). */
function timeListEditor(initial: string[], onChange?: (times: string[]) => void) {
  let times = [...initial];
  let disabled = false;
  const el = h('div', { class: 'time-list' });
  const emit = () => onChange?.(cleanTimes(times));
  const nextTime = () => {
    // Giờ gợi ý: sau giờ cuối 4 tiếng, không quá 21:00
    const last = cleanTimes(times).slice(-1)[0];
    const [hh, mm] = last.split(':').map(Number);
    const n = Math.min(21, hh + 4);
    const cand = `${pad(n)}:${pad(n === hh ? Math.min(59, mm + 30) : mm)}`;
    return times.includes(cand) ? '12:00' : cand;
  };
  const draw = () => {
    el.classList.toggle('disabled', disabled);
    el.replaceChildren(
      ...times.map((t, i) => {
        const input = timeInput(t, (v) => { times[i] = v; emit(); }, { disabled, label: `Giờ nhắc ${i + 1}` });
        return h('span', { class: 'time-chip' }, input,
          times.length > 1
            ? h('button', { type: 'button', class: 'time-del', title: 'Bỏ giờ này', disabled, onclick: () => { times.splice(i, 1); draw(); emit(); } }, icon('x', 14))
            : null);
      }),
      ...(times.length < MAX_TIMES
        ? [h('button', { type: 'button', class: 'btn small ghost time-add', disabled, onclick: () => { times.push(nextTime()); draw(); emit(); } }, icon('plus', 14), 'Thêm giờ')]
        : []),
    );
  };
  draw();
  return {
    el,
    read: () => cleanTimes(times),
    setDisabled: (v: boolean) => { if (v !== disabled) { disabled = v; draw(); } },
  };
}

const LEAD_PRESETS = [0, 5, 15, 30, 60, 1440];

/** Chọn các mốc nhắc trước (phút): nút chọn nhanh + tự nhập số phút/giờ/ngày. */
function leadEditor(initial: number[]) {
  const sel = new Set(initial);
  let disabled = false;
  const el = h('div', { class: 'lead-list' });
  const numIn = h('input', { type: 'number', min: 1, max: 999, value: 2, class: 'lead-num', 'aria-label': 'Số' });
  const unitSel = h('select', { class: 'lead-unit', 'aria-label': 'Đơn vị' },
    h('option', { value: '1' }, 'phút'), h('option', { value: '60', selected: true }, 'giờ'), h('option', { value: '1440' }, 'ngày'));
  const custom = h('div', { class: 'lead-custom' });
  const draw = () => {
    el.classList.toggle('disabled', disabled);
    const all = [...new Set([...LEAD_PRESETS, ...sel])].sort((a, b) => a - b);
    el.replaceChildren(...all.map((m) => {
      const b = h('button', { type: 'button', class: 'lead-btn' + (sel.has(m) ? ' on' : ''), disabled }, m ? leadLabel(m) : 'Đúng giờ');
      b.addEventListener('click', () => {
        if (sel.has(m)) { if (sel.size > 1) sel.delete(m); } else sel.add(m);
        draw();
      });
      return b;
    }));
    numIn.disabled = disabled; unitSel.disabled = disabled; addBtn.disabled = disabled;
  };
  const addBtn = h('button', { type: 'button', class: 'btn small ghost', onclick: () => {
    const v = Math.floor(+numIn.value || 0) * +unitSel.value;
    if (v < 1 || v > MAX_LEAD) { toast('Nhắc trước từ 1 phút đến 30 ngày'); return; }
    sel.add(v);
    draw();
  } }, icon('plus', 14), 'Thêm');
  custom.append('Tùy chỉnh: trước', numIn, unitSel, addBtn);
  draw();
  return {
    el: h('div', null, el, custom),
    read: () => noteLeads({ leads: [...sel] }),
    setDisabled: (v: boolean) => { if (v !== disabled) { disabled = v; draw(); } },
  };
}

// ================= Cài đặt =================

function renderSettingsView() {
  const s = data.settings;
  const set = <K extends keyof typeof s>(k: K, v: (typeof s)[K]) => { s[k] = v; changed(); };
  const checkbox = (k: 'holidayRemind' | 'holidayMajorOnly' | 'remindRam' | 'ramRemindDayBefore' | 'weekStartsMonday', label: string) =>
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s[k], onchange: (ev: Event) => set(k, (ev.target as HTMLInputElement).checked) }), label);
  const times = (kind: 'holiday' | 'ram') => timeListEditor(kind === 'holiday' ? holidayTimes(s) : ramTimes(s), (list) => {
    if (kind === 'holiday') { s.holidayRemindTimes = list; s.holidayRemindTime = list[0]; } else { s.ramRemindTimes = list; s.ramRemindTime = list[0]; }
    persist();
    scheduler.refresh();
  }).el;

  const autoStart = h('input', { type: 'checkbox', checked: s.autoStart });
  autoStart.addEventListener('change', async () => {
    s.autoStart = autoStart.checked;
    await desktop?.setAutoStart(autoStart.checked);
    changed();
  });

  const holidayDays = [0, 1, 3, 7];
  return h('div', { class: 'page settings' },
    h('h2', null, 'Cài đặt'),
    renderSyncCard(),
    h('section', { class: 'card' },
      h('h3', null, 'Nhắc ngày lễ'),
      checkbox('holidayRemind', 'Nhắc các ngày lễ Việt Nam'),
      checkbox('holidayMajorOnly', 'Chỉ nhắc ngày lễ lớn (Tết, 30/4, 2/9, Trung thu, 8/3, 20/10…)'),
      h('div', { class: 'checks' }, holidayDays.map((k) =>
        h('label', { class: 'check' }, h('input', {
          type: 'checkbox', checked: s.holidayRemindDays.includes(k),
          onchange: (ev: Event) => {
            const on = (ev.target as HTMLInputElement).checked;
            set('holidayRemindDays', on ? [...s.holidayRemindDays, k].sort((a, b) => a - b) : s.holidayRemindDays.filter((x) => x !== k));
          },
        }), k === 0 ? 'Đúng ngày' : `Trước ${k} ngày`))),
      h('div', { class: 'inline' }, h('span', { class: 'time-label' }, 'Giờ nhắc'), times('holiday')),
    ),
    h('section', { class: 'card' },
      h('h3', null, 'Mùng 1 và ngày rằm'),
      checkbox('remindRam', 'Nhắc mùng 1 và rằm (15 âm) hằng tháng'),
      checkbox('ramRemindDayBefore', 'Nhắc cả hôm trước để chuẩn bị'),
      h('div', { class: 'inline' }, h('span', { class: 'time-label' }, 'Giờ nhắc'), times('ram')),
    ),
    h('section', { class: 'card' },
      h('h3', null, 'Hiển thị'),
      checkbox('weekStartsMonday', 'Tuần bắt đầu từ thứ Hai'),
      h('label', { class: 'inline' }, 'Giao diện',
        h('select', { onchange: (ev: Event) => { set('theme', (ev.target as HTMLSelectElement).value as typeof s.theme); applyTheme(); } },
          h('option', { value: 'auto', selected: s.theme === 'auto' }, 'Theo hệ thống'),
          h('option', { value: 'light', selected: s.theme === 'light' }, 'Sáng'),
          h('option', { value: 'dark', selected: s.theme === 'dark' }, 'Tối'))),
      desktop ? h('label', { class: 'check' }, autoStart, 'Chạy cùng Windows (ẩn dưới khay hệ thống để nhắc)') : null,
    ),
    colorCard({ settings: s, mode: themeMode, widgetKind: widgetKind(), onChange: (t) => { if (t === 'app') applyTheme(); lookChanged(); },
      previewMode: (m) => { themePreview = m; applyTheme(); refreshWidgetPreviews(); } }),
    renderWidgetCard(),
    widgetKind() ? layoutCard({ data: () => data, mode: () => themePreview ?? themeMode(), kind: widgetKind()!, onChange: lookChanged }) : null,
    h('section', { class: 'card' },
      h('h3', null, 'Danh sách ngày lễ'),
      h('p', { class: 'muted' }, 'Bỏ chọn để tắt nhắc riêng ngày lễ đó. ',
        h('span', { class: 'hol-tag off' }, 'Nghỉ'), ' ngày nghỉ lễ theo luật lao động. ',
        h('span', { class: 'hol-tag big' }, 'Lớn'), ' ngày lễ lớn, vẫn được nhắc khi bật "Chỉ nhắc ngày lễ lớn".'),
      h('div', { class: 'holiday-list' }, HOLIDAYS.map((x) =>
        h('label', { class: 'check hol' },
          h('input', {
            type: 'checkbox', checked: !s.holidayMuted.includes(x.id),
            onchange: (ev: Event) => {
              const on = (ev.target as HTMLInputElement).checked;
              set('holidayMuted', on ? s.holidayMuted.filter((id) => id !== x.id) : [...s.holidayMuted, x.id]);
            },
          }),
          holidayName(x.name, x.dayOff ? 'off' : x.major ? 'big' : null),
          h('small', null, x.calendar === 'special' ? '30 Tết' : `${x.day}/${x.month}${x.calendar === 'lunar' ? ' âm' : ''}`),
        ))),
    ),
    h('section', { class: 'card' },
      h('h3', null, 'Sao lưu dữ liệu'),
      h('p', { class: 'muted' }, 'Dữ liệu lưu riêng trên thiết bị này. Dùng sao lưu để chuyển sang máy khác.'),
      h('div', { class: 'day-actions btn-pair narrow' },
        h('button', { class: 'btn soft', title: 'Lưu toàn bộ dữ liệu ra một tệp', onclick: exportData }, icon('download', 17), h('span', null, 'Sao lưu')),
        h('button', { class: 'btn soft', title: 'Nạp lại dữ liệu từ tệp sao lưu', onclick: importData }, icon('upload', 17), h('span', null, 'Khôi phục')),
      ),
    ),
    h('section', { class: 'card' },
      h('h3', null, 'Khôi phục mặc định'),
      h('p', { class: 'muted' }, 'Đưa nhắc nhở, giao diện, màu sắc và widget về như lúc mới cài. Sự kiện và ghi chú vẫn giữ nguyên.'),
      h('div', { class: 'day-actions' },
        h('button', { class: 'btn outline', onclick: () => confirmDialog('Khôi phục tất cả cài đặt về mặc định? Các tùy chỉnh nhắc nhở, màu sắc và widget sẽ mất.', resetAllSettings) },
          'Khôi phục mặc định'))),
    h('section', { class: 'card' },
      h('h3', null, 'Trợ giúp'),
      h('button', { class: 'link-row', onclick: () => go('help') }, icon('help', 18), h('span', null, 'Hướng dẫn sử dụng'), icon('right', 16)),
      h('button', { class: 'link-row', onclick: () => go('about') }, icon('info', 18), h('span', null, 'Giới thiệu & bản quyền'), icon('right', 16)),    ),
    h('p', { class: 'muted center' }, `${APP_NAME} ${appVersion} by ${APP_AUTHOR}`, h('br'), APP_COPYRIGHT),
  );
}

function backupJson(): string {
  return JSON.stringify({ ...data, fired: [], sync: undefined }, null, 1);
}

// ================= Widget =================

function androidPinRow(): HTMLElement {
  const note = h('p', { class: 'muted' });
  const pin = async (kind: 'clock' | 'list') => {
    if (await pinAndroidWidget(kind)) note.textContent = 'Đã gửi yêu cầu: bấm Thêm trên hộp thoại của màn hình chính.';
    else { note.textContent = 'Màn hình chính không cho thêm tự động. Mở quyền của app hoặc thêm tay như hướng dẫn dưới.'; }
  };
  const row = h('div', { class: 'day-actions' },
    h('button', { class: 'btn', onclick: () => pin('list') }, 'Thêm widget Lịch'),
    h('button', { class: 'btn', onclick: () => pin('clock') }, 'Thêm widget Đồng hồ'),
    h('button', { class: 'btn outline', onclick: openAndroidAppPermissions }, 'Quyền của app'));
  canPinAndroidWidget().then((ok) => { if (!ok) note.textContent = 'Màn hình chính này không hỗ trợ thêm tự động, hãy thêm tay như hướng dẫn dưới.'; });
  return h('div', null, row, note);
}

/** Thời tiết trên widget Android: trạng thái + nút cho phép dùng vị trí (không có quyền thì đoán theo mạng, kém chính xác). */
function androidWeatherRow(): HTMLElement {
  const note = h('p', { class: 'muted' });
  const btn = h('button', { class: 'btn outline' }, 'Cho phép dùng vị trí') as HTMLButtonElement;
  const locBtn = h('button', { class: 'btn outline' }, 'Bật Vị trí của máy') as HTMLButtonElement;
  const box = h('div', null, h('h4', null, 'Thời tiết trên widget'), note, h('div', { class: 'day-actions' }, btn, locBtn));
  const show = (s: WeatherStatus | null) => {
    if (!s) { box.hidden = true; return; }
    const now = s.temp != null ? `Đang hiện: ${Math.round(s.temp)}° ${s.label ?? ''}${s.place ? ' · ' + s.place : ''}. ` : '';
    const byIp = s.src === 'ip';
    note.textContent = now + (!s.granted
      ? 'Chưa có quyền vị trí: thời tiết lấy theo vị trí đoán từ mạng (chỉ đúng tới tỉnh/thành). Bấm nút để dùng vị trí của máy.'
      : s.locOn === false
        ? 'Vị trí (GPS) của máy đang tắt nên chỉ đoán được theo mạng (tỉnh/thành). Bấm "Bật Vị trí của máy" rồi quay lại app.'
        : !s.precise
          ? 'Đang dùng vị trí gần đúng (lệch tới vài km, có thể sai phường / xã). Bấm nút rồi chọn "Chính xác" để lấy đúng nơi bạn đang ở.'
          : byIp
            ? (s.locErr === 'nofix'
              ? 'Đã hỏi vị trí nhưng máy không trả về (thường do chưa bật Wi-Fi / "Độ chính xác vị trí của Google" hoặc đang trong nhà), nên tạm đoán theo mạng (tỉnh/thành). Đang thử lại.'
              : 'Đang lấy vị trí của máy… (tạm đoán theo mạng, chỉ đúng tới tỉnh/thành).')
            : 'Đang dùng vị trí chính xác của máy (tới phường / xã), tự cập nhật 30 phút một lần.');
    btn.textContent = s.granted ? 'Dùng vị trí chính xác' : 'Cho phép dùng vị trí';
    btn.hidden = !!s.precise;
    locBtn.hidden = !s.granted || s.locOn !== false;
  };
  let tries = 0;
  const poll = () => androidWeatherStatus().then((s) => {
    show(s);
    // Đang chờ máy định vị: xem lại vài lần cho tới khi có vị trí của máy.
    if (s && s.granted && s.locOn !== false && s.src !== 'device' && tries++ < 6) setTimeout(poll, 5000);
  });
  btn.onclick = async () => {
    show(await requestAndroidLocation());
    tries = 0;
    setTimeout(poll, 5000);
  };
  locBtn.onclick = () => openAndroidLocationSettings();
  // Vào thẻ này: nếu còn đoán theo mạng mà máy đã có quyền + bật Vị trí thì lấy lại ngay.
  androidWeatherStatus().then((s) => {
    if (s && s.granted && s.locOn !== false && s.src !== 'device') refreshAndroidWeather();
    poll();
  });
  return box;
}

function renderWidgetCard(): HTMLElement | null {
  const intro = 'Widget hiện ngày dương, ngày âm, ngày lễ, ngày nhớ và nhắc nhở sắp tới.';
  if (platformName === 'android') {
    return h('section', { class: 'card' }, h('h3', null, 'Widget màn hình chính'),
      h('p', { class: 'muted' }, intro),
      androidPinRow(),
      h('p', null, 'Hoặc thêm tay: giữ ngón tay trên chỗ trống của màn hình chính → ', h('b', null, 'Tiện ích (Widget)'),
        ' → gõ ', h('b', null, 'Lịch'), ' vào ô tìm kiếm (hoặc cuộn xuống cuối danh sách) → kéo ra màn hình.'),
      h('p', { class: 'muted' }, 'Máy Xiaomi (HyperOS/MIUI): nếu bấm nút mà không thấy hỏi, mở ', h('b', null, 'Quyền của app'),
        ' và bật ', h('b', null, 'Lối tắt màn hình chính'), ', rồi bấm lại. Vẫn không thấy trong danh sách tiện ích thì vào Cài đặt → Ứng dụng → Màn hình chính hệ thống → Xóa bộ nhớ đệm.'),
      h('p', { class: 'muted' }, 'Đổi khung widget: giữ ngón tay trên widget rồi kéo các nút ở viền. Cỡ chữ và số dòng chỉnh bên dưới; màu chỉnh ở thẻ Màu sắc → Widget.'),
      androidWeatherRow(),
      widgetSyncRow('mobile'),
      widgetSizeEditor('mobile'));
  }
  if (!desktop?.widgetGet) return null;
  const card = h('section', { class: 'card', id: 'widget-card' }, h('h3', null, 'Widget màn hình nền'),
    h('p', { class: 'muted' }, intro), widgetSyncRow('desktop'));
  const body = h('div', { class: 'widget-opts' });
  card.append(body);
  desktop.widgetGet().then((p) => drawWidgetOpts(body, p));
  return card;
}

/** Bật / tắt đồng bộ thuộc tính widget (màu, bố trí, cỡ chữ...) của máy này qua tài khoản. */
function widgetSyncRow(kind: 'desktop' | 'mobile'): HTMLElement {
  const c = h('input', {
    type: 'checkbox', checked: !!data.settings.widgetSync,
    onchange: () => { setWidgetSync(data.settings, kind, c.checked); lookChanged(); render(); },
  });
  const other = kind === 'desktop' ? 'các máy Windows khác' : 'các điện thoại khác';
  return h('div', { class: 'widget-sync' },
    h('label', { class: 'check' }, c, 'Đồng bộ thuộc tính widget qua tài khoản'),
    h('p', { class: 'muted small-note' }, data.settings.widgetSync
      ? `Màu, bố trí, cỡ chữ và số dòng của widget dùng chung với ${other} cùng tài khoản. Widget Windows và điện thoại vẫn chỉnh riêng.`
      : 'Màu, bố trí, cỡ chữ và số dòng của widget chỉ lưu trên máy này, không đồng bộ. Widget Windows và điện thoại chỉnh riêng.'));
}

/** Đưa mọi tùy chỉnh (nhắc nhở, giao diện, màu, widget) về mặc định. Sự kiện và ghi chú giữ nguyên. */
function resetAllSettings() {
  const s = data.settings;
  const keep = { autoStart: s.autoStart, guideSeen: s.guideSeen, widgetSync: s.widgetSync };
  const kind = widgetKind();
  // Khóa đồng bộ phải có giá trị (không để undefined) thì máy khác mới nhận được lần đặt lại.
  Object.assign(s, { ...DEFAULT_SETTINGS, holidayRemindDays: [...DEFAULT_SETTINGS.holidayRemindDays], holidayMuted: [],
    holidayRemindTimes: [], ramRemindTimes: [], colors: {}, noteSort: undefined, ...keep });
  if (s.widgetSync) {
    if (kind) setWidgetLook(s, kind, kind === 'desktop' ? { colors: {}, size: {}, layout: {}, menu: {} } : { colors: {}, size: {}, layout: {}, clock: {} });
  } else s.widgetOwn = {};
  themePreview = null;
  applyTheme();
  lookChanged();
  scheduler.refresh();
  desktop?.widgetSet?.({ fit: true });
  render();
  toast('Đã khôi phục cài đặt mặc định');
}

function drawWidgetOpts(body: HTMLElement, p: WidgetPrefs) {
  const set = async (c: Parameters<NonNullable<typeof desktop>['widgetSet'] & {}>[0]) => drawWidgetOpts(body, await desktop!.widgetSet!(c));
  const on = h('input', { type: 'checkbox', checked: p.enabled, onchange: () => set({ enabled: on.checked }) });
  const mode = (m: 'desktop' | 'float', label: string, note: string) =>
    h('label', { class: 'check radio' },
      h('input', { type: 'radio', name: 'wmode', checked: p.mode === m, disabled: !p.enabled || (m === 'desktop' && !p.embedSupported), onchange: () => set({ mode: m }) }),
      h('span', null, label, h('small', { class: 'muted block' }, note)));
  const top = h('input', { type: 'checkbox', checked: p.onTop, disabled: !p.enabled || p.mode !== 'float', onchange: () => set({ onTop: top.checked }) });
  const isFit = !p.w && !p.h;
  const fit = h('input', { type: 'checkbox', checked: isFit, disabled: !p.enabled, onchange: () => set({ fit: fit.checked }) });
  body.replaceChildren(
    h('label', { class: 'check' }, on, 'Hiện widget'),
    mode('desktop', 'Gắn vào màn hình nền', 'Nằm dưới các icon, không bị ẩn khi bấm Show desktop (Win+D). Muốn dời chỗ thì bấm "Đổi vị trí".'),
    mode('float', 'Cửa sổ nổi', 'Kéo phần đầu để dời chỗ, bấm vào để mở app; bị ẩn khi bấm Show desktop.'),
    h('label', { class: 'check sub' }, top, 'Luôn nằm trên các cửa sổ khác'),
    h('label', { class: 'check' }, fit, 'Khung tự vừa nội dung',
      !isFit ? h('small', { class: 'muted' }, ` (đang cố định: ${p.w ? `rộng ${p.w}` : 'rộng tự động'}, ${p.h ? `cao ${p.h}` : 'cao tự động'})`) : null),
    h('p', { class: 'muted small-note' }, isFit
      ? 'Bật: widget tự co giãn theo nội dung. Tắt: giữ khung hiện tại, danh sách dài hơn khung thì cuộn.'
      : p.mode === 'float'
        ? 'Kéo cạnh hoặc góc widget để đổi rộng / cao; danh sách dài hơn khung thì cuộn.'
        : 'Bấm "Đổi vị trí", rồi kéo cạnh hoặc góc widget để đổi rộng / cao; danh sách dài hơn khung thì cuộn.'),
    widgetSizeEditor('desktop', !!p.h),
    h('p', { class: 'muted small-note' }, 'Màu nền, độ trong suốt và màu chữ của widget chỉnh ở thẻ Màu sắc → Widget.'),
    widgetMenuEditor(),
    h('div', { class: 'day-actions' },
      h('button', { class: 'btn outline' + (p.moving ? ' on' : ''), disabled: !p.enabled, onclick: () => set({ moving: !p.moving }) },
        p.moving ? 'Xong, gắn lại' : 'Đổi vị trí'),
      p.moving ? h('span', { class: 'muted' }, 'Kéo phần đầu widget tới chỗ mới rồi bấm "Xong".') : null),
  );
}

/** Chọn các mục hiện trong menu chuột phải của widget (mục "ẩn" mặc định tắt). */
function widgetMenuEditor() {
  const box = h('details', { class: 'w-menu-opts' },
    h('summary', null, 'Menu chuột phải trên widget'),
    h('p', { class: 'muted small-note' }, 'Bấm chuột phải vào widget để hoàn thành, dời, sửa nhắc nhở hoặc thêm mới. Chọn các mục muốn hiện; giữ Shift khi bấm chuột phải để hiện tất cả.'),
    ...WIDGET_MENU.map((m) => {
      const c = h('input', { type: 'checkbox', checked: menuShown(widgetLook(data.settings, 'desktop').menu, m.id), onchange: () => {
        setWidgetLook(data.settings, 'desktop', { menu: { ...widgetLook(data.settings, 'desktop').menu, [m.id]: c.checked } });
        lookChanged();
      } });
      return h('label', { class: 'check' }, c, m.label);
    }));
  return box;
}

/** Nền tảng có widget: Windows (desktop), Android (mobile); bản web chỉ hiện khi chạy dev để thử. */
function widgetKind(): 'desktop' | 'mobile' | null {
  if (platformName === 'android') return 'mobile';
  if (desktop?.widgetGet) return 'desktop';
  return import.meta.env.DEV && !isNative ? 'desktop' : null;
}

/** Thanh kéo kích thước (phóng to) và số dòng việc sắp tới của widget. */
function widgetSizeEditor(kind: 'desktop' | 'mobile', fixedHeight = false) {
  const lim = SIZE_LIMITS[kind];
  const cur = widgetSize(widgetLook(data.settings, kind).size, kind);
  const slider = (label: string, min: number, max: number, step: number, value: number, fmt: (v: number) => string, set: (v: number) => void, disabled = false) => {
    const out = h('b', null, fmt(value));
    const input = h('input', { type: 'range', min, max, step, value, disabled });
    input.addEventListener('input', () => { out.textContent = fmt(+input.value); set(+input.value); });
    return h('label', { class: 'w-size' }, h('span', null, label), input, out);
  };
  const save = (c: Partial<{ scale: number; rows: number }>) => {
    setWidgetLook(data.settings, kind, { size: { ...widgetSize(widgetLook(data.settings, kind).size, kind), ...c } });
    lookChanged();
  };
  return h('div', null,
    slider('Cỡ chữ', lim.scale[0] * 100, lim.scale[1] * 100, 5, Math.round(cur.scale * 100), (v) => `${v}%`, (v) => save({ scale: v / 100 })),
    slider('Số dòng sắp tới', lim.rows[0], lim.rows[1], 1, cur.rows, (v) => String(v), (v) => save({ rows: v })),
    fixedHeight ? h('p', { class: 'muted small-note' }, 'Đang dùng chiều cao đã kéo: số dòng nhiều hơn chỗ hiện thì lăn chuột trên danh sách để cuộn (có mũi tên báo còn nội dung).') : null,
  );
}

// ================= Tài khoản & đồng bộ =================

function syncStatusText(s: SyncStatus): string {
  const t = s.lastSync ? new Date(s.lastSync) : null;
  const at = t ? `${pad(t.getHours())}:${pad(t.getMinutes())} ${t.getDate()}/${t.getMonth() + 1}` : '';
  switch (s.phase) {
    case 'connecting': return 'Đang kết nối…';
    case 'syncing': return 'Đang đồng bộ…';
    case 'ok': return at ? `Đã đồng bộ lúc ${at}` : 'Đã đồng bộ';
    case 'offline': return s.message ?? 'Đang chờ có mạng.';
    case 'error': return `Lỗi: ${s.message ?? 'không rõ'}`;
    default: return '';
  }
}

function renderSyncCard(): HTMLElement {
  const card = h('section', { class: 'card sync-card', id: 'sync-card' }, h('h3', null, 'Tài khoản & đồng bộ'));
  if (!cloud || !cloud.available) {
    card.append(h('p', { class: 'muted' }, 'Chức năng đồng bộ chưa được bật trong bản này.'));
    return card;
  }
  const s = cloud.status;
  if (s.phase === 'signed-out' || (s.phase === 'error' && !s.email)) {
    const email = h('input', { type: 'email', placeholder: 'Email', autocomplete: 'username', value: syncForm.email });
    const { wrap: passWrap, input: pass } = passField('Mật khẩu (ít nhất 6 ký tự)', 'current-password');
    const msg = h('p', { class: 'sync-msg' + (syncForm.error ? ' err' : '') }, syncForm.error || syncForm.info || '');
    email.addEventListener('input', () => { syncForm.email = email.value; });
    const run = async (kind: 'in' | 'up', btn: HTMLButtonElement) => {
      syncForm.error = ''; syncForm.info = '';
      if (!email.value.trim()) { msg.textContent = 'Hãy nhập email.'; msg.className = 'sync-msg err'; email.focus(); return; }
      if (!pass.value) { msg.textContent = 'Hãy nhập mật khẩu.'; msg.className = 'sync-msg err'; pass.focus(); return; }
      const label = btn.innerHTML;
      card.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      btn.textContent = 'Đang xử lý…';
      try {
        if (kind === 'in') await cloud!.signIn(email.value, pass.value);
        else { await cloud!.signUp(email.value, pass.value); toast('Đã tạo tài khoản, hãy mở email để xác thực'); return; }
        toast(cloud!.status.phase === 'unverified' ? 'Email chưa được xác thực' : 'Đã đăng nhập, đang đồng bộ…');
      } catch (err) {
        syncForm.error = viError(err);
        refreshSyncCard();
        return;
      } finally {
        btn.innerHTML = label;
      }
    };
    pass.addEventListener('keydown', (e) => { if (e.key === 'Enter') run('in', loginBtn); });
    email.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); pass.focus(); } });
    // Người dùng bắt đầu gõ: nạp sẵn Firebase trong lúc gõ để bấm Đăng nhập không phải chờ.
    const warm = () => { cloud!.load().catch(() => {}); };
    email.addEventListener('focus', warm, { once: true });
    pass.addEventListener('focus', warm, { once: true });
    const loginBtn = h('button', { class: 'btn', onclick: () => run('in', loginBtn) }, icon('login', 17), h('span', null, 'Đăng nhập'));
    const signupBtn = h('button', { class: 'btn outline', onclick: () => run('up', signupBtn) }, icon('userPlus', 17), h('span', null, 'Tạo tài khoản'));
    const forgotBtn = h('button', { class: 'link-btn', onclick: () => openForgotDialog(email.value) }, icon('key', 15), h('span', null, 'Quên mật khẩu?'));
    card.append(
      h('p', { class: 'muted' }, 'Đăng nhập để đồng bộ ngày quan trọng, nhắc nhở và cài đặt nhắc giữa máy tính và điện thoại. Không đăng nhập thì dữ liệu chỉ lưu trên máy này.'),
      h('div', { class: 'sync-form' }, email, passWrap),
      msg,
      h('div', { class: 'day-actions sync-actions btn-pair' }, loginBtn, signupBtn),
      h('div', { class: 'sync-links' }, forgotBtn),
    );
    return card;
  }
  const signOutBtn = () => h('button', { class: 'btn ghost signout', onclick: () => confirmDialog('Đăng xuất? Dữ liệu vẫn giữ trên máy này, chỉ ngừng đồng bộ.', async () => {
    try { await cloud!.signOut(); toast('Đã đăng xuất'); } catch (err) { toast(viError(err)); }
  }) }, icon('logout', 17), h('span', null, 'Đăng xuất'));
  if (s.phase === 'unverified') {
    const msg = h('p', { class: 'sync-msg' + (syncForm.error ? ' err' : '') }, syncForm.error || syncForm.info || '');
    const act = async (btn: HTMLButtonElement, fn: () => Promise<void>) => {
      syncForm.error = ''; syncForm.info = '';
      await busyRun(btn, () => fn().catch((err) => { syncForm.error = viError(err); }));
      refreshSyncCard();
    };
    const checkBtn = h('button', { class: 'btn', onclick: () => act(checkBtn, async () => {
      if (await cloud!.checkVerified()) toast('Đã xác thực email, đang đồng bộ…');
      else syncForm.error = 'Email chưa được xác thực. Hãy bấm vào liên kết trong email rồi thử lại.';
    }) }, icon('check', 17), h('span', null, 'Tôi đã xác thực'));
    const resendBtn = h('button', { class: 'btn outline', onclick: () => act(resendBtn, async () => {
      await cloud!.resendVerification();
      syncForm.info = `Đã gửi lại email xác thực tới ${s.email ?? 'email của bạn'}.`;
    }) }, icon('mail', 17), h('span', null, 'Gửi lại email'));
    card.append(
      h('div', { class: 'sync-user' },
        h('span', { class: 'sync-dot unverified' }),
        h('div', null, h('b', null, s.email ?? ''), h('div', { class: 'muted small-note' }, 'Chưa xác thực email')),
      ),
      h('p', { class: 'muted' }, `Mở hộp thư ${s.email ?? ''} (xem cả thư mục Spam/Quảng cáo), bấm vào liên kết xác thực, rồi quay lại app. Đồng bộ chỉ bắt đầu sau khi email được xác thực.`),
      msg,
      h('div', { class: 'day-actions sync-actions btn-pair' }, checkBtn, resendBtn, signOutBtn()),
    );
    return card;
  }
  const busy = s.phase === 'connecting' || s.phase === 'syncing';
  card.append(
    h('div', { class: 'sync-user' },
      h('span', { class: 'sync-dot ' + s.phase }),
      h('div', null, h('b', null, s.email ?? 'Đã đăng nhập'), h('div', { class: 'muted small-note' }, syncStatusText(s))),
    ),
    h('div', { class: 'day-actions sync-actions btn-pair' },
      h('button', { class: 'btn soft', disabled: busy, onclick: () => cloud!.syncNow() }, icon('repeat', 17), h('span', null, busy ? 'Đang đồng bộ…' : 'Đồng bộ ngay')),
      signOutBtn(),
    ),
    h('div', { class: 'sync-links' },
      h('button', { class: 'link-btn', onclick: () => openChangePassDialog() }, icon('key', 15), h('span', null, 'Đổi mật khẩu'))),
  );
  return card;
}

/** Ô mật khẩu có nút con mắt hiện / ẩn. */
function passField(placeholder: string, autocomplete: string) {
  const input = h('input', { type: 'password', placeholder, autocomplete });
  const eye = h('button', { type: 'button', class: 'pass-eye', title: 'Hiện mật khẩu', 'aria-label': 'Hiện mật khẩu' }, icon('eye', 17));
  eye.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    eye.replaceChildren(icon(show ? 'eyeOff' : 'eye', 17));
    eye.title = show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu';
    eye.setAttribute('aria-label', eye.title);
    input.focus();
  });
  return { wrap: h('div', { class: 'pass-wrap' }, input, eye), input };
}

/** Nút trong hộp thoại: hiện "Đang xử lý…" trong lúc chờ, xong trả lại chữ cũ. */
async function busyRun(btn: HTMLButtonElement, fn: () => Promise<void>) {
  const label = btn.innerHTML;
  btn.disabled = true; btn.textContent = 'Đang xử lý…';
  try { await fn(); } finally { btn.disabled = false; btn.innerHTML = label; }
}

/** Quên mật khẩu: gửi email có liên kết đặt mật khẩu mới. `fixedEmail`: đang đăng nhập, gửi tới email tài khoản. */
function openForgotDialog(prefill = '', fixedEmail = false) {
  const email = h('input', { type: 'email', placeholder: 'Email đã đăng ký', autocomplete: 'username', value: prefill.trim() });
  if (fixedEmail) email.readOnly = true;
  const msg = h('p', { class: 'sync-msg' });
  const send = async () => {
    msg.className = 'sync-msg err';
    if (!email.value.trim()) { msg.textContent = 'Hãy nhập email.'; email.focus(); return; }
    await busyRun(sendBtn, async () => {
      try {
        await cloud!.resetPassword(email.value);
        msg.className = 'sync-msg';
        msg.textContent = `Đã gửi tới ${email.value.trim()}. Mở email (xem cả thư mục Spam / Quảng cáo), bấm liên kết để đặt mật khẩu mới.`;
        sendBtn.querySelector('span')!.textContent = 'Gửi lại';
      } catch (err) { msg.textContent = viError(err); }
    });
  };
  email.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
  const sendBtn = h('button', { class: 'btn', onclick: () => send() }, icon('mail', 16), h('span', null, 'Gửi email'));
  const dlg = modal('Quên mật khẩu', h('div', { class: 'form' },
    h('p', { class: 'muted' }, fixedEmail
      ? 'App sẽ gửi liên kết đặt mật khẩu mới tới email tài khoản của bạn.'
      : 'Nhập email đã đăng ký, app sẽ gửi liên kết đặt mật khẩu mới. Đặt xong thì quay lại app đăng nhập bằng mật khẩu mới.'),
    h('label', null, 'Email', email),
    msg,
  ), [
    h('span', { class: 'spacer' }),
    h('button', { class: 'btn ghost', onclick: () => dlg.close() }, 'Đóng'),
    sendBtn,
  ]);
  if (!fixedEmail) setTimeout(() => email.focus(), 50);
}

/** Đổi mật khẩu khi đang đăng nhập (cần mật khẩu hiện tại). */
function openChangePassDialog() {
  const cur = passField('Mật khẩu hiện tại', 'current-password');
  const next = passField('Ít nhất 6 ký tự', 'new-password');
  const again = passField('Nhập lại mật khẩu mới', 'new-password');
  const msg = h('p', { class: 'sync-msg err' });
  const fail = (text: string, focus?: HTMLInputElement) => { msg.textContent = text; focus?.focus(); };
  const save = async () => {
    msg.textContent = '';
    if (!cur.input.value) return fail('Hãy nhập mật khẩu hiện tại.', cur.input);
    if (next.input.value.length < 6) return fail('Mật khẩu mới cần ít nhất 6 ký tự.', next.input);
    if (next.input.value !== again.input.value) return fail('Hai ô mật khẩu mới không khớp.', again.input);
    if (next.input.value === cur.input.value) return fail('Mật khẩu mới phải khác mật khẩu hiện tại.', next.input);
    await busyRun(saveBtn, async () => {
      try {
        await cloud!.changePassword(cur.input.value, next.input.value);
        dlg.close();
        toast('Đã đổi mật khẩu');
      } catch (err) { fail(viError(err)); }
    });
  };
  for (const f of [cur, next]) f.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); (f === cur ? next : again).input.focus(); } });
  again.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
  const saveBtn = h('button', { class: 'btn', onclick: () => save() }, icon('check', 16), h('span', null, 'Đổi mật khẩu'));
  const forgot = h('button', { class: 'link-btn', onclick: () => { dlg.close(); openForgotDialog(cloud!.email ?? '', true); } }, h('span', null, 'Quên mật khẩu hiện tại?'));
  const dlg = modal('Đổi mật khẩu', h('div', { class: 'form' },
    h('p', { class: 'muted' }, `Tài khoản ${cloud!.email ?? ''}. Đổi xong vẫn giữ đăng nhập và đồng bộ trên máy này.`),
    h('label', null, 'Mật khẩu hiện tại', cur.wrap),
    h('div', { class: 'sync-links end' }, forgot),
    h('label', null, 'Mật khẩu mới', next.wrap),
    h('label', null, 'Nhập lại mật khẩu mới', again.wrap),
    msg,
  ), [
    h('span', { class: 'spacer' }),
    h('button', { class: 'btn ghost', onclick: () => dlg.close() }, 'Hủy'),
    saveBtn,
  ]);
  setTimeout(() => cur.input.focus(), 50);
}

const syncForm = { email: '', error: '', info: '' };

function refreshSyncCard() {
  const el = document.getElementById('sync-card');
  if (el) el.replaceWith(renderSyncCard());
}

async function exportData() {
  const json = backupJson();
  const name = `lich-viet-${isoDate(todayInfo().day, todayInfo().month, todayInfo().year)}.json`;
  if (desktop) {
    if (await desktop.saveFile(name, json)) toast('Đã lưu file sao lưu');
    return;
  }
  const area = h('textarea', { rows: 8, readonly: true, value: json });
  const dlg = modal('Sao lưu', h('div', { class: 'form' },
    h('p', { class: 'muted' }, 'Sao chép đoạn dưới đây và cất vào nơi an toàn (ghi chú, email cho chính mình…).'), area),
  [
    platformName === 'web' ? h('button', { class: 'btn ghost', onclick: () => {
      const a = h('a', { href: URL.createObjectURL(new Blob([json], { type: 'application/json' })), download: name });
      a.click();
    } }, 'Tải file') : null,
    h('span', { class: 'spacer' }),
    h('button', { class: 'btn', onclick: async () => {
      try { await navigator.clipboard.writeText(json); toast('Đã sao chép'); } catch { area.select(); document.execCommand('copy'); toast('Đã sao chép'); }
      dlg.close();
    } }, 'Sao chép'),
  ]);
}

async function importData() {
  const apply = (raw: string) => {
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.events) || !Array.isArray(parsed.notes)) throw new Error('sai định dạng');
      // Chuẩn hóa như lúc mở app (bỏ mục hỏng, thêm trường thiếu); giữ phiên đồng bộ và lịch sử đã nhắc của máy này.
      const n = normalize({ ...parsed, sync: undefined });
      confirmDialog(`Khôi phục ${n.events.length} ngày quan trọng và ${n.notes.length} nhắc nhở? Dữ liệu hiện tại sẽ bị thay thế.`, () => {
        data = { ...n, settings: { ...data.settings, ...(parsed.settings ?? {}) }, fired: data.fired, sync: data.sync, version: DATA_VERSION };
        migrateZeroRows(data.settings);
        changed();
        toast('Đã khôi phục');
      });
    } catch {
      toast('Dữ liệu sao lưu không hợp lệ');
    }
  };
  if (desktop) {
    const raw = await desktop.openFile();
    if (raw) apply(raw);
    return;
  }
  const area = h('textarea', { rows: 8, placeholder: 'Dán nội dung sao lưu vào đây' });
  const dlg = modal('Khôi phục', h('div', { class: 'form' }, area), [
    h('span', { class: 'spacer' }),
    h('button', { class: 'btn ghost', onclick: () => dlg.close() }, 'Hủy'),
    h('button', { class: 'btn', onclick: () => { dlg.close(); apply(area.value); } }, 'Khôi phục'),
  ]);
}

// ================= Hộp thoại =================

function modal(title: string, body: HTMLElement, actions?: (HTMLElement | null)[]) {
  const close = () => { closePop(); closeDatePop(); overlay.classList.remove('show'); setTimeout(() => overlay.remove(), 180); document.removeEventListener('keydown', onKey); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const overlay = h('div', { class: 'overlay', onmousedown: (e: MouseEvent) => { if (e.target === overlay) close(); } },
    h('div', { class: 'dialog', role: 'dialog', 'aria-label': title },
      h('div', { class: 'dlg-head' }, h('h3', null, title), h('button', { class: 'icon-btn', title: 'Đóng', onclick: () => close() }, icon('x'))),
      h('div', { class: 'dlg-body' }, body),
      actions ? h('div', { class: 'dlg-actions' }, actions) : null,
    ));
  document.body.appendChild(overlay);
  document.addEventListener('keydown', onKey);
  requestAnimationFrame(() => overlay.classList.add('show'));
  return { close };
}

// ================= Cập nhật =================

function openExternal(url: string) {
  // Điện thoại: điều hướng tới link ngoài -> Capacitor mở bằng trình duyệt của máy.
  if (isNative) window.location.href = url;
  else window.open(url, '_blank', 'noopener');
}

let checkingUpdate = false;

/** Chỉ chạy khi người dùng bấm "Kiểm tra cập nhật" trong trang Giới thiệu. */
async function checkUpdate() {
  if (checkingUpdate) return;
  checkingUpdate = true;
  toast('Đang kiểm tra cập nhật…');
  try {
    const info = await fetchLatest();
    if (info.version && compareVersions(info.version, appVersion) > 0) openUpdateDialog(info);
    else toast(`Bạn đang dùng bản mới nhất (${appVersion})`);
  } catch (err) {
    toast('Không kiểm tra được cập nhật. Kiểm tra kết nối mạng rồi thử lại.');
    console.warn('update check', err);
  } finally {
    checkingUpdate = false;
  }
}

function openUpdateDialog(info: UpdateInfo) {
  const date = info.publishedAt ? new Date(info.publishedAt) : null;
  const sizeMb = info.asset ? ` (${(info.asset.size / 1048576).toFixed(1)} MB)` : '';
  const bar = h('div', { class: 'progress' }, h('div', { class: 'progress-fill' }));
  const status = h('p', { class: 'muted', style: { display: 'none' } });
  const actions: (HTMLElement | null)[] = [];
  const later = h('button', { class: 'btn ghost', onclick: () => dlg.close() }, 'Để sau');
  let main: HTMLButtonElement;
  const selfInstall = !!info.asset && (!!desktop || platformName === 'android');
  if (selfInstall) {
    const label = `Cập nhật ngay${sizeMb}`;
    let classic = false;
    main = h('button', { class: 'btn', onclick: async () => {
      main.disabled = true; later.disabled = true;
      main.textContent = 'Đang tải…';
      bar.style.display = 'block'; status.style.display = 'block';
      status.textContent = 'Đang tải bản mới…';
      try {
        await persistNow();
        await installUpdate(info.asset!, (p) => {
          const pct = Math.round(p * 100);
          (bar.firstChild as HTMLElement).style.width = `${pct}%`;
          status.textContent = pct >= 100 ? 'Đã tải xong, đang cài bản mới…' : `Đang tải bản mới… ${pct}%`;
          main.textContent = pct >= 100 ? 'Đang cài…' : `Đang tải ${pct}%`;
        }, classic);
        if (desktop) {
          main.textContent = 'Đang cài…';
          status.textContent = 'Đã tải xong. App sẽ tự đóng, cài bản mới và mở lại sau ít giây…';
        } else {
          // Đã mở trình cài đặt của máy: cho bấm lại nếu lỡ đóng.
          status.textContent = 'Bấm "Cập nhật" trong cửa sổ cài đặt của máy.';
          main.disabled = false; later.disabled = false;
          main.textContent = 'Cài lại';
        }
      } catch (err) {
        const code = (err as { code?: string })?.code;
        if (code === 'CANCELLED') classic = true;
        status.textContent = code === 'PERMISSION'
          ? 'Hãy bật "Cho phép từ nguồn này" cho Lịch Việt (chỉ cần một lần), rồi bấm Cập nhật lại.'
          : (err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(err)) + '.';
        main.disabled = false; later.disabled = false;
        main.textContent = code === 'CANCELLED' ? 'Cài lại' : label;
      }
    } }, label);
  } else {
    main = h('button', { class: 'btn', onclick: () => { openExternal(info.page || RELEASES_PAGE); dlg.close(); } }, 'Mở trang tải');
  }
  actions.push(h('button', { class: 'btn ghost', onclick: () => openExternal(info.page || RELEASES_PAGE) }, 'Xem trên GitHub'), h('span', { class: 'spacer' }), later, main);
  bar.style.display = 'none';
  const dlg = modal(`Có bản mới ${info.version}`,
    h('div', { class: 'form' },
      h('p', null, `Bạn đang dùng bản ${appVersion}. Bản mới nhất là `, h('b', null, info.version),
        date ? `, phát hành ngày ${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}.` : '.'),
      info.notes ? h('div', { class: 'release-notes' }, info.notes.slice(0, 1500)) : null,
      platformName === 'android' ? h('p', { class: 'muted' }, 'App tự tải và cài đè bản mới. Lần đầu máy sẽ hỏi quyền cài ứng dụng cho Lịch Việt. Dữ liệu được giữ nguyên.') : null,
      platformName === 'ios' ? h('p', { class: 'muted' }, 'Tải file .ipa trên trang GitHub rồi cài lại bằng Sideloadly. Dữ liệu được giữ nguyên.') : null,
      desktop ? h('p', { class: 'muted' }, 'App sẽ tự đóng, cài bản mới và mở lại. Dữ liệu được giữ nguyên.') : null,
      bar, status,
    ),
    actions);
}

/** Ghi dữ liệu ngay (không chờ hẹn giờ) trước khi app đóng để cập nhật. */
async function persistNow() {
  window.clearTimeout(saveTimer);
  await saveData(data);
}

function confirmDialog(msg: string, onYes: () => void) {
  const dlg = modal('Xác nhận', h('p', null, msg), [
    h('span', { class: 'spacer' }),
    h('button', { class: 'btn ghost', onclick: () => dlg.close() }, 'Hủy'),
    h('button', { class: 'btn danger', onclick: () => { dlg.close(); onYes(); } }, 'Đồng ý'),
  ]);
}

// ================= Khởi động =================

async function boot() {
  data = await loadData();
  if (migrateZeroRows(data.settings)) persist();
  applyTheme();
  applyFavicon();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  scheduler = new Scheduler(() => data, persist);
  cloud = new CloudSync({
    getData: () => data,
    persist,
    onRemoteChange: () => { if (migrateZeroRows(data.settings)) persist(); scheduler.refresh(); render(); },
    onStatus: () => refreshSyncCard(),
  });
  cloud.init().catch((err) => console.warn('sync init', err));
  // Mở app luôn vào trang chủ (Lịch, hôm nay). Lần đầu dùng: hiện lời mời xem hướng dẫn ngay trên trang chủ.
  if (!data.settings.guideSeen && (data.events.length || data.notes.length)) data.settings.guideSeen = true;
  render();
  scheduler.start();
  // Windows: mỗi lần cửa sổ hiện lại từ khay hệ thống -> về trang chủ.
  desktop?.onShown(() => goHome());
  desktop?.onWidgetAction?.((a) => handleWidgetAction(a));
  // Bấm widget Android: mở đúng trang (đóng hộp thoại đang mở; không để "quay lại sau 10 phút -> trang chủ" đè lên).
  let routedAt = 0;
  onAndroidWidgetOpen((route) => {
    routedAt = Date.now();
    document.querySelectorAll<HTMLButtonElement>('.overlay .dlg-head .icon-btn').forEach((x) => x.click());
    const [page, date] = route.split('/');
    if (page === 'events') handleWidgetAction({ type: 'openEvents' });
    else if (page === 'notes') handleWidgetAction({ type: 'openNotes' });
    else if (page === 'day') handleWidgetAction({ type: 'openDay', date });
  });
  desktop?.onWidgetPrefs?.(() => {
    const body = document.querySelector('#widget-card .widget-opts') as HTMLElement | null;
    if (body) desktop!.widgetGet!().then((p) => drawWidgetOpts(body, p));
  });
  if (isNative) {
    // Điện thoại: quay lại app sau hơn 10 phút -> về trang chủ.
    let hiddenAt = 0;
    App.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 10 * 60 * 1000 && Date.now() - routedAt > 3000) goHome();
    });
    // Nút Back của Android: đóng hộp thoại -> về tab Lịch -> thoát app.
    App.addListener('backButton', () => {
      const close = document.querySelector('.overlay .dlg-head .icon-btn') as HTMLButtonElement | null;
      if (close) close.click();
      else if (view !== 'calendar') { view = 'calendar'; render(); }
      else App.exitApp();
    });
    App.getInfo().then((i) => { appVersion = i.version; if (view === 'about' || view === 'settings') render(); }).catch(() => {});
    // Có widget hiện thời tiết mà chưa có quyền vị trí chính xác: tự hỏi (mỗi mức hỏi một lần, từ chối thì thôi)
    // để thời tiết lấy theo tọa độ của máy, đúng tới phường / xã.
    if (platformName === 'android') {
      setTimeout(() => androidWeatherStatus().then((s) => {
        if (!s || !s.widget || s.precise) return;
        const key = s.granted ? 'lichviet.askedPrecise' : 'lichviet.askedLocation';
        if (localStorage.getItem(key)) return;
        localStorage.setItem(key, '1');
        requestAndroidLocation();
      }), 1500);
    }
  }
  if (desktop) {
    desktop.version().then((v) => { appVersion = v; if (view === 'about' || view === 'settings') render(); });
  }
  // Đồng hồ + tự chuyển sang ngày mới lúc nửa đêm.
  let lastDay = todayInfo();
  setInterval(() => {
    // Cửa sổ ẩn dưới khay: không vẽ lại đồng hồ (chỉ còn kiểm tra qua ngày mới).
    const c = document.hidden ? null : document.getElementById('clock');
    if (c) c.textContent = clockText();
    const cc = c && document.getElementById('clock-cc');
    if (cc) cc.textContent = clockCanChi();
    const t = todayInfo();
    if (!sameDay(t, lastDay)) {
      if (sameDay(selected, lastDay)) { selected = t; shownMonth = { month: t.month, year: t.year }; }
      lastDay = t;
      render();
    }
  }, 1000);
}

boot();
