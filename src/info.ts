// Trang Hướng dẫn sử dụng và Giới thiệu / bản quyền.
import { h, icon } from './dom.ts';
import { appIconUrl } from './app-icon.ts';
import { platformName } from './platform.ts';

export const APP_NAME = 'Lịch Việt';
export const APP_AUTHOR = 'ngthhung';
export const APP_EMAIL = 'ngthhung.dev@gmail.com';
export const APP_PHONE = '0968 799 365';
export const APP_REPO = 'https://github.com/ngthhung-dev/lich-viet';
export const APP_COPYRIGHT = `Copyright © 2026 ${APP_AUTHOR}`;


function section(title: string, open: boolean, ...body: (HTMLElement | string | null)[]) {
  const el = h('details', { class: 'guide-sec card', open, name: 'guide' },
    h('summary', null, h('span', null, title), icon('right', 18)),
    h('div', { class: 'guide-body' }, ...body));
  // Mở mục này thì đóng các mục khác (dự phòng cho WebView chưa hỗ trợ thuộc tính name).
  el.addEventListener('toggle', () => {
    if (!el.open) return;
    el.parentElement?.querySelectorAll<HTMLDetailsElement>('details.guide-sec[open]').forEach((d) => { if (d !== el) d.open = false; });
    setTimeout(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50);
  });
  return el;
}

const p = (...c: (string | HTMLElement)[]) => h('p', null, ...c);
const b = (t: string) => h('b', null, t);
const ul = (...items: (string | HTMLElement | (string | HTMLElement)[])[]) =>
  h('ul', null, items.map((i) => h('li', null, ...(Array.isArray(i) ? i : [i]))));

export function renderHelp(onClose?: () => void) {
  const isWin = platformName === 'windows';
  const isAndroid = platformName === 'android';
  const isIos = platformName === 'ios';
  return h('div', { class: 'page guide' },
    h('div', { class: 'page-head' },
      h('h2', null, 'Hướng dẫn sử dụng'),
      onClose ? h('button', { class: 'btn outline', onclick: onClose }, 'Bắt đầu dùng') : null,
    ),
    h('p', { class: 'muted' }, `${APP_NAME} gồm 4 phần: Lịch, Ngày quan trọng, Nhắc nhở và Cài đặt. Bấm vào từng mục dưới đây để xem cách dùng.`),

    section('1. Xem lịch âm dương', true,
      ul(
        ['Mỗi ô có ', b('số lớn là ngày dương'), ', ', b('số nhỏ là ngày âm'), '. Ngày mùng 1 hiện kèm tháng âm (ví dụ 1/10).'],
        ['Màu: ', b('đỏ'), ' là Chủ nhật và ngày nghỉ lễ, ', b('xanh'), ' là thứ Bảy, ', b('vàng'), ' là mùng 1 và rằm.'],
        ['Chấm ', b('vàng'), ' ở góc ô là có ngày quan trọng, chấm ', b('xanh'), ' là có nhắc nhở.'],
        ['Bấm vào một ngày để xem chi tiết: can chi ngày/tháng/năm, tiết khí, giờ hoàng đạo, ngày lễ, việc cần làm.'],
        ['Chuyển tháng bằng nút ‹ ›', isWin ? '' : ' hoặc vuốt ngang trên lịch', '. Nút ', b('Hôm nay'), ' quay về ngày hiện tại.'],
        ['Mục ', b('Sắp tới'), ' liệt kê ngày lễ, ngày quan trọng và ghi chú / nhắc nhở trong 45 ngày tới.'],
        ['Mỗi ngày có một câu ', b('ca dao, tục ngữ hoặc thơ'), ' kèm giải nghĩa; bấm nút ↻ để xem câu khác.'],
        ['Ngày lễ, mùng 1, ngày rằm, ngày giỗ có nút ', b('Ý nghĩa & văn khấn'), ': giải thích nguồn gốc, phong tục, lễ vật và bài văn khấn tham khảo (có nút sao chép).'],
      )),

    section('2. Đổi ngày âm ↔ dương', false,
      p('Bấm nút ', b('Đổi ngày'), ' trên lịch:'),
      ul(
        ['Chọn ngày dương để biết ngày âm tương ứng.'],
        ['Hoặc nhập ngày, tháng, năm âm (tick ', b('Tháng nhuận'), ' nếu cần) rồi bấm ', b('Xem ngày âm này'), ' để nhảy tới ngày dương.'],
      ),
      p('Lịch âm tính theo giờ Việt Nam (UTC+7), dùng được cho các năm 1900–2199, không cần mạng.')),

    section('3. Ngày lễ, mùng 1 và rằm', false,
      ul(
        ['App có sẵn các ngày lễ Việt Nam theo cả dương lịch và âm lịch (Tết, Giỗ Tổ, 30/4, 2/9, Vu Lan, Trung thu, ông Công ông Táo…). Giao thừa tự tính theo tháng Chạp đủ hay thiếu.'],
        ['Vào ', b('Cài đặt → Nhắc ngày lễ'), ' để bật/tắt, chọn nhắc ', b('đúng ngày'), ' hoặc ', b('trước 1, 3, 7 ngày'), ', và giờ nhắc.'],
        ['Mặc định chỉ nhắc ngày lễ lớn. Bỏ tick “Chỉ nhắc ngày lễ lớn” để nhắc tất cả, hoặc bỏ tick từng lễ trong ', b('Danh sách ngày lễ'), '.'],
        ['Mục ', b('Mùng 1 và ngày rằm'), ' nhắc hằng tháng, có thể nhắc cả hôm trước để chuẩn bị.'],
      )),

    section('4. Ngày quan trọng (giỗ, sinh nhật, kỷ niệm)', false,
      p('Vào tab ', b('Ngày quan trọng'), ' → ', b('Thêm'), ' (hoặc chọn một ngày trên lịch rồi bấm ', b('+ Ngày quan trọng'), '):'),
      ul(
        [b('Theo lịch: '), 'Âm lịch cho ngày giỗ, Dương lịch cho sinh nhật, ngày cưới…'],
        [b('Lặp lại: '), 'Hằng năm, Hằng tháng hoặc Một lần.'],
        [b('Năm: '), 'năm gốc (năm mất, năm sinh, năm cưới) để app đếm số năm, ví dụ “Giỗ ông nội (17 năm)”. Không nhớ thì để năm nay.'],
        [b('Nhắc: '), 'tick đúng ngày và/hoặc trước 1, 3, 7 ngày, chọn giờ nhắc.'],
        ['Dòng màu xanh cho biết ', b('lần tới'), ' rơi vào ngày nào và còn bao nhiêu ngày.'],
      ),
      p('Năm có tháng nhuận, ngày giỗ vẫn tính theo tháng chính. Giỗ ngày 30 mà tháng đó chỉ có 29 ngày thì nhắc vào ngày 29.')),

    section('5. Nhắc nhở và việc cần làm', false,
      ul(
        ['Gõ vào ô ', b('Thêm nhanh'), ' rồi nhấn Enter để ghi một việc.'],
        ['Bấm ', b('Nhắc nhở mới'), ' (hoặc ', b('+ Nhắc nhở'), ' ở một ngày trên lịch) để ghi đầy đủ: nội dung, ngày, giờ, ', b('Nhắc tôi'), ', ', b('Ghim lên đầu'), '.'],
        ['Bấm ô vuông bên trái để đánh dấu đã xong. Bấm vào nội dung để sửa hoặc xóa.'],
        [b('Nhắc trước'), ': chọn một hoặc nhiều mốc (Đúng giờ, 5 phút, 15 phút, 30 phút, 1 giờ, 1 ngày), hoặc tự nhập số ', b('phút / giờ / ngày'), ' rồi bấm Thêm. Ví dụ họp 14:00, chọn 1 ngày và 15 phút: app nhắc 14:00 hôm trước và 13:45 hôm đó.'],
        ['Chọn ', b('Mức độ quan trọng'), ': Bình thường, Quan trọng (viền vàng) hoặc Rất quan trọng (viền đỏ).'],
        ['Giữ và kéo biểu tượng ', b('⋮⋮'), ' ở đầu mỗi dòng để sắp xếp lại thứ tự danh sách.'],
        ['Lọc ', b('Chưa xong / Quan trọng / Đã xong / Tất cả'), ' và tìm theo nội dung. Việc quá hạn hiện màu đỏ.'],
      )),

    section('6. Việc lặp lại', false,
      p('Trong nhắc nhở, chọn mục ', b('Lặp lại'), ':'),
      ul(
        [b('Hằng ngày'), ' – ví dụ “Kiểm tra email” 8:00 mỗi sáng.'],
        [b('Hằng tuần'), ' – bấm chọn các thứ, ví dụ T2, T4, T6.'],
        [b('Sau mỗi … ngày'), ' – tự nhập số ngày, ví dụ tưới cây mỗi 3 ngày, thay lọc nước mỗi 90 ngày.'],
        [b('Hằng tháng (dương lịch)'), ' – ví dụ ngày 5 đóng tiền điện. Ngày 31 mà tháng không có thì nhắc ngày cuối tháng.'],
        [b('Hằng tháng (âm lịch)'), ' – ví dụ mùng 1 thắp hương.'],
        [b('Hằng năm'), ' – ví dụ gia hạn tên miền.'],
        [b('Đến ngày'), ' – ngày kết thúc; để trống là lặp mãi.'],
      ),
      p('Khi bấm ', b('xong'), ', việc tự chuyển sang lần kế tiếp và đếm số lần đã làm. Nếu quên tick, app vẫn nhắc các lần sau đúng lịch.')),

    section('7. Nhắc nhở hoạt động thế nào', false,
      isWin || platformName === 'web'
        ? ul(
          ['Trên Windows, app cần ', b('đang chạy'), ' để nhắc. Bấm nút X chỉ ẩn cửa sổ xuống ', b('khay hệ thống'), ' (góc phải thanh tác vụ); muốn thoát hẳn thì bấm chuột phải biểu tượng ở khay → Thoát.'],
          ['App mặc định ', b('chạy cùng Windows'), ' (Cài đặt → Hiển thị). Nếu máy tắt đúng giờ nhắc, khi mở máy lại trong ngày app sẽ báo bù.'],
          ['Không thấy thông báo? Kiểm tra Windows Settings → System → Notifications đã bật cho Lịch Việt, và tắt chế độ Do not disturb.'],
        )
        : null,
      isAndroid || platformName === 'web'
        ? ul(
          ['Android: lần đầu mở app hãy bấm ', b('Cho phép'), ' thông báo.'],
          ['Nếu nhắc bị trễ hoặc không có: vào Cài đặt điện thoại → Ứng dụng → Lịch Việt → ', b('Pin: Không hạn chế'), ', và cho phép ', b('Báo thức & lời nhắc'), '.'],
        )
        : null,
      isIos || platformName === 'web'
        ? ul(['iPhone: bấm ', b('Cho phép'), ' thông báo khi app hỏi. Có thể bật lại trong Cài đặt → Thông báo → Lịch Việt.'])
        : null,
      isWin || platformName === 'web'
        ? p(b('Widget màn hình nền'), ': vào Cài đặt → Widget màn hình nền (hoặc chuột phải biểu tượng ở khay) → Hiện widget. Widget hiện ngày dương, ngày âm, ngày lễ, ngày nhớ và nhắc nhở sắp tới. Chế độ "Gắn vào màn hình nền" nằm dưới các icon, không bị ẩn khi bấm Win+D; bấm "Đổi vị trí" để dời chỗ, kéo cạnh hoặc góc widget để đổi rộng / cao (bật "Khung tự vừa nội dung" trong Cài đặt để trả về như cũ; tắt thì giữ khung hiện tại, danh sách dài thì cuộn). Thanh Cỡ chữ phóng to nội dung, Số dòng sắp tới chọn số việc hiện ra. Bấm chuột phải vào widget để hoàn thành, dời sang ngày mai hoặc sửa nhắc nhở, thêm nhắc nhở hoặc ngày nhớ mới, và tùy chỉnh nhanh widget; chọn các mục của menu này ở Cài đặt → Widget → Menu chuột phải (giữ Shift khi bấm để hiện mọi mục).')
        : null,
      isAndroid || platformName === 'web'
        ? p(b('Widget Android'), ': giữ ngón tay trên chỗ trống màn hình chính → Tiện ích (Widget) → Lịch Việt → kéo ra (hoặc bấm Thêm widget trong Cài đặt → Widget màn hình chính). Widget hiện ngày dương, âm, ngày lễ, ngày nhớ và nhắc nhở sắp tới. Giữ ngón tay trên widget rồi kéo viền để đổi khung; cỡ chữ và số dòng chỉnh trong Cài đặt → Widget màn hình chính.')
        : null,
      !isWin
        ? p('Trên điện thoại, app đăng ký trước các lần nhắc trong ', b('45 ngày tới'), ' nên vẫn báo khi đã tắt app. Hãy mở app ít nhất mỗi tháng một lần để lịch nhắc được gia hạn.')
        : null),

    section('8. Đồng bộ, sao lưu và chuyển sang máy khác', false,
      p('Cách dễ nhất: vào ', b('Cài đặt → Tài khoản & đồng bộ'), ', tạo tài khoản bằng email, bấm liên kết xác thực được gửi về email, rồi đăng nhập cùng tài khoản trên máy tính và điện thoại. Ngày quan trọng, nhắc nhở và cài đặt nhắc tự đồng bộ; mất mạng vẫn dùng bình thường, có mạng lại sẽ tự đồng bộ. Lần đầu đăng nhập, dữ liệu sẵn có trên máy được gộp vào tài khoản.'),
      p('Không muốn dùng tài khoản thì chuyển bằng sao lưu:'),
      ul(
        ['Máy cũ: ', b('Cài đặt → Sao lưu'), isWin ? ' → lưu file .json.' : ' → Sao chép, rồi dán vào nơi an toàn (Zalo, email gửi cho chính mình…).'],
        ['Máy mới: ', b('Cài đặt → Khôi phục'), isWin ? ' → chọn file .json.' : ' → dán nội dung đã sao lưu.'],
      ),
      p('Khôi phục sẽ thay thế toàn bộ ngày quan trọng và nhắc nhở hiện có trên máy mới.')),

    section('9. Cập nhật phiên bản mới', false,
      ul(
        ['Mở trang ', b('Giới thiệu'), ' (bấm logo Lịch Việt, hoặc Cài đặt → Giới thiệu & bản quyền) rồi bấm ', b('Kiểm tra cập nhật'), '. App sẽ xem bản mới nhất trên GitHub.'],
        isWin ? ['Windows: bấm ', b('Tải và cài đặt'), ', app tự tải bộ cài, cài đè và mở lại. Dữ liệu được giữ nguyên.'] : ['Điện thoại: bấm tải bản mới rồi mở file để cài đè lên bản cũ. Dữ liệu được giữ nguyên.'],
      )),

    section('10. Giao diện', false,
      ul(
        ['Cài đặt → Hiển thị: chọn giao diện ', b('Sáng / Tối / Theo hệ thống'), ', tuần bắt đầu từ thứ Hai hoặc Chủ nhật.'],
        ['Cài đặt → ', b('Màu sắc'), ': đổi màu và độ trong suốt từng thành phần của ', b('Ứng dụng'), ' hoặc ', b('Widget'), '. Mỗi chế độ Sáng / Tối có bộ màu riêng; bấm ', b('Bộ màu nhanh'), ' để đổi nhanh, nút ↺ để trả về màu mặc định. Màu được đồng bộ theo tài khoản.'],
        ['Cài đặt → ', b('Bố trí widget'), ': đổi thứ tự các phần (ngày hôm nay, ngày lễ, danh sách sắp tới), ẩn / hiện từng thành phần, đặt số ngày bên trái, bên phải hoặc ở trên, chọn kiểu gọn; có khung xem trước ngay bên dưới.'],
      )),

    h('p', { class: 'muted center' }, `${APP_NAME} by ${APP_AUTHOR} · ${APP_COPYRIGHT}`),
  );
}

export function renderAbout(version: string, onCheckUpdate?: () => void) {
  const row = (label: string, value: HTMLElement | string) =>
    [h('dt', null, label), h('dd', null, value)];
  return h('div', { class: 'page about' },
    h('section', { class: 'card about-hero' },
      h('img', { src: appIconUrl(), alt: '', class: 'about-logo' }),
      h('div', null,
        h('div', { class: 'about-name' }, APP_NAME),
        h('div', { class: 'muted' }, `Phiên bản ${version}`),
        h('div', { class: 'muted' }, `by ${APP_AUTHOR}`),
      ),
      onCheckUpdate ? h('button', { class: 'btn outline about-update', onclick: onCheckUpdate }, icon('download', 16), 'Kiểm tra cập nhật') : null,
    ),
    h('section', { class: 'card' },
      h('dl', { class: 'facts about-facts' },
        row('Tác giả', h('b', null, APP_AUTHOR)),
        row('Email', h('a', { href: `mailto:${APP_EMAIL}` }, APP_EMAIL)),
        row('Điện thoại', h('a', { href: `tel:${APP_PHONE.replace(/\s/g, '')}` }, APP_PHONE)),
        row('Bản quyền', APP_COPYRIGHT),
        row('Mã nguồn', h('a', { href: APP_REPO, target: '_blank', rel: 'noopener' }, 'github.com/ngthhung-dev/lich-viet')),
      ),
    ),
    h('section', { class: 'card about-text' },
      h('h3', null, 'Giới thiệu'),
      h('p', null, `${APP_NAME} là ứng dụng lịch âm dương cho Windows, Android và iPhone: xem lịch âm, can chi, tiết khí, giờ hoàng đạo; nhắc ngày lễ Việt Nam, mùng 1 và rằm; nhắc ngày giỗ, sinh nhật, kỷ niệm theo âm hoặc dương lịch; nhắc nhở và việc cần làm, có nhắc lặp lại.`),
      h('h3', null, 'Dữ liệu và quyền riêng tư'),
      h('p', null, 'Ứng dụng dùng được không cần tài khoản, không cần mạng; khi đó dữ liệu chỉ lưu trên thiết bị này. Nếu bạn đăng nhập để đồng bộ, ngày quan trọng, nhắc nhở và cài đặt nhắc được lưu thêm trên máy chủ Firebase (Google) trong tài khoản của bạn; chỉ tài khoản đó đọc được.'),
      h('h3', null, 'Thành phần sử dụng'),
      h('p', null, 'Thuật toán đổi âm lịch theo công bố của Hồ Ngọc Đức. Giao diện viết bằng TypeScript, đóng gói bằng Electron (Windows) và Capacitor (Android, iOS).'),
    ),
    h('p', { class: 'muted center' }, `${APP_NAME} by ${APP_AUTHOR}`, h('br'), APP_COPYRIGHT),
  );
}
