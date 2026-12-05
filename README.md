# Ghi chú & Tra cứu tài liệu · 笔记与资料查询 (v1.22.0)

App riêng cho một người dùng: ghi chú ngay tại máy, tra cứu tài liệu (sổ tay, bản vẽ, quy trình), tra số dây điện theo bản vẽ, lưu thông số máy in theo từng chuyền và sản phẩm, tính DPI, tần số phun, delay, tra bảng chương trình PLC của từng chuyền, và tính tỉ số truyền servo theo biểu của từng chuyền.

- **iPhone:** dùng dạng PWA. Mở bằng Safari rồi chọn "Thêm vào Màn hình chính". Mất mạng vẫn xem và ghi được.
- **Máy tính:** mở cùng địa chỉ bằng trình duyệt.
- **Dữ liệu:** lưu trong **Google Sheet**, đọc và ghi qua Google Apps Script. Tệp tài liệu và ảnh nằm trong Google Drive của chủ sheet, để **riêng tư**, không ai có link xem trực tiếp.
- **Ngôn ngữ:** song ngữ Việt · 中文. Bạn gõ tiếng Việt, app tự dịch sang tiếng Trung. Bản dịch nào bạn đã sửa tay thì app không dịch đè lên nữa.

> **Tài liệu mật:** sổ tay của nhà cung cấp ghi "Confidential Information", còn repo này để công khai. Vì vậy code và bản xem thử chỉ có dữ liệu mẫu `TEST-*`. Sổ tay thật, bản vẽ thật và bảng dây thật chỉ tải lên qua app, nằm trong Google Sheet/Drive riêng của bạn.

## Các file

| File | Dùng để |
|---|---|
| `Code.gs-v1.5.0.txt` | Mã máy chủ, dán vào Apps Script của Google Sheet |
| `docs/` | Bộ PWA để đăng lên GitHub Pages: `index.html` (app thật), `demo.html` (bản xem thử), `sw.js`, `manifest.webmanifest`, `icons/` |
| `app-v1.5.0.html` | Giống `docs/index.html`, gói trong một file |
| `demo-v1.5.0.html` | Bản xem thử chạy hẳn trong trình duyệt, có máy chủ giả và dữ liệu mẫu |
| `src/` | Mã nguồn: `app.html`, `Code.gs`, `sw.js`, `config.json`, `demo/`, `icons/` |
| `tools/build.mjs` | Ghép `src/` thành các file trên: `node tools/build.mjs` |
| `tests/` | `npm test`: kiểm thử máy chủ. `npm run e2e`: bấm thử toàn bộ luồng trên bản xem thử |
| `*-v1.0.0.*`, `*-v1.1.0.*`, `*-v1.2.0.*`, `*-v1.3.0.*`, `*-v1.4.0.*` | Bản cũ, giữ lại để đối chiếu hoặc quay lại khi cần |

> Chỉ sửa trong `src/`, rồi chạy `node tools/build.mjs`. Không sửa thẳng các file do lệnh này tạo ra.

## Xem thử ngay

Mở `docs/demo.html` (hoặc `demo-v1.5.0.html`) bằng trình duyệt và đăng nhập bằng PIN **111111**.

- Muốn thử khi mất mạng: **Cài đặt (bánh răng) → Giả lập mất mạng**.
- Bản xem thử chỉ dịch được vài câu mẫu, ví dụ "Thay lọc mực", "Kiểm tra áp suất meniscus", "Mass chung", "Nối đất".

## Cài đặt (lần đầu)

1. Tạo **Google Sheet mới** (để trống), rồi vào **Tiện ích mở rộng → Apps Script**.
2. Xoá mã có sẵn, dán toàn bộ `Code.gs-v1.5.0.txt`, rồi bấm **Lưu**.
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

Thanh dưới có 5 nút: **Trang chủ · Ghi chú · Tìm (nút tròn ở giữa) · Máy in · Thêm**. Tài liệu, Chương trình và Cài đặt nằm trong **Thêm** (và có ô riêng ở Trang chủ). Bấm hình tròn chữ cái ở góc phải trên cũng mở **Thêm**.

| Màn | Làm gì |
|---|---|
| **Trang chủ · 首页** | Lời chào, ngày, 6 ô tổng quan (bấm vào mở thẳng phần đó), nút **Cập nhật**, ghi chú gần đây |
| **Tìm · 搜索** | Một ô tìm chung cho ghi chú, tài liệu, số dây và mạch điện. Gõ không dấu cũng được ("loc muc"), gõ chữ Trung cũng được |
| **Ghi chú · 笔记** | Tiêu đề, nội dung, thẻ, mã máy và tối đa 6 ảnh chụp tại chỗ (ảnh tự thu nhỏ). Lọc theo thẻ. Lúc mất mạng vẫn ghi và sửa được |
| **Tài liệu · 资料** | Tải lên PDF, Word, Excel hoặc ảnh (tối đa 25 MB), hoặc dán link Google Drive cho tệp lớn hơn. Một tài liệu có nhiều phiên bản, và đúng một bản **Đang hiệu lực**. Bấm **Lưu xem khi mất mạng** để mở được cả khi không có sóng |
| **Máy in · 喷码机** | Gom ba màn của máy in phun, chọn ở thanh trên: **Thông số**, **Tính toán**, **Tra dây** |
| **Chương trình · PLC程序** | Chọn chuyền sản xuất (16 chuyền, danh sách riêng với máy in). Chia thành các **ô mục**: **Kiểm tra I/O** (gõ đúng địa chỉ như `M570` là ra ngay địa chỉ đó ứng với gì, kèm ghi chú và lịch sử, xem v1.4.0), **Tỉ lệ truyền động** (v1.9–1.10) và **Tham số driver** (v1.10) |
| ↳ **Thông số** | Thông số máy in theo chuyền → sản phẩm, chia đúng các màn hình bộ điều khiển Merlin D CE. Mỗi lần đổi là một lần ghi mới có ngày và lý do. Xem chi tiết ở phần Điểm mới của v1.1.0 |
| ↳ **Tra dây** | Tra theo **mạch**: gõ hàng kẹp, cầu chì, mã cáp hoặc điện áp là ra cả đường đi và dây về; gõ số dòng là ra tờ nào. Vẫn tìm theo số dây, điểm đầu/cuối, tín hiệu như cũ. Nút **Mở bản vẽ** mở thẳng PDF ở đúng trang (xem Điểm mới của v1.6.0) |
| ↳ **Tính toán** | Bảng tính Encoder / Delay / Alignment của nhà cung cấp, đúng từng công thức. Nhập các ô xanh, ra delay JA1–8 để nhập máy, so với JA đang đặt trên máy; lưu theo từng đầu in, có lịch sử |
| **Thêm · 更多** | Tài liệu, Chương trình, phiên bản app + nút Cập nhật, hàng chờ gửi, xuất Excel song ngữ, nhóm tài liệu, nhật ký sửa đổi, đổi PIN |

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

## Điểm mới của v1.22.0: một danh mục sản phẩm chung với app Bảo dưỡng

Trước đây hai app mỗi app một danh mục sản phẩm: sản phẩm thêm ở app này mà app Bảo dưỡng chưa có thì đổi sản phẩm đang chạy báo *App Bảo dưỡng chưa có sản phẩm…* và phải sang app kia gõ lại. Từ bản này, khi đã **nối với app Bảo dưỡng**, hai app dùng chung một danh mục (khớp theo tên đã chuẩn hoá và chuyền, vd `TEST-SIZE-A` = `test size a`, `03` = `VKY03`):
- **Đổi sản phẩm đang chạy ở app này** mà app Bảo dưỡng chưa có sản phẩm đó → app tự thêm sản phẩm vào danh mục bên app Bảo dưỡng rồi đổi.
- **Kéo sản phẩm đang chạy từ app Bảo dưỡng** mà app này chưa có → tự thêm vào danh mục sản phẩm PLC của chuyền đó, không còn báo lệch.
- Thêm → Đồng bộ sản phẩm đang chạy có thẻ mới **Danh mục sản phẩm chung** với nút **Đồng bộ danh mục sản phẩm**: thêm một lượt mọi sản phẩm còn thiếu ở cả hai bên và báo đã thêm bao nhiêu sản phẩm mỗi bên.

Chỉ **thêm** tên + chuyền (chỉ các chuyền có ở cả hai app), không sửa, không xoá sản phẩm nào. Thông số, ảnh, hướng dẫn vẫn nhập ở app của nó. Sản phẩm thêm sang có ghi chú *Thêm từ app Ghi chú & Tài liệu* / *Thêm từ app Bảo dưỡng* để biết nguồn.

Nâng cấp:
1. Dán `Code.gs-v1.22.0.txt` vào Apps Script rồi triển khai lại (Deploy → Manage deployments → New version).
2. Đăng lại `app-v1.22.0.html`.
3. Bản này gồm cả v1.21.0 (kế hoạch ca dùng chung một bảng). App Bảo dưỡng nên dùng bản 2.86.0.

## Điểm mới của v1.21.0: kế hoạch ca dùng chung một bảng với app Bảo dưỡng

Trước đây app này và app Bảo dưỡng mỗi app lưu kế hoạch ca trong Google Sheet riêng. Nhập file hay xác nhận ca ở app này thì app Bảo dưỡng không thấy, và ngược lại. Từ bản này, khi đã **nối với app Bảo dưỡng** (Thêm → Đồng bộ sản phẩm đang chạy → dán link file Google Sheet của app Bảo dưỡng), hai bảng **KeHoachCa** và **KhMa** nằm trong **file của app Bảo dưỡng**, hai app đọc và ghi cùng một bảng:
- Nhập file kế hoạch ở app nào thì app kia cũng thấy các ca đó. Ca trùng ngày được cập nhật, vẫn giữ trạng thái đã xác nhận.
- Xác nhận ca ở app nào thì app kia cũng thấy đó là **ca đang chạy**. Chỉ một ca đang chạy cho cả hai app.
- Sản phẩm đang chạy của từng chuyền vẫn đồng bộ như từ bản 1.13: đổi ở app này thì app Bảo dưỡng đổi theo, và ngược lại.
- **Mã chọn tay** (mã trên biểu → sản phẩm) lưu theo **tên sản phẩm**, vì ID sản phẩm hai app khác nhau. Nhớ ở app nào thì app kia dùng được.

Lần đầu tải dữ liệu sau khi nâng cấp, app tự chép kế hoạch 7 ngày gần nhất và các mã đã chọn tay đang có trong file của app này sang bảng chung. Ca hoặc mã bên app Bảo dưỡng đã có thì giữ bản bên đó. Việc chép chỉ làm một lần.

Không mở được file của app Bảo dưỡng (sai link, chưa cấp quyền, file bị xoá) thì app vẫn mở bình thường, chỉ phần kế hoạch báo *Chưa đọc được kế hoạch ca dùng chung bên app Bảo dưỡng* kèm lý do. Tắt đồng bộ thì app quay về bảng riêng trong file của app này.

Nâng cấp:
1. Dán `Code.gs-v1.21.0.txt` vào Apps Script rồi triển khai lại (Deploy → Manage deployments → New version).
2. Đăng lại `app-v1.21.0.html`.
3. App Bảo dưỡng cần từ bản 2.84.0.
4. Chưa nối thì vào Thêm → Đồng bộ sản phẩm đang chạy, dán link file Google Sheet của app Bảo dưỡng. Hai app phải cùng một tài khoản Google.

## v1.20.4

Chọn ca sản xuất, Thay đổi mã sản phẩm, Chuyền sản xuất và các ô Sản xuất ở màn chính hiện **song ngữ Việt – Trung** ở mọi tiêu đề và nội dung. Ví dụ: tên ca *Hôm nay · Ca ngày 03/12 / 今天 · 03/12 白班*, nhãn giữ/đổi (不变/更换), chạy/dừng (开/停), Từ/Sang (从/换成), vạn (万), chỉ đổi đóng gói (仅换包装).

## v1.20.3

Danh sách chuyền trong **Chọn ca sản xuất** (kể cả mục *Ca trước*) xếp thành **2 cột** (3 cột trên màn hình rộng) cho đỡ dài. Mỗi ô ghi mã chuyền, giữ/đổi, sản phẩm, mã và sản phẩm đang chạy trước khi đổi.

## Điểm mới của v1.20.2: số chuyền hoạt động / dừng theo ca

- Chuyền nào **không có sản phẩm trên biểu kế hoạch** của ca thì được tính là **dừng**.
- **Chọn ca sản xuất:**
  - Mỗi nút ca ghi số chuyền chạy và dừng, ví dụ "3 chạy · 14 dừng". Ca đang chạy có nhãn xanh.
  - Khi chọn một ca, đầu danh sách có 3 ô: **Chuyền hoạt động / Chuyền dừng / Đổi sản phẩm**, kèm danh sách mã các chuyền dừng.
- **Thay đổi mã sản phẩm:** dòng thông tin ca ghi thêm số chuyền chạy và dừng.
- **Màn chính:** ô *Chọn ca sản xuất* ghi ca đang chạy kèm số chuyền chạy và dừng.
- **Chuyền sản xuất:** chuyền dừng trong ca đang chạy có ô xám, viền đứt và nhãn "⏸ Dừng ca này".
- Không cần dán lại Code.gs.

## Điểm mới của v1.20.1: Thay đổi mã sản phẩm chia theo ca, gọn hơn

- **3 ô ca ở đầu màn:** Hôm nay / Đêm nay / Ngày mai, mỗi ô ghi số chuyền đổi mã. Bấm ô nào thì xem ca đó. Mặc định mở ca đầu tiên có đổi mã.
- **Mỗi chuyền một thẻ gọn:**
  - Hàng trên: mã chuyền và trạng thái (nút *Đã đổi xong* / ✓ *Đã chạy mã mới*).
  - Bên dưới: **Từ** mã → **Sang** mã (ô vàng), đặt cạnh nhau.
  - Kèm ghi chú 说明 và nhãn *lúc chuyển ca* khi đổi mã đúng lúc giao ca.
- **Chỉ đổi đóng gói:** đổi mã nhưng tên sản phẩm giữ nguyên thì thẻ **màu xanh**, ghi *Chỉ đổi quy cách đóng gói*, xếp cuối và không cần đổi sản phẩm.
- Ô *Thay đổi mã sản phẩm* ở màn chính ghi số chuyền đổi mã của từng ca.
- Không cần dán lại Code.gs (vẫn dùng máy chủ 1.20.0).

## Điểm mới của v1.20.0: kế hoạch theo ca dùng chung mọi máy, máy in đổi theo PLC

- **Kế hoạch sản xuất lưu trên máy chủ:** dùng các trang mới `KeHoachCa` và `KhMa` trong Google Sheet. Máy tính và điện thoại thấy cùng các ca, cùng ca đang chạy, cùng trạng thái đã xác nhận và cùng mã đã chọn tay.
- **Ngày ca lấy từ ô ngày trên file:** đọc được các dạng `2026/12/02`, `26/12/03`, `03/12/26`, `02/12/2026` và số ngày của Excel.
  - Dạng 2 số năm thì chọn cách đọc gần hôm nay nhất.
  - Ca thiếu ngày thì suy từ ca còn lại.
  - Nhập file mới chỉ thay kế hoạch các ca có trong file đó. Ca trước vẫn giữ, kể cả đã xác nhận lúc nào và chuyền nào chạy gì. Kế hoạch giữ 7 ngày.
  - Sau khi nhập, app báo từng ca là mới, cập nhật hay giữ từ file trước.
- **Chọn ca sản xuất → Ca trước:** xem lại ca vừa qua, gồm kế hoạch và trạng thái lúc xác nhận.
- **Máy in đổi theo chương trình PLC:** đổi sản phẩm đang chạy của chuyền (bằng tay, theo ca, hoặc từ app Bảo dưỡng) thì máy in phun của chuyền cùng mã cũng chuyển sang sản phẩm máy in tương ứng.
  - Thứ tự khớp: sản phẩm đã chọn tay (trang `MayInMa`), rồi trùng tên hoặc mã, rồi trùng đuôi tên.
  - Tên hai bên khác nhau thì vào **Máy in → chuyền**, chọn sản phẩm máy in tương ứng một lần. Từ đó app tự đổi theo.
- **Cần dán Code.gs 1.20.0.** Kế hoạch đang lưu trên máy (bản 1.19) sẽ tự chuyển lên máy chủ khi mở app trên máy đó.

## Điểm mới của v1.19.0: màn chính — Chuyền sản xuất / Chọn ca sản xuất / Thay đổi mã sản phẩm

Mục **Sản xuất** trên màn chính chỉ còn 3 ô, kèm nút **Nhập kế hoạch**:
- **Chuyền sản xuất:** mở danh sách các chuyền với sản phẩm đang chạy. Bấm vào một chuyền để mở màn Chương trình của chuyền đó.
- **Chọn ca sản xuất:** có 3 nút ca, xếp từ ca đang làm theo giờ mở app (ngày 07:30–19:30, đêm 19:30–07:30), rồi ca kế tiếp, rồi ca sau nữa.
  - Chọn một ca thì xem được sản phẩm đầu ca của từng chuyền (mã không tô vàng), chuyền nào giữ và chuyền nào đổi.
  - Bấm **Xác nhận đổi sang …** thì mọi chuyền đổi sang sản phẩm của ca đó; app Bảo dưỡng đổi theo.
- **Thay đổi mã sản phẩm:** các chuyền đổi mã từ ca đang làm trở đi, ghi **từ mã → sang mã** và ca đổi. Đổi xong thì bấm **Đã đổi xong**.
- **Kế hoạch lưu trên máy:** mỗi lần nhập file thì gộp thêm ca mới, ca trùng thì lấy file mới, ca cũ hơn 3 ngày tự bỏ.

## Điểm mới của v1.18.0: kế hoạch sản xuất chia theo ca và mục Đổi mã

Sau khi nhập file kế hoạch, màn xem trước có 3 thẻ:
- **Đổi mã:** liệt kê những chuyền đổi mã, mỗi chuyền ghi **từ mã nào → sang mã nào** (mã + tên + sản lượng), đổi trong ca nào, kèm ghi chú 说明.
  - Mã đổi trong cùng ca: mã thường → mã tô vàng.
  - Mã đổi khi chuyển ca: ghi "giữa 2 ca".
  - Mã vàng không có mã trước trong file: phần "từ" lấy sản phẩm app đang chạy.
  - Nút **Đã đổi xong → chạy …**: đổi sản phẩm đang chạy của chuyền đó (app Bảo dưỡng đổi theo).
- **Theo ca:** bảng chuyền × ca, xếp theo thời gian, ô vàng là mã đổi sang. Tên ca ghi theo hôm nay: *Đêm qua / Hôm nay / Đêm nay / Ngày mai* + ngày + giờ ca (07:30 / 19:30).
- **Áp dụng:** như trước, chọn ca và đổi nhiều chuyền một lần.

## Điểm mới của v1.17.0: tính tốc độ trục theo tốc độ máy

- **Tỉ lệ truyền động → ô "Tốc độ máy" (sp/phút):** mỗi trục trong danh sách hiện thêm tốc độ motor (vòng/phút) và mm/s, nếu trục có đường kính. Motor vượt 2000 vòng/phút thì báo đỏ. App nhớ tốc độ máy theo từng chuyền.
- **Mở một trục → thẻ "Tốc độ":**
  - *Trục đồng bộ* (位置 / 凸轮1 / 凸轮2): trục ra = tốc độ máy ÷ số sp mỗi vòng; motor = trục ra ÷ Z1/Z2; mm/s = trục ra × π × D ÷ 60.
  - *Trục 速度 / 张力 / 定位*: mm/s = tốc độ máy × chiều dài liệu mỗi sp ÷ 60; motor = mm/s × 60 ÷ (π × D) ÷ Z1/Z2.
    - Chưa nhập chiều dài liệu thì app (từ v1.17.1) **ước tính** bằng π × D ÷ (sp mỗi vòng), và có dấu ≈.
    - Ước tính này giả sử trục quay theo trục chính với 电子变速机 = 1. Trục có hệ số kéo riêng thì nhập chiều dài liệu thực tế.
  - Motor trên 2000 vòng/phút (mức bảng dùng để tính 最高片数) thì app báo màu cam.
  - *Hoặc nhập tốc độ motor* (đọc ở 电机转速): trục ra = motor × Z1/Z2; mm/s = trục ra × π × D ÷ 60. Với trục đồng bộ, app tính thêm tốc độ máy tương ứng.
- Trục có đường kính bằng 0 (dao, trục quay theo góc) chỉ tính vòng/phút.

## Điểm mới của v1.16.0: nhập kế hoạch sản xuất hằng ngày

**Trang chủ → Chuyền sản xuất → Nhập kế hoạch:** chọn file Excel kế hoạch hằng ngày.

- **Sheet được đọc:** app chỉ đọc sheet `当天`. Nếu không có sheet đó, app đọc sheet đang mở lúc lưu file. File có hàng trăm sheet vẫn đọc nhanh.
- **Cách đọc sheet:** app tìm cột mã chuyền (VKY01…), rồi đọc từng ca theo cột "Mã sản phẩm | 产品" và "Bán thành phẩm | 半成品". Tên ca (CA ĐÊM / CA NGÀY) và ngày lấy từ phía trên cột. Ghi chú trong cột "Hướng dẫn | 说明" được hiện kèm.
- **Ca được chọn sẵn:** theo giờ hiện tại, ca ngày 07:30–19:30, ca đêm phần còn lại. Bạn bấm để đổi sang ca khác.
- **Chuyền có 2 sản phẩm trong một ca:** bấm chọn sản phẩm đang chạy.
- **Ô mã sản phẩm tô vàng** (từ v1.16.1): nghĩa là hôm nay chuyền đổi mã từ mã không tô sang mã tô vàng. App gắn nhãn *Đổi mã hôm nay* cho mã đó và mặc định giữ mã đang chạy trước khi đổi. Đổi mã xong, bạn bấm vào mã vàng rồi Áp dụng.
- **Khớp với danh mục**, trong các sản phẩm của chuyền đó:
  1. trùng tên;
  2. trùng phần đuôi tên;
  3. trùng nhiều chữ nhất, và mọi con số phải có mặt.

  Nếu không khớp được, bạn chọn tay. App nhớ lựa chọn theo **mã sản phẩm**, lần sau tự chọn lại.
- **Áp dụng:** đổi sản phẩm đang chạy cho các chuyền có đánh dấu "Đổi". App Bảo dưỡng sẽ đổi theo.
- Dữ liệu file chỉ được đọc trên máy, không lưu file lên máy chủ. Không cần dán lại Code.gs.

## Điểm mới của v1.15.0: trang chủ theo chuyền, đầu trang giống app Bảo dưỡng

- **Đầu trang mọi màn:** có nút **↻ Cập nhật**. Nút này gửi việc còn chờ, tải lại dữ liệu và lấy bản app mới nếu có. Trang con (Tài liệu, Chương trình) có thêm nút **‹ quay lại**. Khi đã đồng bộ, trên điện thoại chỉ còn chấm xanh.
- **Trang chủ:**
  - Lưới các chuyền sản xuất. Mỗi ô có sản phẩm đang chạy (đồng bộ với app Bảo dưỡng), lần sửa PLC/HMI gần nhất và có bảng chương trình hay chưa. Bấm một ô là mở màn Chương trình của chuyền đó.
  - Bên dưới là *Sửa PLC/HMI gần đây*, *Lối tắt* và *Ghi chú gần đây*.
- **Tham số driver:** cột "MT" đổi thành **Đang cài (MT)** cho dễ hiểu.
- Không cần dán lại Code.gs. Máy chủ từ bản 1.14.0 trở lên là dùng được.

## Điểm mới của v1.14.0: ghi lại mỗi lần sửa chương trình PLC / HMI

- **Ghi chú có 3 loại:** khi thêm ghi chú, chọn *Ghi chú*, *Sửa PLC* hoặc *Sửa HMI*.
- **Sửa PLC / Sửa HMI:** chọn chuyền rồi ghi *Đã sửa gì* và nội dung chi tiết (sửa ở đâu, lý do, trước → sau, đã thử chạy chưa). Bạn có thể thêm máy / trạm và ảnh như ghi chú thường.
- **Ngày sửa = lúc nhập:** app tự lấy giờ lúc bấm Lưu, không phải gõ. Nếu ghi lúc mất mạng, app vẫn dùng giờ trên điện thoại lúc bấm Lưu (trong vòng 7 ngày). Sửa lại ghi chú sau này không làm đổi ngày sửa.
- **Mục Ghi chú:** có chip lọc **Sửa PLC / HMI**, xếp lần sửa mới nhất lên đầu.
- **Màn Chương trình:** có thêm ô **Lịch sử sửa**. Ô này hiện các lần sửa của chuyền đang chọn theo dòng thời gian, kèm nút *Ghi lần sửa PLC* / *Ghi lần sửa HMI*.
- **Xuất Excel:** sheet Ghi chú có thêm cột Loại và Chuyền.
- **Nâng cấp máy chủ:** cần dán `Code.gs` bản 1.14.0. Trang `GhiChu` tự thêm 2 cột `Loai`, `Chuyen` ở cuối, ghi chú cũ giữ nguyên.

## Điểm mới của v1.13.0: đồng bộ sản phẩm đang chạy với app Bảo dưỡng

**Đồng bộ hai chiều.** Khi bạn đổi sản phẩm đang chạy của một chuyền ở app này, app Bảo dưỡng (CMMS) cũng đổi theo. Khi bạn đổi bên app Bảo dưỡng, lần mở hoặc tải lại app này sẽ đổi theo. Nếu hai bên khác nhau thì bên nào đổi sau sẽ được giữ.

- Máy chủ của app này mở thẳng file Google Sheet dữ liệu của app Bảo dưỡng: trang `Chuyen` (cột `SpDang` / `SpTu`) và trang `SanPham`. Bên app Bảo dưỡng không cần sửa gì. Mỗi lần đổi đều có dòng `DOI_SP_CHUYEN` trong nhật ký bên đó, ghi người đổi kèm "(Ghi chú & TL)".
- Chuyền khớp theo mã: `03` ở đây là `VKY03` bên kia. Sản phẩm khớp theo tên, không tính dấu cách, gạch ngang hay chữ hoa / thường. Nếu một bên chưa có sản phẩm đó, app vẫn lưu ở bên này và báo ⚠ trên thẻ đầu màn Chương trình.
- Danh mục sản phẩm vẫn chỉ nằm trong hai file Google Sheet của bạn; mã nguồn không chứa sản phẩm thật.

**Cách bật (làm một lần):**
1. Dán `Code.gs` bản 1.13.0 vào trình sửa Apps Script rồi lưu.
2. Ở ô chọn hàm, chọn `capQuyenCmms`, bấm **Chạy** và cho phép quyền. Google sẽ hỏi thêm quyền "xem, sửa các bảng tính Google".
3. Vào **Triển khai → Quản lý triển khai → sửa → Phiên bản mới**.
4. Trong app, vào **Thêm → Nối với app Bảo dưỡng → Đồng bộ sản phẩm đang chạy**. Dán link file Google Sheet của app Bảo dưỡng rồi bấm **Bật đồng bộ**. Hai file phải thuộc cùng một tài khoản Google, hoặc tài khoản chạy app này phải có quyền sửa file kia.

## Điểm mới của v1.12.0: sản phẩm theo chuyền; thẻ đầu màn Chương trình

**Bảo mật danh mục sản phẩm.** Danh mục sản phẩm của các chuyền chỉ nằm trong Google Sheet của bạn (bảng `SanPhamPLC`). Bạn nhập vào từ file Excel ngay trong app; file không đi qua repo. Repo công khai và bản xem thử chỉ có sản phẩm mẫu `TEST`.

**Thẻ đầu màn Chương trình.** Thẻ này thay cho hàng chip chuyền và hiện:
- **Chuyền** đang chọn. Bấm vào để mở bảng chọn chuyền: lưới các chuyền, mỗi ô ghi sản phẩm đang chạy và chuyền đã có bảng chương trình chưa. Bảng này có thêm nút sửa danh sách chuyền và mở danh mục sản phẩm.
- **Sản phẩm đang chạy**, gồm: tên, nhóm (vd 280mm), từ lúc nào, 周封, 成型, cột **Quy cách J4** khớp với sản phẩm.
- Nút **Đổi sản phẩm** (hoặc **Nhập danh mục** nếu chuyền chưa có sản phẩm).

**Mục mới "Sản phẩm · 产品"** (thẻ đầu tiên của thanh mục):
- Thông số của sản phẩm đang chạy: 胶 (keo), 导流 (lớp dẫn lưu), 压花 (dập hoa văn), 周封 (ép biên), 成型 (thành hình), 棉芯 (lõi bông), O切 (cắt chữ O), 其他 (khác), 备注 (ghi chú).
- Các sản phẩm của chuyền, nhóm theo dòng nhóm.
- Lịch sử đổi sản phẩm.

**Đổi sản phẩm: app liệt kê việc phải làm.** Bấm một sản phẩm khác thì app so với sản phẩm đang chạy:
- **Thông số sản phẩm khác**: số cũ gạch ngang, số mới tô cam.
- **Trục servo đổi số sp/vòng**: theo cột quy cách của hai sản phẩm trong `J4伺服配置`. Mỗi trục ghi 片数, 1转脉冲数, 1转移动量, MT速比, 凸轮行程量 trước / sau, để sửa trong MT Developer2.
- **Thay bánh răng** theo sheet `齿轮更换` của file chương trình: mỗi trạm ghi tỉ số HMI, chiều dài chạy, bánh răng, đường kính lô… trước / sau.
- Bấm **Đặt làm sản phẩm đang chạy** (kèm ghi chú) để lưu lần đổi vào bảng `ChaySPPLC`; lịch sử đổi vẫn được giữ.

**Các mục khác đi theo sản phẩm đang chạy.** Ô Quy cách của **Tỉ lệ truyền động** tự chọn cột của sản phẩm đang chạy (vẫn chọn tay được). **Tham số driver** so tham số MT với số tính theo quy cách đó.

**Danh mục sản phẩm · nhập Excel.**
- File cần một dòng tiêu đề có cột **Chuyền** và **Sản phẩm**. Các cột thêm được: Nhóm, 胶, 导流, 压花, 周封, 成型, 棉芯, O切, 其他, 备注, **Quy cách J4**.
- Cột Chuyền ghi nhiều chuyền cách nhau dấu phẩy, ví dụ `VKY03, VKY04`. App khớp với mã chuyền PLC, bỏ chữ VKY.
- Sản phẩm trùng tên và trùng chuyền thì được cập nhật, sản phẩm mới thì được thêm. Ô "Ẩn sản phẩm không có trong file" ẩn những sản phẩm cũ không còn trong file.
- Cột **Quy cách J4** để trống thì app tự khớp theo tên: bỏ dấu cách / gạch, `Non-Wing` = `NO_WING`, tên sản phẩm kết thúc bằng tên cột quy cách. Có thể sửa từng sản phẩm trong app.

**Nâng cấp từ v1.11.0: cần dán lại Code.gs** (thêm bảng `SanPhamPLC`, `ChaySPPLC` và lệnh `plcSpImport`, `plcSpSave`, `plcRun`).
1. Dán đè Code.gs.
2. Triển khai → Phiên bản mới.
3. Bấm Cập nhật.
4. Nhập danh mục sản phẩm: Chương trình → bấm tên chuyền → **Danh mục sản phẩm** → chọn file Excel.

## Điểm mới của v1.11.0: sắp xếp lại màn Chương trình

Màn **Chương trình** chia làm ba tầng, gọn hơn trước:
1. **Chuyền**: một hàng cuộn ngang; chuyền đang chọn tự cuộn vào giữa. Nút bánh răng ở cuối hàng để sửa danh sách chuyền.
2. **Thanh mục**: ba thẻ **Kiểm tra I/O · Tỉ lệ truyền động · Tham số driver**. Dưới thanh có một dòng ghi mục đó làm gì và đọc sheet nào (xanh: file có sheet; đỏ: file chưa có).
3. **Nội dung mục**:
   - Hàng **số tóm tắt**:
     - Tỉ lệ: số trục, khớp sheet, đã xác nhận, có giảm tốc.
     - Driver: trục có tham số, khớp tỉ lệ, cần kiểm tra, số CPU.
   - **Khung lọc**: ô tìm, chip chế độ cuộn ngang kèm số trục mỗi chế độ, và ô chọn quy cách.
   - **Danh sách trục**: mã trục trong ô màu bên trái (xanh lá nếu đã xác nhận); tên; hàng nhãn nhỏ (chế độ, bánh răng / CPU, trục, SM…); hàng trạng thái; số chính bên phải.

**Khung chi tiết của một trục chia thẻ** thay vì một trang dài:
- **Tỉ lệ truyền động**: kết quả Z1/Z2 luôn ở trên cùng (kèm nút sang Tham số driver). Dưới là ba thẻ:
  - **Bánh răng**: hình bộ truyền, nhập bánh răng / hộp giảm tốc, thông số khác;
  - **Số nhập MT**: bảng so với số trước đây. Số trên thẻ là số ô khác;
  - **Lưu · lịch sử**: xác nhận & lưu, số trước đây. Số trên thẻ là số lần đã lưu.
  - Lưu hoặc xoá xong thì app mở lại đúng thẻ Lưu · lịch sử. Bấm **Dùng số này** thì về thẻ Bánh răng.
- **Tham số driver**: hai thẻ **Tham số MT** (số trên thẻ là số ô khác tỉ lệ) và **Địa chỉ PLC**.

Chỉ đổi app, **không cần dán lại Code.gs** (số phiên bản trong Code.gs đổi cho khớp).

## Điểm mới của v1.10.0: màn Chương trình chia ô mục; lưu tỉ lệ truyền động; Tham số driver

**Ô mục.** Chọn chuyền xong, màn **Chương trình** hiện các ô mục. Mỗi ô ghi tên sheet nó đọc trong file chương trình; file thiếu sheet đó thì ô mờ đi.
- **Kiểm tra I/O · 查IO/地址**: tra địa chỉ như trước.
- **Tỉ lệ truyền động · 传动比**: sheet `J4伺服配置`.
- **Tham số driver · 伺服参数**: sheet `MT伺服数据`.

Ô mục khai báo trong một danh sách `CT_MUC` ở `src/app.html` (tên, sheet cần có, phần vẽ). Thêm mục mới, ví dụ `齿轮更换` hay `电机型号`, là thêm một phần tử vào danh sách này.

**Tỉ lệ truyền động: số trước đây, xác nhận & lưu**
- Trong màn tính thử của một trục có khung **Xác nhận & lưu** (kèm ghi chú). Mỗi lần lưu là một dòng mới trong bảng `TiSoServo` của Google Sheet, các lần trước vẫn giữ.
- Mục **Số trước đây · 以前的数值** liệt kê các lần đã lưu (mới nhất ghi **Đang dùng**) và số theo sheet. Mỗi dòng có nút **Dùng số này** để nạp lại vào ô nhập, và nút **Xoá lần ghi nhầm**.
- Mở một trục đã lưu thì app lấy số đã lưu làm số ban đầu. Cột so sánh đổi thành **Trước đây**: số đã lưu, hoặc số theo sheet khi trục chưa lưu lần nào.
- Danh sách trục có chip **Đã xác nhận** hoặc **Đã đổi so với sheet** (kèm tỉ số cũ gạch ngang), để biết trục nào đã đổi mà file Excel chưa cập nhật.

**Tham số driver**
- App nối trục của `J4伺服配置` sang `MT伺服数据` theo cột **A (SMxx)** và **B (轴)**:
  - SM01–64 nằm ở khối **2CPU**, SM65–128 ở **3CPU**, SM129–192 ở **4CPU**.
  - Cột B là số trục trong CPU đó. Ví dụ trục `1-18` = SM18 = 2CPU trục 18.
  - File VKY03: tham số của cả 112 trục khớp với số tính từ tỉ lệ truyền động.
- **Tra trục**: gõ mã (`1-18`), số trục (`18`, ra mọi trục số 18 ở các CPU) hoặc tên.
- Bấm một trục để xem:
  - tất cả tham số của trục trong `MT伺服数据`, theo khối và nhóm 【…】 (伺服轴_设置参数, 输出轴_同步数据, 原点回归数据, DOG信号, PA03/PA27);
  - cột **Theo tỉ lệ**: số tính từ tỉ lệ truyền động đang dùng (lần lưu mới nhất, chưa lưu thì theo sheet). Ô khác được tô cam để kiểm tra lại trong MT Developer2;
  - **Địa chỉ PLC của trục** lấy từ hàng J4 (离合器, 报警位, 原点…). Bấm một địa chỉ là mở **Kiểm tra I/O** đúng địa chỉ đó;
  - nút **Mở tính tỉ lệ**. Màn tính tỉ lệ cũng có nút **Xem tham số driver của trục**.

**Nâng cấp từ v1.9.1: cần dán lại Code.gs** (thêm bảng `TiSoServo` và hai lệnh `servoSave` / `servoDelete`).
1. Mở Apps Script, dán đè `Code.gs` bản 1.10.0.
2. **Triển khai → Quản lý bản triển khai → sửa → Phiên bản mới**.
3. Mở app, bấm **Cập nhật**.

Máy chủ chưa lên 1.10.0 thì app nhắc dán Code.gs, và nút Xác nhận & lưu báo cần máy chủ mới. Các phần khác vẫn chạy bình thường.

## Điểm mới của v1.9.1: màn tính thử tỉ số servo dễ đọc hơn

Khi bấm vào một trục ở **Chương trình → Tỉ số servo**:
- **Kết quả tỉ số nằm đầu tiên**: Z1 (xanh) / Z2 (tím) cỡ chữ lớn, số thập phân, và phép tính bằng số thật, ví dụ `(1 × 36) ÷ (4 × 40) = 36/160 = 9/40`. Kèm: motor quay 1 vòng thì trục ra quay bao nhiêu độ, trục ra quay 1 vòng thì motor quay bao nhiêu vòng. Có chip cho biết tỉ số khớp hay khác ô đỏ BH/BI trong sheet.
- **Hình bộ truyền**: Motor → từng cặp bánh răng đang dùng → Trục ra. Bánh phía motor màu xanh (số ghi dưới bánh), nhân lại thành **Z1**. Bánh phía trục màu tím (số ghi trên bánh), nhân lại thành **Z2**. Các cặp nối nhau bằng nét đứt "cùng trục". Hình đổi ngay khi sửa số.
- **Cặp không dùng (1 → 1)** được tô vàng, có chip **Không dùng**, và **ẩn mặc định**. Nút **Hiện cặp không dùng (n)** / **Ẩn cặp không dùng** để hiện hoặc ẩn. Đang gõ thì cặp không tự biến mất; app chỉ ẩn lại khi mở trục hoặc bấm nút.
- Ô nhập ghi rõ **Z phía motor → Z phía trục**, viền xanh / tím giống màu trong hình.
- **Hộp giảm tốc**: theo cách nhập của biểu, hộp giảm tốc nằm ở cặp 1 (齿轮比1) dạng `1 : N` (ví dụ 1 : 4). App tự nhận ra (bánh răng không có 1 răng) và:
  - đánh dấu ô **Motor có hộp giảm tốc**, đổi cặp 1 thành khung **Hộp giảm tốc · 减速机** với hai ô `Phía motor : Phía ra`;
  - vẽ hộp giảm tốc gắn liền sau motor trong hình, ghi tỉ số `1 : N`;
  - danh sách trục ghi `HGT 1:4 × 36/40`.
  - Bỏ dấu ô: bỏ hộp giảm tốc, các cặp bánh răng dời lên một bậc. Đánh dấu khi cặp 1 đang là bánh răng: các cặp dời xuống một bậc (cần cặp 4 còn trống) rồi nhập tỉ số hộp giảm tốc. Tỉ số tính như một cặp: 1 nhân vào Z1, N nhân vào Z2.
- Chế độ, ampli, số sp/vòng, đường kính, 一转移动量 gom vào mục **Thông số khác** (bấm để mở). Các mục này chỉ ảnh hưởng tới số nhập MT Developer2, không ảnh hưởng tới tỉ số.

**Nâng cấp từ v1.9.0:** chỉ đổi app, không cần dán lại Code.gs. Gộp PR, mở app bấm **Cập nhật**.

## Điểm mới của v1.9.0: Tỉ số truyền servo trong màn Chương trình

Màn **Chương trình** có thêm thanh chọn **Tra địa chỉ · 查地址 | Tỉ số servo · 伺服速比**. App nhớ chế độ mở lần trước.

**Lấy số từ đâu**

Không cần tải thêm gì. App đọc thẳng sheet **`J4伺服配置`** trong bảng chương trình đã tải của chuyền đang chọn (ví dụ file `VKY03-H2508` của chuyền 03). Chuyền nào có bảng chứa sheet này là dùng được ngay.
- Cột được dò theo tiêu đề (`代码`, `模式`, `放大器类型`, `齿轮比1`, `直径&同步轮`, nhóm `【规格每转片数】`…), nên file chuyền khác có chèn thêm cột vẫn đọc đúng. Không dò được thì dùng đúng vị trí cột của VKY03 (D, F, H, J, AX…BE, BG, BK…).
- Chỉ lấy dòng có mã trục, chế độ hợp lệ (`速度 / 位置 / 凸轮1 / 凸轮2 / 定位 / 张力`) và đủ 8 số bánh răng nguyên dương.
- Số máy thật chỉ nằm trong file bạn tải lên (Drive riêng); repo công khai chỉ có sheet mẫu `TEST` trong bảng mẫu chuyền 06.

**Danh sách trục**
- Mỗi trục: mã, tên, chế độ, bánh răng (ví dụ `1/4 × 50/186`), ampli, số sp/vòng; bên phải là **Z1/Z2**, **1转脉冲数**, **1转移动量**.
- Đầu màn có dòng **Khớp số trong sheet: n/N**: app tính lại mọi trục và so với số đang có trong sheet (BH/BI, BZ, CA, CB/CC, CE/CF, CG, CH, BV). Trục nào lệch có chip đỏ **≠ sheet**. File VKY03 khớp **112/112**.
- Lọc theo mã / tên, hoặc theo chế độ.
- **Quy cách sản phẩm**: chọn cột số sp mỗi vòng (các cột quy cách trong nhóm 【规格每转片数】). Sheet tính theo quy cách đầu (cột BK); chọn quy cách khác thì app tính theo cột đó và nhắc rằng cột "Trong sheet" chỉ để tham khảo.

**Bấm một trục: tính thử**
- Sửa chế độ, ampli, 4 cặp bánh răng (Z phía motor / Z phía trục; cặp không dùng để 1/1, hộp giảm tốc 1:4 nhập 1/4, bánh căng đai không nhập), số sp/vòng, đường kính, 一转移动量.
- Kết quả là các số nhập **MT Developer2**, kèm cột **Trong sheet**. Ô nào khác sheet được tô cam, tức là cần nhập lại:

| Mục | Cột sheet | Nhập vào |
|---|---|---|
| 速比(外i) Z1/Z2 | BH/BI | ô đỏ trong biểu |
| 单位设置 | BX/BY | 固定参数 → 单位设置 |
| 1转脉冲数 / 1转移动量 | BZ / CA | 固定参数 |
| PA03 / PA27 | CB / CC | tham số servo |
| MT速比 分子/分母 | CE / CF | dữ liệu đồng bộ trục ra |
| 凸轮一周期长度 / 凸轮行程量 | CG / CH | cam |
| 最高片数 / tốc độ dài | BV | sp/phút hoặc m/phút |

- Số vượt giới hạn MT Developer2 (2.147.483.647) thì báo đỏ.
- **Về số trong sheet** để trả lại số ban đầu. Phần tính thử không lưu, không sửa file.

Công thức chép 1:1 từ sheet (gói `gearCalc.js`), dùng số nguyên lớn (BigInt) nên tích `I·Z2` vượt 2^31 vẫn đúng:
- Z1/Z2 = (AX·AZ·BB·BD) ÷ (AY·BA·BC·BE), rút gọn bằng ƯCLN. I = độ phân giải encoder (J4B/JET 4.194.304, JEB 131.072, loại khác 262.144), J = 一转移动量.
- 位置: G = ƯCLN(I·Z2, J·Z1) → 1转脉冲数 = I·Z2/G, 1转移动量 = J·Z1/G. 凸轮1: thay J·Z1 bằng J·Z1·片数. 凸轮2: I·Z2 và 直径·Z1·片数·1000. 速度/定位/张力: = I.
- MT速比: 速度 = Z2/Z1; 位置 = 1/片数; 定位 = Z2/1; còn lại 1/1.
- 最高片数 = 2000·Z1/Z2·片数 (位置/凸轮), hoặc 2000·Z1/Z2·直径·π/1000 m/phút (速度/定位/张力).

**Nâng cấp từ v1.8.0:** chỉ đổi app, **không cần dán lại Code.gs** (số phiên bản trong Code.gs đổi cho khớp, dán lại cũng không sao). Gộp PR xong, mở app bấm **Cập nhật**, vào **Chương trình → chuyền 03 → Tỉ số servo**. Nếu chuyền 03 chưa có bảng, tải file `VKY03-H2508` bằng nút **Tải bảng**.

## Điểm mới của v1.8.0: nối với app Bảo dưỡng (CMMS)

App này và app **Bảo dưỡng** ([`B-o-d-ng`](https://github.com/neulaanh11223345-art/B-o-d-ng)) nay nhảy qua lại được bằng **mã chuyền / mã máy**. Hai app vẫn **đăng nhập riêng** và **không dữ liệu nào chạy sang app kia** — chỉ là đường link mở đúng màn, nên sổ tay *Confidential* và bản vẽ trong app này vẫn chỉ mình bạn xem.

| Từ | Bấm | Mở ra |
|---|---|---|
| Chuyền 01 (màn Máy in) | **Mở bên app Bảo dưỡng** | Màn chuyền VKY01 bên app Bảo dưỡng: máy trong chuyền, hạn bảo dưỡng, linh kiện, lịch sử sự cố |
| Màn Chương trình (bảng PLC của một chuyền) | như trên | như trên |
| Ghi chú có ô *Mã máy* | chip **Mã máy: … ↗** | Màn máy / chuyền đó bên app Bảo dưỡng |
| App Bảo dưỡng: màn chuyền hoặc máy | **Ghi chú · Tài liệu VKY01** | App này, màn **Tìm** đã gõ sẵn `VKY01` |

- **Quy đổi mã**: app này ghi chuyền là `01`, app Bảo dưỡng ghi `VKY01`. Tìm `VKY01` ở đây cũng ra chuyền 01; bấm chuyền 01 sang bên kia thành `VKY01`.
- **Địa chỉ lưu theo từng máy** (trên điện thoại / máy tính đó), không lên Google Sheet.
- **Nối một lần là xong cả hai chiều**: dán địa chỉ app Bảo dưỡng ở **Thêm → Nối với app Bảo dưỡng** (hoặc dán địa chỉ app này bên app Bảo dưỡng). Lần đầu bấm sang app kia, link gửi kèm địa chỉ của app này nên app kia tự nhớ.
- Chỉ nhận địa chỉ bắt đầu bằng `https://`.

Nâng cấp: **chỉ đổi app**, không cần dán lại Code.gs (số phiên bản trong Code.gs đổi cho khớp, dán lại cũng không sao).

## Điểm mới của v1.7.0: tìm chương trình PLC bằng chữ mô tả, tìm bằng ghi chú

**Màn Chương trình: gõ chữ mô tả cũng ra địa chỉ**

Ô tìm của màn Chương trình giờ nhận hai kiểu gõ:
- **Gõ địa chỉ** (một cụm liền có chữ số: `X1`, `M570`, `D120`) → tra **đúng tên** như cũ.
- **Gõ chữ mô tả** (`cảm biến`, `dừng máy`, hoặc chữ Trung `传感器`) → ra các địa chỉ có mô tả đó:
  1. **Ghi chú của bạn** cho từng địa chỉ (cả các lần ghi cũ), khớp tiếng Việt không dấu hoặc tiếng Trung. Bấm vào → tra đúng địa chỉ đó.
  2. **Trong bảng chương trình**: bảng viết tiếng Trung, nên chữ tiếng Việt được Google Dịch sang tiếng Trung (ví dụ "dừng máy" → 停止) rồi tìm. Kết quả hiện như "M1 → 主机停止_1#".
- Chữ Trung dịch ra nằm trong một ô sửa được. Nếu bảng dùng từ khác (ví dụ 感应器 thay vì 传感器), sửa ở đó. App nhớ cho lần sau, nên lúc mất mạng vẫn tìm được từ đã dùng.
- Gõ thẳng chữ Trung thì tìm luôn, không cần dịch.

**Ô Tìm chung: ghi chú ở các mục khác**

Ô **Tìm** giờ tìm cả trong ghi chú nằm ở các mục khác, không chỉ mục Ghi chú:

| Ghi chú ở | Bấm vào thì mở |
|---|---|
| Thông số (ghi chú của từng lần ghi, ví dụ "Tăng điện áp vì in mờ") | đúng lần ghi thông số đó |
| Bảng tính (ghi chú lần lưu) | màn Tính toán của chuyền đó |
| Địa chỉ PLC (ví dụ "M1: Đã đổi sang cảm biến mới") | màn Chương trình, đúng chuyền, đã gõ sẵn địa chỉ |
| Sản phẩm, Chuyền, Dây | màn chi tiết của mục đó |
| Mạch (cột Cần kiểm tra) | mạch đó |

- Các kết quả này nằm trong nhóm **Ghi chú ở các mục khác**. Mỗi dòng ghi rõ ở đâu (chuyền, sản phẩm, ngày) và có bản tiếng Trung nếu có.
- Nút **Chỉ ghi chú** ngay dưới ô tìm: bấm vào thì chỉ tìm trong ghi chú, bỏ qua chuyền, dây, bảng PLC. Bấm **Tất cả** để tìm mọi thứ như cũ.
- Vẫn gõ không dấu được (`in mo` ra "in mờ").

**Nâng cấp từ v1.6.1:** bản này chỉ đổi app, **không cần dán lại Code.gs**. Gộp PR xong, mở app bấm **Cập nhật**.

Từ bản này, app chỉ nhắc dán lại Code.gs khi máy chủ cũ hơn bản app thật sự cần (hiện là 1.6.1). Không còn nhắc khi chỉ khác số phiên bản.

## Điểm mới của v1.6.1: lưu encoder và đường kính trục theo từng chuyền máy in

Mỗi chuyền máy in lưu phần cứng encoder của mình, đúng các ô xanh B1, D1, F1 của bảng tính:

| Ô | Ví dụ |
|---|---|
| Encoder resolution (xung/vòng) | 2500 |
| Đường kính trục encoder (Roller Encoder mm) | 120 |
| Edges (số cạnh) | 4 |
| Loại encoder / ghi chú | tuỳ ý |

- **Nhập:** Máy in → Thông số → **Encoder & trục các chuyền** (bảng cả 9 chuyền, ô cam là chuyền chưa nhập) → **Sửa**. Hoặc mở một chuyền → mục **Encoder và trục** → Sửa.
- **Xem:** mỗi chuyền trong danh sách Thông số có một dòng "Encoder 2500 · trục 120 mm · Edges 4". Ô Thông số máy in ở Trang chủ báo số chuyền chưa có encoder. So sánh các chuyền và Xuất Excel (trang *Chuyền máy in*) cũng có các số này.
- **Tính toán** tự điền B1, D1, F1 theo chuyền đang chọn. Nếu bạn đổi một trong ba số rồi bấm **Lưu**, chuyền được cập nhật theo (có ghi Nhật ký), để lần sau mở ra đã đúng số mới.

**Nâng cấp từ v1.6.0:**
1. Dán `Code.gs-v1.6.1.txt` đè lên mã cũ, bấm Lưu.
2. **Triển khai → Quản lý triển khai → Phiên bản mới**.
3. Mở app, bấm **Cập nhật**.

Trang `Chuyen` được thêm 4 cột ở **cuối**: `EncoderPPR`, `DuongKinhTruc`, `SoCanh`, `EncoderGhiChu`. Các cột này để trống, bạn nhập dần trong app. Chuyền cũ giữ nguyên.

## Điểm mới của v1.6.0: bố cục như app bảo dưỡng, nút Cập nhật, tra dây theo mạch

**Bố cục mới**
- Thanh trên màu trắng: biểu tượng app, tên màn (Việt · 中文), trạng thái **Đã đồng bộ / n chờ gửi / Mất mạng**, hình tròn chữ cái đầu tên.
- **Trang chủ** có thẻ lời chào (tên, ngày, thứ) và 6 ô tổng quan màu, bấm vào là mở thẳng:

| Ô | Hiện gì |
|---|---|
| Ghi chú | tổng số, số ghi chú sửa trong 7 ngày |
| Tài liệu | số tài liệu đang hiệu lực, số tài liệu lưu xem offline |
| Thông số máy in | số chuyền đã ghi thông số / tổng số chuyền |
| Tính toán | số đầu in đã lưu bảng tính; báo đỏ nếu JA thực tế lệch số tính ra |
| Tra dây | số mạch, số đoạn dây; báo đỏ số chỗ **cần kiểm tra** |
| Chương trình | số chuyền có bảng PLC / tổng chuyền PLC, số ghi chú địa chỉ |

- Thanh dưới: Trang chủ · Ghi chú · **Tìm** (nút tròn ở giữa) · Máy in · Thêm. Còn việc chờ gửi thì nút Trang chủ hiện số.

**Nút Cập nhật** (ở Trang chủ, cạnh "Tổng quan", và ở **Thêm → Ứng dụng**). Bấm sau khi sửa trên Google Sheet, dán lại Code.gs hoặc khi có bản app mới. App sẽ:
1. gửi các việc còn chờ;
2. tải lại toàn bộ dữ liệu từ Google Sheet;
3. hỏi GitHub Pages xem có bản app mới không; có thì tải lại trang ngay.

Dòng "Cập nhật lúc …" cho biết lần tải dữ liệu gần nhất. Nếu máy chủ còn chạy bản Code.gs cũ, Trang chủ hiện dòng đỏ nhắc dán lại Code.gs. Mất mạng thì báo lỗi, việc chờ giữ nguyên.

**Tra dây theo mạch**

Bản vẽ điện của máy in không đánh số dây. Dây được gọi theo **màu + mã cáp** (ví dụ "RED OF <mã cáp>" là sợi đỏ trong cáp đó), sợi "…'S BLACK" là sợi đen đi cặp, tức dây về. Số trong hình lục giác là **số dòng** ở tờ khác nơi dây đi tiếp. Vì vậy app thêm hai bảng:

- **Mạch** (trang `MachDien`): mỗi mạch một dòng, đi trọn **bộ nguồn → cầu chì → hàng kẹp (+) → thiết bị**, rồi **chân về → hàng kẹp (−) → cực chung**.
- **Số dòng → tờ** (trang `DongTo`): mỗi tờ một dải dòng, ví dụ tờ 8 = dòng 260–279.

Ở **Máy in → Tra dây**:
- Gõ hàng kẹp (`TB23`), cầu chì (`FB2`), mã cáp hoặc điện áp (`48V`) → ra cả mạch vẽ dọc. Dây đi màu theo điện áp, dây về màu đen, điểm khớp tô vàng.
- Gõ số dòng (`261`) → "Dòng 261 nằm ở tờ 8", các mạch đi qua dòng đó, nút **Mở bản vẽ tờ 8**.
- Chưa gõ gì → **Bảng nguồn**: mọi mạch với điện áp, cầu chì, hàng kẹp. Bấm một dòng để xem cả mạch.
- Nút lọc theo điện áp: 150 V, 48 V, 24 V, 15 V, 12 V, AC, PE.
- Mỗi mạch có nút **Ghi chú / điện áp đo**: mở ghi chú mới điền sẵn tên mạch (mã máy = tên mạch, thẻ `điện`). Ghi chú đó hiện ngay dưới mạch.
- Chỗ bản vẽ ghi lẫn (cột **Cần kiểm tra**) được tô cam để đối chiếu tủ thật.
- **+ Mạch** để thêm hoặc sửa mạch bằng tay.

Bảng dây có thêm 7 cột: Dòng, Mạch, Cặp với, Cáp / mã dây, Điện áp, Bảo vệ, Cần kiểm tra.

**Nhập Excel:** một file có thể có 3 trang, app tự nhận theo tiêu đề cột:

| Trang | Nhận ra nhờ cột | Trùng thì cập nhật theo |
|---|---|---|
| Dây điện | Số dây | Số dây + Bản vẽ + Tờ |
| Mạch | Mạch + (Bộ nguồn / Hàng kẹp (+) / Đến) | Bản vẽ + Mạch |
| Dòng → Tờ | Tờ + Dòng (ghi `260–279`) hoặc Từ dòng / Đến dòng | Bản vẽ + Tờ |

Trang khác (ví dụ "Cách đọc") được bỏ qua và báo tên. Dòng lỗi báo theo trang và số dòng. **Tải file mẫu** giờ có đủ 3 trang. **Xuất Excel song ngữ** có thêm trang Mạch và Dòng → Tờ.

**Nâng cấp từ v1.5.0:**
1. Dán `Code.gs-v1.6.0.txt` đè lên mã cũ, bấm Lưu.
2. **Triển khai → Quản lý triển khai → Phiên bản mới**.
3. Mở app, bấm **Cập nhật**.

Trang `DayDien` được thêm 7 cột ở **cuối**: `Dong`, `Mach`, `Cap`, `CapVoi`, `DienAp`, `BaoVe`, `CanKiemTra`. Dây cũ giữ nguyên. Hai trang mới `MachDien` và `DongTo` được tự tạo. Không phải nhập lại gì.

## Điểm mới của v1.5.0: màn Tính toán làm theo bảng tính Encoder / Delay / Alignment

Màn **Máy in → Tính toán** làm lại **theo đúng file "Encoder delay alignment" của nhà cung cấp**. App dùng đúng từng công thức của file, kể cả số π = 3,141516 và cách làm tròn, nên số trên app trùng số trong Excel.

**Chọn đầu in**

Bấm số chuyền máy in ở hàng trên cùng. App điền sẵn:
- lần lưu mới nhất của đầu in đó;
- nếu chưa lưu lần nào: chiều dài sản phẩm đang chạy, divider và tốc độ lấy từ Thông số hiện tại.

**Ô xanh (được chỉnh), giống file**

| Ô | Trong file |
|---|---|
| Encoder resolution | B1 |
| Roller Encoder mm | D1 |
| Edges | F1 |
| Divider | H1 |
| PB1 Alignment Gap/Overlap mm | P16 |
| PB2 offset mm | V16 |
| PAD size mm | N26 |
| PPm | N27 |
| New DPI | S4 |
| Programmable encoder DPI | P14 |

**Kết quả, giống file**
- DPI (M4), tần số (N28; cảnh báo khi vượt 8 kHz), m/phút, m/giờ, feet/phút.
- **Bảng delay JA1–8** gồm các cột:
  - *Chưa căn*: N5:N8, Q5:Q8.
  - *Tính ra*: Q21:Q24 cho PB1, W21:W24 cho PB2. Số PB2 của file có thể lẻ (ví dụ 63,97) vì độ lệch PB2 không được làm tròn.
  - *Nhập máy*: số đã làm tròn để gõ vào màn Head Alignments.
- DPI mới (T5:T8, W5:W8, tần số V10).
- Số xung encoder lập trình (Q14).
- Bảng tra DPI theo Divider 1–100 cho Edges 4 / 2 / 1, tô dòng đang dùng.

Máy 1 màu chỉ có JA1–4. Máy 2 màu có JA1–4 (PB1) và JA5–8 (PB2).

**So với máy thật**
- Nhập JA1–8 đang đặt trên máy. Nếu chưa nhập thì app lấy từ Head Alignments trong Thông số hiện tại.
- Cột **Lệch** ghi số chấm và số mm lệch trên sản phẩm: xanh là khớp, cam là lệch 1 chấm, đỏ là lệch từ 2 chấm.

**Lưu cho đầu in này**
- Mỗi lần lưu là một lần ghi mới (ô xanh, JA thực tế, JA tính ra, ghi chú tự dịch).
- Lịch sử ghi rõ lần nào JA nào lệch.
- **Đưa vào ô nhập** để dùng lại một lần lưu cũ. **Xoá lần ghi nhầm** chỉ đánh dấu xoá.

Nút **Tính theo Divider** trong form Thông số giờ cũng dùng công thức này, với encoder / trục / khe hở đã lưu cho đầu in đó.

**Nâng cấp từ v1.4.0:**
1. Dán `Code.gs-v1.5.0.txt` đè lên mã cũ, bấm Lưu.
2. **Triển khai → Quản lý triển khai → Phiên bản mới**.

Trang mới `TinhDauIn` được tự tạo. Trang `CauHinhMay` cũ giữ nguyên, không xoá, nhưng app không dùng nữa. Không trang cũ nào thêm cột.

## Điểm mới của v1.4.0: tra đúng tên, ghi chú theo địa chỉ có lịch sử

**Tra đúng tên**

Gõ `M570` thì chỉ ra các ô đúng là `M570`, không ra `M5701`, `M57`, hay ô có chữ M570 lẫn bên trong.
- Không phân biệt chữ hoa, chữ thường: `m570` cũng được.
- Dấu cách bị bỏ qua.

Ô Tìm chung ở tab Tìm cũng tra bảng chương trình theo cách này.

**Ghi chú theo địa chỉ**

Dùng khi bạn thêm địa chỉ mới vào chương trình, hoặc sửa một địa chỉ cũ.

- Tra một địa chỉ, ví dụ `M570`. Trên đầu kết quả là ô **Ghi chú của bạn** cho địa chỉ đó trên chuyền đang chọn.
  - Chưa có ghi chú thì bấm **Thêm ghi chú**.
  - Đã có thì hiện ghi chú mới nhất, kèm ngày giờ và bản dịch tiếng Trung tự động.
- Bấm **Sửa / ghi thêm**: ô nội dung điền sẵn ghi chú mới nhất.
  - Lưu là thêm một lần ghi mới, **lần cũ vẫn giữ trong Lịch sử**.
  - Ghi nhầm thì **Xoá lần ghi nhầm**; lần trước đó tự thành ghi chú hiện tại.
- Ghi chú gắn theo **chuyền + địa chỉ**. M570 của chuyền 06 và M570 của chuyền 23 là hai ghi chú riêng.
- Địa chỉ **chưa có trong bảng** (vừa thêm vào chương trình) vẫn ghi chú được. Chuyền chưa tải bảng cũng ghi chú được.
- Ở ô Tìm chung, kết quả bảng chương trình có hiện kèm ghi chú mới nhất của địa chỉ đó.
- Mất mạng vẫn ghi được; app tự gửi khi có mạng.

**Nâng cấp từ v1.3.0:**
1. Dán `Code.gs-v1.5.0.txt` đè lên mã cũ, bấm Lưu.
2. **Triển khai → Quản lý triển khai → Phiên bản mới**.

Trang mới `GhiChuPLC` được tự tạo. Không trang cũ nào thêm cột.

## Điểm mới của v1.3.0: chuyền PLC tách riêng, tra theo từng chuyền

**Danh sách chuyền riêng cho phần Chương trình**

Có 16 chuyền, theo đúng thứ tự: 01, 02, 03, 04, 09, 10, 15, 21, 23, 06, 08, 12, 17, 18, 16, 13.
- Danh sách này **tách riêng** với 9 chuyền của máy in: sửa bên này không ảnh hưởng bên kia.
- Thêm chuyền hoặc bỏ chuyền ở nút **Sửa danh sách**. Chuyền còn bảng chương trình thì phải gỡ bảng trước rồi mới bỏ được.

**Tra theo chuyền**
1. Bấm số chuyền ở hàng nút trên cùng. Chuyền chưa có bảng hiện viền đứt, kèm nút tải bảng cho chuyền đó. App nhớ chuyền mở lần trước.
2. Gõ địa chỉ vào ô tìm, ví dụ `X1002`. Kết quả đầu tiên ghi thẳng câu trả lời: **X1002 → 粉碎机异常**, kèm sheet / ô và các ô bên cạnh. Bấm **Dịch** để xem tiếng Việt.
3. Chỉ tìm trong bảng của chuyền đang chọn. Đã **bỏ ô chọn "Mọi sheet"**.

Ô Tìm chung ở tab Tìm vẫn tìm qua mọi chuyền, mỗi kết quả có ghi số chuyền.

**Nâng cấp từ v1.2.0:** dán `Code.gs-v1.5.0.txt` → Lưu → **Triển khai → Quản lý triển khai → Phiên bản mới**.
- Trang mới `ChuyenPLC` được tự tạo với 16 chuyền.
- Bảng đã tải ở v1.2.0 (đang gắn với chuyền máy in, ví dụ chuyền 06) được **tự chuyển sang chuyền PLC cùng mã**, không phải tải lại. Việc chuyển có ghi vào Nhật ký.
- Không trang cũ nào thêm cột.

## Điểm mới của v1.2.0: tab Chương trình (bảng PLC theo chuyền), gom các màn máy in

**Tab mới thay đổi bố cục**

Thanh tab dưới cùng giờ là: Tìm · Ghi chú · Tài liệu · **Máy in** · **Chương trình**.
- **Máy in** gom ba màn trước đây nằm riêng: **Thông số**, **Tính toán**, **Tra dây**. Chọn màn ở thanh trên cùng; app nhớ màn mở lần trước.
- **Chương trình** là phần mới, mô tả bên dưới.

**Tab Chương trình: tra bảng PLC của từng chuyền**

Mỗi chuyền có một file Excel chương trình (ví dụ máy VKY06): địa chỉ IO, slot module, báo lỗi, chú thích M/D/B/W/L/R/T, động cơ, servo… File của máy 06 có 21 sheet, gần 30.000 dòng.

- **Tải bảng:** bấm **Tải bảng**, chọn chuyền và file `.xlsx`.
  - App đọc thử file trên máy trước; file hỏng thì báo ngay, không tải lên.
  - Tệp lưu ở Drive riêng, trong mục Tài liệu, nhóm **Chương trình PLC** (tự tạo nếu chưa có).
  - Tải lại cho chuyền đã có bảng thì thành phiên bản mới; bản cũ vẫn xem lại được ở mục Tài liệu.
- **Tra cứu:**
  - Gõ địa chỉ (`X1002`, `M600`, `D120`) hoặc chữ (`急停`, `HG-SR352`).
  - Ô khớp đúng cả ô được xếp trước. Mỗi kết quả ghi máy nào, sheet nào, ô nào (ví dụ `远程IO · B4`), kèm các ô bên cạnh nên thấy luôn cặp địa chỉ ↔ chú thích.
  - Cùng một địa chỉ ở nhiều máy thì ra đủ các máy.
  - Lọc được theo chuyền và theo sheet.
- **Dịch:** nút **Dịch · 翻译** dịch dòng đó sang tiếng Việt. Chỉ dịch khi bấm, vì dịch sẵn hàng chục nghìn dòng sẽ vượt hạn mức Google Dịch mỗi ngày.
- **Mở bảng:** mở cả sheet tại đúng dòng, tô ô tìm được, lật trang 60 dòng, đổi sheet được.
- **Tìm chung:** ô tìm ở tab Tìm cũng ra 5 kết quả đầu của bảng chương trình.
- **Mất mạng:** bảng đã đọc được lưu trong máy, nên mất mạng vẫn tra được. Riêng nút Dịch cần có mạng.
- **Thử với file thật:** file máy 06 (1,9 MB, 21 sheet) đọc xong trong khoảng 4 giây trên máy tính.

**Nâng cấp từ v1.1.0:**
1. Dán `Code.gs-v1.5.0.txt` đè lên mã cũ, bấm Lưu.
2. **Triển khai → Quản lý triển khai → Phiên bản mới**.

Trang mới `BangMay` (chuyền ↔ tài liệu bảng chương trình) được tự tạo. Lần tải bảng đầu tiên sẽ tạo thêm nhóm tài liệu "Chương trình PLC". Không trang cũ nào thêm cột.

> File chương trình là tài liệu nội bộ của máy: chỉ tải lên qua app, nằm trong Drive riêng. Repo công khai chỉ có bảng mẫu `TEST-*`.

## Điểm mới của v1.1.0: thông số máy theo chuyền và sản phẩm

Tab mới **Thông số · 参数**. Mỗi sản phẩm có thông số riêng, và mỗi chuyền chạy những sản phẩm khác nhau. Vì vậy thông số được lưu theo **cặp chuyền + sản phẩm**: cùng một sản phẩm chạy ở hai chuyền thì có hai bộ thông số.

**Chuyền:** 9 chuyền được tạo sẵn ở lần mở app đầu tiên sau khi nâng cấp.

| Loại | Chuyền | Đầu in |
|---|---|---|
| 1 màu | 01, 09, 21, 16 | chỉ PB1 = JA1–4 |
| 2 màu | 23, 06, 08, 27, 18 | một đầu in hai màu: PB1 = JA1–4 mực xanh, PB2 = JA5–8 mực tím |

Thêm chuyền, đổi số màu hay đổi tên mực của PB ở **Cài đặt → Chuyền sản xuất** hoặc nút **Sửa** trong màn chuyền.

**Màn danh sách:**
- mỗi chuyền ghi đang chạy sản phẩm nào, kèm divider, DPI, tốc độ và tần số phun;
- tần số vượt 8 kHz thì chip chuyển cam;
- lọc được theo 1 màu / 2 màu, hoặc chuyển sang xem theo **Sản phẩm**.

**Màn một chuyền:**
- sản phẩm đang chạy (viền xanh) và các sản phẩm khác của chuyền;
- **Chuyển sang SP này**: ghi ngày bắt đầu chạy, có lịch sử chạy;
- **Thêm sản phẩm vào chuyền**, **Gỡ** sản phẩm (sản phẩm đang chạy thì không gỡ được);
- thông tin đầu in trên chuyền: số seri, ngày thay đầu in, ngày thay lọc mực. Sửa các ô này thì bản cũ vẫn giữ trong Nhật ký.

**Màn thông số:** chia đúng các màn hình của bộ điều khiển, tên tiếng Anh giữ như trên máy, kèm số mục trong sổ tay Merlin D CE.

| Khối | Gồm |
|---|---|
| Encoders | Direction, Decode, Encoder DPI, Divider |
| Print Control | Trigger Mode, Fire Mode |
| Form Specification | Length (= chiều dài sản phẩm, tự đổi ra inch), Delay |
| Head Alignments | JA1–4, thêm JA5–8 với máy 2 màu, kèm Image Registration |
| Fire Pulses | điện áp theo từng JA |
| Pneumatics | Meniscus, Lung Vacuum, Short/Long Purge |
| Heads | nhiệt tấm phun; nhiệt bình mực, LOIS và loại mực cho từng PB |
| Sản xuất | tốc độ chạy |

**Cập nhật thông số:**
- Form điền sẵn số hiện tại; ô nào sửa thì tô cam.
- Trước khi lưu, app liệt kê thay đổi, ví dụ "Fire Pulses JA5: 102 → 104".
- Lý do thay đổi tự dịch sang tiếng Trung.
- Lưu là thêm một lần ghi mới, không sửa lần cũ. Lịch sử hiện mỗi lần đổi những gì. Ghi nhầm thì bấm **Xoá lần ghi nhầm**; lần ghi đó chỉ bị đánh dấu xoá, vẫn còn trên Sheet.
- **Chép từ** sản phẩm khác cùng chuyền, hoặc từ cùng sản phẩm ở chuyền khác. Chép từ máy 2 màu sang máy 1 màu thì chỉ lấy phần PB1.
- **Tính theo Divider** tự điền Head Alignments từ khoảng cách JA/PB (dùng bộ thông số đầu tiên ở màn Tính toán).

**Thêm:**
- **So sánh các chuyền**: mỗi chuyền một cột, so thông số của sản phẩm đang chạy.
- Ô tìm kiếm tìm được theo mã/tên sản phẩm, số chuyền và số seri đầu in.
- Xuất Excel thêm 3 sheet: *Thông số hiện tại*, *Lịch sử thông số* (mỗi JA một cột), *Sản phẩm*.

**Nâng cấp từ v1.0.0:**
1. Dán `Code.gs-v1.5.0.txt` đè lên mã cũ, bấm Lưu.
2. **Triển khai → Quản lý triển khai → Phiên bản mới**.

Lần đầu mở app, máy chủ tự tạo 5 trang mới và 9 chuyền. Không trang cũ nào thêm hay đổi cột.

| Trang mới | Nội dung |
|---|---|
| `Chuyen` | Chuyền: số màu, tên mực PB1/PB2, seri đầu in, ngày thay đầu in / lọc |
| `SanPham` | Mã, tên, tên tiếng Trung, chiều dài (mm) |
| `ChuyenSP` | Chuyền nào có sản phẩm nào |
| `ChaySP` | Lịch sử chạy: chuyền chạy sản phẩm nào từ ngày nào |
| `ThongSo` | Mỗi lần ghi thông số một dòng. Align/Volt là 4 hoặc 8 số cách nhau bởi "/" |

## Điểm mới của v1.0.0

Bản đầu tiên:
- ghi chú có ảnh, chạy cả khi mất mạng;
- tài liệu có phiên bản, xem được khi mất mạng;
- một ô tìm chung, không cần gõ dấu;
- tự dịch sang tiếng Trung, không dịch đè lên bản đã sửa tay;
- bảng tra dây gắn với trang bản vẽ, nhập được từ Excel;
- máy tính DPI, tần số và delay;
- xuất Excel song ngữ.

Google Sheet có các trang sau, tự tạo khi chạy `caiDatBanDau` hoặc lần đầu mở app:

| Trang | Nội dung |
|---|---|
| `NguoiDung` | PIN (đã mã hoá) |
| `GhiChu` | Ghi chú, ảnh (mã tệp Drive), thẻ, bản dịch, cờ sửa tay |
| `NhomTL` | Nhóm tài liệu |
| `TaiLieu` | Mỗi phiên bản một dòng, `HienHanh = 1` là bản đang hiệu lực |
| `DayDien` | Bảng dây, gắn với tài liệu và trang |
| `CauHinhMay` | Các bộ thông số máy tính |
| `NhatKy` | Mọi lần sửa và xoá: lúc nào, trước khi sửa, sau khi sửa |

Quy ước dữ liệu:
- Không xoá dòng nào; mục bị xoá chỉ được đánh dấu `Xoa = 1`.
- Cột mới luôn thêm vào cuối.
- Chữ bắt đầu bằng `= + - @` được chèn dấu nháy để Sheet không hiểu nhầm là công thức.

## Kiểm thử

```
npm test        # 46 bài kiểm thử máy chủ (chạy Code.gs trong máy chủ giả)
npm run e2e     # build + Playwright bấm 36 bước trên docs/demo.html, không được có lỗi JavaScript
```
