# Ghi chú & Tra cứu tài liệu · 笔记与资料查询 (v1.64.6)

App riêng cho một người dùng: ghi chú ngay tại máy, tra cứu tài liệu (sổ tay, bản vẽ, quy trình), tra số dây điện theo bản vẽ, lưu thông số máy in theo từng chuyền và sản phẩm, tính DPI, tần số phun, delay, tra bảng chương trình PLC của từng chuyền, và tính tỉ số truyền servo theo biểu của từng chuyền.

- **iPhone:** dùng dạng PWA. Mở bằng Safari rồi chọn "Thêm vào Màn hình chính". Mất mạng vẫn xem và ghi được.
- **Máy tính:** mở cùng địa chỉ bằng trình duyệt. Màn hình từ 1024px trở lên có giao diện riêng (thanh bên trái, ô số liệu lớn); điện thoại giữ nguyên giao diện cũ.
- **Dữ liệu:** lưu trong **Google Sheet**, đọc và ghi qua Google Apps Script. Tệp tài liệu và ảnh nằm trong Google Drive của chủ sheet, để **riêng tư**, không ai có link xem trực tiếp.
- **Ngôn ngữ:** song ngữ Việt · 中文. Bạn gõ tiếng Việt, app tự dịch sang tiếng Trung. Bản dịch nào bạn đã sửa tay thì app không dịch đè lên nữa.

> **Tài liệu mật:** sổ tay của nhà cung cấp ghi "Confidential Information", còn repo này để công khai. Vì vậy code và bản xem thử chỉ có dữ liệu mẫu `TEST-*`. Sổ tay thật, bản vẽ thật và bảng dây thật chỉ tải lên qua app, nằm trong Google Sheet/Drive riêng của bạn.

## Các file

| File | Dùng để |
|---|---|
| `Code.gs-v1.64.6.txt` | Mã máy chủ, dán vào Apps Script của Google Sheet |
| `app-v1.64.6.html` | App thật, gói trong một file (giống `docs/index.html`) |
| `demo-v1.64.6.html` | Bản xem thử chạy hẳn trong trình duyệt, có máy chủ giả và dữ liệu mẫu `TEST-*` |
| `docs/` | Bộ PWA để đăng lên GitHub Pages: `index.html` (app thật), `demo.html` (bản xem thử), `sw.js`, `manifest.webmanifest`, `icons/`, `lib/` (three.js r147 cho màn Mô hình 3D, giấy phép MIT) |
| `docs/linh-kien/` | App riêng **Tra linh kiện điện tử** (tra linh kiện, bảng mạch, lắp ráp 3D, mô phỏng). File tĩnh, không dùng máy chủ; sửa trực tiếp trong thư mục này, dữ liệu ở `data.js` |
| `src/` | Mã nguồn: `app.html`, `may3d.js` (phần dựng hình 3D, lệnh ghép đưa vào app), `Code.gs`, `sw.js`, `config.json` (link máy chủ, phiên bản), `demo/`, `icons/`, `lib/` |
| `tools/build.mjs` | Ghép `src/` thành các file trên: `node tools/build.mjs` (bản cũ ở thư mục gốc tự chuyển vào `ban-cu/`) |
| `tests/` | `npm test`: kiểm thử máy chủ. `npm run e2e`: bấm thử toàn bộ luồng trên bản xem thử. `npm run e2e3d`: bấm thử màn Mô hình 3D |
| `ban-cu/` | Các bản trước (v1.0.0 → v1.42.0), giữ lại để đối chiếu hoặc quay lại khi cần |
| `LICH-SU.md` | Điểm mới của từng bản trước (v1.0.0 → v1.42.0) |

> Chỉ sửa trong `src/`, rồi chạy `node tools/build.mjs`. Không sửa thẳng các file do lệnh này tạo ra.

## Xem thử ngay

Mở `docs/demo.html` (hoặc `demo-v1.64.6.html`) bằng trình duyệt và đăng nhập bằng PIN **111111**.

- Muốn thử khi mất mạng: **Cài đặt → Giả lập mất mạng**.
- Bản xem thử chỉ dịch được vài câu mẫu, ví dụ "Thay lọc mực", "Kiểm tra áp suất meniscus", "Mass chung", "Nối đất".

## Cài đặt (lần đầu)

1. Tạo **Google Sheet mới** (để trống), rồi vào **Tiện ích mở rộng → Apps Script**.
2. Xoá mã có sẵn, dán toàn bộ `Code.gs-v1.64.6.txt`, rồi bấm **Lưu**.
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
| **Trang chủ · 首页** | Lời chào, ngày, cảnh báo; **4 ô biểu tượng** (v1.42), bấm ô thì mở danh mục các mục của khu đó |
| **Sản xuất · 生产** | Chọn ca sản xuất, Chuyền sản xuất, Thay đổi mã sản phẩm; nút **Nhập kế hoạch** và **Danh mục sản phẩm** |
| ↳ **Mô hình 3D · 3D模型** | Toàn cảnh các xưởng với mọi chuyền; bấm một chuyền để mở máy, xem từng đoạn, từng cụm kèm thông số (v1.55, xem [Mô hình 3D của chuyền](#mô-hình-3d-của-chuyền)) |
| **Tìm · 搜索** | Một ô tìm chung cho ghi chú, tài liệu, số dây và mạch điện. Gõ không dấu cũng được ("loc muc"), gõ chữ Trung cũng được |
| **Tài liệu · 资料** (khu) | Hai màn con chọn ở thanh trên: **Tài liệu** và **Ghi chú** |
| ↳ **Ghi chú · 笔记** | Tiêu đề, nội dung, thẻ, mã máy và tối đa 6 ảnh chụp tại chỗ (ảnh tự thu nhỏ). Lọc theo thẻ, nút **Xuất Excel** xuất đúng danh sách đang lọc (v1.37). Lúc mất mạng vẫn ghi và sửa được |
| ↳ **Tài liệu · 资料** | Tải lên PDF, Word, Excel hoặc ảnh (tối đa 25 MB), hoặc dán link Google Drive cho tệp lớn hơn. Một tài liệu có nhiều phiên bản, và đúng một bản **Đang hiệu lực**. Bấm **Lưu xem khi mất mạng** để mở được cả khi không có sóng |
| **Chương trình · PLC程序** | Chọn chuyền sản xuất (16 chuyền, danh sách riêng với máy in). Chia thành các **ô mục**: **Thông số HMI** (v1.52), **Kiểm tra I/O** (gõ đúng địa chỉ như `M570` là ra ngay địa chỉ đó ứng với gì, kèm ghi chú và lịch sử), **Tỉ lệ truyền động** (v1.9–1.10), **Tham số driver** (v1.10), **Cuộn nguyên liệu** (v1.29) và **Tốc độ trục** (v1.36; v1.43 thêm ô đường kính lô ra tốc độ mặt lô mm/s, m/ph) |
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

### Mô hình 3D của chuyền

Mỗi chuyền một file mô hình `.json`, dựng từ bản vẽ tổng thể của đúng máy đó. App không có sẵn mô hình nào: hình và số của máy đều nằm trong file bạn nhập.

1. Vào **Sản xuất → Mô hình 3D**, chọn chuyền, bấm **Nhập file mô hình**.
2. App đọc và kiểm file ngay trên máy, hiện tên máy, kích thước, số đoạn, số cụm. File sai thì báo chỗ sai và không cho lưu.
3. Bấm **Lưu vào app**. File nằm trong **Tài liệu** (Google Drive riêng) với thẻ `3D` và mã chuyền. Nhập lại cho cùng một chuyền thì thành phiên bản mới, bản cũ vẫn giữ.

- Chỗ đứng của máy: bấm **Xếp vị trí máy** ở cuối bảng bên của toàn cảnh, ghi số chuyền theo đúng thứ tự trong xưởng, từ đầu dãy (`01 > 02 > 03`), chọn đầu dãy nằm phía nào, đầu máy nào quay vào lối đi giữa. App lưu thành một file trong **Tài liệu** với thẻ `Mặt bằng 3D`. Chưa ghi thì chuyền xếp vào xưởng theo mục **Vị trí** bên app Bảo dưỡng, theo số chuyền.
- **Kín màn hình**: khung 3D phủ kín màn. Trên điện thoại hình nằm ngang để xem rõ hơn; máy không cho app xoay màn hình (iPhone) thì app xoay khung hình, cầm ngang máy là xem được. Mở ra chỉ còn hình: chạm vào cụm nào thì tên cụm đó hiện nhỏ ở góc dưới. Bấm **Chú thích** thì hiện thêm thanh chọn đoạn, nhãn tên và bảng thông số, bấm lại là ẩn. Bấm **Thu về** hoặc phím Esc để trở lại.
- **Mặt sau**: máy nào dựng cả truyền động phía sau thì có nút này. Bấm là đứng ra sau máy xem mô tơ, dây đai của từng trục. Xem một đoạn từ phía sau thì tủ điện, máy keo đứng rời tạm ẩn cho khỏi che; bấm vào tên chúng trong bảng là hiện lại; tủ có cửa quay vào máy thì hình đứng ở lối đi nhìn thẳng vào mặt cửa, máy tạm ẩn (v1.62). Khung cuộn đứng trước máy cũng vậy: xem một đoạn hay một cụm từ phía trước thì tạm ẩn (v1.61).
- **Ống gió**: máy nào dựng đường ống gió, quạt thì có nút này, bật sẵn. Tắt đi thì máy hiện to hơn.
- **Cửa sau**, **Mở cửa sau**: máy nào dựng khung cửa phía sau thì khi đứng ở mặt sau có thêm hai nút này. Nút đầu hiện hay ẩn cả khung cửa, nút sau mở hay đóng các cánh. Cửa đang đóng mà xem một đoạn, hoặc xem một cụm khác ở phía sau, thì khung cửa tạm ẩn để thấy mô tơ, dây đai (v1.62).
- Chạy / dừng lấy theo **kế hoạch ca đang làm**, không phải số đo từ máy.
- Muốn tự viết file: cách ghi nằm ở đầu `src/may3d.js`, ví dụ đủ các lệnh là hàm `moHinhMau` trong `src/demo/demo-extra.js`.
- File mô hình thật có số đo của bản vẽ nên **không đưa vào repo này** (`.gitignore` đã chặn `mo-hinh-3d-*.json` và `mat-bang-*.json`).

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

## Điểm mới của v1.64.6: Bấm chọn quạt gió thì góc nhìn không bị ống che

- Mục **Mô hình 3D**: chọn một quạt hay một đường ống gió trong bảng mà góc nhìn quen thuộc bị che thì app tự đi vòng ra góc nhìn rõ. Trước đây app chỉ tính hai đầu của khúc ống thẳng là vật che, nên có quạt vẫn bị một ống đứng to chắn ngay trước mặt. Nay app tính cả thân ống.
- App tự làm, file mô hình giữ nguyên, không phải nhập lại.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.64.5: Bánh xếp chồng có gói nằm trong khe

- Mục **Mô hình 3D**: gói đi vào bánh xếp chồng thì nằm lọt trong khe của bánh, quay theo bánh, rồi đứng thẳng thành chồng trên băng ra.
- Cho người dựng file mô hình: luồng miếng chạy ghi thêm được `nghieng` (độ) khi miếng nằm lệch so với hướng chạy. App bản cũ đọc file này vẫn mở được, chỉ là gói trong khe chưa đúng góc.
- File mô hình đang có vẫn dùng như cũ. Muốn thấy bánh xếp chồng kiểu mới thì dùng bản mô hình mới của máy.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.64.4: Xem tủ điện, máy biến áp không còn bị ống gió che

- Mục **Mô hình 3D**: chọn tủ điện hay máy biến áp thì app đứng ở lối đi nhìn thẳng vào mặt chính, máy tạm ẩn. Nay ống gió cũng tạm ẩn cùng máy, vì ống hút lớn thường đi ngang ngay trước mặt tủ. Xoay ra phía sau tủ, hay thôi chọn, thì máy và ống gió hiện lại.
- Dải vải, dây băng chỉ đi sát qua một lô mà không tì vào lô thì đi thẳng qua. Trước đây có chỗ bị vẽ quấn trọn một vòng quanh lô.
- App tự làm, file mô hình giữ nguyên, không phải nhập lại.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.64.3: Miếng sản phẩm cong theo lô, cầu thang không che đoạn đầu máy

- Mục **Mô hình 3D**: miếng sản phẩm, miếng dán đi qua lô hay bánh thì cong ôm theo như thật. Trước đây miếng nào cũng phẳng nên ở lô nhỏ chìa ra như lưỡi dao. Miếng đang nằm trên mâm phẳng của bánh xoay thì vẫn phẳng.
- Cầu thang bắt đầu sát máy nhưng vươn hẳn ra phía trước cũng tính là đồ **Đứng trước máy**: xem một đoạn thì cầu thang tạm ẩn cho khỏi che. Bấm vào tên cầu thang thì hiện lại, hình ra đứng ở góc thấy trọn cả thang.
- App tự làm, file mô hình giữ nguyên, không phải nhập lại.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.64.2: Chọn quạt thì tự đứng ở góc nhìn thấy quạt

- Mục **Mô hình 3D**: chọn một quạt gió, thùng lọc bụi hay hộp gió trong bảng mà góc nhìn quen thuộc bị ống to hoặc máy khác che, app tự đi vòng ra góc thấy rõ nhất. Không bị che thì vẫn đứng ở góc cũ.
- Đường ống dài và các cụm trên máy nhìn như trước. File mô hình giữ nguyên, không phải nhập lại.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.64.1: Nhìn xa không còn thủng tấm ở đồ đứng rời

- Mục **Mô hình 3D**: khi nhìn cả máy, app vẽ hình gọn cho nhẹ. Hình gọn này bỏ mặt sau của mọi tấm cắt, nên tủ, máng cáp và máy đứng rời nhìn từ một phía bị thủng, thấy cả ruột bên trong. Nay các tấm của đồ đứng rời và cánh cửa đang mở giữ đủ hai mặt.
- File mô hình giữ nguyên, không phải nhập lại.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.64.0: Mật khẩu ẩn sẵn ở mọi ô thiết bị

- Mục **Thiết bị · Mật khẩu**: ô HMI, màn TV, điều khiển chuyển động cũng ẩn mật khẩu (`••••••`) như ô PLC. Bấm vào khung mật khẩu thì hiện, bấm lại thì ẩn.
- Bảng chi tiết vẫn hiện mật khẩu và nút Chép như trước.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.63.0: Mật khẩu ô PLC ẩn sẵn, bấm vào mới hiện

- Mục **Thiết bị · Mật khẩu**: trên ô **PLC**, hai dòng mật khẩu đọc (Đ) và ghi (G) hiện `••••••`. Bấm vào khung mật khẩu thì hiện, bấm lại thì ẩn. Sang màn khác hoặc mở lại app thì ẩn lại.
- Ô HMI, màn TV, điều khiển chuyển động vẫn hiện mật khẩu như trước. Bảng chi tiết (bấm vào phần khác của ô) vẫn hiện mật khẩu và nút Chép.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.62.0: Khung cửa phía sau máy, mở đóng được

- Máy có dựng khung cửa phía sau thì khi bấm **Mặt sau** sẽ thấy đúng như ngoài xưởng: khung, các cánh cửa có ô kính, tủ điện gắn trong khung.
- Nút **Mở cửa sau**: các cánh mở ra, nhìn thấy mô tơ, dây đai bên trong. Bấm lại là đóng. Nút **Cửa sau**: ẩn hoặc hiện cả khung cửa.
- Cửa đang đóng mà xem một đoạn, hoặc xem một trục truyền động, thì khung cửa tạm ẩn để không che. Bấm vào tên cửa trong bảng thì hiện lại.
- Mỗi đoạn cửa là một cụm bấm vào được, có số cánh, tủ điện, nút dừng khẩn. Thêm loại cụm **Cửa sau, khung che**.
- Bấm vào **Tủ điện** thì hình quay vào đúng mặt cửa tủ như đang đứng ở lối đi sau máy, thân máy tạm ẩn cho khỏi che. Xoay ra sau lưng tủ thì máy hiện lại.
- File mô hình có thêm lớp `['nen', 4]` và lệnh `k` (cánh cửa quay quanh bản lề), ghi `phienBan: 4`; cụm tủ điện ghi thêm được `mat: 1`. File cũ không phải sửa gì. Số điểm vẽ cho phép trong một file tăng từ 120.000 lên 180.000.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.61.0: Khung cuộn đứng trước máy không che hình

- Máy có khung cuộn hay tủ đứng rời phía trước: xem cả máy thì thấy đủ. Xem một đoạn hoặc một cụm từ phía trước thì các khung đó tạm ẩn, không che chỗ đang xem.
- Trong bảng của từng đoạn, đồ đứng trước máy nằm ở nhóm riêng **Đứng trước máy**. Bấm vào tên là khung hiện lại, hình tự ra đứng chếch sang phía nhìn rõ mặt khung.
- Xem một vật liệu thì khung cuộn vẫn hiện, để thấy vật liệu đi từ cuộn nào vào máy.
- Toàn cảnh xưởng: máy có khung đứng phía trước được chừa thêm chỗ ở phía trước, không chồng lên máy bên cạnh.
- App tự nhận khung nào đứng trước máy theo vị trí của nó, file mô hình không phải ghi thêm gì.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.60.0: Phóng to, thu nhỏ hình 3D thuận tay hơn

- Chụm hai ngón vào chỗ nào thì hình phóng đúng vào chỗ đó, chỗ đang xem nằm yên dưới ngón tay. Nhìn nghiêng, nhìn thẳng, mặt sau, ống gió hay toàn cảnh đều như vậy. Trước đây hình luôn phóng vào giữa khung nên nhìn nghiêng thì chỗ cần xem chạy mất.
- Kéo hai ngón là đi dọc theo máy, máy không trôi ra xa. Vừa chụm vừa kéo cùng lúc được.
- Chạm hai lần liền vào một chỗ thì phóng vào chỗ đó. Lúc chỉ còn hình, chạm chọn một cụm rồi bấm **+** thì cụm đó lại gần và về giữa khung.
- Thu nhỏ hết cỡ thì cả máy tự về vừa khung, không còn thành một chấm nhỏ.
- Đặt ngón tay lên nhãn hay lên nút nằm trên hình vẫn chụm, kéo được như chỗ khác.
- Máy tính: lăn chuột phóng vào chỗ con trỏ, chuột phải (hoặc giữ Shift) để đi dọc theo máy.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.59.0: Mặt sau máy và đường ống gió

- Nút **Mặt sau**: ra đứng phía sau máy, xem từng trục truyền động với mô tơ, puli, dây đai. Bấm vào trục nào thì hiện thông số của trục đó. Chọn cụm ở mặt nào thì hình tự quay về mặt đó.
- Nút **Ống gió**: hiện đường ống từ máy lên quạt đặt ở tầng 2. Mỗi quạt, mỗi đường ống là một cụm bấm vào được.
- Soi một đoạn từ phía sau thì tủ điện, máy keo đứng rời tạm ẩn để không che; bấm vào tên trong bảng thì hiện lại.
- Trong bảng của từng đoạn, cụm phía sau và ống gió được tách thành nhóm riêng. Thêm ba loại cụm: mô tơ dây đai, tủ điện, ống gió và quạt.
- File mô hình có thêm lớp `['nen', 3]` cho phần nằm ngoài khuôn máy. File cũ không phải sửa gì.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.58.0: Kín màn hình chỉ còn hình

- Bấm **Kín màn hình** là hình 3D tràn hết màn, không còn thanh chọn, nhãn, thước hay bảng thông số che hình. Máy hiện đủ màu thật, không làm mờ phần nào.
- Nút **Chú thích** bật tắt toàn bộ phần chữ: thanh chọn đoạn, nhãn tên, các nút lớp và bảng thông số. Bật tắt thì hình vẫn đứng đúng chỗ đang xem.
- Lúc chỉ còn hình, chạm vào một cụm thì tên cụm hiện nhỏ ở góc dưới; bấm vào tên đó mới mở bảng thông số của cụm.
- Đã tự xoay, phóng tới một chỗ rồi thì mở kín màn hình hoặc thu về vẫn giữ nguyên chỗ đó.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.57.0: Mô hình 3D dựng được đủ chi tiết của bản vẽ

- Một máy giờ dựng được vài nghìn chi tiết, đúng hình trên bản vẽ: dao, lô ép, băng tải, giá đỡ, tay đòn. Hình vẫn nhẹ để xem trên điện thoại: nhìn cả máy thì app vẽ bản gọn, lại gần thì tự đổi sang bản đủ nét. Chạm vào cụm ở mức nào cũng ra đúng thông số của cụm đó.
- Phần đứng vuông góc với máy (khung cuộn ngoài) hiện đúng hướng. Trong toàn cảnh, máy có khung đứng phía sau thì được chừa thêm chỗ, không chồng lên máy bên cạnh.
- File mô hình của các bản trước vẫn đọc được. File mới (`phienBan: 3`) cần app từ v1.57.0.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.56.0: Vị trí máy trong xưởng, xem 3D kín màn hình

- **Xếp vị trí máy**: ghi thứ tự các máy trong từng xưởng, toàn cảnh 3D xếp theo đúng thứ tự đó, hai xưởng đối diện nhau qua lối đi giữa. Mũi tên trên sàn chỉ chiều chạy của từng máy.
- **Kín màn hình**: khung 3D phủ kín màn, trên điện thoại hình nằm ngang. Bấm vào cụm nào thì bảng thông số của cụm đó mở ở bên phải.
- Mô hình dựng được tới từng chi tiết: tấm cắt theo biên dạng, chi tiết tiện, ống mềm, nhãn dán, đồng hồ, khung che phía ngoài (nút **Khung ngoài** để bật tắt). Máy chạy từ phải sang trái hiện đúng chiều.
- File mô hình của bản v1.55.0 vẫn đọc được. File mới (`phienBan: 2`) cần app từ v1.56.0.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.55.0: Mô hình 3D của các chuyền

- **Sản xuất → Mô hình 3D** (máy tính: thanh bên, mục Mô hình 3D): toàn cảnh các xưởng với mọi chuyền trong app. Kéo để xoay, chụm hai ngón hoặc lăn chuột để phóng, có nút **Nhìn từ trên**; chọn được từng xưởng.
- Chuyền đã nhập mô hình thì hiện đúng hình máy, chuyền chưa có thì hiện khối mờ **Chờ bản vẽ**. Số chuyền màu xanh là chạy, màu xám là dừng, theo kế hoạch ca đang làm.
- Mở một máy: xem theo **đoạn**, bấm từng **cụm máy** hoặc **cuộn vật liệu** ngay trên hình để xem thông số; tìm cụm theo loại. Bảng bên có luôn số liệu app đang có của chuyền: sản phẩm đang chạy, thông số HMI, máy in phun, PLC và mật khẩu, lần sửa chương trình gần nhất.
- **Nhập file mô hình** ngay trên màn này, mỗi chuyền một file, có phiên bản (cách làm: mục Mô hình 3D của chuyền ở trên). Bấm file đó trong Tài liệu thì mở thẳng hình.
- Mở một lần khi có mạng thì sau đó mất mạng vẫn xem được. Máy không vẽ được 3D vẫn xem được thông số.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`, có thêm thư mục `docs/lib/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.54.0: Tra lỗi mã lỗi PLC, servo, biến tần

- **Chương trình → Tra lỗi** (máy tính: thanh bên, mục Tra lỗi): gõ mã lỗi hiện trên màn hình là ra tên lỗi, nguyên nhân thường gặp và cách xử lý.
- Có 82 mã lỗi **PLC Mitsubishi MELSEC-Q** dòng QnU (Q06UDV, Q06UDEH…, cả lỗi hệ nhiều CPU khi chạy cùng Motion CPU), servo Mitsubishi MR-J4 · MR-JE, biến tần Mitsubishi FR, và bảng servo, biến tần của Inovance, Delta, Panasonic, Yaskawa (chép từ mục Tra lỗi của app Bảo dưỡng).
- Mã PLC gõ số (vd 4101) hoặc tên tiếng Anh trên GX Works2 (vd OPERATION ERROR). Lọc theo hãng và theo loại PLC · Servo · Biến tần.
- Các mã Mitsubishi có nguyên nhân và cách xử lý bằng **tiếng Việt và tiếng Trung**; hãng khác chỉ tiếng Việt.
- Ghi chú nào có nhắc mã lỗi thì hiện ngay dưới mã đó. Nút **Ghi chú lần gặp lỗi này** mở ghi chú mới, điền sẵn mã và tên lỗi.
- Nguồn mã PLC: QnUCPU User's Manual (Hardware Design, Maintenance and Inspection), phụ lục 1; lời giải thích viết lại ngắn.
- **Cách cập nhật**: đăng lại app (thư mục `docs/`), bấm ↻ Cập nhật. Code.gs chỉ đổi số phiên bản, không cần dán lại.

## Điểm mới của v1.53.0: ghi lần sửa thông số driver và monitor

- Ô **Lịch sử sửa** trong khu Chương trình có thêm hai nút **Ghi lần sửa Driver** và **Ghi lần sửa Monitor**, bên cạnh PLC và HMI. Cách ghi như lần sửa PLC: chọn chuyền, ghi đã sửa gì (trục / địa chỉ, giá trị cũ → mới, lý do), ngày sửa tự lấy lúc nhập, có ảnh và tự dịch sang tiếng Trung.
- Form ghi chú có thêm hai loại **Sửa driver** và **Sửa monitor**; gợi ý trong ô nhập đổi theo loại (driver: trục, thông số Pr…, cũ → mới; monitor: địa chỉ D/M…, cũ → mới).
- Lịch sử, trang chủ, ô chuyền và mục Ghi chú đếm và tô màu riêng cho từng loại (driver xanh lá, monitor cam).

Nâng cấp: dán `Code.gs-v1.53.0.txt` (máy chủ nhận thêm loại ghi chú `DRV`, `MON`; không thêm trang hay cột), rồi đăng lại app (thư mục `docs/`). Máy chủ cũ hơn 1.53.0 thì app báo cần dán Code.gs mới và chưa cho lưu lần sửa driver / monitor; PLC, HMI và các phần khác vẫn chạy.

## Điểm mới của v1.52.1: thanh dưới điện thoại không còn lệch

- Nút **+** nằm đúng giữa thanh dưới (trước đây lệch sang phải vì bên trái 3 ô, bên phải 2 ô chia đều).
- Biểu tượng các ô trên thanh dưới nằm cùng một hàng; ô có tên dài như **Chương trình** xuống 2 dòng nhưng biểu tượng không bị đẩy lên nữa. Chữ trên thanh dưới nhỏ đi 1 px cho vừa màn iPhone.
- Chỉ đổi thanh dưới trên điện thoại; các phần khác và giao diện máy tính giữ nguyên.

Nâng cấp: chỉ cần đăng lại app (thư mục `docs/`). `Code.gs` chỉ đổi số phiên bản, máy chủ 1.52.0 vẫn chạy được.

## Điểm mới của v1.52.0: thông số HMI theo sản phẩm và chuyền

Khu **Chương trình** có thêm ô **Thông số HMI · HMI参数**: lưu các màn trên HMI của máy khi chạy một sản phẩm, theo **cặp chuyền + sản phẩm**, để khi chuyền đổi sang sản phẩm đó thì tra lại ngay.

- **Màn servo (伺服控制):** từng đoạn (芯体段输送, ADL, 产品段输送…) với chiều dài kênh 通道长度; từng trục: số trục, tên Trung (kèm tên Việt), bật / tắt, vi chỉnh 微调. Ô **Dài** (长度显示 trên máy) app tự tính = chiều dài kênh + vi chỉnh. Trục không có ô chiều dài (dao, cam, encoder…) hiện "—". Trục tắt hiện màu xám.
- **Màn dạng bảng:** ví dụ 开卷调试参数 (mỗi vật liệu một dòng, các cột hệ số) hay 张力零点设置; kèm các nút bật / tắt dưới bảng (储料电位器, 二级摆杆…).
- **Tốc độ chuẩn** và tên màn HMI (HMI 01 / 02) ghi ở đầu bộ thông số.
- **Chọn sản phẩm:** mặc định là sản phẩm đang chạy của chuyền; danh sách đánh dấu ✓ sản phẩm đã có thông số.
- **Sửa / ghi lần mới:** bảng sửa có sẵn số đang lưu; thêm, bớt màn, đoạn, trục, cột, dòng. Trước khi lưu, app liệt kê thay đổi (ví dụ "芯体段输送 · 2-9 无尘纸一次牵引 · 微调: 8.00 → 8.50"), kèm lý do nếu muốn.
- **Lịch sử:** mỗi lần lưu là một dòng mới, không ghi đè. Xem lại bản cũ, dùng lại bản cũ, xoá lần lưu nhầm (chỉ đánh dấu xoá).
- **Chép:** chép cả bộ sang sản phẩm / chuyền khác rồi sửa; sản phẩm chưa có thì nhập theo **khung của chuyền** (giữ tên màn, đoạn, trục, xoá ô số).
- **Tra nhanh từ Sản xuất:** khu Sản xuất có mục **Thông số HMI** (mọi chuyền: sản phẩm đang chạy đã có thông số chưa); màn **Thay đổi mã sản phẩm** có nút mở thông số HMI của sản phẩm sắp đổi sang. Mục **Sản phẩm** của Chương trình gắn nhãn **HMI** cho sản phẩm đã có thông số.
- Dữ liệu ở trang mới **`ThongSoHMI`** trong Google Sheet (tự tạo). Repo chỉ có mẫu `TEST-*`.

Nâng cấp: dán `Code.gs-v1.52.1.txt` (máy chủ thêm trang `ThongSoHMI`, lệnh `hmiSave` / `hmiDelete`), rồi đăng lại app (thư mục `docs/`). Máy chủ cũ hơn 1.52.0 thì app báo cần dán Code.gs mới, các phần khác vẫn chạy.

## Điểm mới của v1.51.2: chỉ bảng bật lên to hơn

- Theo ý người dùng, bỏ phần làm to trang chủ và phóng to cả app của v1.51.1; trang chủ trở lại như v1.51.0.
- Chỉ giữ phần bảng bật lên trên máy tính (ví dụ bảng khu **Chương trình**): mở giữa màn hình, rộng hơn, ô công cụ, biểu tượng và chữ to hơn. Màn từ 1800 px, bảng còn rộng và to hơn nữa.
- Điện thoại giữ nguyên.

Nâng cấp: chỉ cần đăng lại app (thư mục `docs/`). `Code.gs` chỉ đổi số phiên bản, máy chủ 1.50.0 vẫn chạy được.

## Điểm mới của v1.51.1: giao diện máy tính to và rõ hơn

- Trên máy tính, bảng bật lên (ví dụ bảng khu **Chương trình**) mở ở giữa màn hình, rộng hơn; các ô công cụ, biểu tượng và chữ to hơn rõ rệt.
- Trang chủ dùng hết bề ngang hơn; khung chào, thẻ khu làm việc, ô chuyền ở **Sản xuất theo ca** và danh sách **Cần bổ sung** đều to chữ hơn.
- Màn rất rộng (từ 1800 px, như màn 2K, 4K) thì cả app tự phóng to để chữ không bị nhỏ.
- Điện thoại giữ nguyên.

Nâng cấp: chỉ cần đăng lại app (thư mục `docs/`). `Code.gs` chỉ đổi số phiên bản, máy chủ 1.50.0 vẫn chạy được.

## Điểm mới của v1.51.0: giao diện mới

- Giao diện kiểu mới cho cả điện thoại và máy tính: phần đầu màu than chì, nền xám ấm, thẻ trắng bo tròn, nút chính màu xanh ngọc.
- **Trang chủ:** khung chào màu tối (chào theo giờ, ngày, "Có N việc cần bổ sung"), thẻ **Nên làm trước** có vòng số lượng, nút xử lý việc đầu tiên và nút **Tất cả N**. Bốn khu làm việc thành thẻ trắng có biểu tượng, tên Việt to, tên Trung nhỏ, số việc cần làm.
- **Thanh dưới (điện thoại):** nút tròn **+** ở giữa mở bảng **Thêm mới**: ghi chú mới, ghi lần sửa PLC/HMI, thêm thiết bị, nhập kế hoạch ca.
- Nút lọc dạng viên thuốc (chọn thì màu than chì, có số đếm). Khung sản phẩm đang chạy ở Chương trình và Sản xuất màu tối trên điện thoại.
- **Máy tính:** thanh bên màu tối, khung chào hai cột, bốn khu làm việc trên một hàng.
- Chức năng giữ nguyên.

Nâng cấp: chỉ cần đăng lại app (thư mục `docs/`). `Code.gs` chỉ đổi số phiên bản, máy chủ 1.50.0 vẫn chạy được.

## Điểm mới của v1.50.1: hãng Weintek, giao diện gọn hơn

- Ô **Hãng** có thêm **Weintek** (màn HMI), phần mềm gợi ý **EasyBuilder Pro** (mở qua Utility Manager) và EasyBuilder 8000.
- Đổi hãng thì danh sách phần mềm của hãng đó lên đầu; ô phần mềm đang trống (hoặc là phần mềm của hãng khác) thì tự điền phần mềm đầu tiên của hãng mới.

- Giao diện Thiết bị · Mật khẩu gọn và đều hơn: bốn nút công cụ cùng cỡ, ô dây chuyền và ô thiết bị cùng khuôn (nhãn loại ngắn, khung mật khẩu riêng, IP ở cuối), mỗi máy là một khung riêng, nút **‹ Tất cả dây chuyền** để quay lại. Sửa lỗi tên "Thân dây chuyền" hiện ra mã HTML.
- Bảng chi tiết thiết bị: mật khẩu đọc / ghi lên đầu, chữ to, nút Đúng / Sai / Không đặt chia đều; thông tin còn lại thành bảng hai cột (trên điện thoại thành một cột).

Nâng cấp: chỉ cần đăng lại app (thư mục `docs/`). `Code.gs` chỉ đổi số phiên bản, máy chủ 1.50.0 vẫn chạy được.

## Điểm mới của v1.50.0: mật khẩu luôn hiện, chọn bằng ô

- **Mật khẩu luôn hiện** (app chỉ một người dùng): bỏ nút Hiện mật khẩu. Mật khẩu tải về cùng dữ liệu (trường `matKhau`) nên xem được cả khi mất mạng, và lưu trên máy này. Form sửa thiết bị hiện sẵn mật khẩu đang lưu. Lưu mật khẩu khi mất mạng thì xếp hàng chờ như các việc khác. Nhật ký sửa vẫn chỉ ghi "đổi mật khẩu", không ghi giá trị.
- **Chọn bằng ô:** màn Thiết bị · Mật khẩu mở ra là các **ô dây chuyền** chia theo xưởng (mã chuyền, thanh tiến độ, "x/y đủ"; xanh khi mọi thiết bị đủ, viền đỏ khi có mật khẩu sai). Bấm ô thì vào dây chuyền đó: Chuyền sản xuất / Đóng gói → Máy → **ô thiết bị** (loại, tên, hãng · model, mật khẩu đọc và ghi hiện sẵn, IP). Bấm ô thiết bị mở chi tiết: nút Chép, Đúng / Sai / Không đặt, Sửa, Ghi lần sửa CT. Hàng chip chuyền ở trên để đổi nhanh hoặc bấm "Tất cả" để quay lại.

Nâng cấp: dán `Code.gs-v1.50.0.txt` (máy chủ gửi kèm mật khẩu), rồi đăng lại `app-v1.50.0.html` (hoặc thư mục `docs/`).

## Điểm mới của v1.49.1: ô địa chỉ IP gõ được dấu chấm

- Ô **Địa chỉ IP** (thêm / sửa thiết bị) mở bàn phím có dấu chấm. Gõ dấu phẩy (bàn phím số tiếng Việt chỉ có dấu phẩy), dấu chấm Trung hay dấu cách giữa hai số thì app tự đổi thành dấu chấm.
- Lưu thì kiểm dạng IPv4 (`192.168.0.10`, mỗi số 0–255, có thể kèm `:cổng`; nhiều địa chỉ cách nhau bởi ` / ` hoặc `;`). Sai dạng thì báo, chưa lưu.
- Nhập Excel: ô IP kiểu `192,168,0,10` được đổi thành dấu chấm. Máy chủ cũng đổi như vậy.

Nâng cấp: dán `Code.gs-v1.49.1.txt`, rồi đăng lại `app-v1.49.1.html` (hoặc thư mục `docs/`).

## Điểm mới của v1.49.0: xếp thiết bị như app Bảo dưỡng, nhập thẳng file mật khẩu, xanh là đủ

- **Xếp như app Bảo dưỡng:** màn Thiết bị · Mật khẩu chia theo **Xưởng** (cột ViTri của trang Chuyen bên app Bảo dưỡng) → **Dây chuyền** → **Chuyền sản xuất / Đóng gói** → **Máy** → thiết bị. Mỗi dây chuyền là một khối gập, bấm mới mở; mỗi thiết bị là một dòng gọn (loại, tên, hãng · model · IP, hai ô **Đ** / **G** cho mật khẩu đọc / ghi), bấm dòng mới hiện mật khẩu và các nút.
- **Xanh là đủ:** thiết bị xanh khi có mật khẩu đọc và ghi (hoặc "Không đặt") và đã đối chiếu đúng. Máy, khối, dây chuyền, xưởng hiện "x/y đủ" và xanh khi mọi thiết bị đủ. Ô Đ / G: xanh đúng · cam chưa đối chiếu · đỏ sai · xám chưa có · gạch ngang không đặt. Hãng, model, IP, bản chương trình chỉ là "nên bổ sung", không làm mất màu xanh.
- **Nhập thẳng file Excel mật khẩu** (nút **Nhập file Excel mật khẩu**, đầu màn): chọn file mật khẩu đang dùng. App đọc trang chuyền sản xuất (dòng tiêu đề có 处理方式; cột chuyền gộp ô; 类别 触摸屏 / 电视屏 / 运动控制 / PLC n; mật khẩu đọc, ghi; IP; ghi chú; máy đóng gói số 1 / số 2) và trang mật khẩu máy đóng gói (tài khoản HMI, mật khẩu HMI, PLC, điều khiển chuyển động). Đọc cả **màu ô**: trước khi ghi, app liệt kê các màu có trong ô mật khẩu và chọn sẵn màu xanh lá là "đã đối chiếu đúng"; bỏ chọn hay chọn thêm màu được. Ô `/` là không đặt mật khẩu, ô trống giữ nguyên. Có bảng xem trước theo máy (mật khẩu hiện `••••`). File được đọc ngay trên máy và gửi thẳng lên Google Sheet; mật khẩu không vào dữ liệu lưu trên điện thoại.
- Máy đóng gói số 1 / số 2 khớp với máy đóng gói của chuyền trong app Bảo dưỡng theo thứ tự mã; chưa có thì đặt tên "Máy đóng gói số n VKYxx". Cột IP dùng chung cho hai máy đóng gói thì ghi vào ghi chú. Ô máy đóng gói chỉ có một mật khẩu nên nhập vào mật khẩu đọc. `VKYC04` / `VKYC4` hiểu là `VKY16`.
- Bảng do nút Xuất Excel tạo vẫn nhập được như v1.48.

Nâng cấp: dán `Code.gs-v1.49.0.txt` (máy chủ gửi thêm xưởng của từng chuyền), rồi đăng lại `app-v1.49.0.html` (hoặc thư mục `docs/`).

## Điểm mới của v1.48.0: thiết bị và mật khẩu PLC / HMI theo từng máy

Khu **Chương trình** có thêm màn **Thiết bị · Mật khẩu** (điện thoại: nút thứ hai ở hàng nút của khu; máy tính: thanh bên trái).

- **Theo máy của app Bảo dưỡng:** mỗi máy (thân dây chuyền `VKYxx`, máy đóng gói, máy đóng bao…) có các thiết bị: **PLC**, **HMI**, **màn TV**, **điều khiển chuyển động**, **khác**. Mỗi thiết bị ghi hãng (Mitsubishi và hãng khác), model, phần mềm, địa chỉ IP, tài khoản HMI, cách xử lý, bản chương trình hiện tại, ghi chú.
- **Tạo theo app Bảo dưỡng:** lấy danh sách chuyền và máy đóng gói / đóng bao từ file Google Sheet của app Bảo dưỡng (đã nối ở Cài đặt), tạo sẵn HMI, màn TV, điều khiển chuyển động, PLC 1 cho từng chuyền và HMI, PLC cho từng máy đóng gói. Máy đã có thiết bị thì bỏ qua.
- **Mật khẩu đọc / ghi chương trình:** người dùng tự nhập trong app. Mật khẩu lưu ở trang riêng **`MatKhauCT`** (app tự ẩn trang này) trong Google Sheet, **không** nằm trong dữ liệu tải về điện thoại. Bấm **Hiện mật khẩu** thì app mới hỏi máy chủ; 60 giây sau tự ẩn; mỗi lần xem được ghi nhật ký (không ghi giá trị). Nhật ký sửa chỉ ghi "đổi mật khẩu đọc / ghi". Người mở được file Google Sheet vẫn xem được trang `MatKhauCT`. Lưu mật khẩu cần có mạng (không xếp vào hàng chờ trên máy).
- **Đối chiếu:** dưới mỗi mật khẩu có nút **Đúng / Sai / Không đặt**; bấm lại nút đang chọn thì về **Chưa kiểm**. Lưu ngày và người đối chiếu. Đổi mật khẩu thì trạng thái của mật khẩu đó về Chưa kiểm.
- **Thiếu dữ liệu:** liệt kê máy (theo app Bảo dưỡng) chưa khai thiết bị nào, và thiết bị còn thiếu hãng, model, IP, mật khẩu, chưa đối chiếu, mật khẩu sai, chưa có bản chương trình.
- **Lịch sử sửa chương trình:** mỗi lần sửa một dòng: ngày, người sửa, lý do, đã sửa gì (tự dịch sang tiếng Trung), bản trước → bản sau, đã sao lưu ở đâu. Bản sau của lần sửa mới nhất thành bản chương trình hiện tại của thiết bị. Lọc theo chuyền, khoảng ngày, chữ.
- **Xuất PDF:** bảng song ngữ có chỗ ký (Người lập · Người kiểm tra · Người phê duyệt). Máy chủ chuyển sang PDF bằng bộ chuyển của Google; mất mạng thì dùng nút **In** của máy.
- **Xuất / nhập Excel:** Xuất Excel ra bảng thiết bị (không kèm mật khẩu) và lịch sử sửa. Bảng thiết bị cũng là mẫu để nhập: ô trống giữ nguyên, mật khẩu trống giữ nguyên, cột Đối chiếu ghi Đúng / Sai / Không. Có dòng lỗi thì không ghi gì và app báo đúng dòng.

| Trang mới | Nội dung |
|---|---|
| `ThietBiCT` | Mỗi thiết bị một dòng: máy, chuyền, loại, hãng, model, IP, cờ đã có mật khẩu, trạng thái đối chiếu… (không có mật khẩu) |
| `MatKhauCT` | ID thiết bị, mật khẩu đọc, mật khẩu ghi (trang ẩn) |
| `SuaCT` | Lịch sử sửa chương trình |

Nâng cấp: **phải dán `Code.gs-v1.48.0.txt`** (hoặc để script Tự cập nhật máy chủ lấy), rồi đăng lại `app-v1.48.0.html` (hoặc thư mục `docs/`). Máy chủ cũ thì màn này báo cần dán Code.gs và khoá các nút ghi.

## Điểm mới của v1.47.0: tra dây theo tín hiệu

- Mục `"loai": "duong"` có thêm `"kieu": "tra"`: chọn chức năng (gia nhiệt, nhiệt điện trở, mức mực, van, xung cao áp, dữ liệu, nguồn) rồi cluster, rồi vùng hay cặp dây. App hiện một bảng: mỗi dây một cột, đi từ trong tủ qua từng giắc tới cluster, ở mỗi trạm là chân nào, giữa các trạm là màu dây và số dây. Trạm chỉ suy ra (chưa có trong bản vẽ) có viền đứt và chữ "giả định".
- Ô tìm ở đầu mục: gõ một chân (vd `J1A-12`, `MOD5-3`, `P17-C`), số dây (`21`, `dây 21`) hoặc tên tín hiệu (`LOIS`) để biết dây đó thuộc tuyến nào; bấm kết quả thì mở tuyến và tô đậm dây đó.
- Dữ liệu: `"tram"` (các trạm, mỗi trạm lấy một cột trong `diem`), `"doan"` (đoạn cáp giữa hai trạm, lấy màu trong `mau`), `"cn"` (các chức năng), mỗi tuyến trong `"bo"` có thêm `cn`, `cl` (cluster), `v` (vùng / cặp), `dich`, `do`, `canh`, `toi`. Bản app cũ vẫn hiện mục này như đường dây thường.

Nâng cấp: đăng lại `app-v1.47.0.html` (hoặc thư mục `docs/`). Máy chủ chỉ đổi số phiên bản, không bắt buộc dán lại Code.gs.

## Điểm mới của v1.46.1: bảng đèn nằm ngang

- Mục `"loai": "cotden"` có thêm `"ngang": true`: mỗi loại báo là một hàng, tên ở bên trái, ô 1 bên trái sang phải. Không có `"ngang"` thì vẫn vẽ cột đứng như cũ.

Nâng cấp: đăng lại `app-v1.46.1.html` (hoặc thư mục `docs/`). Máy chủ chỉ đổi số phiên bản, không bắt buộc dán lại Code.gs.

## Điểm mới của v1.46.0: bo mạch nằm trong tủ của nó

- Module hướng dẫn có thêm trường `"trong"` (mã module cha). Module có `"trong"` không còn đứng riêng trong lưới **Các module**; nó hiện thành ô bấm ngay dưới hàng mục của module cha, và nút quay lại ở trên đưa về module cha thay vì "Các module".
- Dùng cho **Bo mạch gSDP** và **MHEC**: cả hai giờ nằm trong **Tủ DCE-4**. Vào từ ô trong tủ hoặc bấm bộ phận trên bản đồ bên trong tủ. Liên kết cũ tới các module này (ví dụ từ sơ đồ tổng quan) vẫn mở được.
- Số module ở danh mục Máy in chỉ đếm các module đứng riêng.
- Mục hướng dẫn kiểu mới `"loai": "cotden"`: bảng đèn giống card hiển thị MFPG. Mỗi cột một loại báo, mỗi ô một kênh, đánh số từ dưới lên. Chọn **Bật máy xong, chờ in** hoặc **Đang in** để xem đèn lúc bình thường; bấm một ô để thấy ô đó báo bất thường thì là lỗi gì và kiểm tra gì; bấm tên cột để xem cột đó báo gì. Bản app cũ hiện dòng "cần bản app mới hơn" ở mục này.

Nâng cấp: đăng lại `app-v1.46.1.html` (hoặc thư mục `docs/`). Máy chủ chỉ đổi số phiên bản, không bắt buộc dán lại Code.gs.

## Điểm mới của v1.45.0: Resolution Aid V3.6 (Image Size, Laydown, Add-on, Ink Cost)

- Thẻ Resolution Aid nay theo bản V3.6: máy in mặc định là **D** (vẫn chọn được D2), thêm ô **Image Size (pixels)**, **Ink cost ($/L)** và **Ink per litre (g/L)**.
- Dưới hai mức DPI có bảng mới: **Drop Mass (ng)**, **Laydown (gsm)**, **Add-on (g/sản phẩm)** và **Ink Cost ($/SU)**, mỗi mục cho 2-8-2 và 2-10-2.
- Công thức giống file: Laydown = DPI × 400 / 0,000645 × khối lượng giọt / 10⁹; Add-on = khối lượng giọt (đúng tần số) × số pixel / 10⁹ × DPI / 400; Ink Cost = Add-on × giá mực / (g mực mỗi lít) × 1000.
- Giá mực tự lấy từ trang Add-on của file đã nhập (giá $/L và số g mỗi lít); gõ vào ô để dùng giá khác. Bảng khối lượng giọt và giá mực vẫn chỉ lưu trên máy, không có trong mã nguồn.
- Khác với file Excel: Add-on trong file luôn dùng mô hình máy D, app dùng máy đang chọn; DPI gợi ý trong file lấy ppm làm fpm, app dùng tốc độ thật; mục Grade Cost của trang Calculations chưa đưa vào.

Nâng cấp: đăng lại `app-v1.45.0.html` (hoặc thư mục `docs/`), rồi nhập lại file Resolution Aid V3.6 một lần trên mỗi máy. Máy chủ chỉ đổi số phiên bản, không bắt buộc dán lại Code.gs.

## Điểm mới của v1.44.1: biểu đồ khối lượng giọt giống file Excel

- Thẻ **Chọn divider theo DPI** giờ có một biểu đồ như trong file Resolution Aid: **Drop Mass (ng)** theo **Jetting Frequency (kHz)**, 4 đường cong có điểm đánh dấu (D và D2 (DCE), 125 °C, xung 2-8-2 và 2-10-2), vạch **HI** (xanh lá) và **LO** (cam, nét đứt) ở tần số phun của DPI cao hơn / thấp hơn tại tốc độ đã nhập, kèm lời giải thích và dòng đỏ "25 kHz là mức tối đa".
- Số vẽ là số đo ở trang *New Data* của file (mỗi 2 kHz), như Excel. Bảng đã nhập ở v1.44.0 chưa có số này nên biểu đồ tạm vẽ theo mô hình ở các mức chẵn và nhắc **Nhập lại** file.
- Bỏ hai biểu đồ đoán thêm ở v1.44.0 (vận tốc giọt, mực / mm theo DPI) vì file Excel không có. Bảng ±30% vẫn giữ.

Nâng cấp: đăng lại `app-v1.44.1.html` (hoặc thư mục `docs/`). Máy chủ chỉ đổi số phiên bản, không bắt buộc dán lại Code.gs.

## Điểm mới của v1.44.0: chọn divider theo DPI (Resolution Aid V3.3)

- Màn **Máy in → Tính toán** có thêm thẻ **Chọn divider theo DPI (Resolution Aid V3.3)**, làm theo bảng "Resolution Specification Aid V3.3" của nhà cung cấp:
  - Nhập: DPI muốn chạy, xung encoder / vòng, đường kính trục encoder (**mm** hoặc inch), tốc độ (miếng/phút), bước sản phẩm (mm), đầu in **D2** hoặc **D**. Lần đầu tự điền từ ô xanh của chuyền (DPI lấy Encoder DPI đang chạy); app nhớ số đã nhập theo chuyền trên máy đang dùng. Nút **Lấy số từ ô xanh** điền lại.
  - Ra: tốc độ chuyền (fpm, m/phút); hai phía **DPI thấp hơn / cao hơn** gần nhất, mỗi phía có tần số phun (kHz), divider ở 4 cạnh và ở 2, 1 cạnh nếu chia hết, khối lượng giọt (ng) với xung 2-8-2 và 2-10-2. Trên **25 kHz** tô đỏ (mức tối đa trước khi phun bắt đầu lỗi).
  - Bảng các divider trong khoảng DPI muốn ±30%: dpi, kHz, khối lượng giọt, mực / mm (pL/mm), tô ô nhiều mực/mm nhất không quá 25 kHz.
  - **3 biểu đồ:** khối lượng giọt theo tần số (vạch tần số hai phía và vạch 25 kHz), vận tốc giọt theo tần số, mực / mm theo DPI.
  - Nút **Dùng divider n** đưa divider (4 cạnh) vào ô xanh của bảng tính Encoder / Delay ở trên; báo nếu encoder hoặc đường kính ở hai nơi khác nhau.
- **Bảng khối lượng giọt và vận tốc giọt** là số đo của nhà cung cấp nên **không nằm trong mã** (repo công khai). Bấm **Nhập file Resolution Aid** và chọn file `.xlsx` (hoặc bản `.txt`) một lần trên mỗi máy; app đọc trang *Drop Mass Model* và *Velocity*, chỉ lưu trên máy đó. Chưa nhập thì vẫn có divider, DPI, kHz, chỉ thiếu khối lượng giọt và biểu đồ.
- Công thức (đúng như file, dùng π thật nên DPI có thể lệch rất nhỏ so với bảng Encoder / Delay dùng 3,141516):
  - 4 cạnh, divider 1 = 4 × xung ÷ (π × đường kính inch); divider thấp = làm tròn lên (số đó ÷ DPI muốn), divider cao = làm tròn xuống.
  - fpm = miếng/phút × bước mm ÷ 304,8; kHz = DPI × miếng/phút × bước mm ÷ 25,4 ÷ 60 ÷ 1000.
  - Khối lượng giọt: tần số làm tròn lên 0,25 kHz rồi tra bảng (2–32 kHz). pL/mm = thể tích giọt × DPI ÷ 25,4.
  - Phần ±30% trong trang Calculations của file tính tần số với tốc độ coi như fpm; app dùng đúng tốc độ chuyền như phần OUTPUT.

Nâng cấp: đăng lại `app-v1.44.0.html` (hoặc thư mục `docs/`). Máy chủ chỉ đổi số phiên bản, không bắt buộc dán lại Code.gs.

## Điểm mới của v1.43.1: nút Cập nhật trở lại thanh trên điện thoại

- Trên điện thoại, nút **Cập nhật** (mũi tên tròn) lại nằm ở thanh trên, cạnh nút Tìm và chuông, như trên máy tính. Nút Cập nhật trong Cài đặt vẫn giữ.

Nâng cấp: đăng lại `app-v1.43.1.html` (hoặc thư mục `docs/`). Máy chủ chỉ đổi số phiên bản, không bắt buộc dán lại Code.gs.

## Điểm mới của v1.43.0: tốc độ mặt lô theo đường kính lô

- Trong **Chương trình → Tốc độ trục**, thẻ của trục đang chọn có thêm ô **Đường kính lô D (mm)**. Nhập D (đường kính ngoài thật, tính cả lớp bọc) thì app tính **tốc độ mặt lô = π × D × vòng lô**, hiện cả **mm/s** và **m/ph**, để so với đồng hồ đo tốc độ tì lên mặt lô.
- Dùng được cho mọi kiểu trục có vòng lô, kể cả trục dao / cam (kiểu B) vốn không có ô Tốc độ v. Trục kéo liệu (kiểu A) tự điền sẵn D của bảng chương trình, sửa được.
- D nhớ theo chuyền và tên trục **trên máy đang dùng**, lần sau mở lại không phải nhập lại. Cần nhập tốc độ máy N ở trên để có vòng lô.

Nâng cấp: đăng lại `app-v1.43.0.html` (hoặc thư mục `docs/`). Máy chủ chỉ đổi số phiên bản, không bắt buộc dán lại Code.gs.

## Các bản trước

Điểm mới của các bản v1.0.0 → v1.42.0 (cách dùng chi tiết của từng màn: thông số máy in, tra dây theo mạch, tính toán, Chương trình, tỉ số servo, kế hoạch ca…) nằm ở [`LICH-SU.md`](LICH-SU.md).

## Quy ước dữ liệu

- Không xoá dòng nào; mục bị xoá chỉ được đánh dấu `Xoa = 1`.
- Cột mới luôn thêm vào cuối.
- Chữ bắt đầu bằng `= + - @` được chèn dấu nháy để Sheet không hiểu nhầm là công thức.
- Repo để công khai: chỉ có dữ liệu mẫu `TEST-*`. Dữ liệu thật chỉ nằm trong Google Sheet/Drive riêng.

## Kiểm thử

```
npm test        # 65 bài kiểm thử máy chủ (chạy Code.gs trong máy chủ giả) + 5 bài công thức Resolution Aid + 19 bài mô hình 3D và vị trí máy
npm run e2e     # build + Playwright bấm 46 bước trên docs/demo.html, không được có lỗi JavaScript
npm run e2e3d   # build + Playwright bấm 20 bước trên màn Mô hình 3D, vẽ WebGL thật; chạy riêng từng phần: node tests/e2e-3d.mjs - 2
```
