// Cấu hình dự án Firebase dùng để đồng bộ (lấy ở Firebase Console → Project settings → Your apps → Web app).
// Đây là cấu hình công khai (không phải mật khẩu); dữ liệu được bảo vệ bằng luật trong firestore.rules.
// Để null thì app chạy như cũ, không có chức năng đồng bộ.
export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

export const FIREBASE_CONFIG: FirebaseWebConfig | null = {
  apiKey: 'AIzaSyCZ7GZgdSMTBobmwpXm6H8lNyDzuHAX8OU',
  authDomain: 'lich-viet-by-ngthhung.firebaseapp.com',
  projectId: 'lich-viet-by-ngthhung',
  storageBucket: 'lich-viet-by-ngthhung.firebasestorage.app',
  messagingSenderId: '972637764203',
  appId: '1:972637764203:web:606c70fc66e221231e0f2e',
};
