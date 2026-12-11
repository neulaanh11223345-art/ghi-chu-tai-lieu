# Ghi chú & Tra cứu tài liệu · 笔记与资料查询 (v1.35.0)

App riêng cho một người dùng: ghi chú ngay tại máy, tra cứu tài liệu (sổ tay, bản vẽ, quy trình), tra số dây điện theo bản vẽ, lưu thông số máy in theo từng chuyền và sản phẩm, tính DPI, tần số phun, delay, tra bảng chương trình PLC của từng chuyền, và tính tỉ số truyền servo theo biểu của từng chuyền.

- **iPhone:** dùng dạng PWA. Mở bằng Safari rồi chọn "Thêm vào Màn hình chính". Mất mạng vẫn xem và ghi được.
- **Máy tính:** mở cùng địa chỉ bằng trình duyệt. Màn hình từ 1024px trở lên có giao diện riêng (thanh bên trái, ô số liệu lớn); điện thoại giữ nguyên giao diện cũ.
- **Dữ liệu:** lưu trong **Google Sheet**, đọc và ghi qua Google Apps Script. Tệp tài liệu và ảnh nằm trong Google Drive của chủ sheet, để **riêng tư**, không ai có link xem trực tiếp.
- **Ngôn ngữ:** song ngữ Việt · 中文. Bạn gõ tiếng Việt, app tự dịch sang tiếng Trung. Bản dịch nào bạn đã sửa tay thì app không dịch đè lên nữa.

> **Tài liệu mật:** sổ tay của nhà cung cấp ghi "Confidential Information", còn repo này để công khai. Vì vậy code và bản xem thử chỉ có dữ liệu mẫu `TEST-*`. Sổ tay thật, bản vẽ thật và bảng dây thật chỉ tải lên qua app, nằm trong Google Sheet/Drive riêng của bạn.

## Các file

| File | Dùng để |
|---|---|
| `Code.gs-v1.35.0.txt` | Mã máy chủ, dán vào Apps Script của Google Sheet |
| `app-v1.35.0.html` | App thật, gói trong một file (giống `docs/index.html`) |
| `demo-v1.35.0.html` | Bản xem thử chạy hẳn trong trình duyệt, có máy chủ giả và dữ liệu mẫu `TEST-*` |
| `docs/` | Bộ PWA để đăng lên GitHub Pages: `index.html` (app thật), `demo.html` (bản xem thử), `sw.js`, `manifest.webmanifest`, `icons/` |
| `src/` | Mã nguồn: `app.html`, `Code.gs`, `sw.js`, `config.json` (link máy chủ, phiên bản), `demo/`, `icons/` |
| `tools/build.mjs` | Ghép `src/` thành các file trên: `node tools/build.mjs` (bản cũ ở thư mục gốc tự chuyển vào `ban-cu/`) |
| `tests/` | `npm test`: kiểm thử máy chủ. `npm run e2e`: bấm thử toàn bộ luồng trên bản xem thử |
| `ban-cu/` | Các bản trước (v1.0.0 → v1.34.0), giữ lại để đối chiếu hoặc quay lại khi cần |
| `LICH-SU.md` | Điểm mới của từng bản trước (v1.0.0 → v1.33.0) |

> Chỉ sửa trong `src/`, rồi chạy `node tools/build.mjs`. Không sửa thẳng các file do lệnh này tạo ra.

## Xem thử ngay

Mở `docs/demo.html` (hoặc `demo-v1.35.0.html`) bằng trình duyệt và đăng nhập bằng PIN **111111**.

- Muốn thử khi mất mạng: **Thêm → Giả lập mất mạng**.
- Bản xem thử chỉ dịch được vài câu mẫu, ví dụ "Thay lọc mực", "Kiểm tra áp suất meniscus", "Mass chung", "Nối đất".

## Cài đặt (lần đầu)

1. Tạo **Google Sheet mới** (để trống), rồi vào **Tiện ích mở rộng → Apps Script**.
2. Xoá mã có sẵn, dán toàn bộ `Code.gs-v1.35.0.txt`, rồi bấm **Lưu**.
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
6. Mở app lần đầu, dán link `/exec` vào, rồi đăng nhập bằng PIN 111111. App sẽ nhắc bạn đổi PIN: vào **Thêm → Đổi PIN**.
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

Thanh dưới có 5 nút: **Trang chủ · Ghi chú · Tìm (nút tròn ở giữa) · Máy in · Thêm**. Trên máy tính, thanh dưới thành **thanh bên trái** liệt kê thẳng mọi màn (Trang chủ, Tìm kiếm, Ghi chú; Sản xuất, Chương trình; Thông số, Tính toán, Tra dây, Hướng dẫn; Tài liệu, Cài đặt). Tài liệu, Chương trình và phần cài đặt nằm trong **Thêm** (Tài liệu, Chương trình có ô riêng ở Trang chủ). Bấm hình tròn chữ cái ở góc phải trên cũng mở **Thêm**.

| Màn | Làm gì |
|---|---|
| **Trang chủ · 首页** | Lời chào, ngày; mục **Sản xuất** (Chọn ca sản xuất, Chuyền sản xuất, Thay đổi mã sản phẩm, nút **Nhập kế hoạch**); các lần **Sửa PLC/HMI** gần đây; 6 ô **Lối tắt** (bấm vào mở thẳng phần đó); ghi chú gần đây |
| **Tìm · 搜索** | Một ô tìm chung cho ghi chú, tài liệu, số dây và mạch điện. Gõ không dấu cũng được ("loc muc"), gõ chữ Trung cũng được |
| **Ghi chú · 笔记** | Tiêu đề, nội dung, thẻ, mã máy và tối đa 6 ảnh chụp tại chỗ (ảnh tự thu nhỏ). Lọc theo thẻ. Lúc mất mạng vẫn ghi và sửa được |
| **Tài liệu · 资料** | Tải lên PDF, Word, Excel hoặc ảnh (tối đa 25 MB), hoặc dán link Google Drive cho tệp lớn hơn. Một tài liệu có nhiều phiên bản, và đúng một bản **Đang hiệu lực**. Bấm **Lưu xem khi mất mạng** để mở được cả khi không có sóng |
| **Máy in · 喷码机** | Gom ba màn của máy in phun, chọn ở thanh trên: **Thông số**, **Tính toán**, **Tra dây** |
| **Chương trình · PLC程序** | Chọn chuyền sản xuất (16 chuyền, danh sách riêng với máy in). Chia thành các **ô mục**: **Kiểm tra I/O** (gõ đúng địa chỉ như `M570` là ra ngay địa chỉ đó ứng với gì, kèm ghi chú và lịch sử), **Tỉ lệ truyền động** (v1.9–1.10) và **Tham số driver** (v1.10) |
| ↳ **Thông số** | Thông số máy in theo chuyền → sản phẩm, chia đúng các màn hình bộ điều khiển Merlin D CE. Mỗi lần đổi là một lần ghi mới có ngày và lý do (chi tiết: `LICH-SU.md`, v1.1.0) |
| ↳ **Tra dây** | Tra theo **mạch**: gõ hàng kẹp, cầu chì, mã cáp hoặc điện áp là ra cả đường đi và dây về; gõ số dòng là ra tờ nào. Vẫn tìm theo số dây, điểm đầu/cuối, tín hiệu như cũ. Nút **Mở bản vẽ** mở thẳng PDF ở đúng trang (chi tiết: `LICH-SU.md`, v1.6.0) |
| ↳ **Tính toán** | Bảng tính Encoder / Delay / Alignment của nhà cung cấp, đúng từng công thức. Nhập các ô xanh, ra delay JA1–8 để nhập máy, so với JA đang đặt trên máy; lưu theo từng đầu in, có lịch sử |
| **Thêm · 更多** | Tài liệu, Chương trình, Tra dây, Tính toán; phiên bản app + nút **Cập nhật**; hàng chờ gửi; xuất Excel song ngữ, **Chuyền máy in** (9 chuyền), nhóm tài liệu, nhật ký sửa đổi; **Nối với app Bảo dưỡng** (đồng bộ dữ liệu, địa chỉ mở nhanh); đổi PIN, đăng xuất |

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

## Điểm mới của v1.35.0: giao diện máy tính sáng, thoáng

Chỉ đổi khi mở trên **máy tính** (màn từ 1024px). Điện thoại giữ nguyên.

- **Thanh bên trái** nền trắng thay thanh dưới: biểu tượng nét mảnh, tên song ngữ, mục đang mở nền xanh nhạt. Các màn được chia nhóm **Sản xuất**, **Máy in**, **Khác**. Bốn màn Máy in mở thẳng từ thanh bên, không còn hàng nút con ở đầu trang.
- **Thanh trên**: tiêu đề lớn song ngữ, trạng thái **Trực tuyến · 在线**, giờ cập nhật lần cuối, tên người dùng. Bấm tên để mở Cài đặt.
- **Trang chủ**:
  - ảnh nền dây chuyền in phun (hình vẽ, không phải ảnh thật) với lời chào, ngày và trạng thái đồng bộ app Bảo dưỡng;
  - 6 ô số liệu nền trắng số lớn: Chuyền đang chạy, Đổi mã ca này, Cần bổ sung, Chuyền có thông số, Sửa PLC/HMI 7 ngày, Ghi chú 7 ngày. Số **đỏ** khi cần chú ý;
  - **Sản xuất theo ca**: 3 ca, ca đang chạy tô xanh, mọi chuyền kèm sản phẩm đang chạy (bấm để mở chương trình chuyền đó);
  - **Ghi chú trong tuần**: ghi chú và lần sửa PLC/HMI từ thứ Hai đến Chủ nhật, có nút lùi tuần và **Tuần này**;
  - **Cần bổ sung**: 5 mục đầu của chuông, có nút bổ sung ngay;
  - **Lối tắt**: 9 ô vuông (Ghi chú mới, Ghi sửa PLC, Tìm kiếm, Tài liệu, Chương trình, Thông số, Tính toán, Tra dây, Hướng dẫn).
- Màn **Sản xuất** và thẻ đầu màn **Chương trình** dùng nền trắng; màu chỉ còn cho trạng thái.

Nâng cấp: đăng lại `app-v1.35.0.html` (hoặc thư mục `docs/`). Máy chủ chỉ đổi số phiên bản, không bắt buộc dán lại Code.gs.

## Điểm mới của v1.34.0: Máy in chia mục rõ, chuông nhắc thiếu, tự cập nhật

- **Tự cập nhật:** mở app là tải dữ liệu mới, sau đó cứ **5 phút** tải lại một lần, và tải lại khi quay về app sau hơn 1 phút. Dữ liệu ghi thẳng vào Google Sheet (từ máy khác, hoặc sửa tay trong sheet) hiện lên mà không phải bấm Cập nhật. Nếu đang mở một hộp hoặc đang gõ, app chỉ tải ngầm và vẽ lại màn sau khi đóng hộp, nên không mất chữ đang gõ.
- **Chuông 🔔 trên thanh đầu** (mọi màn): số trên chuông là số việc còn thiếu để một sản phẩm đi xuyên suốt **Kế hoạch ca → chương trình PLC → sản phẩm máy in → thông số máy in**. Bấm chuông ra danh sách chia theo nhóm, mỗi dòng có nút đi thẳng tới chỗ cần sửa:
  - Kế hoạch → PLC: mã trong kế hoạch ca chưa khớp sản phẩm nào, hoặc chuyền có kế hoạch mà chưa có sản phẩm PLC đang chạy.
  - Máy in: chuyền chưa chọn sản phẩm máy in, sản phẩm đang chạy chưa có thông số.
  - Phần cứng máy in: chuyền thiếu encoder / con lăn.
  - Kết nối app Bảo dưỡng: bảng kế hoạch chung lỗi hoặc mất kết nối.
- **Máy in → danh sách chuyền** chia mục: hai số đầu trang (chuyền đang chạy / tổng, chuyền đã có thông số), rồi **Đang chạy**, **Chưa chọn sản phẩm**, **Công cụ** (So sánh thông số, Encoder & con lăn). Mỗi chuyền là một thẻ: tên, trạng thái đủ / thiếu, sản phẩm, vạch chia · DPI · số sp/phút · kHz. Máy tính bảng / máy tính xếp 2 cột.
- **Màn một chuyền:** trên cùng là **chuỗi sản phẩm** 4 bước (Kế hoạch ca, Chương trình PLC, Máy in, Thông số), bước nào thiếu thì báo vàng. Dưới là sản phẩm đang chạy, rồi 3 thẻ: **Sản phẩm** (các sản phẩm khác, thêm mới), **Lịch sử** (mọi lần đổi kèm khoảng ngày), **Phần cứng** (encoder, con lăn, đầu in).

Nâng cấp: đăng lại `app-v1.34.0.html` (hoặc thư mục `docs/`). Máy chủ chỉ đổi số phiên bản, không bắt buộc dán lại Code.gs.

## Các bản trước

Điểm mới của các bản v1.0.0 → v1.32.0 (cách dùng chi tiết của từng màn: thông số máy in, tra dây theo mạch, tính toán, Chương trình, tỉ số servo, kế hoạch ca…) nằm ở [`LICH-SU.md`](LICH-SU.md).

## Quy ước dữ liệu

- Không xoá dòng nào; mục bị xoá chỉ được đánh dấu `Xoa = 1`.
- Cột mới luôn thêm vào cuối.
- Chữ bắt đầu bằng `= + - @` được chèn dấu nháy để Sheet không hiểu nhầm là công thức.
- Repo để công khai: chỉ có dữ liệu mẫu `TEST-*`. Dữ liệu thật chỉ nằm trong Google Sheet/Drive riêng.

## Kiểm thử

```
npm test        # 57 bài kiểm thử máy chủ (chạy Code.gs trong máy chủ giả)
npm run e2e     # build + Playwright bấm 44 bước trên docs/demo.html, không được có lỗi JavaScript
```
