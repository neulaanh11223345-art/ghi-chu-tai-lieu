# Ghi chú & Tra cứu tài liệu · 笔记与资料查询 (v1.41.0)

App riêng cho một người dùng: ghi chú ngay tại máy, tra cứu tài liệu (sổ tay, bản vẽ, quy trình), tra số dây điện theo bản vẽ, lưu thông số máy in theo từng chuyền và sản phẩm, tính DPI, tần số phun, delay, tra bảng chương trình PLC của từng chuyền, và tính tỉ số truyền servo theo biểu của từng chuyền.

- **iPhone:** dùng dạng PWA. Mở bằng Safari rồi chọn "Thêm vào Màn hình chính". Mất mạng vẫn xem và ghi được.
- **Máy tính:** mở cùng địa chỉ bằng trình duyệt. Màn hình từ 1024px trở lên có giao diện riêng (thanh bên trái, ô số liệu lớn); điện thoại giữ nguyên giao diện cũ.
- **Dữ liệu:** lưu trong **Google Sheet**, đọc và ghi qua Google Apps Script. Tệp tài liệu và ảnh nằm trong Google Drive của chủ sheet, để **riêng tư**, không ai có link xem trực tiếp.
- **Ngôn ngữ:** song ngữ Việt · 中文. Bạn gõ tiếng Việt, app tự dịch sang tiếng Trung. Bản dịch nào bạn đã sửa tay thì app không dịch đè lên nữa.

> **Tài liệu mật:** sổ tay của nhà cung cấp ghi "Confidential Information", còn repo này để công khai. Vì vậy code và bản xem thử chỉ có dữ liệu mẫu `TEST-*`. Sổ tay thật, bản vẽ thật và bảng dây thật chỉ tải lên qua app, nằm trong Google Sheet/Drive riêng của bạn.

## Các file

| File | Dùng để |
|---|---|
| `Code.gs-v1.41.0.txt` | Mã máy chủ, dán vào Apps Script của Google Sheet |
| `app-v1.41.0.html` | App thật, gói trong một file (giống `docs/index.html`) |
| `demo-v1.41.0.html` | Bản xem thử chạy hẳn trong trình duyệt, có máy chủ giả và dữ liệu mẫu `TEST-*` |
| `docs/` | Bộ PWA để đăng lên GitHub Pages: `index.html` (app thật), `demo.html` (bản xem thử), `sw.js`, `manifest.webmanifest`, `icons/` |
| `src/` | Mã nguồn: `app.html`, `Code.gs`, `sw.js`, `config.json` (link máy chủ, phiên bản), `demo/`, `icons/` |
| `tools/build.mjs` | Ghép `src/` thành các file trên: `node tools/build.mjs` (bản cũ ở thư mục gốc tự chuyển vào `ban-cu/`) |
| `tests/` | `npm test`: kiểm thử máy chủ. `npm run e2e`: bấm thử toàn bộ luồng trên bản xem thử |
| `ban-cu/` | Các bản trước (v1.0.0 → v1.38.0), giữ lại để đối chiếu hoặc quay lại khi cần |
| `LICH-SU.md` | Điểm mới của từng bản trước (v1.0.0 → v1.38.0) |

> Chỉ sửa trong `src/`, rồi chạy `node tools/build.mjs`. Không sửa thẳng các file do lệnh này tạo ra.

## Xem thử ngay

Mở `docs/demo.html` (hoặc `demo-v1.41.0.html`) bằng trình duyệt và đăng nhập bằng PIN **111111**.

- Muốn thử khi mất mạng: **Cài đặt → Giả lập mất mạng**.
- Bản xem thử chỉ dịch được vài câu mẫu, ví dụ "Thay lọc mực", "Kiểm tra áp suất meniscus", "Mass chung", "Nối đất".

## Cài đặt (lần đầu)

1. Tạo **Google Sheet mới** (để trống), rồi vào **Tiện ích mở rộng → Apps Script**.
2. Xoá mã có sẵn, dán toàn bộ `Code.gs-v1.41.0.txt`, rồi bấm **Lưu**.
3. Chọn hàm `caiDatBanDau` → **Chạy** → cấp quyền khi Google hỏi. Hàm này sẽ:
   - tạo các trang;
   - tạo 4 nhóm tài liệu;
   - tạo bộ thông số máy in mẫu;
   - đặt PIN **111111**.
4. Chọn hàm `thuDich` → **Chạy** để kiểm tra tự dịch. Kết quả đúng là hai câu đã được dịch.
5. Vào **Triển khai → Tùy chọn triển khai mới**, chọn loại **Ứng dụng web**:
   - "Thực thi với": **Tôi**;
   - "Người có quyền truy cập": **Bất kỳ ai**;
   - bấm **Triển khai**, rồi chép link kết thúc bằng `/exec`.

   Để "Bất kỳ ai" là để app gọi được máy chủ. Dữ liệu vẫn được bảo vệ, vì mọi lệnh đều phải có PIN.
6. Mở app lần đầu, dán link `/exec` vào, rồi đăng nhập bằng PIN 111111. App sẽ nhắc bạn đổi PIN: vào **Cài đặt → Đổi PIN**.
   - App không nhận PIN quá dễ đoán (111111, 222222, 123456, 654321…).
   - Nhập sai PIN nhiều lần thì bị khoá tạm vài phút.

**Nâng cấp sau này** (giữ nguyên link): dán mã mới vào Apps Script, bấm **Lưu**, rồi vào **Triển khai → Quản lý triển khai** → bút chì → **Phiên bản mới** → **Triển khai**. Đừng chọn "Tùy chọn triển khai mới", vì như vậy sẽ ra link khác.

**Không muốn dán tay mỗi lần:** cài script **Tự cập nhật máy chủ** một lần (hướng dẫn ở repo app Bảo dưỡng, [`tools/tu-cap-nhat/HUONG-DAN.md`](https://github.com/neulaanh11223345-art/B-o-d-ng/blob/main/tools/tu-cap-nhat/HUONG-DAN.md)). Script tự lấy Code.gs mới nhất của cả hai app từ GitHub mỗi giờ, dán vào máy chủ và cập nhật bản triển khai, giữ nguyên link.

## Đăng lên web để cài vào iPhone

1. Trên GitHub, vào **Settings → Pages**:
   - Source: *Deploy from a branch*;
   - chọn nhánh chứa code này;
   - Folder: `/docs`.
2. Khoảng 1 phút sau, app có ở `https://<tài-khoản>.github.io/<tên-repo>/`.
3. Trên iPhone: mở link bằng **Safari** → **Chia sẻ** → **Thêm vào Màn hình chính**.

Giới hạn của PWA trên iPhone:
- Việc chờ gửi chỉ được gửi khi app đang mở và có mạng.
- Đừng xoá icon khi vẫn còn việc chờ gửi.

## Cách dùng nhanh

App chia thành 4 khu: **Chương trình · Sản xuất · Máy in · Tài liệu** (v1.41). Thanh dưới có 5 nút ngang nhau: **Trang chủ** và 4 khu. Nút **Tìm** ở thanh trên; bấm **hình tròn chữ cái** ở góc phải trên để mở **Cài đặt**. Trên máy tính, thanh dưới thành **thanh bên trái** chia theo 4 khu (Trang chủ, Tìm kiếm; Chương trình; Sản xuất; Thông số, Tính toán, Tra dây, Hướng dẫn; Tài liệu, Ghi chú; Cài đặt).

| Màn | Làm gì |
|---|---|
| **Trang chủ · 首页** | Lời chào, ngày, cảnh báo; **4 khu**, mỗi khu có số chính và các nút mở thẳng từng phần; ghi chú gần đây |
| **Sản xuất · 生产** | Chọn ca sản xuất, Chuyền sản xuất, Thay đổi mã sản phẩm; nút **Nhập kế hoạch** và **Danh mục sản phẩm** |
| **Tìm · 搜索** | Một ô tìm chung cho ghi chú, tài liệu, số dây và mạch điện. Gõ không dấu cũng được ("loc muc"), gõ chữ Trung cũng được |
| **Tài liệu · 资料** (khu) | Hai màn con chọn ở thanh trên: **Tài liệu** và **Ghi chú** |
| ↳ **Ghi chú · 笔记** | Tiêu đề, nội dung, thẻ, mã máy và tối đa 6 ảnh chụp tại chỗ (ảnh tự thu nhỏ). Lọc theo thẻ, nút **Xuất Excel** xuất đúng danh sách đang lọc (v1.37). Lúc mất mạng vẫn ghi và sửa được |
| ↳ **Tài liệu · 资料** | Tải lên PDF, Word, Excel hoặc ảnh (tối đa 25 MB), hoặc dán link Google Drive cho tệp lớn hơn. Một tài liệu có nhiều phiên bản, và đúng một bản **Đang hiệu lực**. Bấm **Lưu xem khi mất mạng** để mở được cả khi không có sóng |
| **Chương trình · PLC程序** | Chọn chuyền sản xuất (16 chuyền, danh sách riêng với máy in). Chia thành các **ô mục**: **Kiểm tra I/O** (gõ đúng địa chỉ như `M570` là ra ngay địa chỉ đó ứng với gì, kèm ghi chú và lịch sử), **Tỉ lệ truyền động** (v1.9–1.10), **Tham số driver** (v1.10), **Cuộn nguyên liệu** (v1.29) và **Tốc độ trục** (v1.36) |
| **Máy in · 喷码机** | Gom bốn màn của máy in phun, chọn ở thanh trên: **Thông số**, **Tính toán**, **Tra dây**, **Hướng dẫn** |
| ↳ **Thông số** | Thông số máy in theo chuyền → sản phẩm, chia đúng các màn hình bộ điều khiển Merlin D CE. Mỗi lần đổi là một lần ghi mới có ngày và lý do (chi tiết: `LICH-SU.md`, v1.1.0) |
| ↳ **Tra dây** | Tra theo **mạch**: gõ hàng kẹp, cầu chì, mã cáp hoặc điện áp là ra cả đường đi và dây về; gõ số dòng là ra tờ nào. Vẫn tìm theo số dây, điểm đầu/cuối, tín hiệu như cũ. Nút **Mở bản vẽ** mở thẳng PDF ở đúng trang (chi tiết: `LICH-SU.md`, v1.6.0) |
| ↳ **Tính toán** | Bảng tính Encoder / Delay / Alignment của nhà cung cấp, đúng từng công thức. Nhập các ô xanh, ra delay JA1–8 để nhập máy, so với JA đang đặt trên máy; lưu theo từng đầu in, có lịch sử |
| **Cài đặt · 设置** | Phiên bản app + nút **Cập nhật**; hàng chờ gửi; xuất Excel song ngữ, **Chuyền máy in** (9 chuyền), nhóm tài liệu, nhật ký sửa đổi; **Nối với app Bảo dưỡng** (đồng bộ dữ liệu, địa chỉ mở nhanh); đổi PIN, đăng xuất |

### Nhập bảng dây từ Excel

Bản vẽ điện là hình vẽ, không có chữ để máy tự đọc ra số dây, nên bảng dây phải nhập tay theo từng tờ:

1. Vào **Tra dây → Tải file mẫu**.
2. Điền mỗi dây một dòng: Số dây, Bản vẽ, Tờ, Từ điểm, Đến điểm, Màu, Tín hiệu, Trang PDF, Ghi chú. Cột tín hiệu tiếng Trung để trống thì app tự dịch.
3. Tải bản vẽ PDF lên ở mục **Tài liệu** (nhóm *Bản vẽ điện*).
4. Vào **Tra dây → Nhập từ Excel**, chọn PDF bản vẽ để gắn với các dòng, rồi chọn file Excel.

Kết quả nhập:
- dòng trùng **Số dây + Bản vẽ + Tờ** thì được cập nhật;
- dòng chưa có thì được thêm mới;
- dòng lỗi được báo theo số dòng.

### Công thức máy tính (theo bảng tính Encoder delay alignment của nhà cung cấp)

Ký hiệu trong ngoặc là ô tương ứng trong file Excel.

- **DPI (M4)** = xung/vòng × Edges ÷ Divider ÷ (Roller mm ÷ 25,4 × 3,141516)
- **PB1, chưa căn chỉnh (N5:N8):** JA1 = 0; JAk = ROUND(27,4333 × (k−1) ÷ (25,4 ÷ DPI))
- **PB1, có căn chỉnh (Q21:Q24):**
  - JA4 = N8 + khe hở PB1 ÷ 25,4 × DPI
  - JA2 = ROUND(JA4 ÷ 3)
  - JA3 = ROUND(JA4 × 2 ÷ 3)
- **PB2 (W21:W24):**
  - JA5 = ROUND(JA4 + 33,528 ÷ 25,4 × DPI) + lệch PB2 ÷ 25,4 × DPI
  - JA6–8 = JA5 + JA2 / JA3 / JA4
- **Tần số (N28)** = dài SP ÷ 25,4 × PPm ÷ 60 × DPI. Đầu in ổn định ở 0–8 kHz.
- **DPI mới (T, W):** ROUND(DPI mới ÷ DPI × số đang có).

App làm đúng như file để số trùng với Excel. Lưu ý hai điểm của file:
- Số PB2 có thể lẻ vì độ lệch PB2 không được làm tròn. App hiện cả số lẻ ("Tính ra") và số đã làm tròn ("Nhập máy").
- Số ở DPI mới được nhân tỉ lệ từ số đã làm tròn, nên có thể lệch 1 chấm so với tính thẳng từ khoảng cách.

## Điểm mới của v1.41.0: app chia thành 4 khu, thanh dưới theo khu

- **Trang chủ** có 4 khu, mỗi khu một màu (theo màu trang chủ app Bảo dưỡng 2.92.0), có số chính và các nút mở thẳng từng phần:
  - **Chương trình · PLC程序** (xanh dương): 7 mục Sản phẩm, Kiểm tra I/O, Tỉ lệ truyền động, Tham số driver, Cuộn nguyên liệu, Tốc độ trục, Lịch sử sửa.
  - **Sản xuất · 生产** (chàm): Chọn ca, Chuyền sản xuất, Đổi mã, Nhập kế hoạch, Danh mục sản phẩm.
  - **Máy in · 喷码机** (xanh ngọc): Thông số, Tính toán, Tra dây, Hướng dẫn, Chuyền máy in (số đỏ khi có việc cần làm).
  - **Tài liệu · 资料** (cam): Tài liệu, Ghi chú, Ghi chú mới, Sửa PLC/HMI, Nhóm tài liệu, Xuất Excel.
- **Thanh dưới** 5 nút ngang nhau: Trang chủ · Chương trình · Sản xuất · Máy in · Tài liệu; nút đang mở mang màu của khu. Máy in có hàng nút con Thông số / Tính toán / Tra dây / Hướng dẫn; Tài liệu có Tài liệu / Ghi chú. Bấm lại nút khu thì về đúng màn con mở lần trước.
- **Tìm** chuyển lên thanh trên (có nút quay lại màn trước). **Cài đặt** mở từ hình tròn chữ cái; bỏ danh sách "Các mục" vì 4 khu đã có. Trên điện thoại, chấm xanh trên hình tròn chữ cái thay cho chữ "Đã đồng bộ", nút Cập nhật nằm trong Cài đặt (app vẫn tự tải lại 5 phút một lần) để tiêu đề không bị cắt.
- **Tốc độ trục**: chọn trục bằng **danh sách có ô tìm** (tìm theo tên, mã, chế độ, kiểu công thức, cả chữ Trung). Trục đang chọn hiện thẻ chi tiết: lệnh, vòng motor, vòng lô, tốc độ v, các số đã nhập, cảnh báo, nút Sửa số / Lưu thành trục riêng. Bảng tất cả trục vẫn còn, gập lại dưới cùng.
- **Rà lại bố cục**: thẻ đầu màn Chương trình gọn hơn, bỏ nút Tải bảng nổi che chữ (nút tải vẫn ở thẻ bảng chương trình); màn Sản xuất một tông màu, có hai nút Nhập kế hoạch và Danh mục sản phẩm ở trên; thanh bên máy tính chia theo 4 khu.

Nâng cấp: đăng lại `app-v1.41.0.html` (hoặc thư mục `docs/`). Máy chủ chỉ đổi số phiên bản, không bắt buộc dán lại Code.gs.

## Điểm mới của v1.40.0: Tốc độ trục lấy trục từ bảng chương trình đã tải

- Mục **Chương trình → Tốc độ trục · 轴速度** giờ tự lấy trục từ **bảng chương trình đã tải** của chuyền (sheet `J4伺服配置`, hoặc `伺服配置` kiểu cũ), cùng nguồn với **Tỉ lệ truyền động**. Không phải khai lại từng trục.
  - Trục đồng bộ (位置, 凸轮…) tính như **B · Servo dao / cam**: Z1/Z2 từ bánh răng, số sản phẩm mỗi vòng theo quy cách của sản phẩm đang chạy.
  - Trục tốc độ (速度, 张力, 定位, 输送) tính như **A · Servo kéo liệu**: D lô, Z1/Z2. Bảng không có chiều dài mỗi miếng L, nên app lấy L đã nhập ở tab Tốc độ của Tỉ lệ truyền động; chưa nhập thì **ước tính** L = π × D ÷ số sp mỗi vòng, hiện dấu **≈** và không hiện lệnh.
- Bấm một dòng để nhập L thật hoặc sửa số rồi **lưu riêng** cho trục đó (trang `TocDoTruc` như v1.36). Trục đã lưu cùng tên thì chỉ hiện bản đã lưu.
- Chuyền chưa có bảng chương trình, hoặc bảng không có sheet cấu hình servo, thì màn báo rõ lý do; vẫn tự khai được như trước.

Nâng cấp: đăng lại `app-v1.40.0.html` (hoặc thư mục `docs/`). Máy chủ chỉ đổi số phiên bản, không bắt buộc dán lại Code.gs.

## Các bản trước

Điểm mới của các bản v1.0.0 → v1.38.0 (cách dùng chi tiết của từng màn: thông số máy in, tra dây theo mạch, tính toán, Chương trình, tỉ số servo, kế hoạch ca…) nằm ở [`LICH-SU.md`](LICH-SU.md).

## Quy ước dữ liệu

- Không xoá dòng nào; mục bị xoá chỉ được đánh dấu `Xoa = 1`.
- Cột mới luôn thêm vào cuối.
- Chữ bắt đầu bằng `= + - @` được chèn dấu nháy để Sheet không hiểu nhầm là công thức.
- Repo để công khai: chỉ có dữ liệu mẫu `TEST-*`. Dữ liệu thật chỉ nằm trong Google Sheet/Drive riêng.

## Kiểm thử

```
npm test        # 58 bài kiểm thử máy chủ (chạy Code.gs trong máy chủ giả)
npm run e2e     # build + Playwright bấm 46 bước trên docs/demo.html, không được có lỗi JavaScript
```
