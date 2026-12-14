# Hải Sản Nhà Bụt

## Chạy trên máy

1. Cài Node.js 22.13 trở lên. Giải nén và mở terminal trong thư mục `Hai_San_Nha_But`.
2. Chạy `npm ci`.
3. Sao chép `.env.example` thành `.env.local`. Mở `.env.local`, đặt `SHOP_ADMIN_KEY` bằng mật khẩu bạn chọn rồi lưu.
4. Chạy `npm run dev`. Mở đường dẫn Local hiện trong terminal. Thêm `/quan-ly` để vào dashboard bằng tài khoản `nha-but` và mật khẩu vừa đặt.

Dữ liệu địa phương được lưu vào `.local/shop.sqlite`. Cửa hàng và dashboard chạy chung API và cơ sở dữ liệu này. Dữ liệu và mật khẩu ở website online được lưu riêng. Khi đổi tên hoặc mật khẩu trong dashboard cục bộ, tài khoản mới được lưu trong cơ sở dữ liệu cục bộ.

## Build để triển khai

`npm run build` tạo Cloudflare Worker tại `dist/server/index.js`. Khi triển khai Worker, gắn Cloudflare D1 với tên binding `DB`, áp dụng các tệp SQL trong `drizzle/` theo thứ tự và đặt bí mật `SHOP_ADMIN_KEY` cho tài khoản ban đầu. Nếu triển khai vào Site mới, dùng ID Site mới trong `.openai/hosting.json`.
