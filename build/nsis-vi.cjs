// Bổ sung bản dịch tiếng Việt cho các câu thông báo của bộ cài electron-builder (NSIS).
// electron-builder chỉ có sẵn tiếng Việt cho 1 câu; các câu khác sẽ bị điền tiếng Anh.
// Script ghi thêm khóa "vi" vào messages.yml / assistedMessages.yml trong node_modules.
// Chạy tự động trước mỗi lần build (npm run dist). Chạy lại nhiều lần không sao.
const fs = require('fs');
const path = require('path');
const yaml = require(require.resolve('js-yaml', { paths: [require.resolve('app-builder-lib')] }));

const dir = path.join(path.dirname(require.resolve('app-builder-lib/package.json')), 'templates', 'nsis');

const VI = {
  'messages.yml': {
    win7Required: 'Cần Windows 7 trở lên.',
    x64WinRequired: 'Cần Windows 64-bit.',
    appRunning: '${PRODUCT_NAME} đang chạy.\nBấm OK để đóng ứng dụng.\nNếu không đóng được, vui lòng tự đóng ứng dụng.',
    appCannotBeClosed: '${PRODUCT_NAME} không thể đóng.\nVui lòng tự đóng ứng dụng rồi bấm Thử lại để tiếp tục.',
    installing: 'Đang cài đặt, vui lòng chờ...',
    areYouSureToUninstall: 'Bạn có chắc muốn gỡ cài đặt ${PRODUCT_NAME}?',
    decompressionFailed: 'Không giải nén được tệp cài đặt. Vui lòng chạy lại bộ cài.',
    uninstallFailed: 'Không gỡ được tệp của phiên bản cũ. Vui lòng chạy lại bộ cài.',
    appClosing: 'Đang đóng ${PRODUCT_NAME}...'
  },
  'assistedMessages.yml': {
    chooseInstallationOptions: 'Chọn tùy chọn cài đặt',
    chooseUninstallationOptions: 'Chọn tùy chọn gỡ cài đặt',
    whichInstallationShouldBeRemoved: 'Bạn muốn gỡ bản cài đặt nào?',
    whoShouldThisApplicationBeInstalledFor: 'Cài đặt ứng dụng này cho ai?',
    selectUserMode: 'Chọn cài phần mềm cho tất cả người dùng máy này hay chỉ cho riêng bạn.',
    whichInstallationRemove: 'Phần mềm này đang được cài cả cho toàn máy (mọi người dùng) và cho riêng người dùng.\nBạn muốn gỡ bản cài đặt nào?',
    freshInstallForAll: 'Cài mới cho tất cả người dùng (sẽ yêu cầu quyền quản trị).',
    freshInstallForCurrent: 'Cài mới chỉ cho người dùng hiện tại.',
    onlyForMe: 'Chỉ cho &tôi',
    forAll: 'Mọi người dùng máy tính này (&tất cả người dùng)',
    loginWithAdminAccount: 'Bạn cần đăng nhập bằng tài khoản thuộc nhóm quản trị (admin) để tiếp tục...',
    perUserInstallExists: 'Đã có bản cài đặt cho riêng người dùng.',
    perUserInstall: 'Có bản cài đặt cho riêng người dùng.',
    perMachineInstallExists: 'Đã có bản cài đặt cho toàn máy.',
    perMachineInstall: 'Có bản cài đặt cho toàn máy.',
    reinstallUpgrade: 'Sẽ cài lại / nâng cấp.',
    uninstall: 'Sẽ gỡ cài đặt.'
  }
};

let changed = 0;
for (const [file, msgs] of Object.entries(VI)) {
  const p = path.join(dir, file);
  const data = yaml.load(fs.readFileSync(p, 'utf8'));
  for (const [key, vi] of Object.entries(msgs)) {
    if (!data[key]) { console.warn(`[nsis-vi] Không có khóa ${key} trong ${file} (bỏ qua)`); continue; }
    if (data[key].vi !== vi) { data[key].vi = vi; changed++; }
  }
  fs.writeFileSync(p, yaml.dump(data, { lineWidth: -1 }), 'utf8');
}
console.log(`[nsis-vi] Đã cập nhật ${changed} câu tiếng Việt cho bộ cài.`);
