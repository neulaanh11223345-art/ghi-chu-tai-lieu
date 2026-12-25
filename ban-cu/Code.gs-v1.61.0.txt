/**
 * GHI CHÚ & TRA CỨU TÀI LIỆU · 笔记与资料查询 — máy chủ (Google Apps Script)
 * Dữ liệu lưu trong chính Google Sheet chứa script này (mỗi bảng một trang). Tệp tải lên và ảnh ghi chú
 * lưu trong Google Drive của chủ sheet, để RIÊNG TƯ: app đọc tệp qua máy chủ, không cấp link công khai,
 * vì sổ tay thiết bị là tài liệu mật của nhà cung cấp.
 *
 * Cài đặt lần đầu:
 *   1. Tạo Google Sheet mới → Tiện ích mở rộng → Apps Script → dán toàn bộ file này → Lưu.
 *   2. Chọn hàm caiDatBanDau → Chạy → cấp quyền. PIN mặc định 111111 — đổi ngay trong app (Cài đặt → Đổi PIN).
 *   3. Triển khai → Tùy chọn triển khai mới → Ứng dụng web; Thực thi với: Tôi; Truy cập: Bất kỳ ai.
 *   4. Chép link …/exec dán vào app.
 * Nâng cấp: dán đè file này → Lưu → Triển khai → Quản lý triển khai → bút chì → Phiên bản mới → Triển khai.
 * Các trang tự thêm cột mới ở cuối khi app tải dữ liệu.
 *
 * App chỉ có MỘT người dùng (chủ app), nên không chia vai trò. Mọi thao tác trừ ping/đăng nhập vẫn phải có
 * token hợp lệ: link /exec là công khai, không kiểm token thì ai biết link cũng đọc được tài liệu.
 */
var PHIEN_BAN = '1.61.0';
var TZ = 'Asia/Ho_Chi_Minh';
var HAN_PHIEN_NGAY = 30;            // đăng nhập giữ 30 ngày
var TEP_TOI_DA = 25 * 1024 * 1024;  // 25 MB/tệp: Apps Script nhận tối đa ~50 MB mỗi lần gửi, base64 làm to thêm 1/3
var ANH_TOI_DA = 6;                 // số ảnh tối đa trong một ghi chú
var THE_TOI_DA = 12;

// Cột mới luôn thêm vào CUỐI mỗi trang để sheet cũ vẫn đọc đúng (trang() tự ghi lại dòng tiêu đề).
var BANG = {
  NguoiDung: ['ID', 'Ten', 'PinHash', 'HoatDong', 'NgayTao'],
  // The, Anh: JSON. DichTay: JSON {tieuDe:1, noiDung:1} — trường nào đã sửa bản dịch bằng tay thì không dịch đè
  GhiChu: ['ID', 'TieuDe', 'TieuDeDich', 'NoiDung', 'NoiDungDich', 'The', 'Anh', 'MaMay', 'LucTao', 'CapNhat', 'OpId', 'Xoa', 'DichTay', 'Loai', 'Chuyen'],
  NhomTL: ['ID', 'Ten', 'TenZh', 'ThuTu', 'HoatDong', 'CapNhat', 'OpId'],
  // MaTL: các phiên bản của cùng một tài liệu dùng chung MaTL; chỉ một bản HienHanh = 1
  TaiLieu: ['ID', 'MaTL', 'Ten', 'TenDich', 'Nhom', 'Kieu', 'FileId', 'Mime', 'KichThuoc', 'Url', 'PhienBan', 'HienHanh',
    'The', 'TenTep', 'LucTao', 'CapNhat', 'OpId', 'Xoa', 'DichTay'],
  // Bảng tra dây: nhập tay theo bản vẽ (bản vẽ là nét vẽ, máy không đọc được chữ). TaiLieuID + Trang mở đúng tờ bản vẽ
  // v1.6: thêm Dong (số dòng trên bản vẽ), Mach (thuộc mạch nào), Cap (cáp / mã dây), CapVoi (dây đi cặp), DienAp, BaoVe (cầu chì / aptomat),
  // CanKiemTra (bản vẽ ghi lẫn, cần đối chiếu tủ thật)
  DayDien: ['ID', 'SoDay', 'BanVe', 'To', 'TuDiem', 'DenDiem', 'Mau', 'TinHieu', 'TinHieuZh', 'TaiLieuID', 'Trang', 'GhiChu',
    'CapNhat', 'OpId', 'Xoa', 'DichTay', 'Dong', 'Mach', 'Cap', 'CapVoi', 'DienAp', 'BaoVe', 'CanKiemTra'],
  // Mạch điện (v1.6): mỗi dòng một mạch đi trọn từ bộ nguồn → cầu chì → hàng kẹp (+) → thiết bị, rồi dây về qua hàng kẹp (−) về cực chung.
  // Tra một hàng kẹp / cầu chì / mã cáp là ra cả mạch. Khoá: BanVe + Ten.
  MachDien: ['ID', 'BanVe', 'Ten', 'CapCho', 'CapChoDich', 'DienAp', 'Mau', 'Nguon', 'CapDi', 'CauChi', 'DayTrongTu', 'KepDuong', 'Den',
    'KepAm', 'DiemVe', 'DayVe', 'CauChiVe', 'To', 'Dong', 'CanKiemTra', 'TaiLieuID', 'Trang', 'CapNhat', 'OpId', 'Xoa', 'DichTay'],
  // Số dòng → tờ (v1.6): số trong hình lục giác trên bản vẽ là SỐ DÒNG ở tờ khác nơi dây đi tiếp. Mỗi tờ một dải dòng. Khoá: BanVe + To.
  DongTo: ['ID', 'BanVe', 'To', 'TuDong', 'DenDong', 'NoiDung', 'NoiDungDich', 'TaiLieuID', 'Trang', 'CapNhat', 'OpId', 'Xoa', 'DichTay'],
  // Bộ thông số cho màn Tính toán (DPI, tần số phun, delay)
  CauHinhMay: ['ID', 'Ten', 'EncoderPPR', 'DuongKinh', 'SoCanh', 'Divider', 'DaiSP', 'TocDo', 'KhoangJA', 'KhoangPB', 'BuPB',
    'GioiHan', 'CapNhat', 'OpId', 'Xoa'],
  NhatKy: ['ID', 'ThoiGian', 'HanhDong', 'Bang', 'Khoa', 'Truoc', 'Sau'],
  // Chuyền sản xuất. Ma để dạng chữ để giữ số 0 đầu ("01", "06"). SoMau: 1 màu (chỉ PB1 = JA1–4) hoặc 2 màu (PB1 = JA1–4, PB2 = JA5–8).
  // SeriDau/ThayDau/ThayLoc là của đầu in lắp trên chuyền, không theo sản phẩm
  // v1.6: phần cứng encoder của máy in trên chuyền — Encoder resolution (xung/vòng), đường kính trục encoder (mm), Edges (1/2/4), ghi chú loại encoder.
  // Màn Tính toán lấy 3 số này làm ô B1 / D1 / F1; lưu bảng tính với số khác thì chuyền được cập nhật theo.
  Chuyen: ['ID', 'Ma', 'SoMau', 'GhiChu', 'ThuTu', 'HoatDong', 'CapNhat', 'OpId', 'SeriDau', 'ThayDau', 'ThayLoc', 'MauPB1', 'MauPB2',
    'EncoderPPR', 'DuongKinhTruc', 'SoCanh', 'EncoderGhiChu'],
  // Sản phẩm: chiều dài miếng (mm) chính là Length ở màn Form Specification (máy hiện inch)
  SanPham: ['ID', 'Ma', 'Ten', 'TenDich', 'DaiSP', 'GhiChu', 'HoatDong', 'CapNhat', 'OpId', 'DichTay'],
  // Chuyền nào có những sản phẩm nào (cùng sản phẩm ở hai chuyền thì thông số khác nhau)
  ChuyenSP: ['ID', 'Chuyen', 'SanPham', 'HoatDong', 'CapNhat', 'OpId'],
  // Lịch sử chạy: mỗi lần chuyển sản phẩm một dòng; dòng mới nhất theo TuNgay là sản phẩm đang chạy
  ChaySP: ['ID', 'Chuyen', 'SanPham', 'TuNgay', 'LucTao', 'OpId', 'Xoa'],
  // Thông số theo chuyền + sản phẩm, chia đúng các màn hình bộ điều khiển Merlin D CE.
  // KHÔNG sửa dòng cũ: mỗi lần đổi là một dòng mới (ngày áp dụng + lý do) để tra lại "trước khi in mờ đang đặt bao nhiêu".
  // Số để dạng chữ: ô trống là "chưa ghi", khác số 0. Align/Volt: 4 hoặc 8 số (JA1–4, JA5–8) cách nhau bởi "/".
  // NhietBinh/Lois/Muc hậu tố 1 = PB1, 2 = PB2 (máy 1 màu bỏ trống …2).
  ThongSo: ['ID', 'Chuyen', 'SanPham', 'SoMau', 'ApDung', 'GhiChu', 'GhiChuDich',
    'EncDir', 'EncDecode', 'EncDPI', 'Divider', 'TriggerMode', 'FireMode', 'FormDelay', 'Align', 'Registration', 'Volt',
    'Meniscus', 'LungVac', 'PurgeShort', 'PurgeLong', 'NhietTam', 'NhietBinh1', 'Lois1', 'Muc1', 'NhietBinh2', 'Lois2', 'Muc2', 'TocDo',
    'LucTao', 'OpId', 'Xoa', 'DichTay'],
  // Bảng chương trình PLC của từng chuyền (file Excel IO / báo lỗi / chú thích M-D-B-W…): tệp nằm ở TaiLieu (nhóm "Chương trình PLC"),
  // trang này chỉ nối chuyền ↔ MaTL. Tải bản mới cho cùng chuyền = phiên bản mới của cùng MaTL. App tự đọc tệp để tra cứu, máy chủ không bóc tách.
  BangMay: ['ID', 'Chuyen', 'MaTL', 'CapNhat', 'OpId', 'Xoa'],
  // Chuyền sản xuất của phần PLC — danh sách riêng, KHÔNG dùng chung với 9 chuyền của máy in (trang Chuyen):
  // nhà máy có nhiều chuyền hơn số máy in, và chuyền có PLC chưa chắc có máy in. BangMay.Chuyen trỏ vào trang này.
  ChuyenPLC: ['ID', 'Ma', 'GhiChu', 'ThuTu', 'HoatDong', 'CapNhat', 'OpId'],
  // Ghi chú của người dùng cho một địa chỉ PLC của một chuyền (thêm địa chỉ mới, hoặc ghi lại đã sửa gì).
  // KHÔNG sửa dòng cũ: mỗi lần lưu một dòng mới → dòng mới nhất là ghi chú hiện tại, các dòng trước là lịch sử.
  GhiChuPLC: ['ID', 'Chuyen', 'DiaChi', 'NoiDung', 'NoiDungDich', 'LucTao', 'OpId', 'Xoa', 'DichTay'],
  // Bảng tính Encoder / Delay / Alignment của nhà cung cấp, lưu theo từng đầu in (chuyền máy in), có lịch sử:
  // mỗi lần lưu một dòng mới. Các cột số là đúng các ô xanh của bảng tính. ThucTe = JA1–8 đang đặt trên máy,
  // TinhRa = JA1–8 bảng tính ra lúc lưu (giữ lại để sau này đối chiếu dù công thức có đổi).
  TinhDauIn: ['ID', 'Chuyen', 'SanPham', 'EncoderPPR', 'DuongKinh', 'SoCanh', 'Divider', 'KheHoPB1', 'LechPB2', 'DaiSP', 'TocDo',
    'DpiMoi', 'DpiLapTrinh', 'ThucTe', 'TinhRa', 'GhiChu', 'GhiChuDich', 'LucTao', 'OpId', 'Xoa', 'DichTay'],
  // v1.10: tỉ số truyền servo đã xác nhận theo chuyền PLC và mã trục (mỗi lần xác nhận là một dòng mới, giữ lịch sử)
  TiSoServo: ['ID', 'Chuyen', 'Truc', 'TenTruc', 'CheDo', 'Ampli', 'BanhRang', 'SoSP', 'DuongKinh', 'DiChuyen', 'QuyCach', 'KetQua', 'GhiChu', 'GhiChuDich', 'LucTao', 'OpId', 'Xoa', 'DichTay'],
  // v1.12: danh mục sản phẩm của các chuyền PLC (riêng với sản phẩm máy in). Chuyen = mã chuyền cách nhau dấu phẩy ("VKY03,VKY04"),
  // app khớp với ChuyenPLC.Ma. ThuocTinh = JSON các mục của tờ quy cách (胶, 导流, 压花, 周封, 成型, 棉芯, O切, 其他). QuyCach = tên cột
  // quy cách trong sheet J4伺服配置 (để trống thì app tự khớp theo tên). Dữ liệu sản phẩm chỉ nằm trong Google Sheet này, không ở repo.
  SanPhamPLC: ['ID', 'Chuyen', 'Nhom', 'Ten', 'ThuocTinh', 'QuyCach', 'GhiChu', 'ThuTu', 'HoatDong', 'CapNhat', 'OpId'],
  // Sản phẩm đang chạy của chuyền PLC: mỗi lần đổi một dòng mới, dòng mới nhất là sản phẩm đang chạy
  ChaySPPLC: ['ID', 'Chuyen', 'SanPham', 'Ten', 'GhiChu', 'LucTao', 'OpId', 'Xoa'],
  // v1.20: kế hoạch sản xuất theo ca (dùng chung mọi máy) + mã sản phẩm trong kế hoạch đã chọn tay
  KeHoachCa: ['ID', 'Ngay', 'Dem', 'Nhan', 'Theo', 'GhiChu', 'Tep', 'XacNhan', 'DangChay', 'CapNhat', 'OpId'],
  KhMa: ['ID', 'SanPham', 'CapNhat'],
  // v1.20: sản phẩm PLC (ID) → sản phẩm máy in (ID) khi tên hai bên khác nhau; đổi sản phẩm PLC thì máy in đổi theo
  MayInMa: ['ID', 'SanPham', 'CapNhat'],
  // v1.23: hướng dẫn máy in theo module. NoiDung = JSON một module ({id, ten, tom, nguon, muc: [...]}), nhập từ file .json qua app.
  // Tài liệu nhà cung cấp là tài liệu nội bộ/mật: nội dung chỉ nằm trong Google Sheet này, không ở repo.
  HuongDan: ['ID', 'Ten', 'ThuTu', 'NoiDung', 'CapNhat', 'Xoa'],
  // v1.27: ảnh của hướng dẫn máy in (ảnh trong tài liệu nhà cung cấp, chỉ nằm trong Google Sheet riêng này).
  // Một ảnh dài hơn một ô (tối đa 50.000 ký tự) nên chia thành nhiều dòng: cùng ID, Phan = 0, 1, 2…
  HuongDanAnh: ['ID', 'Phan', 'DuLieu', 'CapNhat'],
  // v1.36: trục của công cụ Tính tốc độ (màn Chương trình), theo chuyền PLC. Người dùng tự đặt tên trục, chọn kiểu công thức
  // (A servo kéo liệu, B servo dao/cam, C cuộn xả, D lô kéo lần một) và nhập số; repo không chứa tên trục, số hay thanh ghi của máy thật.
  // ThongSo = JSON các ô nhập của kiểu đó (chữ số); Nhan = tên thanh ghi lệnh người dùng tự ghi. Sửa thì ghi đè dòng, nhật ký giữ số cũ.
  TocDoTruc: ['ID', 'Chuyen', 'Ten', 'Loai', 'ThongSo', 'Nhan', 'ThuTu', 'CapNhat', 'OpId', 'Xoa'],
  // v1.48: thiết bị có chương trình trên từng máy (máy theo app Bảo dưỡng). Loai: PLC · HMI · TV (màn TV) · CD (điều khiển chuyển động) · KHAC.
  // CoMkDoc / CoMkGhi = 1 khi đã lưu mật khẩu (giá trị nằm ở MatKhauCT). KiemDoc / KiemGhi: '' · dung · sai · khong (không đặt mật khẩu).
  ThietBiCT: ['ID', 'MaMay', 'TenMay', 'Chuyen', 'Loai', 'Ten', 'Hang', 'Model', 'PhanMem', 'DiaChiIP', 'TaiKhoan', 'CoMkDoc', 'CoMkGhi',
    'KiemDoc', 'KiemGhi', 'NgayKiem', 'NguoiKiem', 'CachXuLy', 'BanCT', 'GhiChu', 'ThuTu', 'CapNhat', 'OpId', 'Xoa'],
  // Mật khẩu đọc / ghi chương trình của thiết bị (ID = ID thiết bị). Trang ẩn; app chỉ đọc khi bấm Hiện. Không có trong repo.
  MatKhauCT: ['ID', 'MkDoc', 'MkGhi', 'CapNhat'],
  // Lịch sử sửa chương trình: mỗi lần sửa một dòng. MaMay / TenMay / Chuyen / TenTB chép từ thiết bị lúc lưu (để PDF in đúng dù sau này đổi tên)
  SuaCT: ['ID', 'ThietBi', 'MaMay', 'TenMay', 'Chuyen', 'TenTB', 'Ngay', 'Nguoi', 'LyDo', 'LyDoDich', 'NoiDung', 'NoiDungDich', 'BanTruoc', 'BanSau',
    'SaoLuu', 'GhiChu', 'LucTao', 'CapNhat', 'OpId', 'Xoa', 'DichTay'],
  // v1.52: thông số trên màn HMI theo chuyền PLC + sản phẩm (servo, xả cuộn, điểm 0 lực căng, tốc độ chuẩn…).
  // KHÔNG sửa dòng cũ: mỗi lần lưu một dòng mới; dòng mới nhất của cặp chuyền + sản phẩm là thông số hiện tại.
  // SanPham = ID ở SanPhamPLC (để trống khi sản phẩm chưa có trong danh mục, khi đó khớp theo TenSP). DuLieu = JSON các màn.
  ThongSoHMI: ['ID', 'Chuyen', 'SanPham', 'TenSP', 'DuLieu', 'GhiChu', 'GhiChuDich', 'LucTao', 'OpId', 'Xoa', 'DichTay']
};
// Cột lưu dạng số (còn lại để dạng chữ "@" — tránh Sheets tự đổi "1-2" thành ngày, "007" thành 7)
var COT_SO = {
  NguoiDung: ['HoatDong'], GhiChu: ['Xoa'], NhomTL: ['ThuTu', 'HoatDong'], TaiLieu: ['KichThuoc', 'PhienBan', 'HienHanh', 'Xoa'],
  DayDien: ['Trang', 'Xoa'], CauHinhMay: ['EncoderPPR', 'DuongKinh', 'SoCanh', 'Divider', 'DaiSP', 'TocDo', 'KhoangJA', 'KhoangPB', 'BuPB', 'GioiHan', 'Xoa'],
  NhatKy: [], Chuyen: ['SoMau', 'ThuTu', 'HoatDong'], SanPham: ['HoatDong'], ChuyenSP: ['HoatDong'], ChaySP: ['Xoa'], ThongSo: ['SoMau', 'Xoa'], BangMay: ['Xoa'], ChuyenPLC: ['ThuTu', 'HoatDong'], GhiChuPLC: ['Xoa'], TinhDauIn: ['Xoa'], SanPhamPLC: ['ThuTu', 'HoatDong'], ChaySPPLC: ['Xoa'], KeHoachCa: ['Dem', 'DangChay'], KhMa: [], MayInMa: [], HuongDan: ['ThuTu', 'Xoa'], HuongDanAnh: ['Phan'],
  MachDien: ['Trang', 'Xoa'], DongTo: ['TuDong', 'DenDong', 'Trang', 'Xoa'], TiSoServo: ['Xoa'], TocDoTruc: ['ThuTu', 'Xoa'],
  ThietBiCT: ['CoMkDoc', 'CoMkGhi', 'ThuTu', 'Xoa'], MatKhauCT: [], SuaCT: ['Xoa'], ThongSoHMI: ['Xoa']
};
var COT_DD = { CauHinhMay: { DuongKinh: '0.###', KhoangJA: '0.####', KhoangPB: '0.####', BuPB: '0.###', GioiHan: '0.##', DaiSP: '0.##' } };
var HANH_DONG_GHI = ['spChung', 'changePin', 'noteSave', 'noteDelete', 'groupSave', 'docUpload', 'docLink', 'docSave', 'docCurrent', 'docDelete',
  'wireSave', 'wireImport', 'wireDelete', 'cfgSave', 'cfgDelete', 'lineSave', 'productSave', 'lineProduct', 'runSet', 'paramSave', 'paramDelete', 'plcUpload', 'plcDelete', 'plcLineSave', 'plcNoteSave', 'plcNoteDelete', 'calcSave', 'calcDelete', 'circuitSave', 'circuitDelete',
  'servoSave', 'servoDelete', 'plcSpImport', 'plcSpSave', 'plcRun', 'cmmsLink', 'khImport', 'khConfirm', 'khMap', 'mayInMap', 'hdImport', 'hdDelete', 'hdAnhLuu', 'speedSave', 'speedDelete',
  'tbSave', 'tbCheck', 'tbDelete', 'tbFrame', 'tbImport', 'tbEditSave', 'tbEditDelete', 'tbPw', 'hmiSave', 'hmiDelete'];
var KIEU_TL = ['FILE', 'LINK'];
var NHOM_MAU = [['Sổ tay thiết bị', '设备手册'], ['Bản vẽ điện', '电气图纸'], ['Quy trình', '操作规程'], ['Khác', '其他']];
// Thông số máy in hiện tại (đầu in Galaxy 80 HM, bộ điều khiển Merlin D CE). Khoảng cách JA/PB lấy theo bảng tính của nhà cung cấp.
var CAU_HINH_MAU = { ten: 'Máy in phun băng vệ sinh · 卫生巾喷码机', encoderPPR: 2500, duongKinh: 120, soCanh: 4, divider: 6, daiSP: 190,
  tocDo: 900, khoangJA: 27.4333, khoangPB: 33.528, buPB: 1.8, gioiHan: 8 };
// Các chuyền đang có lúc cài đặt: [mã chuyền, số màu]. Thêm/sửa chuyền sau này làm trong app.
var CHUYEN_MAU = [['01', 1], ['09', 1], ['21', 1], ['16', 1], ['23', 2], ['06', 2], ['08', 2], ['27', 2], ['18', 2]];
// Thông số dạng số: [khoá, nhỏ nhất, lớn nhất, tên báo lỗi]. Chặn ở máy chủ để gõ nhầm (50 thay 5.0) không thành "thông số hiện tại"
var TS_SO = [['encDPI', 1, 10000, 'Encoder DPI'], ['divider', 1, 1000, 'Divider'], ['formDelay', 0, 1000, 'Form Delay (in)'],
  ['registration', -1000000, 1000000, 'Image Registration'], ['meniscus', -100, 100, 'Meniscus Set point'], ['lungVac', -100, 100, 'Lung Vacuum'],
  ['purgeShort', 0, 10, 'Short Purge (s)'], ['purgeLong', 0, 10, 'Long Purge (s)'], ['nhietTam', 0, 250, 'Plate Set point (°C)'], ['tocDo', 0, 100000, 'Tốc độ · 速度']];
var TS_SO_PB = [['nhietBinh', 0, 250, 'Reservoir Set point (°C)'], ['lois', 0, 100000, 'LOIS Set point']];
// Giá trị chọn sẵn đúng như trên màn hình máy
var TS_CHON = { encDir: ['Forward', 'Reverse'], encDecode: ['Single Edge', 'Two Edges', 'All Four Edges'], triggerMode: ['Auto', 'Once per Image'], fireMode: ['External', 'Internal'] };

function doGet() {
  return traVe({ ok: true, data: { app: 'ghi-chu-tai-lieu', phienBan: PHIEN_BAN } });
}
function doPost(e) {
  var req;
  try { req = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (x) { return traVe({ ok: false, code: 'YEU_CAU', message: 'Yêu cầu không hợp lệ · 请求无效' }); }
  return traVe(xuLy(req));
}
function traVe(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

var DU_COT = {};      // trang đã kiểm đủ cột trong lần chạy này
var SS_CHUNG = {};    // file Google Sheet của app Bảo dưỡng đã mở trong lần chạy này (bảng dùng chung)
var DICH_LOI = false; // Google Dịch đã lỗi trong lần chạy này → không gọi tiếp cho đỡ chậm

function xuLy(req) {
  DU_COT = {}; SS_CHUNG = {}; DICH_LOI = false;
  var kq, lock = null;
  try {
    req = req || {};
    var a = String(req.action || '');
    // Ghi phải tuần tự: hai lần gửi cùng lúc (hàng chờ + bấm tay) không được cấp trùng mã hay ghi đè nhau
    if (HANH_DONG_GHI.indexOf(a) >= 0) {
      lock = LockService.getScriptLock();
      if (!lock.tryLock(25000)) throw loi('BAN', 'Máy chủ đang bận · 服务器繁忙');
    }
    kq = { ok: true, data: dieuHuong(a, req.payload || {}, req) };
  } catch (e) {
    kq = { ok: false, code: (e && e.code) || 'LOI', message: String((e && e.message) || e) };
  } finally {
    if (lock) { try { lock.releaseLock(); } catch (x) { /* bỏ qua */ } }
  }
  return kq;
}

function dieuHuong(a, p, req) {
  if (a === 'ping') return { phienBan: PHIEN_BAN };
  if (a === 'login') return dangNhap(p, req.device);
  var u = xacThuc(req.token), op = s(req.opId);
  switch (a) {
    case 'data': var dl = layDuLieu(u); dl.toi = { ten: u.ten }; return dl;
    case 'changePin': return doiPin(u, p);
    case 'noteSave': return luuGhiChu(p, op);
    case 'noteDelete': return xoaGhiChu(p);
    case 'photo': return docAnh(p);
    case 'groupSave': return luuNhom(p, op);
    case 'docUpload': return taiLenTL(p, op);
    case 'docLink': return themLienKet(p, op);
    case 'docSave': return suaTL(p);
    case 'docCurrent': return datHienHanh(p);
    case 'docDelete': return xoaTL(p);
    case 'docGet': return layTep(p);
    case 'wireSave': return luuDay(p, op);
    case 'wireImport': return nhapDay(p, op);
    case 'wireDelete': return xoaDay(p);
    case 'circuitSave': return luuMach(p, op);
    case 'circuitDelete': return xoaMach(p);
    case 'cfgSave': return luuCauHinh(p, op);
    case 'cfgDelete': return xoaCauHinh(p);
    case 'audit': return docNhatKy(p);
    case 'lineSave': return luuChuyen(p, op);
    case 'productSave': return luuSanPham(p, op);
    case 'lineProduct': return ganSanPham(p, op);
    case 'runSet': return chuyenSanPham(p, op);
    case 'paramSave': return luuThongSo(p, op);
    case 'paramDelete': return xoaThongSo(p);
    case 'plcUpload': return taiBangMay(p, op);
    case 'plcDelete': return xoaBangMay(p);
    case 'plcLineSave': return luuChuyenPLC(p, op);
    case 'plcNoteSave': return luuGhiChuPLC(p, op);
    case 'plcNoteDelete': return xoaGhiChuPLC(p);
    case 'calcSave': return luuTinhDauIn(p, op);
    case 'calcDelete': return xoaTinhDauIn(p);
    case 'servoSave': return luuTiSoServo(p, op);
    case 'servoDelete': return xoaTiSoServo(p);
    case 'speedSave': return luuTocDoTruc(p, op);
    case 'speedDelete': return xoaTocDoTruc(p);
    case 'plcSpImport': return nhapSanPhamPLC(p);
    case 'plcSpSave': return luuSanPhamPLC(p, op);
    case 'plcRun': return chaySanPhamPLC(p, op, u);
    case 'khImport': return nhapKeHoach(p, op);
    case 'khConfirm': return xacNhanCa(p, u);
    case 'khMap': return luuKhMa(p);
    case 'mayInMap': return luuMayInMa(p);
    case 'hdImport': return nhapHuongDan(p);
    case 'hdDelete': return xoaHuongDan(p);
    case 'hdAnhLuu': return luuAnhHD(p);
    case 'hdAnh': return docAnhHD(p);
    case 'cmmsLink': return noiCmms(p, u);
    case 'spChung': return dongBoDanhMuc(u);
    case 'translate': return dichMotDong(p);
    case 'tbSave': return luuThietBi(p, op, u);
    case 'tbCheck': return kiemThietBi(p, u);
    case 'tbDelete': return xoaThietBi(p);
    case 'tbFrame': return taoKhungThietBi(p, op);
    case 'tbImport': return nhapThietBi(p, u);
    case 'tbPw': return xemMatKhau(p);
    case 'tbEditSave': return luuSuaCT(p, op, u);
    case 'tbEditDelete': return xoaSuaCT(p);
    case 'tbMachines': return dsMayCmms(p);
    case 'pdf': return taoPdf(p);
    case 'hmiSave': return luuThongSoHMI(p, op);
    case 'hmiDelete': return xoaThongSoHMI(p);
  }
  throw loi('KHONG_HIEU', 'Máy chủ chưa hiểu yêu cầu này · 服务器无法识别: ' + a);
}

// ===================== Tiện ích =====================
function loi(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
function s(v) { return v === null || v === undefined ? '' : String(v).trim(); }
function pad2(n) { n = String(n); return n.length < 2 ? '0' + n : n; }
function hd(v) { return !(v === 0 || v === '0' || v === false || v === '' || String(v).toUpperCase() === 'FALSE'); }
function catChu(v, n) { return s(v).replace(/\s+/g, ' ').slice(0, n); }
function catNhieuDong(v, n) { return s(v).replace(/\r/g, '').slice(0, n); }
// Chặn chữ bắt đầu bằng = + - @ bị Google Sheets hiểu là công thức (ví dụ số dây "-24V" hay ghi chú "=> thay lọc")
function anToan(v) { v = v === null || v === undefined ? '' : String(v); return /^[=+\-@]/.test(v) ? "'" + v : v; }
// Đọc lại: bỏ dấu nháy đã chèn để người dùng thấy đúng chữ mình gõ
function boNhay(v) { v = s(v); return /^'[=+\-@]/.test(v) ? v.slice(1) : v; }
function bayGio() { return new Date(Date.now() + (typeof __clock !== 'undefined' ? __clock.off : 0)); }
function thoiGianStr() { return Utilities.formatDate(bayGio(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function tgStr(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm:ss') : s(v); }
function hex(b) { return b.map(function (x) { var h = ((x + 256) % 256).toString(16); return h.length < 2 ? '0' + h : h; }).join(''); }
function docJson(v, macDinh) {
  var t = s(v); if (!t) return macDinh;
  try { var o = JSON.parse(t); return o === null || o === undefined ? macDinh : o; } catch (e) { return macDinh; }
}
function soHuu(v, mac) { var n = Number(v); return isFinite(n) ? n : mac; }
// Mã bản ghi: lấy theo opId khi có, để máy tạo bản ghi lúc mất mạng biết trước mã và gửi lại không sinh bản trùng
function maTuOp(tien, op) { return tien + s(op).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(-18); }
function idMoi(tien, daCo) {
  var dau = tien + Utilities.formatDate(bayGio(), TZ, 'yyMMddHHmmss'), i = 1, id;
  do { id = dau + ('00' + i).slice(-3); i++; } while (daCo[id]);
  daCo[id] = 1;
  return id;
}
function dsIdCo(ds) { var o = {}; ds.forEach(function (x) { o[x.id] = 1; }); return o; }
function dsThe(v) {
  var a = Array.isArray(v) ? v : s(v).split(/[,;#\n]/), out = [], co = {};
  a.forEach(function (t) {
    t = catChu(t, 40).replace(/^#/, '');
    var k = t.toLowerCase();
    if (t && !co[k] && out.length < THE_TOI_DA) { co[k] = 1; out.push(t); }
  });
  return out;
}

// ===================== Trang tính =====================
function trang(ten) {
  var ss = ssBang(ten), sh = ss.getSheetByName(ten), cot = BANG[ten];
  if (!sh) {
    sh = ss.insertSheet(ten);
    if (sh.getMaxColumns() < cot.length) sh.insertColumnsAfter(sh.getMaxColumns(), cot.length - sh.getMaxColumns());
    sh.getRange(1, 1, 1, cot.length).setValues([cot]).setFontWeight('bold').setBackground('#1E3A5F').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    cot.forEach(function (c, i) { sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat(dinhDangCot(ten, c)); });
    DU_COT[ten] = 1;
  } else if (!DU_COT[ten]) {
    // Nâng cấp: bản mới có thêm cột ở cuối → thêm cột vào sheet và ghi lại dòng tiêu đề, dữ liệu cũ giữ nguyên
    if (sh.getMaxColumns() < cot.length) sh.insertColumnsAfter(sh.getMaxColumns(), cot.length - sh.getMaxColumns());
    var td = sh.getRange(1, 1, 1, cot.length).getValues()[0];
    if (td.join('|') !== cot.join('|')) {
      sh.getRange(1, 1, 1, cot.length).setValues([cot]).setFontWeight('bold').setBackground('#1E3A5F').setFontColor('#FFFFFF');
    }
    DU_COT[ten] = 1;
  }
  return sh;
}
function dinhDangCot(ten, c) { return (COT_DD[ten] || {})[c] || ((COT_SO[ten] || []).indexOf(c) >= 0 ? '0' : '@'); }
function dinhDang(ten) { return BANG[ten].map(function (c) { return dinhDangCot(ten, c); }); }
function docTho(ten) {
  var sh = trang(ten), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, BANG[ten].length).getValues();
}
function themNhieu(ten, rows) {
  if (!rows.length) return;
  var sh = trang(ten), r = sh.getLastRow() + 1, can = r + rows.length - 1;
  if (can > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), can - sh.getMaxRows() + 200);
  var dd = dinhDang(ten);
  sh.getRange(r, 1, rows.length, BANG[ten].length).setNumberFormats(rows.map(function () { return dd; })).setValues(rows);
}
function suaDong(ten, r, arr) {
  trang(ten).getRange(r, 1, 1, arr.length).setNumberFormats([dinhDang(ten)]).setValues([arr]);
}
// Bảng ↔ đối tượng theo tên cột: khoá là tên cột viết thường chữ đầu (TieuDeDich → tieuDeDich)
function khoa(c) { return c === 'ID' ? 'id' : c === 'OpId' ? 'opId' : c === 'TaiLieuID' ? 'taiLieuId' : c === 'EncoderPPR' ? 'encoderPPR' : c === 'DPI' ? 'dpi' : c.charAt(0).toLowerCase() + c.slice(1); }
function tuDong(ten, r, i) {
  var o = { _r: i + 2 };
  BANG[ten].forEach(function (c, j) {
    var v = r[j];
    o[khoa(c)] = (COT_SO[ten] || []).indexOf(c) >= 0 ? (v === '' || v === null ? 0 : Number(v) || 0) : boNhay(tgStr(v));
  });
  return o;
}
function thanhDong(ten, o) {
  return BANG[ten].map(function (c) {
    var v = o[khoa(c)];
    if ((COT_SO[ten] || []).indexOf(c) >= 0) return v === '' || v === null || v === undefined ? '' : Number(v) || 0;
    return anToan(v === null || v === undefined ? '' : v);
  });
}
function docBang(ten) { return docTho(ten).map(function (r, i) { return tuDong(ten, r, i); }).filter(function (x) { return x.id; }); }
function congKhai(o) { var c = {}; Object.keys(o).forEach(function (k) { if (k.charAt(0) !== '_') c[k] = o[k]; }); return c; }

// Nhật ký sửa đổi: ai (chỉ một người dùng), lúc nào, trước, sau — để tra lại khi sửa nhầm
function ghiNhatKy(hanhDong, bang, khoaBG, truoc, sau) {
  var cat = function (o) { if (!o) return ''; var t = JSON.stringify(congKhai(o)); return t.length > 4000 ? t.slice(0, 4000) + '…' : t; };
  themNhieu('NhatKy', [thanhDong('NhatKy', { id: 'NK' + Utilities.formatDate(bayGio(), TZ, 'yyMMddHHmmss') + Math.floor(100 + Math.random() * 900),
    thoiGian: thoiGianStr(), hanhDong: hanhDong, bang: bang, khoa: khoaBG, truoc: cat(truoc), sau: cat(sau) })]);
}
function docNhatKy(p) {
  var bang = s(p.bang), k = s(p.khoa);
  var ds = docBang('NhatKy').filter(function (x) { return (!bang || x.bang === bang) && (!k || x.khoa === k); });
  return { nhatKy: ds.slice(-200).reverse().map(congKhai) };
}

// ===================== Đăng nhập =====================
function thuocTinh(k) {
  var p = PropertiesService.getScriptProperties(), v = p.getProperty(k);
  if (!v) { v = Utilities.getUuid() + Utilities.getUuid(); p.setProperty(k, v); }
  return v;
}
function bamPin(pin) {
  return hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, thuocTinh('SALT') + '|' + pin, Utilities.Charset.UTF_8));
}
function kyTen(base, pinHash) {
  var sig = Utilities.computeHmacSha256Signature(base + '.' + pinHash, thuocTinh('TOKEN_KEY'));
  return Utilities.base64EncodeWebSafe(sig).replace(/=+$/, '').slice(0, 32);
}
function nguoiDung() { return docBang('NguoiDung').filter(function (x) { return x.hoatDong; })[0] || null; }
function taoToken(u) {
  var base = u.id + '.' + (bayGio().getTime() + HAN_PHIEN_NGAY * 86400000);
  return base + '.' + kyTen(base, u.pinHash);
}
// Token ký theo PinHash: đổi PIN là mọi phiên cũ (máy bị mất…) tự hết hiệu lực
function xacThuc(token) {
  var p = s(token).split('.');
  if (p.length !== 3 || !(Number(p[1]) > bayGio().getTime())) throw loi('HET_PHIEN', 'Hết phiên đăng nhập · 登录已过期');
  var u = nguoiDung();
  if (!u || u.id !== p[0] || kyTen(p[0] + '.' + p[1], u.pinHash) !== p[2]) throw loi('HET_PHIEN', 'Hết phiên đăng nhập · 登录已过期');
  return u;
}
function dangNhap(p, device) {
  var pin = s(p.pin), cache = CacheService.getScriptCache();
  var kMay = 'sai_' + s(device).slice(0, 60), nMay = Number(cache.get(kMay)) || 0, nAll = Number(cache.get('sai_all')) || 0;
  if (nMay >= 5) throw loi('KHOA', 'Sai PIN nhiều lần, thử lại sau 5 phút · PIN错误次数过多，请5分钟后再试');
  if (nAll >= 20) throw loi('KHOA_HT', 'Hệ thống tạm khoá 10 phút · 系统暂时锁定10分钟');
  var u = nguoiDung();
  if (!u) { caiDatBanDau(); u = nguoiDung(); }
  if (!/^\d{6}$/.test(pin) || bamPin(pin) !== u.pinHash) {
    cache.put(kMay, String(nMay + 1), 300);
    cache.put('sai_all', String(nAll + 1), 600);
    throw loi('PIN_SAI', 'PIN không đúng · PIN错误');
  }
  cache.remove(kMay);
  return { token: taoToken(u), me: { ten: u.ten }, macDinh: pin === '111111' };
}
function doiPin(u, p) {
  if (bamPin(s(p.cu)) !== u.pinHash) throw loi('PIN_SAI', 'PIN cũ không đúng · 旧PIN错误');
  var moi = s(p.moi);
  if (!/^\d{6}$/.test(moi)) throw loi('PIN_6', 'PIN phải gồm 6 chữ số · PIN须为6位数字');
  if (moi === '111111') throw loi('PIN_YEU', 'Không dùng lại PIN mặc định · 不能使用默认PIN');
  // Chặn PIN dễ đoán (cả 6 số giống nhau, dãy tăng/giảm như 123456, 654321): người nhặt được điện thoại thử mấy PIN này đầu tiên
  if (/^(\d)\1{5}$/.test(moi) || '0123456789'.indexOf(moi) >= 0 || '9876543210'.indexOf(moi) >= 0) throw loi('PIN_YEU', 'PIN quá dễ đoán · PIN太简单');
  u.pinHash = bamPin(moi);
  suaDong('NguoiDung', u._r, thanhDong('NguoiDung', u));
  ghiNhatKy('doiPin', 'NguoiDung', u.id, null, null);
  return { token: taoToken(u) };
}

// ===================== Song ngữ =====================
var CJK_RE = /[㐀-鿿豈-﫿]/g;
var CHU_RE = /[A-Za-zÀ-ỹ]/g;
var VI_DAU_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/gi;
function demKyTu(t, re) { var m = String(t || '').match(re); return m ? m.length : 0; }
function laTiengTrung(t) { var c = demKyTu(t, CJK_RE); return c > 0 && c * 2 >= demKyTu(t, CHU_RE); }
// Có cần dịch không: có chữ thật (bỏ qua mã như PS1, J53-14, số), và chưa viết sẵn cả hai thứ tiếng
function canDich(t) {
  t = s(t);
  var chu = t.replace(/\S*\d\S*/g, ' ');
  if (!t || !(demKyTu(chu, CJK_RE) >= 1 || demKyTu(chu, CHU_RE) >= 2)) return false;
  return !(demKyTu(t, CJK_RE) >= 2 && demKyTu(t, VI_DAU_RE) >= 2);
}
function giaiMa(t) { return String(t).replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
function dichChu(t) {
  t = s(t);
  if (DICH_LOI || !canDich(t)) return '';
  var zh = laTiengTrung(t);
  try {
    return s(giaiMa(LanguageApp.translate(t, zh ? 'zh-CN' : 'vi', zh ? 'vi' : 'zh-CN', { contentType: 'text' }))).slice(0, 4000);
  } catch (e) {
    DICH_LOI = true;   // hết hạn mức dịch trong ngày: lưu chữ gốc, lần sửa sau sẽ dịch lại
    console.log('dichChu: ' + (e && e.message || e));
    return '';
  }
}
// Trả bản dịch cho một trường.
//   tay = true: người dùng vừa sửa bản dịch bằng tay → dùng đúng chữ đó và đánh dấu để về sau không dịch đè.
//   tay = false, bản dịch gửi rỗng: người dùng xoá bản dịch → bỏ dấu sửa tay, dịch lại từ đầu.
//   Không gửi bản dịch: đã sửa tay thì giữ nguyên; chưa thì dịch lại khi chữ gốc đổi hoặc chưa có bản dịch.
function dichTruong(moi, cu, dichCu, dichGui, daSuaTay) {
  if (dichGui !== undefined && dichGui !== null) {
    if (s(dichGui)) return { dich: s(dichGui).slice(0, 4000), tay: true };
    return { dich: dichChu(moi), tay: false };
  }
  if (daSuaTay) return { dich: dichCu, tay: true };
  if (s(moi) === s(cu) && s(dichCu)) return { dich: dichCu, tay: false };
  return { dich: dichChu(moi), tay: false };
}
function apDich(x, cu, p, truong, truongDich, dichTay) {
  var r = dichTruong(x[truong], cu ? cu[truong] : '', cu ? cu[truongDich] : '', p[truongDich], !!dichTay[truong]);
  x[truongDich] = r.dich;
  if (r.tay) dichTay[truong] = 1; else delete dichTay[truong];
}

// ===================== Dữ liệu tổng =====================
function layDuLieu(u) {
  var cmms = keoCmms(u);
  ['GhiChu', 'NhomTL', 'TaiLieu', 'DayDien', 'CauHinhMay', 'NhatKy', 'Chuyen', 'SanPham', 'ChuyenSP', 'ChaySP', 'ThongSo', 'BangMay', 'ChuyenPLC', 'GhiChuPLC', 'TinhDauIn', 'MachDien', 'DongTo', 'TiSoServo', 'SanPhamPLC', 'ChaySPPLC', 'MayInMa', 'HuongDan', 'TocDoTruc', 'ThietBiCT', 'SuaCT', 'ThongSoHMI'].forEach(trang);
  trangMk();
  var kh = khChung();
  var chuyenPLC = docBang('ChuyenPLC');
  if (!chuyenPLC.length) chuyenPLC = taoChuyenPLC();
  chuyenPLC = doiBangMayCu(chuyenPLC);
  var chuyen = docBang('Chuyen');
  if (!chuyen.length) chuyen = taoChuyenMau();
  var nhom = docBang('NhomTL');
  if (!nhom.length) nhom = taoNhomMau();
  var ch = docBang('CauHinhMay');
  if (!ch.length) ch = [taoCauHinhMau()];
  return {
    phienBan: PHIEN_BAN,
    ghiChu: docBang('GhiChu').filter(function (x) { return !x.xoa; }).map(sachGC),
    nhom: nhom.filter(function (x) { return x.hoatDong; }).map(sachNhom).sort(function (a, b) { return a.thuTu - b.thuTu; }),
    taiLieu: docBang('TaiLieu').filter(function (x) { return !x.xoa; }).map(sachTL),
    dayDien: docBang('DayDien').filter(function (x) { return !x.xoa; }).map(sachDay),
    cauHinh: ch.filter(function (x) { return !x.xoa; }).map(congKhai),
    chuyen: chuyen.filter(function (x) { return x.hoatDong; }).map(sachChuyen).sort(function (a, b) { return a.thuTu - b.thuTu; }),
    sanPham: docBang('SanPham').filter(function (x) { return x.hoatDong; }).map(sachSP),
    chuyenSP: docBang('ChuyenSP').filter(function (x) { return x.hoatDong; }).map(function (x) { return { id: x.id, chuyen: x.chuyen, sanPham: x.sanPham }; }),
    chaySP: docBang('ChaySP').filter(function (x) { return !x.xoa; }).map(congKhai),
    thongSo: docBang('ThongSo').filter(function (x) { return !x.xoa; }).map(sachTS),
    bangMay: docBang('BangMay').filter(function (x) { return !x.xoa; }).map(congKhai),
    tinhDauIn: docBang('TinhDauIn').filter(function (x) { return !x.xoa; }).map(sachGCP),
    tiSoServo: docBang('TiSoServo').filter(function (x) { return !x.xoa; }).map(sachTSV),
    tocDoTruc: docBang('TocDoTruc').filter(function (x) { return !x.xoa; }).map(sachTDT),
    // v1.52: thông số HMI theo chuyền + sản phẩm (mọi lần lưu, app lấy lần mới nhất làm hiện tại)
    thongSoHMI: docBang('ThongSoHMI').filter(function (x) { return !x.xoa; }).map(sachHMI),
    // v1.48: thiết bị có chương trình (KHÔNG kèm mật khẩu) + lịch sử sửa chương trình
    thietBi: docBang('ThietBiCT').filter(function (x) { return !x.xoa; }).map(sachTB),
    // v1.50: app một người dùng, mật khẩu luôn hiện → tải về cùng dữ liệu (nhật ký sửa vẫn không ghi giá trị)
    matKhau: mapMatKhau(),
    suaCT: docBang('SuaCT').filter(function (x) { return !x.xoa; }).map(sachSuaCT),
    sanPhamPLC: docBang('SanPhamPLC').filter(function (x) { return x.hoatDong; }).map(sachSPP),
    chaySPPLC: docBang('ChaySPPLC').filter(function (x) { return !x.xoa; }).map(congKhai),
    keHoach: kh.keHoach,
    khMa: kh.khMa,
    khChung: kh.chung,
    khLoi: kh.loi || '',
    mayInMa: mapMayInMa(),
    huongDan: dsHuongDan(),
    ghiChuPLC: docBang('GhiChuPLC').filter(function (x) { return !x.xoa; }).map(sachGCP),
    chuyenPLC: chuyenPLC.filter(function (x) { return x.hoatDong; }).map(sachCPLC).sort(function (a, b) { return a.thuTu - b.thuTu; }),
    machDien: dsMach(),
    dongTo: dsDongTo(),
    cmms: cmms
  };
}

// ===================== Ghi chú =====================
// v1.53: DRV = sửa thông số driver (servo), MON = sửa trên monitor
var LOAI_GC = ['', 'PLC', 'HMI', 'DRV', 'MON'];
// Giờ máy điện thoại lúc bấm Lưu (ghi khi mất mạng thì gửi sau): nhận nếu đúng dạng, không quá 7 ngày trước, không ở tương lai
function lucNhapHopLe(v) {
  v = s(v);
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(v)) return '';
  var bay = thoiGianStr(), tuan = Utilities.formatDate(new Date(bayGio().getTime() - 7 * 86400000), TZ, 'yyyy-MM-dd HH:mm:ss');
  var sau10 = Utilities.formatDate(new Date(bayGio().getTime() + 10 * 60000), TZ, 'yyyy-MM-dd HH:mm:ss');
  return v >= tuan && v <= sau10 ? (v > bay ? bay : v) : '';
}
function sachGC(x) {
  var o = congKhai(x);
  o.the = docJson(x.the, []); o.anh = docJson(x.anh, []); o.dichTay = docJson(x.dichTay, {});
  o.loai = s(x.loai); o.chuyen = s(x.chuyen);
  return o;
}
function luuAnhVaoDrive(ds, tien) {
  return (ds || []).slice(0, ANH_TOI_DA).map(function (a, i) {
    var mime = /^image\/(jpeg|png|webp)$/.test(s(a.mime)) ? s(a.mime) : 'image/jpeg';
    var bytes = Utilities.base64Decode(s(a.b64));
    if (!bytes.length) throw loi('ANH_RONG', 'Ảnh rỗng · 图片为空');
    if (bytes.length > 8 * 1024 * 1024) throw loi('ANH_LON', 'Ảnh quá lớn (tối đa 8 MB) · 图片过大');
    var f = thuMuc('Anh').createFile(Utilities.newBlob(bytes, mime, tien + '-' + (i + 1) + '.jpg'));
    return f.getId();
  });
}
function luuGhiChu(p, op) {
  var ds = docBang('GhiChu'), id = s(p.id), cu = null;
  if (op) {
    var trung = ds.filter(function (x) { return x.opId === op; })[0];
    if (trung) return { dup: true, ghiChu: sachGC(trung) };
  }
  if (id) cu = ds.filter(function (x) { return x.id === id; })[0] || null;
  if (cu && cu.xoa) throw loi('DA_XOA', 'Ghi chú đã bị xoá · 笔记已删除');
  var tieuDe = catChu(p.tieuDe, 200), noiDung = catNhieuDong(p.noiDung, 20000);
  if (!tieuDe && !noiDung) throw loi('TRONG', 'Nhập tiêu đề hoặc nội dung · 请输入标题或内容');
  if (!tieuDe) tieuDe = catChu(noiDung.split('\n')[0], 80);
  var bay = thoiGianStr();
  var x = cu ? sachGC(cu) : { id: id && /^GC[A-Z0-9]{6,24}$/.test(id) && !dsIdCo(ds)[id] ? id : (op ? maTuOp('GC', op) : idMoi('GC', dsIdCo(ds))),
    tieuDe: '', tieuDeDich: '', noiDung: '', noiDungDich: '', the: [], anh: [], maMay: '', lucTao: bay, dichTay: {} };
  if (!cu && dsIdCo(ds)[x.id]) x.id = idMoi('GC', dsIdCo(ds));
  var truoc = cu ? sachGC(cu) : null, dichTay = x.dichTay || {};
  x.tieuDe = tieuDe; x.noiDung = noiDung;
  apDich(x, truoc, p, 'tieuDe', 'tieuDeDich', dichTay);
  apDich(x, truoc, p, 'noiDung', 'noiDungDich', dichTay);
  x.the = dsThe(p.the); x.maMay = catChu(p.maMay, 40);
  // v1.14: ghi chú sửa chương trình PLC / HMI gắn với một chuyền PLC; ngày sửa = lúc nhập (LucTao, không đổi khi sửa lại ghi chú)
  if (p.loai !== undefined) {
    x.loai = LOAI_GC.indexOf(s(p.loai)) >= 0 ? s(p.loai) : '';
    x.chuyen = x.loai ? timChuyenPLC(p.chuyen).id : '';
  }
  if (!cu) x.lucTao = lucNhapHopLe(p.lucNhap) || bay;
  // Ảnh: giữ các ảnh cũ còn trong danh sách gửi lên (xoá bớt được), thêm ảnh mới chụp
  var giu = Array.isArray(p.anh) ? p.anh.filter(function (f) { return (x.anh || []).indexOf(f) >= 0; }) : (x.anh || []);
  var moi = luuAnhVaoDrive(p.anhMoi, x.id);
  x.anh = giu.concat(moi).slice(0, ANH_TOI_DA);
  x.capNhat = bay; x.opId = op || x.opId || ''; x.xoa = 0;
  var dong = thanhDong('GhiChu', { id: x.id, tieuDe: x.tieuDe, tieuDeDich: x.tieuDeDich, noiDung: x.noiDung, noiDungDich: x.noiDungDich,
    the: x.the.length ? JSON.stringify(x.the) : '', anh: x.anh.length ? JSON.stringify(x.anh) : '', maMay: x.maMay, lucTao: x.lucTao,
    capNhat: bay, opId: x.opId, xoa: 0, dichTay: Object.keys(dichTay).length ? JSON.stringify(dichTay) : '', loai: x.loai || '', chuyen: x.chuyen || '' });
  if (cu) suaDong('GhiChu', cu._r, dong); else themNhieu('GhiChu', [dong]);
  var sau = sachGC(tuDong('GhiChu', dong, -1));
  ghiNhatKy(cu ? 'sua' : 'tao', 'GhiChu', x.id, truoc, sau);
  return { ghiChu: sau };
}
// Không xoá dòng: đánh dấu Xoa = 1 để còn khôi phục được và nhật ký vẫn trỏ đúng
function xoaGhiChu(p) {
  var x = docBang('GhiChu').filter(function (r) { return r.id === s(p.id); })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy ghi chú · 找不到笔记');
  if (x.xoa) return { id: x.id, dup: true };
  var truoc = sachGC(x);
  x.xoa = 1; x.capNhat = thoiGianStr();
  suaDong('GhiChu', x._r, thanhDong('GhiChu', x));
  ghiNhatKy('xoa', 'GhiChu', x.id, truoc, null);
  return { id: x.id };
}
// Ảnh chỉ trả khi thuộc một ghi chú: không cho đọc tệp Drive bất kỳ bằng mã đoán được
function docAnh(p) {
  var id = s(p.id), thuoc = docBang('GhiChu').some(function (x) { return !x.xoa && docJson(x.anh, []).indexOf(id) >= 0; });
  if (!thuoc) throw loi('KHONG_THAY', 'Không thấy ảnh · 找不到图片');
  var b = DriveApp.getFileById(id).getBlob();
  return { id: id, mime: b.getContentType(), b64: Utilities.base64Encode(b.getBytes()) };
}

// ===================== Nhóm tài liệu =====================
function sachNhom(x) { return { id: x.id, ten: x.ten, tenZh: x.tenZh, thuTu: x.thuTu }; }
function taoNhomMau() {
  var bay = thoiGianStr();
  themNhieu('NhomTL', NHOM_MAU.map(function (n, i) {
    return thanhDong('NhomTL', { id: 'NH0' + (i + 1), ten: n[0], tenZh: n[1], thuTu: i + 1, hoatDong: 1, capNhat: bay, opId: '' });
  }));
  return docBang('NhomTL');
}
function luuNhom(p, op) {
  var ds = docBang('NhomTL'), ten = catChu(p.ten, 80);
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, nhom: sachNhom(t) }; }
  if (!ten) throw loi('TRONG', 'Nhập tên nhóm · 请输入分组名称');
  var cu = s(p.id) ? ds.filter(function (x) { return x.id === s(p.id); })[0] : null;
  if (s(p.id) && !cu) throw loi('KHONG_THAY', 'Không thấy nhóm · 找不到分组');
  var trung = ds.filter(function (x) { return x.hoatDong && x.ten.toLowerCase() === ten.toLowerCase() && (!cu || x.id !== cu.id); })[0];
  if (trung) throw loi('TRUNG', 'Đã có nhóm này · 分组已存在');
  var truoc = cu ? congKhai(cu) : null;
  var x = cu || { id: op ? maTuOp('NH', op) : idMoi('NH', dsIdCo(ds)), thuTu: ds.length + 1 };
  x.ten = ten;
  x.tenZh = s(p.tenZh) ? catChu(p.tenZh, 80) : (cu && cu.ten === ten ? cu.tenZh : dichChu(ten));
  x.hoatDong = p.hoatDong === undefined ? 1 : (hd(p.hoatDong) ? 1 : 0);
  if (p.thuTu !== undefined) x.thuTu = soHuu(p.thuTu, x.thuTu);
  x.capNhat = thoiGianStr(); x.opId = op || x.opId || '';
  if (!x.hoatDong && docBang('TaiLieu').some(function (t) { return !t.xoa && t.nhom === x.id; })) {
    throw loi('CON_TL', 'Nhóm còn tài liệu, chuyển tài liệu sang nhóm khác trước · 分组内还有文件');
  }
  if (cu) suaDong('NhomTL', cu._r, thanhDong('NhomTL', x)); else themNhieu('NhomTL', [thanhDong('NhomTL', x)]);
  ghiNhatKy(cu ? 'sua' : 'tao', 'NhomTL', x.id, truoc, x);
  return { nhom: sachNhom(x) };
}

// ===================== Tài liệu =====================
function sachTL(x) { var o = congKhai(x); o.the = docJson(x.the, []); o.dichTay = docJson(x.dichTay, {}); o.hienHanh = !!x.hienHanh; return o; }
function thuMuc(loai) {
  var k = 'THU_MUC_' + loai, ps = PropertiesService.getScriptProperties(), id = ps.getProperty(k);
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* thư mục bị xoá → tạo lại */ } }
  var goc = ps.getProperty('THU_MUC_GOC'), g = null;
  if (goc) { try { g = DriveApp.getFolderById(goc); } catch (e) { g = null; } }
  if (!g) { g = DriveApp.createFolder('Ghi chú & Tài liệu · 笔记与资料'); ps.setProperty('THU_MUC_GOC', g.getId()); }
  var f = g.createFolder(loai === 'Anh' ? 'Ảnh ghi chú · 笔记图片' : 'Tài liệu · 资料');
  ps.setProperty(k, f.getId());
  return f;
}
function kiemNhom(id) {
  if (!docBang('NhomTL').some(function (x) { return x.id === id && x.hoatDong; })) throw loi('NHOM', 'Chọn nhóm tài liệu · 请选择分组');
}
// Thêm một phiên bản: maTL trùng tài liệu cũ → thành phiên bản mới nhất và là bản đang hiệu lực
function themPhienBan(ds, x, maTL) {
  var cung = ds.filter(function (t) { return !t.xoa && t.maTL === maTL; });
  x.maTL = maTL;
  x.phienBan = cung.reduce(function (m, t) { return Math.max(m, t.phienBan || 0); }, 0) + 1;
  x.hienHanh = 1;
  cung.forEach(function (t) {
    if (t.hienHanh) { t.hienHanh = 0; t.capNhat = x.capNhat; suaDong('TaiLieu', t._r, thanhDong('TaiLieu', t)); }
  });
}
function tlMoi(ds, p, op, kieu) {
  var ten = catChu(p.ten, 200), bay = thoiGianStr();
  if (!ten) throw loi('TRONG', 'Nhập tên tài liệu · 请输入文件名称');
  var nhom = s(p.nhom); kiemNhom(nhom);
  var maTL = s(p.maTL);
  if (maTL && !ds.some(function (t) { return !t.xoa && t.maTL === maTL; })) throw loi('KHONG_THAY', 'Không thấy tài liệu gốc · 找不到原文件');
  var id = op ? maTuOp('TL', op) : idMoi('TL', dsIdCo(ds));
  if (dsIdCo(ds)[id]) id = idMoi('TL', dsIdCo(ds));
  var x = { id: id, ten: ten, nhom: nhom, kieu: kieu, the: dsThe(p.the), lucTao: bay, capNhat: bay, opId: op || '', xoa: 0 };
  var dichTay = {};
  apDich(x, null, p, 'ten', 'tenDich', dichTay);
  x.dichTay = dichTay;
  themPhienBan(ds, x, maTL || maTuOp('MT', id));
  return x;
}
function ghiTLMoi(x) {
  var o = {}; Object.keys(x).forEach(function (k) { o[k] = x[k]; });
  o.the = x.the.length ? JSON.stringify(x.the) : ''; o.dichTay = Object.keys(x.dichTay || {}).length ? JSON.stringify(x.dichTay) : '';
  var dong = thanhDong('TaiLieu', o);
  themNhieu('TaiLieu', [dong]);
  var sau = sachTL(tuDong('TaiLieu', dong, -1));
  ghiNhatKy('tao', 'TaiLieu', x.id, null, sau);
  return sau;
}
function taiLenTL(p, op) {
  var ds = docBang('TaiLieu');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, taiLieu: sachTL(t) }; }
  var tenTep = catChu(p.tenTep, 200) || 'tep', mime = catChu(p.mime, 120) || 'application/octet-stream';
  var bytes = Utilities.base64Decode(s(p.b64));
  if (!bytes.length) throw loi('TEP_RONG', 'Tệp rỗng · 文件为空');
  if (bytes.length > TEP_TOI_DA) throw loi('TEP_LON', 'Tệp quá lớn (tối đa 25 MB), hãy dán link Google Drive · 文件过大，请粘贴Drive链接');
  var x = tlMoi(ds, p, op, 'FILE');
  var f = thuMuc('TaiLieu').createFile(Utilities.newBlob(bytes, mime, tenTep));
  x.fileId = f.getId(); x.mime = mime; x.kichThuoc = bytes.length; x.tenTep = tenTep; x.url = '';
  return { taiLieu: ghiTLMoi(x) };
}
function laLinkHopLe(u) { return /^https:\/\/(drive|docs)\.google\.com\//.test(u) || /^https:\/\/[^\s]+$/.test(u); }
function themLienKet(p, op) {
  var ds = docBang('TaiLieu');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, taiLieu: sachTL(t) }; }
  var url = s(p.url).slice(0, 1000);
  if (!laLinkHopLe(url)) throw loi('LINK', 'Link phải bắt đầu bằng https:// · 链接须以https://开头');
  var x = tlMoi(ds, p, op, 'LINK');
  x.url = url; x.fileId = ''; x.mime = ''; x.kichThuoc = 0; x.tenTep = '';
  return { taiLieu: ghiTLMoi(x) };
}
function timTL(id) {
  var x = docBang('TaiLieu').filter(function (t) { return t.id === s(id); })[0];
  if (!x || x.xoa) throw loi('KHONG_THAY', 'Không thấy tài liệu · 找不到文件');
  return x;
}
function suaTL(p) {
  var x = timTL(p.id), truoc = sachTL(x), dichTay = docJson(x.dichTay, {});
  if (p.ten !== undefined) { var ten = catChu(p.ten, 200); if (!ten) throw loi('TRONG', 'Nhập tên tài liệu · 请输入文件名称'); x.ten = ten; }
  apDich(x, truoc, p, 'ten', 'tenDich', dichTay);
  if (p.nhom !== undefined) { kiemNhom(s(p.nhom)); x.nhom = s(p.nhom); }
  if (p.the !== undefined) x.the = JSON.stringify(dsThe(p.the)); else x.the = JSON.stringify(truoc.the);
  if (p.url !== undefined && x.kieu === 'LINK') { if (!laLinkHopLe(s(p.url))) throw loi('LINK', 'Link phải bắt đầu bằng https:// · 链接须以https://开头'); x.url = s(p.url); }
  x.dichTay = Object.keys(dichTay).length ? JSON.stringify(dichTay) : '';
  x.capNhat = thoiGianStr();
  suaDong('TaiLieu', x._r, thanhDong('TaiLieu', x));
  var sau = sachTL(x);
  ghiNhatKy('sua', 'TaiLieu', x.id, truoc, sau);
  return { taiLieu: sau };
}
function datHienHanh(p) {
  var x = timTL(p.id), bay = thoiGianStr();
  docBang('TaiLieu').forEach(function (t) {
    if (t.xoa || t.maTL !== x.maTL) return;
    var nen = t.id === x.id ? 1 : 0;
    if (t.hienHanh !== nen) { t.hienHanh = nen; t.capNhat = bay; suaDong('TaiLieu', t._r, thanhDong('TaiLieu', t)); }
  });
  ghiNhatKy('hienHanh', 'TaiLieu', x.id, null, { maTL: x.maTL, phienBan: x.phienBan });
  return { taiLieu: docBang('TaiLieu').filter(function (t) { return !t.xoa && t.maTL === x.maTL; }).map(sachTL) };
}
// Xoá bản đang hiệu lực thì bản mới nhất còn lại tự lên hiệu lực — tài liệu không bao giờ mất bản hiện hành
function xoaTL(p) {
  var x = timTL(p.id), truoc = sachTL(x), bay = thoiGianStr();
  x.xoa = 1; var laHH = !!x.hienHanh; x.hienHanh = 0; x.capNhat = bay;
  suaDong('TaiLieu', x._r, thanhDong('TaiLieu', x));
  if (laHH) {
    var con = docBang('TaiLieu').filter(function (t) { return !t.xoa && t.maTL === x.maTL; })
      .sort(function (a, b) { return b.phienBan - a.phienBan; });
    if (con.length) { con[0].hienHanh = 1; con[0].capNhat = bay; suaDong('TaiLieu', con[0]._r, thanhDong('TaiLieu', con[0])); }
  }
  ghiNhatKy('xoa', 'TaiLieu', x.id, truoc, null);
  return { id: x.id, taiLieu: docBang('TaiLieu').filter(function (t) { return !t.xoa && t.maTL === x.maTL; }).map(sachTL) };
}
function layTep(p) {
  var x = timTL(p.id);
  if (x.kieu !== 'FILE') throw loi('KHONG_TEP', 'Tài liệu này là link, mở bằng link · 此文件为链接');
  var b = DriveApp.getFileById(x.fileId).getBlob();
  return { id: x.id, mime: x.mime || b.getContentType(), tenTep: x.tenTep, b64: Utilities.base64Encode(b.getBytes()) };
}

// ===================== Bảng tra dây =====================
function sachDay(x) { var o = congKhai(x); o.dichTay = docJson(x.dichTay, {}); return o; }
function truongDay(p, x) {
  x.soDay = catChu(p.soDay, 40); x.banVe = catChu(p.banVe, 40); x.to = catChu(p.to, 20);
  x.tuDiem = catChu(p.tuDiem, 80); x.denDiem = catChu(p.denDiem, 80); x.mau = catChu(p.mau, 40);
  x.tinHieu = catChu(p.tinHieu, 200); x.ghiChu = catNhieuDong(p.ghiChu, 1000);
  x.taiLieuId = s(p.taiLieuId); x.trang = Math.max(0, Math.round(soHuu(p.trang, 0)));
  x.dong = catChu(p.dong, 40); x.mach = catChu(p.mach, 80); x.cap = catChu(p.cap, 80); x.capVoi = catChu(p.capVoi, 120);
  x.dienAp = catChu(p.dienAp, 40); x.baoVe = catChu(p.baoVe, 60); x.canKiemTra = catChu(p.canKiemTra, 300);
  if (!x.soDay) throw loi('TRONG', 'Nhập số dây · 请输入线号');
  if (x.taiLieuId) timTL(x.taiLieuId);
}
function khoaDay(x) { return [x.soDay, x.banVe, x.to].join('|').toUpperCase(); }
function luuDay(p, op) {
  var ds = docBang('DayDien');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, day: sachDay(t) }; }
  var cu = s(p.id) ? ds.filter(function (x) { return x.id === s(p.id) && !x.xoa; })[0] : null;
  if (s(p.id) && !cu) throw loi('KHONG_THAY', 'Không thấy dây · 找不到电线');
  var truoc = cu ? sachDay(cu) : null;
  var x = cu || { id: op ? maTuOp('DD', op) : idMoi('DD', dsIdCo(ds)) };
  truongDay(p, x);
  var trung = ds.filter(function (d) { return !d.xoa && d.id !== x.id && khoaDay(d) === khoaDay(x); })[0];
  if (trung) throw loi('TRUNG', 'Đã có dây ' + x.soDay + ' trên tờ này · 该图纸已有此线号');
  var dichTay = cu ? docJson(cu.dichTay, {}) : {};
  apDich(x, truoc, p, 'tinHieu', 'tinHieuZh', dichTay);
  x.dichTay = Object.keys(dichTay).length ? JSON.stringify(dichTay) : '';
  x.capNhat = thoiGianStr(); x.opId = op || x.opId || ''; x.xoa = 0;
  if (cu) suaDong('DayDien', cu._r, thanhDong('DayDien', x)); else themNhieu('DayDien', [thanhDong('DayDien', x)]);
  var sau = sachDay(x);
  ghiNhatKy(cu ? 'sua' : 'tao', 'DayDien', x.id, truoc, sau);
  return { day: sau };
}
// Nhập nhiều dòng từ Excel: trùng (số dây + bản vẽ + tờ) thì cập nhật, không thì thêm. Dòng lỗi báo lại, không dừng cả lượt.
// v1.6: cùng một file có thể có thêm trang "Mạch" (p.mach) và trang "Dòng → Tờ" (p.dongTo); trùng khoá thì cập nhật.
function nhapDay(p, op) {
  var ds = docBang('DayDien'), rows = Array.isArray(p.rows) ? p.rows.slice(0, 3000) : [];
  var mach = Array.isArray(p.mach) ? p.mach.slice(0, 500) : [], dongTo = Array.isArray(p.dongTo) ? p.dongTo.slice(0, 500) : [];
  if (op && (ds.some(function (x) { return x.opId === op; }) || docBang('MachDien').some(function (x) { return x.opId === op; }) ||
    docBang('DongTo').some(function (x) { return x.opId === op; }))) return { dup: true, them: 0, sua: 0, loi: [] };
  if (!rows.length && !mach.length && !dongTo.length) throw loi('TRONG', 'File không có dòng dữ liệu · 文件没有数据');
  var theoKhoa = {}, daCo = dsIdCo(ds), them = [], sua = 0, loiDong = [], bay = thoiGianStr(), dichSo = 0;
  ds.forEach(function (d) { if (!d.xoa) theoKhoa[khoaDay(d)] = d; });
  rows.forEach(function (r, i) {
    var x = {};
    try { truongDay(r, x); } catch (e) { loiDong.push({ dong: i + 2, loi: e.message }); return; }
    var cu = theoKhoa[khoaDay(x)];
    // Dịch tối đa 150 dòng mỗi lượt: Apps Script giới hạn 6 phút/lần chạy. Dòng còn lại dịch khi sửa.
    var zh = s(r.tinHieuZh) || (cu && cu.tinHieu === x.tinHieu ? cu.tinHieuZh : (dichSo++ < 150 ? dichChu(x.tinHieu) : ''));
    x.tinHieuZh = zh; x.capNhat = bay; x.xoa = 0;
    if (cu) {
      x.id = cu.id; x.opId = cu.opId; x.dichTay = s(r.tinHieuZh) ? JSON.stringify({ tinHieu: 1 }) : cu.dichTay;
      suaDong('DayDien', cu._r, thanhDong('DayDien', x)); sua++;
    } else {
      x.id = idMoi('DD', daCo); x.opId = them.length ? '' : (op || ''); x.dichTay = s(r.tinHieuZh) ? JSON.stringify({ tinHieu: 1 }) : '';
      them.push(thanhDong('DayDien', x)); theoKhoa[khoaDay(x)] = x;
    }
  });
  themNhieu('DayDien', them);
  var km = nhapMach(mach, them.length ? '' : op, dichSo), kd = nhapDongTo(dongTo, (them.length || km.them) ? '' : op, dichSo + km.dich);
  km.loi.forEach(function (l) { loiDong.push({ dong: l.dong, loi: l.loi, trang: 'mach' }); });
  kd.loi.forEach(function (l) { loiDong.push({ dong: l.dong, loi: l.loi, trang: 'dongTo' }); });
  ghiNhatKy('nhap', 'DayDien', '', null, { them: them.length, sua: sua, mach: km.them + km.sua, dongTo: kd.them + kd.sua, loi: loiDong.length, tenTep: catChu(p.tenTep, 200) });
  return { them: them.length, sua: sua, loi: loiDong.slice(0, 50), machThem: km.them, machSua: km.sua, dongThem: kd.them, dongSua: kd.sua,
    dayDien: docBang('DayDien').filter(function (x) { return !x.xoa; }).map(sachDay), machDien: dsMach(), dongTo: dsDongTo() };
}
function xoaDay(p) {
  var x = docBang('DayDien').filter(function (d) { return d.id === s(p.id); })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy dây · 找不到电线');
  if (x.xoa) return { id: x.id, dup: true };
  var truoc = sachDay(x);
  x.xoa = 1; x.capNhat = thoiGianStr();
  suaDong('DayDien', x._r, thanhDong('DayDien', x));
  ghiNhatKy('xoa', 'DayDien', x.id, truoc, null);
  return { id: x.id };
}

// ===================== Mạch điện, số dòng → tờ (v1.6) =====================
function sachMach(x) { var o = congKhai(x); o.dichTay = docJson(x.dichTay, {}); return o; }
function dsMach() { return docBang('MachDien').filter(function (x) { return !x.xoa; }).map(sachMach); }
function dsDongTo() { return docBang('DongTo').filter(function (x) { return !x.xoa; }).map(sachMach); }
function khoaMach(x) { return [x.banVe, x.ten].join('|').toUpperCase(); }
function khoaDongTo(x) { return [x.banVe, x.to].join('|').toUpperCase(); }
function truongMach(p, x) {
  x.banVe = catChu(p.banVe, 40); x.ten = catChu(p.ten, 80); x.capCho = catChu(p.capCho, 200); x.dienAp = catChu(p.dienAp, 40);
  x.mau = catChu(p.mau, 40); x.nguon = catChu(p.nguon, 120); x.capDi = catChu(p.capDi, 120); x.cauChi = catChu(p.cauChi, 60);
  x.dayTrongTu = catChu(p.dayTrongTu, 120); x.kepDuong = catChu(p.kepDuong, 120); x.den = catNhieuDong(p.den, 400);
  x.kepAm = catChu(p.kepAm, 120); x.diemVe = catNhieuDong(p.diemVe, 400); x.dayVe = catChu(p.dayVe, 120); x.cauChiVe = catChu(p.cauChiVe, 60);
  x.to = catChu(p.to, 20); x.dong = catChu(p.dong, 40); x.canKiemTra = catChu(p.canKiemTra, 300);
  x.taiLieuId = s(p.taiLieuId); x.trang = Math.max(0, Math.round(soHuu(p.trang, 0)));
  if (!x.ten) throw loi('TRONG', 'Nhập tên mạch · 请输入回路名称');
  if (!x.nguon && !x.kepDuong && !x.den) throw loi('TRONG', 'Nhập ít nhất nguồn, hàng kẹp hoặc điểm đến · 请至少填写电源、端子或去向');
  if (x.taiLieuId) timTL(x.taiLieuId);
}
function luuMach(p, op) {
  var ds = docBang('MachDien');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, mach: sachMach(t) }; }
  var cu = s(p.id) ? ds.filter(function (x) { return x.id === s(p.id) && !x.xoa; })[0] : null;
  if (s(p.id) && !cu) throw loi('KHONG_THAY', 'Không thấy mạch · 找不到回路');
  var truoc = cu ? sachMach(cu) : null;
  var x = cu || { id: op ? maTuOp('MD', op) : idMoi('MD', dsIdCo(ds)) };
  truongMach(p, x);
  var trung = ds.filter(function (d) { return !d.xoa && d.id !== x.id && khoaMach(d) === khoaMach(x); })[0];
  if (trung) throw loi('TRUNG', 'Bản vẽ này đã có mạch ' + x.ten + ' · 该图纸已有此回路');
  var dichTay = cu ? docJson(cu.dichTay, {}) : {};
  apDich(x, truoc, p, 'capCho', 'capChoDich', dichTay);
  x.dichTay = Object.keys(dichTay).length ? JSON.stringify(dichTay) : '';
  x.capNhat = thoiGianStr(); x.opId = op || x.opId || ''; x.xoa = 0;
  if (cu) suaDong('MachDien', cu._r, thanhDong('MachDien', x)); else themNhieu('MachDien', [thanhDong('MachDien', x)]);
  var sau = sachMach(x);
  ghiNhatKy(cu ? 'sua' : 'tao', 'MachDien', x.id, truoc, sau);
  return { mach: sau };
}
function xoaMach(p) {
  var x = docBang('MachDien').filter(function (d) { return d.id === s(p.id); })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy mạch · 找不到回路');
  if (x.xoa) return { id: x.id, dup: true };
  var truoc = sachMach(x);
  x.xoa = 1; x.capNhat = thoiGianStr();
  suaDong('MachDien', x._r, thanhDong('MachDien', x));
  ghiNhatKy('xoa', 'MachDien', x.id, truoc, null);
  return { id: x.id };
}
// Nhập mạch từ Excel. Dịch tối đa (150 − đã dịch) dòng: Apps Script giới hạn 6 phút mỗi lần chạy.
function nhapMach(rows, op, daDich) {
  var ds = docBang('MachDien'), theoKhoa = {}, daCo = dsIdCo(ds), them = [], sua = 0, loiDong = [], bay = thoiGianStr(), dich = 0;
  ds.forEach(function (d) { if (!d.xoa) theoKhoa[khoaMach(d)] = d; });
  rows.forEach(function (r, i) {
    var x = {};
    try { truongMach(r, x); } catch (e) { loiDong.push({ dong: i + 2, loi: e.message }); return; }
    var cu = theoKhoa[khoaMach(x)];
    x.capChoDich = s(r.capChoDich) || (cu && cu.capCho === x.capCho ? cu.capChoDich : (daDich + dich < 150 && x.capCho ? (dich++, dichChu(x.capCho)) : ''));
    x.capNhat = bay; x.xoa = 0;
    if (cu) {
      x.id = cu.id; x.opId = cu.opId; x.dichTay = s(r.capChoDich) ? JSON.stringify({ capCho: 1 }) : cu.dichTay;
      suaDong('MachDien', cu._r, thanhDong('MachDien', x)); sua++;
    } else {
      x.id = idMoi('MD', daCo); x.opId = them.length ? '' : (op || ''); x.dichTay = s(r.capChoDich) ? JSON.stringify({ capCho: 1 }) : '';
      them.push(thanhDong('MachDien', x)); theoKhoa[khoaMach(x)] = x;
    }
  });
  themNhieu('MachDien', them);
  return { them: them.length, sua: sua, loi: loiDong, dich: dich };
}
function nhapDongTo(rows, op, daDich) {
  var ds = docBang('DongTo'), theoKhoa = {}, daCo = dsIdCo(ds), them = [], sua = 0, loiDong = [], bay = thoiGianStr(), dich = 0;
  ds.forEach(function (d) { if (!d.xoa) theoKhoa[khoaDongTo(d)] = d; });
  rows.forEach(function (r, i) {
    var x = { banVe: catChu(r.banVe, 40), to: catChu(r.to, 20), noiDung: catChu(r.noiDung, 200), taiLieuId: s(r.taiLieuId), trang: Math.max(0, Math.round(soHuu(r.trang, 0))) };
    // Dải dòng ghi "260–279" (một ô) hoặc hai cột Từ dòng / Đến dòng
    var m = /^\s*(\d+)\s*[-–—~]\s*(\d+)\s*$/.exec(s(r.dai));
    x.tuDong = m ? Number(m[1]) : (s(r.tuDong) === '' ? NaN : Math.round(soHuu(r.tuDong, NaN))); x.denDong = m ? Number(m[2]) : (s(r.denDong) === '' ? NaN : Math.round(soHuu(r.denDong, NaN)));
    if (!x.to) { loiDong.push({ dong: i + 2, loi: 'Thiếu số tờ · 缺少图页' }); return; }
    if (!(x.tuDong >= 0) || !(x.denDong >= x.tuDong)) { loiDong.push({ dong: i + 2, loi: 'Dải dòng không hợp lệ (vd 260–279) · 行号范围无效' }); return; }
    if (x.taiLieuId) { try { timTL(x.taiLieuId); } catch (e) { loiDong.push({ dong: i + 2, loi: e.message }); return; } }
    var cu = theoKhoa[khoaDongTo(x)];
    x.noiDungDich = s(r.noiDungDich) || (cu && cu.noiDung === x.noiDung ? cu.noiDungDich : (daDich + dich < 150 && x.noiDung ? (dich++, dichChu(x.noiDung)) : ''));
    x.capNhat = bay; x.xoa = 0;
    if (cu) {
      x.id = cu.id; x.opId = cu.opId; x.dichTay = s(r.noiDungDich) ? JSON.stringify({ noiDung: 1 }) : cu.dichTay;
      suaDong('DongTo', cu._r, thanhDong('DongTo', x)); sua++;
    } else {
      x.id = idMoi('DT', daCo); x.opId = them.length ? '' : (op || ''); x.dichTay = s(r.noiDungDich) ? JSON.stringify({ noiDung: 1 }) : '';
      them.push(thanhDong('DongTo', x)); theoKhoa[khoaDongTo(x)] = x;
    }
  });
  themNhieu('DongTo', them);
  return { them: them.length, sua: sua, loi: loiDong };
}

// ===================== Cấu hình tính toán =====================
function taoCauHinhMau() {
  var x = {}; Object.keys(CAU_HINH_MAU).forEach(function (k) { x[k] = CAU_HINH_MAU[k]; });
  x.id = 'CH01'; x.capNhat = thoiGianStr(); x.opId = ''; x.xoa = 0;
  themNhieu('CauHinhMay', [thanhDong('CauHinhMay', x)]);
  return docBang('CauHinhMay')[0];
}
function luuCauHinh(p, op) {
  var ds = docBang('CauHinhMay');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, cauHinh: congKhai(t) }; }
  var cu = s(p.id) ? ds.filter(function (x) { return x.id === s(p.id) && !x.xoa; })[0] : null;
  if (s(p.id) && !cu) throw loi('KHONG_THAY', 'Không thấy bộ thông số · 找不到参数组');
  var ten = catChu(p.ten, 120);
  if (!ten) throw loi('TRONG', 'Nhập tên bộ thông số · 请输入名称');
  var x = cu || { id: op ? maTuOp('CH', op) : idMoi('CH', dsIdCo(ds)) }, truoc = cu ? congKhai(cu) : null;
  x.ten = ten;
  // Chặn số vô lý ở máy chủ (không chỉ ở app): chia cho 0 hay số âm làm ra DPI/delay sai mà nhìn vẫn như thật
  [['encoderPPR', 1, 1e6], ['duongKinh', 1, 5000], ['soCanh', 1, 4], ['divider', 1, 1000], ['daiSP', 1, 10000], ['tocDo', 0, 100000],
    ['khoangJA', 0, 1000], ['khoangPB', 0, 5000], ['buPB', -1000, 1000], ['gioiHan', 0.1, 100]].forEach(function (k) {
    var v = Number(p[k[0]]);
    if (!isFinite(v) || v < k[1] || v > k[2]) throw loi('SO', 'Giá trị không hợp lệ: ' + k[0] + ' · 数值无效');
    x[k[0]] = v;
  });
  if ([1, 2, 4].indexOf(x.soCanh) < 0) throw loi('SO', 'Số cạnh giải mã chỉ là 1, 2 hoặc 4 · 解码边沿只能为1、2或4');
  x.capNhat = thoiGianStr(); x.opId = op || x.opId || ''; x.xoa = 0;
  if (cu) suaDong('CauHinhMay', cu._r, thanhDong('CauHinhMay', x)); else themNhieu('CauHinhMay', [thanhDong('CauHinhMay', x)]);
  ghiNhatKy(cu ? 'sua' : 'tao', 'CauHinhMay', x.id, truoc, x);
  return { cauHinh: congKhai(x) };
}
function xoaCauHinh(p) {
  var ds = docBang('CauHinhMay'), x = ds.filter(function (c) { return c.id === s(p.id) && !c.xoa; })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy bộ thông số · 找不到参数组');
  if (ds.filter(function (c) { return !c.xoa; }).length < 2) throw loi('CON_MOT', 'Phải giữ ít nhất một bộ thông số · 至少保留一组参数');
  var truoc = congKhai(x);
  x.xoa = 1; x.capNhat = thoiGianStr();
  suaDong('CauHinhMay', x._r, thanhDong('CauHinhMay', x));
  ghiNhatKy('xoa', 'CauHinhMay', x.id, truoc, null);
  return { id: x.id };
}

// ===================== Chuyền sản xuất =====================
function sachChuyen(x) {
  return { id: x.id, ma: x.ma, soMau: x.soMau, ghiChu: x.ghiChu, thuTu: x.thuTu, seriDau: x.seriDau, thayDau: x.thayDau, thayLoc: x.thayLoc,
    mauPB1: x.mauPB1, mauPB2: x.mauPB2, encoderPPR: s(x.encoderPPR), duongKinhTruc: s(x.duongKinhTruc), soCanh: s(x.soCanh), encoderGhiChu: s(x.encoderGhiChu) };
}
// Kiểm số encoder / trục / Edges của chuyền; để trống được (chưa đo)
function phanCungChuyen(p, x) {
  x.encoderPPR = soTS(p.encoderPPR, ['encoderPPR', 1, 1000000, 'Encoder resolution']);
  x.duongKinhTruc = soTS(p.duongKinhTruc, ['duongKinhTruc', 1, 2000, 'Roller Encoder mm']);
  var c = s(p.soCanh);
  if (c && c !== '1' && c !== '2' && c !== '4') throw loi('SO', 'Edges chỉ là 1, 2 hoặc 4 · 解码边沿只能为1、2或4');
  x.soCanh = c; x.encoderGhiChu = catChu(p.encoderGhiChu, 120);
}
function taoChuyenMau() {
  var bay = thoiGianStr();
  themNhieu('Chuyen', CHUYEN_MAU.map(function (c, i) {
    return thanhDong('Chuyen', { id: 'CV' + c[0], ma: c[0], soMau: c[1], ghiChu: '', thuTu: i + 1, hoatDong: 1, capNhat: bay, opId: '',
      seriDau: '', thayDau: '', thayLoc: '', mauPB1: c[1] === 2 ? 'Xanh · 蓝' : '', mauPB2: c[1] === 2 ? 'Tím · 紫' : '' });
  }));
  return docBang('Chuyen');
}
function timChuyen(id) {
  var cv = docBang('Chuyen').filter(function (c) { return c.id === s(id) && c.hoatDong; })[0];
  if (!cv) throw loi('KHONG_THAY', 'Không thấy chuyền · 找不到产线');
  return cv;
}
function luuChuyen(p, op) {
  var ds = docBang('Chuyen');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, chuyen: sachChuyen(t) }; }
  var ma = catChu(p.ma, 20);
  if (!ma) throw loi('TRONG', 'Nhập mã chuyền · 请输入产线编号');
  var cu = s(p.id) ? ds.filter(function (x) { return x.id === s(p.id); })[0] : null;
  if (s(p.id) && !cu) throw loi('KHONG_THAY', 'Không thấy chuyền · 找不到产线');
  var soMau = Number(p.soMau);
  if (soMau !== 1 && soMau !== 2) throw loi('SO', 'Số màu chỉ là 1 hoặc 2 · 颜色数只能为1或2');
  var trung = ds.filter(function (x) { return x.hoatDong && x.ma.toLowerCase() === ma.toLowerCase() && (!cu || x.id !== cu.id); })[0];
  if (trung) throw loi('TRUNG', 'Đã có chuyền ' + ma + ' · 产线已存在');
  var truoc = cu ? congKhai(cu) : null;
  var x = cu || { id: op ? maTuOp('CV', op) : idMoi('CV', dsIdCo(ds)), thuTu: ds.length + 1 };
  x.ma = ma; x.soMau = soMau; x.ghiChu = catChu(p.ghiChu, 200);
  x.seriDau = catChu(p.seriDau, 60); x.thayDau = ngayTS(p.thayDau, 'Ngày thay đầu in'); x.thayLoc = ngayTS(p.thayLoc, 'Ngày thay lọc');
  x.mauPB1 = catChu(p.mauPB1, 40); x.mauPB2 = soMau === 2 ? catChu(p.mauPB2, 40) : '';
  // Form cũ không gửi các ô encoder thì giữ nguyên số đã lưu
  if (p.encoderPPR !== undefined || p.duongKinhTruc !== undefined || p.soCanh !== undefined) phanCungChuyen(p, x);
  x.hoatDong = p.hoatDong === undefined ? 1 : (hd(p.hoatDong) ? 1 : 0);
  if (p.thuTu !== undefined) x.thuTu = soHuu(p.thuTu, x.thuTu);
  x.capNhat = thoiGianStr(); x.opId = op || x.opId || '';
  if (cu) suaDong('Chuyen', cu._r, thanhDong('Chuyen', x)); else themNhieu('Chuyen', [thanhDong('Chuyen', x)]);
  // Nhật ký giữ lịch sử seri đầu in / ngày thay đầu in, thay lọc
  ghiNhatKy(cu ? 'sua' : 'tao', 'Chuyen', x.id, truoc, x);
  return { chuyen: sachChuyen(x) };
}

// ===================== Sản phẩm =====================
function sachSP(x) { var o = congKhai(x); o.dichTay = docJson(x.dichTay, {}); return o; }
function luuSanPham(p, op) {
  var ds = docBang('SanPham');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, sanPham: sachSP(t) }; }
  var cu = s(p.id) ? ds.filter(function (x) { return x.id === s(p.id); })[0] : null;
  if (s(p.id) && !cu) throw loi('KHONG_THAY', 'Không thấy sản phẩm · 找不到产品');
  var ma = catChu(p.ma, 40), ten = catChu(p.ten, 120);
  if (!ma || !ten) throw loi('TRONG', 'Nhập mã và tên sản phẩm · 请输入产品编号和名称');
  var trung = ds.filter(function (x) { return x.hoatDong && x.ma.toLowerCase() === ma.toLowerCase() && (!cu || x.id !== cu.id); })[0];
  if (trung) throw loi('TRUNG', 'Đã có sản phẩm mã ' + ma + ' · 产品编号已存在');
  var truoc = cu ? sachSP(cu) : null, dichTay = cu ? docJson(cu.dichTay, {}) : {};
  var x = cu || { id: op ? maTuOp('SP', op) : idMoi('SP', dsIdCo(ds)) };
  x.ma = ma; x.ten = ten; x.daiSP = soTS(p.daiSP, ['daiSP', 1, 10000, 'Chiều dài SP (mm) · 单片长度']); x.ghiChu = catChu(p.ghiChu, 300);
  apDich(x, truoc, p, 'ten', 'tenDich', dichTay);
  x.dichTay = Object.keys(dichTay).length ? JSON.stringify(dichTay) : '';
  x.hoatDong = p.hoatDong === undefined ? 1 : (hd(p.hoatDong) ? 1 : 0);
  x.capNhat = thoiGianStr(); x.opId = op || x.opId || '';
  if (cu) suaDong('SanPham', cu._r, thanhDong('SanPham', x)); else themNhieu('SanPham', [thanhDong('SanPham', x)]);
  var sau = sachSP(x);
  ghiNhatKy(cu ? 'sua' : 'tao', 'SanPham', x.id, truoc, sau);
  return { sanPham: sau };
}
function timSP(id) {
  var sp = docBang('SanPham').filter(function (x) { return x.id === s(id) && x.hoatDong; })[0];
  if (!sp) throw loi('KHONG_THAY', 'Không thấy sản phẩm · 找不到产品');
  return sp;
}
// Gắn sản phẩm vào chuyền (hoặc gỡ ra với hoatDong = 0). Gắn lại cùng cặp thì dùng lại dòng cũ, không tạo trùng.
function ganSP(cv, sp, bat, op) {
  var ds = docBang('ChuyenSP'), cu = ds.filter(function (x) { return x.chuyen === cv && x.sanPham === sp; })[0];
  if (cu && (cu.hoatDong ? 1 : 0) === (bat ? 1 : 0)) return cu;
  var x = cu || { id: op ? maTuOp('CS', op) : idMoi('CS', dsIdCo(ds)), chuyen: cv, sanPham: sp };
  x.hoatDong = bat ? 1 : 0; x.capNhat = thoiGianStr(); x.opId = op || x.opId || '';
  if (cu) suaDong('ChuyenSP', cu._r, thanhDong('ChuyenSP', x)); else themNhieu('ChuyenSP', [thanhDong('ChuyenSP', x)]);
  ghiNhatKy(bat ? 'gan' : 'go', 'ChuyenSP', x.id, cu ? congKhai(cu) : null, x);
  return x;
}
function spDangChay(cv) {
  var ds = docBang('ChaySP').filter(function (x) { return !x.xoa && x.chuyen === cv; })
    .sort(function (a, b) { return (a.tuNgay + a.lucTao + a.id) < (b.tuNgay + b.lucTao + b.id) ? -1 : 1; });
  return ds.length ? ds[ds.length - 1].sanPham : '';
}
function ganSanPham(p, op) {
  var cv = timChuyen(p.chuyen), sp = timSP(p.sanPham), bat = p.hoatDong === undefined ? true : hd(p.hoatDong);
  if (!bat && spDangChay(cv.id) === sp.id) throw loi('DANG_CHAY', 'Sản phẩm đang chạy, chuyển chuyền sang sản phẩm khác trước · 产品正在运行');
  var x = ganSP(cv.id, sp.id, bat, op);
  return { chuyenSP: { id: x.id, chuyen: x.chuyen, sanPham: x.sanPham, hoatDong: x.hoatDong } };
}
function chuyenSanPham(p, op) {
  var ds = docBang('ChaySP');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, chaySP: congKhai(t) }; }
  var cv = timChuyen(p.chuyen), sp = timSP(p.sanPham), tu = ngayTS(p.tuNgay, 'Từ ngày');
  if (!tu) throw loi('TRONG', 'Nhập ngày bắt đầu chạy · 请输入开始日期');
  ganSP(cv.id, sp.id, true, '');
  var x = { id: op ? maTuOp('CY', op) : idMoi('CY', dsIdCo(ds)), chuyen: cv.id, sanPham: sp.id, tuNgay: tu, lucTao: thoiGianStr(), opId: op || '', xoa: 0 };
  themNhieu('ChaySP', [thanhDong('ChaySP', x)]);
  ghiNhatKy('chay', 'ChaySP', x.id, null, x);
  return { chaySP: congKhai(x) };
}

// ===================== Thông số theo chuyền + sản phẩm (có lịch sử) =====================
function sachTS(x) { var o = congKhai(x); o.dichTay = docJson(x.dichTay, {}); return o; }
// Ô trống giữ trống ("chưa ghi"); có chữ thì phải là số trong khoảng. Nhận cả dấu phẩy thập phân "5,02".
function soTS(v, k) {
  var t = s(v).replace(',', '.');
  if (!t) return '';
  var n = Number(t);
  if (!isFinite(n) || n < k[1] || n > k[2]) throw loi('SO', 'Giá trị không hợp lệ: ' + k[3] + ' (' + k[1] + '–' + k[2] + ')');
  return String(n);
}
function ngayTS(v, ten) {
  var t = s(v);
  if (!t) return '';
  var d = /^\d{4}-\d{2}-\d{2}$/.test(t) ? new Date(t + 'T00:00:00Z') : null;
  // So ngược lại để chặn ngày không có thật như 2026-02-31
  if (!d || isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== t) throw loi('NGAY', 'Ngày không hợp lệ: ' + ten + ' · 日期无效');
  return t;
}
// Dãy theo JA (Head Alignments, Fire Pulses): tối đa 4 số với máy 1 màu, 8 số với máy 2 màu; nhận / , ; hoặc dấu cách.
function dayTS(v, toiDa, nguyen, k) {
  var t = s(v);
  if (!t) return '';
  var a = t.split(/[\/,;\s]+/).filter(function (x) { return x !== ''; });
  if (a.length > toiDa) throw loi('SO', k[3] + ': tối đa ' + toiDa + ' giá trị (JA1–' + toiDa + ') · 最多' + toiDa + '个值');
  return a.map(function (x) {
    var n = Number(String(x).replace(',', '.'));
    if (!isFinite(n) || n < k[1] || n > k[2] || (nguyen && Math.round(n) !== n)) throw loi('SO', 'Giá trị không hợp lệ: ' + k[3] + ' "' + x + '"');
    return String(n);
  }).join('/');
}
function chonTS(v, k) {
  var t = s(v);
  if (!t) return '';
  if (TS_CHON[k].indexOf(t) < 0) throw loi('SO', 'Giá trị không hợp lệ: ' + k + ' "' + t + '"');
  return t;
}
function luuThongSo(p, op) {
  var ds = docBang('ThongSo');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, thongSo: sachTS(t) }; }
  var cv = timChuyen(p.chuyen), sp = timSP(p.sanPham), nJA = cv.soMau * 4;
  var apDung = ngayTS(p.apDung, 'Ngày áp dụng');
  if (!apDung) throw loi('TRONG', 'Nhập ngày áp dụng · 请输入生效日期');
  var x = { id: op ? maTuOp('TS', op) : idMoi('TS', dsIdCo(ds)), chuyen: cv.id, sanPham: sp.id, soMau: cv.soMau, apDung: apDung,
    ghiChu: catNhieuDong(p.ghiChu, 1000) };
  Object.keys(TS_CHON).forEach(function (k) { x[k] = chonTS(p[k], k); });
  TS_SO.forEach(function (k) { x[k[0]] = soTS(p[k[0]], k); });
  x.align = dayTS(p.align, nJA, true, ['align', 0, 1000000, 'Head Alignments (pixel)']);
  x.volt = dayTS(p.volt, nJA, false, ['volt', 0, 300, 'Fire Pulses (VDC)']);
  [1, 2].forEach(function (m) {
    // Máy 1 màu không có PB2: bỏ hẳn cột …2 kể cả khi app gửi lên (chép từ máy 2 màu sang)
    var co = m <= cv.soMau;
    TS_SO_PB.forEach(function (k) { x[k[0] + m] = co ? soTS(p[k[0] + m], k) : ''; });
    x['muc' + m] = co ? catChu(p['muc' + m], 80) : '';
  });
  var dichTay = {};
  apDich(x, null, p, 'ghiChu', 'ghiChuDich', dichTay);
  x.dichTay = Object.keys(dichTay).length ? JSON.stringify(dichTay) : '';
  x.lucTao = thoiGianStr(); x.opId = op || ''; x.xoa = 0;
  ganSP(cv.id, sp.id, true, '');
  themNhieu('ThongSo', [thanhDong('ThongSo', x)]);
  var sau = sachTS(x);
  ghiNhatKy('tao', 'ThongSo', x.id, null, sau);
  return { thongSo: sau };
}
// Xoá một lần ghi nhầm: chỉ đánh dấu Xoa = 1; lần ghi trước đó tự thành thông số hiện tại
function xoaThongSo(p) {
  var ds = docBang('ThongSo'), x = ds.filter(function (t) { return t.id === s(p.id); })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy lần ghi thông số · 找不到参数记录');
  if (x.xoa) return { id: x.id, dup: true };
  var truoc = sachTS(x);
  x.xoa = 1;
  suaDong('ThongSo', x._r, thanhDong('ThongSo', x));
  ghiNhatKy('xoa', 'ThongSo', x.id, truoc, null);
  return { id: x.id };
}

// ===================== Bảng tính Encoder / Delay / Alignment theo đầu in =====================
// Ô xanh của bảng tính nhà cung cấp: [khoá, nhỏ nhất, lớn nhất, tên báo lỗi, bắt buộc]
var TINH_O = [['encoderPPR', 1, 1000000, 'Encoder resolution', 1], ['duongKinh', 1, 2000, 'Roller Encoder mm', 1], ['divider', 1, 1000, 'Divider', 1],
  ['kheHoPB1', -100, 100, 'PB1 Alignment Gap/Overlap mm', 0], ['lechPB2', -100, 100, 'PB2 offset mm', 0], ['daiSP', 1, 10000, 'PAD size mm', 0],
  ['tocDo', 0, 100000, 'PPm', 0], ['dpiMoi', 0, 100000, 'New DPI', 0], ['dpiLapTrinh', 0, 100000, 'Programmable encoder DPI', 0]];
function luuTinhDauIn(p, op) {
  var ds = docBang('TinhDauIn');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, tinhDauIn: sachGCP(t) }; }
  var cv = timChuyen(p.chuyen), nJA = cv.soMau * 4;
  var x = { id: op ? maTuOp('TD', op) : idMoi('TD', dsIdCo(ds)), chuyen: cv.id, sanPham: '', ghiChu: catNhieuDong(p.ghiChu, 500) };
  if (s(p.sanPham)) x.sanPham = timSP(p.sanPham).id;
  TINH_O.forEach(function (k) {
    x[k[0]] = soTS(p[k[0]], k);
    if (k[4] && x[k[0]] === '') throw loi('TRONG', 'Nhập ' + k[3] + ' · 请输入 ' + k[3]);
  });
  var canh = Number(p.soCanh);
  if (canh !== 1 && canh !== 2 && canh !== 4) throw loi('SO', 'Edges chỉ là 1, 2 hoặc 4 · 解码边沿只能为1、2或4');
  x.soCanh = String(canh);
  // Máy 1 màu chỉ có JA1–4, máy 2 màu JA1–8. Delay PB2 của bảng tính có thể lẻ (cộng độ lệch PB2 không làm tròn) nên nhận số thập phân.
  x.thucTe = dayTS(p.thucTe, nJA, true, ['thucTe', 0, 1000000, 'JA thực tế (pixel)']);
  x.tinhRa = dayTS(p.tinhRa, nJA, false, ['tinhRa', -1000000, 1000000, 'JA tính ra']);
  var dichTay = {};
  apDich(x, null, p, 'ghiChu', 'ghiChuDich', dichTay);
  x.dichTay = Object.keys(dichTay).length ? JSON.stringify(dichTay) : '';
  x.lucTao = thoiGianStr(); x.opId = op || ''; x.xoa = 0;
  themNhieu('TinhDauIn', [thanhDong('TinhDauIn', x)]);
  var sau = sachGCP(x);
  ghiNhatKy('tao', 'TinhDauIn', x.id, null, sau);
  // Encoder / trục / Edges của bảng tính là phần cứng của chuyền: khác số đã lưu ở chuyền thì cập nhật chuyền (có nhật ký)
  var kq = { tinhDauIn: sau };
  if (s(cv.encoderPPR) !== x.encoderPPR || s(cv.duongKinhTruc) !== x.duongKinh || s(cv.soCanh) !== x.soCanh) {
    var truocCv = sachChuyen(cv);
    cv.encoderPPR = x.encoderPPR; cv.duongKinhTruc = x.duongKinh; cv.soCanh = x.soCanh; cv.capNhat = thoiGianStr();
    suaDong('Chuyen', cv._r, thanhDong('Chuyen', cv));
    ghiNhatKy('sua', 'Chuyen', cv.id, truocCv, sachChuyen(cv));
    kq.chuyen = sachChuyen(cv);
  }
  return kq;
}
function xoaTinhDauIn(p) {
  var ds = docBang('TinhDauIn'), x = ds.filter(function (t) { return t.id === s(p.id); })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy lần lưu · 找不到记录');
  if (x.xoa) return { id: x.id, dup: true };
  var truoc = sachGCP(x);
  x.xoa = 1;
  suaDong('TinhDauIn', x._r, thanhDong('TinhDauIn', x));
  ghiNhatKy('xoa', 'TinhDauIn', x.id, truoc, null);
  return { id: x.id };
}

// ===================== Sản phẩm của chuyền PLC (v1.12) =====================
var SPP_MUC = ['胶', '导流', '压花', '周封', '成型', '棉芯', 'O切', '其他', '备注'];
function sachSPP(x) { var o = congKhai(x); o.thuocTinh = docJson(x.thuocTinh, {}); return o; }
function maChuyenSPP(v) {
  var ds = (Array.isArray(v) ? v : s(v).split(/[,，/;\s]+/)).map(function (t) { return s(t).toUpperCase(); }).filter(Boolean);
  if (!ds.length) throw loi('TRONG', 'Nhập chuyền của sản phẩm · 请输入产品的产线');
  return ds.filter(function (t, i) { return ds.indexOf(t) === i; }).slice(0, 30).join(',');
}
function thuocTinhSPP(v) {
  var o = {}, vao = v && typeof v === 'object' ? v : docJson(v, {});
  SPP_MUC.forEach(function (k) { if (vao[k] !== undefined && s(vao[k])) o[k] = catNhieuDong(vao[k], 1000); });
  return o;
}
function dongSPP(p, cu, ds, op) {
  var ten = catChu(p.ten, 150);
  if (!ten) throw loi('TRONG', 'Nhập tên sản phẩm · 请输入产品名称');
  var x = cu || { id: op ? maTuOp('SQ', op) : idMoi('SQ', dsIdCo(ds)), thuTu: ds.length + 1 };
  x.chuyen = maChuyenSPP(p.chuyen); x.nhom = catChu(p.nhom, 60); x.ten = ten; x.thuocTinh = JSON.stringify(thuocTinhSPP(p.thuocTinh));
  x.quyCach = catChu(p.quyCach, 60); x.ghiChu = catNhieuDong(p.ghiChu, 500);
  if (p.thuTu !== undefined && s(p.thuTu) !== '' && isFinite(Number(p.thuTu))) x.thuTu = Number(p.thuTu);
  x.hoatDong = p.hoatDong === undefined ? 1 : (hd(p.hoatDong) ? 1 : 0);
  x.capNhat = thoiGianStr(); x.opId = op || x.opId || '';
  return x;
}
// Nhập cả danh mục (từ file Excel đọc trong app): khớp theo tên + chuyền; có thì sửa, chưa có thì thêm.
// thayHet = true: sản phẩm không có trong lần nhập này thì ẩn đi (HoatDong = 0).
function nhapSanPhamPLC(p) {
  var rows = Array.isArray(p.rows) ? p.rows : [];
  if (!rows.length) throw loi('TRONG', 'File không có sản phẩm nào · 文件中没有产品');
  if (rows.length > 1000) throw loi('SO', 'Tối đa 1000 sản phẩm mỗi lần · 每次最多1000个');
  var ds = docBang('SanPhamPLC'), khoa = function (x) { return s(x.ten).toLowerCase().replace(/\s+/g, '') + '|' + s(x.chuyen); };
  var theoKhoa = {}; ds.forEach(function (x) { theoKhoa[khoa(x)] = x; });
  var moi = [], sua = 0, giu = {}, loiDong = [];
  rows.forEach(function (r, i) {
    try {
      var tmp = { ten: catChu(r.ten, 150), chuyen: maChuyenSPP(r.chuyen) }, cu = theoKhoa[khoa(tmp)];
      var x = dongSPP(Object.assign({}, r, { thuTu: i + 1 }), cu, ds.concat(moi), '');
      giu[x.id] = 1;
      if (cu) { suaDong('SanPhamPLC', cu._r, thanhDong('SanPhamPLC', x)); sua++; } else { moi.push(x); theoKhoa[khoa(x)] = x; }
    } catch (e) { loiDong.push({ dong: i + 1, loi: e.message || String(e) }); }
  });
  if (moi.length) themNhieu('SanPhamPLC', moi.map(function (x) { return thanhDong('SanPhamPLC', x); }));
  var an = 0;
  if (p.thayHet) ds.forEach(function (x) { if (x.hoatDong && !giu[x.id]) { x.hoatDong = 0; x.capNhat = thoiGianStr(); suaDong('SanPhamPLC', x._r, thanhDong('SanPhamPLC', x)); an++; } });
  ghiNhatKy('nhap', 'SanPhamPLC', 'excel', null, { them: moi.length, sua: sua, an: an, loi: loiDong.length });
  return { them: moi.length, sua: sua, an: an, loiDong: loiDong, sanPhamPLC: docBang('SanPhamPLC').filter(function (x) { return x.hoatDong; }).map(sachSPP) };
}
function luuSanPhamPLC(p, op) {
  var ds = docBang('SanPhamPLC');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, sanPhamPLC: sachSPP(t) }; }
  var cu = s(p.id) ? ds.filter(function (x) { return x.id === s(p.id); })[0] : null;
  if (s(p.id) && !cu) throw loi('KHONG_THAY', 'Không thấy sản phẩm · 找不到产品');
  var truoc = cu ? sachSPP(cu) : null, x = dongSPP(p, cu, ds, op);
  if (cu) suaDong('SanPhamPLC', cu._r, thanhDong('SanPhamPLC', x)); else themNhieu('SanPhamPLC', [thanhDong('SanPhamPLC', x)]);
  var sau = sachSPP(x);
  ghiNhatKy(cu ? 'sua' : 'tao', 'SanPhamPLC', x.id, truoc, sau);
  return { sanPhamPLC: sau };
}
// Đổi sản phẩm đang chạy của một chuyền PLC (giữ lịch sử)
function chaySanPhamPLC(p, op, u) {
  var ds = docBang('ChaySPPLC');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, chaySPPLC: congKhai(t) }; }
  var cv = timChuyenPLC(p.chuyen), sp = docBang('SanPhamPLC').filter(function (x) { return x.id === s(p.sanPham) && x.hoatDong; })[0];
  if (!sp) throw loi('KHONG_THAY', 'Không thấy sản phẩm · 找不到产品');
  var x = { id: op ? maTuOp('CQ', op) : idMoi('CQ', dsIdCo(ds)), chuyen: cv.id, sanPham: sp.id, ten: sp.ten, ghiChu: catNhieuDong(p.ghiChu, 300), lucTao: thoiGianStr(), opId: op || '', xoa: 0 };
  themNhieu('ChaySPPLC', [thanhDong('ChaySPPLC', x)]);
  ghiNhatKy('chay', 'ChaySPPLC', x.id, null, x);
  var mi = dayMayIn(cv, sp);
  return { chaySPPLC: congKhai(x), cmms: dayCmms(cv, sp.ten, u), mayIn: mi, chaySP: mi.chaySP };
}

// ===================== Máy in theo sản phẩm PLC (v1.20) =====================
// Đổi sản phẩm đang chạy của chuyền (tay, theo ca, theo app Bảo dưỡng) → máy in phun của chuyền cùng mã cũng chuyển sang
// sản phẩm máy in tương ứng: theo bảng MayInMa (đã chọn tay) → trùng tên/mã → trùng đuôi tên; ưu tiên sản phẩm đã gắn với chuyền.
function maSo(ma) { return s(ma).toUpperCase().replace(/^VKY/, '').replace(/\s+/g, ''); }
function mapMayInMa() { var o = {}; docBang('MayInMa').forEach(function (x) { if (s(x.id) && s(x.sanPham)) o[s(x.id)] = s(x.sanPham); }); return o; }
function cvMayInChoPLC(cvPLC) { var m = maSo(cvPLC.ma); return docBang('Chuyen').filter(function (c) { return c.hoatDong && maSo(c.ma) === m; })[0] || null; }
function spMayInChoPLC(cv, spPLC) {
  var ds = docBang('SanPham').filter(function (y) { return y.hoatDong; }), map = mapMayInMa()[s(spPLC.id)];
  if (map) { var m = ds.filter(function (y) { return y.id === map; })[0]; if (m) return m; }
  var lk = docBang('ChuyenSP').filter(function (y) { return y.hoatDong && y.chuyen === cv.id; }).map(function (y) { return y.sanPham; });
  var k = chuanTenSP(spPLC.ten); if (!k) return null;
  var cung = ds.filter(function (y) { return chuanTenSP(y.ma) === k || chuanTenSP(y.ten) === k; });
  if (!cung.length) cung = ds.filter(function (y) {
    return [y.ma, y.ten].some(function (t) { var c = chuanTenSP(t); return c.length >= 4 && k.length >= 4 && (c.slice(-k.length) === k || k.slice(-c.length) === c); });
  });
  return cung.filter(function (y) { return lk.indexOf(y.id) >= 0; })[0] || (cung.length === 1 ? cung[0] : null);
}
function chayMayIn(cv, sp) {
  ganSP(cv.id, sp.id, true, '');
  var ds = docBang('ChaySP'), x = { id: idMoi('CY', dsIdCo(ds)), chuyen: cv.id, sanPham: sp.id, tuNgay: Utilities.formatDate(bayGio(), TZ, 'yyyy-MM-dd'), lucTao: thoiGianStr(), opId: '', xoa: 0 };
  themNhieu('ChaySP', [thanhDong('ChaySP', x)]);
  ghiNhatKy('chay', 'ChaySP', x.id, null, x);
  return x;
}
function dayMayIn(cvPLC, spPLC) {
  try {
    var cv = cvMayInChoPLC(cvPLC); if (!cv) return { ok: false, khongCo: true };
    var sp = spMayInChoPLC(cv, spPLC);
    if (!sp) return { ok: false, chuyen: cv.id, loi: 'Máy in chưa có sản phẩm tương ứng với ' + spPLC.ten + ' · 喷码机无对应产品' };
    if (spDangChay(cv.id) === sp.id) return { ok: true, chuyen: cv.id, sanPham: sp.id };
    var x = chayMayIn(cv, sp);
    return { ok: true, chuyen: cv.id, sanPham: sp.id, chaySP: congKhai(x) };
  } catch (e) { return { ok: false, loi: String((e && e.message) || e) }; }
}
// Chọn tay sản phẩm máy in cho một sản phẩm PLC (tên hai bên khác nhau) → nhớ, và chuyển máy in của chuyền ngay
function luuMayInMa(p) {
  var plc = docBang('SanPhamPLC').filter(function (x) { return x.id === s(p.plcSp); })[0], sp = timSP(p.sanPham);
  if (!plc) throw loi('KHONG_THAY', 'Không thấy sản phẩm PLC · 找不到PLC产品');
  var bang = docBang('MayInMa'), cu = bang.filter(function (x) { return x.id === plc.id; })[0], x = { id: plc.id, sanPham: sp.id, capNhat: thoiGianStr() };
  if (cu) suaDong('MayInMa', cu._r, thanhDong('MayInMa', x)); else themNhieu('MayInMa', [thanhDong('MayInMa', x)]);
  var kq = { mayInMa: {} }; kq.mayInMa[plc.id] = sp.id;
  if (p.chuyen) { var cv = timChuyen(p.chuyen); if (spDangChay(cv.id) !== sp.id) kq.chaySP = congKhai(chayMayIn(cv, sp)); }
  return kq;
}

// ===================== Kế hoạch sản xuất theo ca (v1.20) =====================
// Mỗi ca một dòng, ID = "yyyy-MM-dd|ngay" hoặc "yyyy-MM-dd|dem" (ngày lấy từ ô ngày trên file kế hoạch).
// Nhập file mới chỉ thay kế hoạch các ca có trong file; trạng thái đã xác nhận (XacNhan) và ca đang chạy (DangChay) được giữ.
// Giữ 7 ngày gần nhất để xem lại ca trước.
var KH_GIU_NGAY = 7;
function sachKHC(x) {
  var o = congKhai(x);
  o.dem = !!Number(x.dem); o.dangChay = !!Number(x.dangChay);
  o.theo = docJson(x.theo, {}); o.ghiChu = docJson(x.ghiChu, {}); o.xacNhan = docJson(x.xacNhan, null);
  return o;
}
function hanKeHoach() { return Utilities.formatDate(new Date(bayGio().getTime() - KH_GIU_NGAY * 86400000), TZ, 'yyyy-MM-dd'); }
function dsKeHoach() {
  var han = hanKeHoach();
  return docBang('KeHoachCa').filter(function (x) { return s(x.ngay) >= han; }).map(sachKHC)
    .sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
}
function mapKhMa() { var o = {}; docBang('KhMa').forEach(function (x) { if (s(x.id) && s(x.sanPham)) o[s(x.id)] = s(x.sanPham); }); return o; }
function nhapKeHoach(p, op) {
  var ds = Array.isArray(p.ca) ? p.ca : [];
  if (!ds.length || ds.length > 6) throw loi('THIEU', 'File kế hoạch không có ca nào · 计划文件没有班次');
  var bang = docBang('KeHoachCa'), bay = thoiGianStr(), them = [], tep = catChu(p.tep, 120);
  var ghiChu = JSON.stringify(p.ghiChu && typeof p.ghiChu === 'object' ? p.ghiChu : {});
  if (ghiChu.length > 20000) ghiChu = '{}';
  ds.forEach(function (c) {
    var ngay = s(c.ngay); if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return;
    var dem = c.dem ? 1 : 0, id = ngay + (dem ? '|dem' : '|ngay'), theo = JSON.stringify(c.theo && typeof c.theo === 'object' ? c.theo : {});
    if (theo.length > 45000) throw loi('QUA_DAI', 'Kế hoạch một ca quá dài · 单班计划过长');
    var cu = bang.filter(function (x) { return x.id === id; })[0];
    var x = { id: id, ngay: ngay, dem: dem, nhan: catChu(c.nhan, 60), theo: theo, ghiChu: ghiChu, tep: tep,
      xacNhan: cu ? cu.xacNhan : '', dangChay: cu ? cu.dangChay : 0, capNhat: bay, opId: op || '' };
    if (cu) suaDong('KeHoachCa', cu._r, thanhDong('KeHoachCa', x)); else them.push(thanhDong('KeHoachCa', x));
  });
  if (them.length) themNhieu('KeHoachCa', them);
  ghiNhatKy('nhap', 'KeHoachCa', tep, null, { ca: ds.map(function (c) { return s(c.ngay) + (c.dem ? '|dem' : '|ngay'); }) });
  return { keHoach: dsKeHoach() };
}
// Xác nhận chạy ca: ca này thành ca đang chạy (bỏ cờ ở ca khác), lưu lúc xác nhận + sản phẩm từng chuyền lúc đó
function xacNhanCa(p, u) {
  var id = s(p.id), bang = docBang('KeHoachCa'), x = bang.filter(function (y) { return y.id === id; })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy ca trong kế hoạch · 计划中找不到该班次');
  var ds = (Array.isArray(p.ds) ? p.ds : []).slice(0, 80).map(function (y) { return { m: catChu(y && y.m, 20), ten: catChu(y && y.ten, 120) }; });
  bang.forEach(function (y) {
    if (y.id === id) return;
    if (Number(y.dangChay)) { y.dangChay = 0; suaDong('KeHoachCa', y._r, thanhDong('KeHoachCa', y)); }
  });
  x.dangChay = 1; x.xacNhan = JSON.stringify({ luc: thoiGianStr(), nguoi: catChu(u && u.ten, 60), ds: ds }); x.capNhat = thoiGianStr();
  suaDong('KeHoachCa', x._r, thanhDong('KeHoachCa', x));
  ghiNhatKy('xacnhan', 'KeHoachCa', id, null, { ds: ds.length });
  return { keHoach: dsKeHoach() };
}
// Lưu TÊN sản phẩm, không lưu ID: bảng KhMa dùng chung với app Bảo dưỡng mà ID sản phẩm hai app khác nhau.
// App bản cũ gửi ID sản phẩm thì đổi ra tên.
function luuKhMa(p) {
  var ma = catChu(p.ma, 40); if (!ma) throw loi('THIEU', 'Thiếu mã · 缺少料号');
  var sp = tenSPP(p.sanPham); if (!sp) throw loi('THIEU', 'Thiếu sản phẩm · 缺少产品');
  var bang = docBang('KhMa'), cu = bang.filter(function (x) { return x.id === ma; })[0], x = { id: ma, sanPham: sp, capNhat: thoiGianStr() };
  if (cu) suaDong('KhMa', cu._r, thanhDong('KhMa', x)); else themNhieu('KhMa', [thanhDong('KhMa', x)]);
  var o = {}; o[ma] = sp; return { khMa: o };
}

// ===================== Hướng dẫn máy in theo module (v1.23) =====================
// Nhập nhiều module một lần; module trùng ID thì thay nội dung (giữ thứ tự cũ), module mới xếp cuối.
// Chỉ kiểm khung (id, tên song ngữ, danh sách mục); chữ bên trong app tự escape khi hiện.
// Loại mục: chữ thường 2–10 ký tự (ds, bang, den, buoc, giac…). Loại mới chỉ cần app hiểu, máy chủ không phải sửa lại.
var HD_LOAI = /^[a-z]{2,10}$/;
function chuanModuleHD(m) {
  if (!m || typeof m !== 'object') throw loi('SAI', 'Module không hợp lệ · 模块无效');
  var id = catChu(m.id, 40);
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw loi('SAI', 'Mã module chỉ gồm chữ, số, - _ · 模块编号无效: ' + id);
  if (!Array.isArray(m.ten) || !s(m.ten[0])) throw loi('SAI', 'Module ' + id + ' thiếu tên · 缺少名称');
  if (!Array.isArray(m.muc) || !m.muc.length || m.muc.length > 40) throw loi('SAI', 'Module ' + id + ' cần 1–40 mục · 需要1–40节');
  m.muc.forEach(function (x, i) {
    if (!x || !HD_LOAI.test(String(x.loai || ''))) throw loi('SAI', 'Module ' + id + ', mục ' + (i + 1) + ': loại không hợp lệ · 类型无效');
  });
  m.id = id;
  var t = JSON.stringify(m);
  if (t.length > 45000) throw loi('LON', 'Module ' + id + ' quá dài (tối đa 45000 ký tự) · 内容过长');
  return { id: id, ten: catChu(m.ten[0], 120), noiDung: t };
}
function dsHuongDan() {
  return docBang('HuongDan').filter(function (x) { return !x.xoa; }).sort(function (a, b) { return a.thuTu - b.thuTu; })
    .map(function (x) { try { var m = JSON.parse(x.noiDung); m.id = x.id; m.capNhat = x.capNhat; return m; } catch (e) { return null; } })
    .filter(function (m) { return m; });
}
function nhapHuongDan(p) {
  var ds = Array.isArray(p.module) ? p.module : [];
  if (!ds.length || ds.length > 30) throw loi('THIEU', 'File cần 1–30 module · 需要1–30个模块');
  var moi = ds.map(chuanModuleHD), bang = docBang('HuongDan'), bay = thoiGianStr();
  var max = bang.reduce(function (n, x) { return Math.max(n, x.thuTu || 0); }, 0), them = [], sua = 0;
  moi.forEach(function (m) {
    var cu = bang.filter(function (x) { return x.id === m.id; })[0];
    var x = { id: m.id, ten: m.ten, noiDung: m.noiDung, capNhat: bay, xoa: 0, thuTu: cu ? cu.thuTu : ++max };
    if (cu) { suaDong('HuongDan', cu._r, thanhDong('HuongDan', x)); sua++; } else them.push(thanhDong('HuongDan', x));
  });
  themNhieu('HuongDan', them);
  ghiNhatKy('nhap', 'HuongDan', moi.map(function (m) { return m.id; }).join(','), null, { moi: them.length, sua: sua });
  return { huongDan: dsHuongDan(), moi: them.length, sua: sua };
}
function xoaHuongDan(p) {
  var x = docBang('HuongDan').filter(function (t) { return t.id === s(p.id); })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy module · 找不到模块');
  if (!x.xoa) { x.xoa = 1; suaDong('HuongDan', x._r, thanhDong('HuongDan', x)); ghiNhatKy('xoa', 'HuongDan', x.id, { ten: x.ten }, null); }
  return { huongDan: dsHuongDan() };
}

// Ảnh hướng dẫn (v1.27): lưu chia khúc, đọc ghép lại. Ghi đè ảnh cùng ID: dùng lại dòng cũ, khúc thừa thì xoá trắng ID.
var HD_ANH_KHUC = 45000, HD_ANH_TOI_DA = 4000000;
function luuAnhHD(p) {
  var id = catChu(p.id, 60), du = s(p.du);
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw loi('SAI', 'Mã ảnh chỉ gồm chữ, số, - _ · 图片编号无效');
  if (!/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(du)) throw loi('SAI', 'Ảnh không hợp lệ · 图片无效: ' + id);
  if (du.length > HD_ANH_TOI_DA) throw loi('ANH_LON', 'Ảnh quá lớn · 图片过大: ' + id);
  var khuc = [];
  for (var i = 0; i < du.length; i += HD_ANH_KHUC) khuc.push(du.slice(i, i + HD_ANH_KHUC));
  var cu = docBang('HuongDanAnh').filter(function (x) { return x.id === id; }).sort(function (a, b) { return a.phan - b.phan; });
  var bay = thoiGianStr(), them = [];
  khuc.forEach(function (k, i) {
    var x = { id: id, phan: i, duLieu: k, capNhat: bay };
    if (cu[i]) suaDong('HuongDanAnh', cu[i]._r, thanhDong('HuongDanAnh', x)); else them.push(thanhDong('HuongDanAnh', x));
  });
  for (var j = khuc.length; j < cu.length; j++) suaDong('HuongDanAnh', cu[j]._r, thanhDong('HuongDanAnh', { id: '', phan: 0, duLieu: '', capNhat: '' }));
  themNhieu('HuongDanAnh', them);
  return { id: id, khuc: khuc.length, capNhat: bay };
}
function docAnhHD(p) {
  var id = s(p.id), ds = docBang('HuongDanAnh').filter(function (x) { return x.id === id; }).sort(function (a, b) { return a.phan - b.phan; });
  if (!ds.length) throw loi('KHONG_THAY', 'Chưa có ảnh này, hãy nhập lại file hướng dẫn · 无此图片，请重新导入');
  return { id: id, du: ds.map(function (x) { return x.duLieu; }).join(''), capNhat: ds[0].capNhat };
}

// ===================== Đồng bộ sản phẩm đang chạy với app Bảo dưỡng (v1.13) =====================
// App Bảo dưỡng (CMMS) lưu sản phẩm đang chạy ở trang Chuyen (cột SpDang = ID sản phẩm, SpTu = "lúc · người"),
// danh mục ở trang SanPham (Ma = tên sản phẩm, Chuyen = "VKY01, VKY02"). Hai app dùng chung một tài khoản Google
// nên máy chủ này mở thẳng file Google Sheet của app Bảo dưỡng:
//  - Đổi sản phẩm ở đây → ghi luôn sang bên kia (kèm nhật ký DOI_SP_CHUYEN).
//  - Đổi bên kia → lần tải dữ liệu tiếp theo ở đây thấy bên kia mới hơn thì ghi theo.
// Khớp sản phẩm theo tên (bỏ dấu cách, ký tự lạ, không phân biệt hoa thường), ưu tiên sản phẩm của đúng chuyền.
var CMMS_NGUON = 'Ghi chú & TL';
function cmmsId() { return s(PropertiesService.getScriptProperties().getProperty('CMMS_SHEET')); }
function idTuLink(t) {
  t = s(t);
  var m = /\/d\/([a-zA-Z0-9_-]{20,})/.exec(t);
  if (m) return m[1];
  return /^[a-zA-Z0-9_-]{20,}$/.test(t) ? t : '';
}
function chuanTenSP(t) { return s(t).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/NONWING/g, 'NOWING'); }
function maChuyenCmms(ma) { var m = s(ma).toUpperCase().replace(/\s+/g, ''); return /^\d{1,3}$/.test(m) ? 'VKY' + pad2(m) : m; }
function dsChuyenSP(v) { return s(v).toUpperCase().split(/[\s,，;、\/]+/).filter(function (x) { return x; }); }
// Đọc một trang của file bên kia theo dòng tiêu đề (không phụ thuộc thứ tự cột)
function bangCmms(ss, ten, can) {
  var sh = ss.getSheetByName(ten);
  if (!sh) throw loi('CMMS', 'File app Bảo dưỡng thiếu trang ' + ten + ' · 保养APP文件缺少表 ' + ten);
  var v = sh.getDataRange().getValues(), h = {};
  (v[0] || []).forEach(function (x, i) { if (s(x)) h[s(x)] = i; });
  can.forEach(function (c) { if (h[c] === undefined) throw loi('CMMS', 'Trang ' + ten + ' bên app Bảo dưỡng thiếu cột ' + c + ' · 缺少列 ' + c); });
  return { sh: sh, h: h, rows: v.slice(1) };
}
function moCmms(id) {
  try { return SpreadsheetApp.openById(id); }
  catch (e) { throw loi('CMMS', 'Không mở được file Google Sheet của app Bảo dưỡng (sai link hoặc chưa cấp quyền) · 无法打开保养APP的表格'); }
}
function docCmms(id) {
  var ss = moCmms(id);
  var ch = bangCmms(ss, 'Chuyen', ['Ma', 'SpDang', 'SpTu']), sp = bangCmms(ss, 'SanPham', ['ID', 'Ma', 'Chuyen']);
  var dsSp = sp.rows.filter(function (r) { return s(r[sp.h.ID]) && !(sp.h.Xoa !== undefined && hd(r[sp.h.Xoa]) && s(r[sp.h.Xoa])); })
    .map(function (r) { return { id: s(r[sp.h.ID]), ten: boNhay(r[sp.h.Ma]), chuyen: dsChuyenSP(r[sp.h.Chuyen]).map(maChuyenCmms) }; });
  var chuyen = {};
  ch.rows.forEach(function (r, i) {
    var ma = s(r[ch.h.Ma]).toUpperCase(); if (!ma) return;
    var id = s(r[ch.h.SpDang]), tu = s(r[ch.h.SpTu]), x = dsSp.filter(function (y) { return y.id === id; })[0];
    chuyen[ma] = { r: i + 2, spDang: id, ten: x ? x.ten : '', luc: /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(tu) ? tu.slice(0, 19) : '', tu: tu };
  });
  return { ss: ss, ch: ch, sanPham: dsSp, chuyen: chuyen };
}
// Tìm sản phẩm cùng tên trong một danh sách {ten, chuyen[]}; có nhiều thì lấy cái thuộc đúng chuyền
function khopTenSP(ten, maCv, ds) {
  var k = chuanTenSP(ten); if (!k) return null;
  var cung = ds.filter(function (x) { return chuanTenSP(x.ten) === k; });
  return cung.filter(function (x) { return x.chuyen.indexOf(maCv) >= 0; })[0] || cung[0] || null;
}
function ghiSpCmms(c, maCv, sp, u) {
  var dong = c.chuyen[maCv], h = c.ch.h, bay = thoiGianStr();
  var tu = bay + ' · ' + catChu((u && u.ten) || '', 40) + ' (' + CMMS_NGUON + ')';
  c.ch.sh.getRange(dong.r, h.SpDang + 1).setValue(sp.id);
  c.ch.sh.getRange(dong.r, h.SpTu + 1).setValue(anToan(tu));
  if (h.CapNhat !== undefined) c.ch.sh.getRange(dong.r, h.CapNhat + 1).setValue(bay);
  var nk = c.ss.getSheetByName('NhatKy');
  if (nk) {
    try {
      nk.appendRow(['NK' + Utilities.formatDate(bayGio(), TZ, 'yyMMddHHmmss') + Math.floor(100 + Math.random() * 900), bay, '',
        anToan(catChu((u && u.ten) || '', 60) + ' (' + CMMS_NGUON + ')'), 'DOI_SP_CHUYEN', 'Chuyen', maCv, dong.spDang, sp.id,
        'Đổi từ app Ghi chú & Tài liệu · 来自笔记资料APP']);
    } catch (e) { /* nhật ký bên kia lỗi thì thôi, sản phẩm đã ghi */ }
  }
  dong.spDang = sp.id; dong.ten = sp.ten; dong.luc = bay; dong.tu = tu;
}
// Đổi ở đây → ghi sang app Bảo dưỡng. Không làm hỏng việc lưu ở đây: lỗi thì trả lời để app báo.
function dayCmms(cv, ten, u) {
  var id = cmmsId(); if (!id) return { lienKet: false };
  try {
    var c = docCmms(id), maCv = maChuyenCmms(cv.ma);
    if (!c.chuyen[maCv]) return { lienKet: true, ok: false, loi: 'App Bảo dưỡng chưa có chuyền ' + maCv + ' · 保养APP没有产线 ' + maCv };
    var sp = khopTenSP(ten, maCv, c.sanPham), moi = !sp;
    if (moi) sp = themSpCmms(c, ten, maCv, u);   // v1.22: một danh mục — bên kia chưa có thì thêm vào danh mục bên kia
    if (c.chuyen[maCv].spDang !== sp.id) ghiSpCmms(c, maCv, sp, u);
    CacheService.getScriptCache().remove('CMMS_KEO');
    return moi ? { lienKet: true, ok: true, spMoi: sp.ten } : { lienKet: true, ok: true };
  } catch (e) { return { lienKet: true, ok: false, loi: String((e && e.message) || e) }; }
}
// Mỗi lần tải dữ liệu: so từng chuyền, bên nào đổi sau thì bên kia theo. Kết quả giữ 20 giây cho đỡ chậm.
function keoCmms(u) {
  var id = cmmsId(); if (!id) return { lienKet: false };
  var cache = CacheService.getScriptCache(), cu = cache.get('CMMS_KEO');
  if (cu) { try { return JSON.parse(cu); } catch (e) { /* đọc lại */ } }
  var kq = { lienKet: true, ok: true, luc: thoiGianStr(), theo: [], day: [], lech: [] }, lock = null;
  try {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(8000)) { lock = null; return { lienKet: true, ok: true, luc: kq.luc, theo: [], day: [], lech: [], ban: true }; }
    var c = docCmms(id), chay = docBang('ChaySPPLC').filter(function (x) { return !x.xoa; });
    var dsSPP = docBang('SanPhamPLC'), themSPP = [];
    // Mã chuyền của sản phẩm chuẩn về dạng app Bảo dưỡng (06 = VKY06) trước khi so, để sản phẩm cùng tên ở chuyền khác không bị chọn nhầm
    var spp = dsSPP.filter(function (x) { return x.hoatDong; }).map(function (x) { return { id: x.id, ten: x.ten, chuyen: dsChuyenSP(x.chuyen).map(maChuyenCmms) }; });
    var them = [];
    kq.spThem = []; kq.spDay = [];
    docBang('ChuyenPLC').filter(function (x) { return x.hoatDong; }).forEach(function (cv) {
      var maCv = maChuyenCmms(cv.ma), ben = c.chuyen[maCv]; if (!ben) return;
      var moi = chay.filter(function (x) { return x.chuyen === cv.id; }).sort(function (a, b) { return a.lucTao < b.lucTao ? -1 : a.lucTao > b.lucTao ? 1 : 0; }).pop();
      if (!ben.spDang && !moi) return;
      if (moi && ben.ten && chuanTenSP(moi.ten) === chuanTenSP(ben.ten)) return; // đã giống nhau
      if (ben.ten && (!moi || (ben.luc && ben.luc > s(moi.lucTao)))) {
        // Bên kia đổi sau → ghi theo ở đây
        var sp = khopTenSP(ben.ten, maCv, spp);
        if (!sp) { sp = themSppTuCmms(ben.ten, maCv, dsSPP, themSPP); spp.push(sp); kq.spThem.push(sp.ten); }
        var luc = ben.luc || thoiGianStr(), nguoi = s(ben.tu.slice(19)).replace(/^·\s*/, '');
        var x = { id: idMoi('CQ', dsIdCo(chay.concat(them))), chuyen: cv.id, sanPham: sp.id, ten: sp.ten,
          ghiChu: catChu('Theo app Bảo dưỡng · 来自保养APP' + (nguoi ? ' · ' + nguoi : ''), 300), lucTao: luc, opId: '', xoa: 0 };
        them.push(x); kq.theo.push({ chuyen: cv.id, ma: maCv, ten: sp.ten });
      } else if (moi) {
        // Ở đây đổi sau (hoặc bên kia chưa chọn) → đẩy sang
        var sp2 = khopTenSP(moi.ten, maCv, c.sanPham);
        if (!sp2) { sp2 = themSpCmms(c, moi.ten, maCv, { ten: 'Đồng bộ' }); kq.spDay.push(sp2.ten); }
        ghiSpCmms(c, maCv, sp2, { ten: 'Đồng bộ' });
        kq.day.push({ chuyen: cv.id, ma: maCv, ten: moi.ten });
      }
    });
    luuSppTuCmms(themSPP);
    if (them.length) {
      themNhieu('ChaySPPLC', them.map(function (x) { return thanhDong('ChaySPPLC', x); }));
      them.forEach(function (x) { ghiNhatKy('dongbo', 'ChaySPPLC', x.id, null, x); });
      var dsPLC = docBang('ChuyenPLC');
      them.forEach(function (x) { var c = dsPLC.filter(function (y) { return y.id === x.chuyen; })[0]; if (c) dayMayIn(c, { id: x.sanPham, ten: x.ten }); });
    }
  } catch (e) {
    kq = { lienKet: true, ok: false, luc: kq.luc, loi: String((e && e.message) || e) };
  } finally {
    if (lock) { try { lock.releaseLock(); } catch (x) { /* bỏ qua */ } }
  }
  cache.put('CMMS_KEO', JSON.stringify(kq), 20);
  return kq;
}
// ===================== Một danh mục sản phẩm với app Bảo dưỡng (v1.22) =====================
// Hai app vẫn mỗi app một bảng (app này: sản phẩm theo chuyền PLC; app Bảo dưỡng: SanPham) nhưng khớp theo tên đã chuẩn hoá
// (TEST-SIZE-A = test size a) và chuyền (03 = VKY03). Đã nối app Bảo dưỡng thì sản phẩm thêm ở app nào cũng có ở app kia:
// - đổi sản phẩm đang chạy (ở đây hay bên kia) mà bên kia chưa có sản phẩm đó → thêm vào danh mục bên kia rồi đổi;
// - nút "Đồng bộ danh mục sản phẩm" thêm một lượt mọi sản phẩm còn thiếu ở cả hai bên.
// Chỉ THÊM (tên + chuyền), không sửa, không xoá; thông số, ảnh vẫn nhập ở app của nó.
function themSpCmms(c, ten, maCv, u) {
  var sp = c.spBang || (c.spBang = bangCmms(c.ss, 'SanPham', ['ID', 'Ma', 'Chuyen'])), h = sp.h, bay = thoiGianStr();
  var n = 0; Object.keys(h).forEach(function (k) { if (h[k] + 1 > n) n = h[k] + 1; });
  var r = []; for (var i = 0; i < n; i++) r.push('');
  var daCo = {}; sp.rows.forEach(function (x) { daCo[s(x[h.ID])] = 1; }); c.sanPham.forEach(function (x) { daCo[x.id] = 1; });
  var id = idMoi('SP', daCo), tenM = catChu(ten, 150), ch = Array.isArray(maCv) ? maCv.join(', ') : maCv;
  r[h.ID] = id; r[h.Ma] = anToan(tenM); r[h.Chuyen] = ch;
  if (h.ThongSo !== undefined) r[h.ThongSo] = '[]';
  if (h.Anh !== undefined) r[h.Anh] = '[]';
  if (h.GhiChu !== undefined) r[h.GhiChu] = 'Thêm từ app Ghi chú & Tài liệu · 来自笔记资料APP';
  if (h.NguoiSua !== undefined) r[h.NguoiSua] = anToan(catChu((u && u.ten) || '', 60) + ' (' + CMMS_NGUON + ')');
  if (h.CapNhat !== undefined) r[h.CapNhat] = bay;
  sp.sh.appendRow(r); sp.rows.push(r);
  var x = { id: id, ten: tenM, chuyen: dsChuyenSP(ch) };
  c.sanPham.push(x);
  return x;
}
// Sản phẩm của app Bảo dưỡng → thêm vào danh mục PLC ở đây (gom lại, ghi một lần bằng luuSppTuCmms)
function themSppTuCmms(ten, maCv, ds, them) {
  var x = dongSPP({ ten: ten, chuyen: maCv, nhom: '', ghiChu: 'Thêm từ app Bảo dưỡng · 来自保养APP' }, null, ds.concat(them), '');
  them.push(x);
  return { id: x.id, ten: x.ten, chuyen: dsChuyenSP(x.chuyen).map(maChuyenCmms) };
}
function luuSppTuCmms(them) {
  if (!them.length) return;
  themNhieu('SanPhamPLC', them.map(function (x) { return thanhDong('SanPhamPLC', x); }));
  ghiNhatKy('dongbo', 'SanPhamPLC', 'cmms', null, { them: them.map(function (x) { return x.ten; }) });
}
// Nút "Đồng bộ danh mục sản phẩm": thêm cả hai chiều những sản phẩm còn thiếu (chỉ chuyền có ở cả hai app)
function dongBoDanhMuc(u) {
  var id = cmmsId();
  if (!id) throw loi('CMMS', 'Chưa nối app Bảo dưỡng: dán link file Google Sheet ở mục Đồng bộ trước · 请先连接保养APP');
  var c = docCmms(id), dsSPP = docBang('SanPhamPLC'), themSPP = [], sangBen = [], veDay = [];
  var cvPLC = {}; docBang('ChuyenPLC').filter(function (x) { return x.hoatDong; }).forEach(function (cv) { cvPLC[maChuyenCmms(cv.ma)] = 1; });
  var chung = function (ds) { return ds.map(maChuyenCmms).filter(function (m, i, a) { return c.chuyen[m] && cvPLC[m] && a.indexOf(m) === i; }); };
  var spp = dsSPP.filter(function (x) { return x.hoatDong; }).map(function (x) { return { id: x.id, ten: x.ten, chuyen: dsChuyenSP(x.chuyen).map(maChuyenCmms) }; });
  // Ở đây có, bên kia chưa có (theo tên) → thêm sang bên kia với các chuyền có ở cả hai app
  spp.forEach(function (x) {
    var ch = chung(x.chuyen); if (!ch.length) return;
    if (khopTenSP(x.ten, ch[0], c.sanPham)) return;
    themSpCmms(c, x.ten, ch, u); sangBen.push(x.ten);
  });
  // Bên kia có, ở đây chưa có → thêm vào đây
  c.sanPham.slice().forEach(function (x) {
    var ch = chung(x.chuyen); if (!ch.length) return;
    if (khopTenSP(x.ten, ch[0], spp)) return;
    var y = themSppTuCmms(x.ten, ch.join(','), dsSPP, themSPP); spp.push(y); veDay.push(x.ten);
  });
  luuSppTuCmms(themSPP);
  CacheService.getScriptCache().remove('CMMS_KEO');
  ghiNhatKy('dongbo', 'SanPham', 'cmms', null, { sangBen: sangBen.length, veDay: veDay.length, boi: (u && u.ten) || '' });
  return { sangBen: sangBen, veDay: veDay, sanPhamPLC: docBang('SanPhamPLC').filter(function (x) { return x.hoatDong; }).map(sachSPP) };
}
// Lưu / bỏ link file Google Sheet của app Bảo dưỡng (dùng chung cho mọi máy)
function noiCmms(p, u) {
  var ps = PropertiesService.getScriptProperties(), cache = CacheService.getScriptCache();
  if (p.bo) { ps.deleteProperty('CMMS_SHEET'); cache.remove('CMMS_KEO'); ghiNhatKy('sua', 'CauHinh', 'CMMS_SHEET', null, { bo: 1 }); return { cmms: { lienKet: false } }; }
  var id = idTuLink(p.link);
  if (!id) throw loi('CMMS', 'Dán link file Google Sheet dữ liệu của app Bảo dưỡng (dạng https://docs.google.com/spreadsheets/d/…) · 请粘贴保养APP数据表格链接');
  var c = docCmms(id);
  ps.setProperty('CMMS_SHEET', id); cache.remove('CMMS_KEO'); SS_CHUNG = {};
  ghiNhatKy('sua', 'CauHinh', 'CMMS_SHEET', null, { ten: c.ss.getName() });
  return { tenFile: c.ss.getName(), soChuyen: Object.keys(c.chuyen).length, soSanPham: c.sanPham.length };
}
// Chạy tay một lần trong trình sửa Apps Script để Google hỏi cấp quyền mở file Google Sheet khác
function capQuyenCmms() {
  var id = cmmsId();
  if (id) Logger.log(SpreadsheetApp.openById(id).getName()); else Logger.log(SpreadsheetApp.getActive().getName() + ' · chưa nối app Bảo dưỡng');
}

// ===================== Kế hoạch ca dùng chung với app Bảo dưỡng (v1.21) =====================
// Đã nối app Bảo dưỡng (link file Google Sheet ở Thêm → Đồng bộ) thì hai bảng KeHoachCa và KhMa nằm trong file
// của app Bảo dưỡng: hai app đọc / ghi cùng một bảng (cùng cột). Nhập kế hoạch, xác nhận ca, nhớ mã ở app nào thì
// app kia thấy ngay ở lần tải sau. Chưa nối thì vẫn dùng bảng trong file của app này như trước.
var BANG_CHUNG = { KeHoachCa: 1, KhMa: 1 };
function ssBang(ten) {
  var id = BANG_CHUNG[ten] ? cmmsId() : '';
  if (!id) return SpreadsheetApp.getActive();
  return SS_CHUNG[id] || (SS_CHUNG[id] = moCmms(id));
}
// Tên sản phẩm cho bảng KhMa: nhận ID sản phẩm PLC (app cũ) hoặc tên
function tenSPP(v) {
  v = s(v);
  var x = v ? docBang('SanPhamPLC').filter(function (y) { return y.id === v; })[0] : null;
  return catChu(x ? x.ten : v, 150);
}
// Kế hoạch + mã đã nhớ gửi về app. Không mở được file bên kia thì báo lỗi ở phần kế hoạch, phần khác của app vẫn chạy.
function khChung() {
  var o = { chung: !!cmmsId(), keHoach: [], khMa: {} };
  try {
    if (o.chung) gopKhCu();
    o.keHoach = dsKeHoach(); o.khMa = mapKhMa();
  } catch (e) { o.loi = String((e && e.message) || e); }
  return o;
}
// Bảng trong file của app này (bỏ qua bảng dùng chung)
function docBangRieng(ten) {
  var sh = SpreadsheetApp.getActive().getSheetByName(ten), n = sh ? sh.getLastRow() : 0;
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, BANG[ten].length).getValues().map(function (r, i) { return tuDong(ten, r, i); })
    .filter(function (x) { return x.id; });
}
// Lần đầu dùng bảng chung với một file: chép kế hoạch (7 ngày gần nhất) và mã đã chọn tay đang có ở file này sang.
// Ca / mã bên kia đã có thì giữ của bên kia; bên kia đã có ca đang chạy thì ca chép sang không đánh dấu đang chạy.
function gopKhCu() {
  var id = cmmsId(), ps = PropertiesService.getScriptProperties();
  if (!id || ps.getProperty('KH_GOP') === id) return;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return; // lần tải sau làm tiếp
  try {
    if (ps.getProperty('KH_GOP') === id) return;
    var ben = docBang('KeHoachCa'), co = dsIdCo(ben), han = hanKeHoach();
    var coChay = ben.some(function (x) { return Number(x.dangChay); });
    var ca = docBangRieng('KeHoachCa').filter(function (x) { return !co[x.id] && s(x.ngay) >= han; });
    if (ca.length) themNhieu('KeHoachCa', ca.map(function (x) { if (coChay) x.dangChay = 0; return thanhDong('KeHoachCa', x); }));
    var daCo = mapKhMa(), ten = {}, bay = thoiGianStr();
    docBang('SanPhamPLC').forEach(function (x) { ten[x.id] = x.ten; });
    var ma = docBangRieng('KhMa').filter(function (x) { return s(x.sanPham) && !daCo[x.id]; });
    if (ma.length) themNhieu('KhMa', ma.map(function (x) {
      return thanhDong('KhMa', { id: x.id, sanPham: catChu(ten[s(x.sanPham)] || x.sanPham, 150), capNhat: x.capNhat || bay });
    }));
    ps.setProperty('KH_GOP', id);
    if (ca.length || ma.length) ghiNhatKy('dongbo', 'KeHoachCa', id, null, { ca: ca.length, ma: ma.length });
  } finally {
    try { lock.releaseLock(); } catch (x) { /* bỏ qua */ }
  }
}

// ===================== Tỉ số truyền servo đã xác nhận (v1.10) =====================
// App tính trong máy (logic sheet J4伺服配置); ở đây chỉ kiểm tra số hợp lệ và lưu thành một lần xác nhận mới.
// Lần mới nhất của (chuyền PLC, mã trục) là số đang dùng; các lần trước là "số trước đây".
var SV_CHE_DO = ['速度', '位置', '凸轮1', '凸轮2', '定位', '张力'];
var SV_KET_QUA = ['z1', 'z2', 'donVi', 'xung', 'diVong', 'pa03', 'pa27', 'mtTu', 'mtMau', 'camChuKy', 'camHanhTrinh', 'toiDa', 'donViToiDa'];
function sachTSV(x) { var o = congKhai(x); o.ketQua = docJson(x.ketQua, {}); o.dichTay = docJson(x.dichTay, {}); return o; }
function soNguyenDuong(v, max, ten) {
  var t = s(v), n = Number(t);
  if (!/^\d+$/.test(t) || n <= 0 || n > max) throw loi('SO', ten + ' phải là số nguyên dương · ' + ten + ' 须为正整数');
  return String(n);
}
function luuTiSoServo(p, op) {
  var ds = docBang('TiSoServo');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, tiSoServo: sachTSV(t) }; }
  var cv = timChuyenPLC(p.chuyen), truc = s(p.truc).slice(0, 40);
  if (!truc) throw loi('TRONG', 'Thiếu mã trục · 缺少轴代码');
  if (SV_CHE_DO.indexOf(s(p.cheDo)) < 0) throw loi('SO', 'Chế độ không hợp lệ · 模式无效');
  var br = Array.isArray(p.banhRang) ? p.banhRang : s(p.banhRang).split(',');
  if (br.length !== 8) throw loi('SO', 'Cần đủ 8 số bánh răng · 需要8个齿数');
  br = br.map(function (v) { return soNguyenDuong(v, 100000, 'Bánh răng'); });
  var dk = s(p.duongKinh).replace(',', '.'), nDk = Number(dk || 0);
  if (!isFinite(nDk) || nDk < 0 || nDk > 100000) throw loi('SO', 'Đường kính không hợp lệ · 直径无效');
  var kq = {}, kqVao = p.ketQua && typeof p.ketQua === 'object' ? p.ketQua : {};
  SV_KET_QUA.forEach(function (k) { if (kqVao[k] !== undefined && kqVao[k] !== null) kq[k] = s(kqVao[k]).slice(0, 30); });
  if (!kq.z1 || !kq.z2) throw loi('TRONG', 'Thiếu tỉ số Z1/Z2 · 缺少速比');
  var x = { id: op ? maTuOp('SV', op) : idMoi('SV', dsIdCo(ds)), chuyen: cv.id, truc: truc, tenTruc: s(p.tenTruc).slice(0, 100), cheDo: s(p.cheDo),
    ampli: s(p.ampli).slice(0, 20), banhRang: br.join(','), soSP: soNguyenDuong(p.soSP || 1, 100000, 'Số sp mỗi vòng'), duongKinh: dk ? String(nDk) : '0',
    diChuyen: soNguyenDuong(p.diChuyen || 360, 1000000000, '一转移动量'), quyCach: s(p.quyCach).slice(0, 60), ketQua: JSON.stringify(kq),
    ghiChu: catNhieuDong(p.ghiChu, 500) };
  var dichTay = {};
  apDich(x, null, p, 'ghiChu', 'ghiChuDich', dichTay);
  x.dichTay = Object.keys(dichTay).length ? JSON.stringify(dichTay) : '';
  x.lucTao = thoiGianStr(); x.opId = op || ''; x.xoa = 0;
  themNhieu('TiSoServo', [thanhDong('TiSoServo', x)]);
  var sau = sachTSV(x);
  ghiNhatKy('tao', 'TiSoServo', x.id, null, sau);
  return { tiSoServo: sau };
}
// Xoá một lần xác nhận nhầm: chỉ đánh dấu, lần trước đó tự thành số đang dùng
function xoaTiSoServo(p) {
  var ds = docBang('TiSoServo'), x = ds.filter(function (t) { return t.id === s(p.id); })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy lần lưu · 找不到记录');
  if (x.xoa) return { id: x.id, dup: true };
  var truoc = sachTSV(x);
  x.xoa = 1;
  suaDong('TiSoServo', x._r, thanhDong('TiSoServo', x));
  ghiNhatKy('xoa', 'TiSoServo', x.id, truoc, null);
  return { id: x.id };
}

// ===================== Tính tốc độ: trục do người dùng khai (v1.36) =====================
// App tính trong máy; ở đây chỉ giữ tên, kiểu công thức và các ô nhập. Ô trống = chưa nhập (khác số 0).
var TDT_LOAI = { A: ['l', 'd', 'z1', 'z2', 'lRef', 'toiDa'], B: ['z1', 'z2', 'p', 'toiDa'],
  C: ['l', 'd0', 't', 'k', 's', 'can', 'canBang', 'tangToc', 'moMen'], D: ['l', 'd', 'can', 'canBang'] };
function sachTDT(x) { var o = congKhai(x); o.thongSo = docJson(x.thongSo, {}); return o; }
function thongSoTDT(loai, v) {
  v = v && typeof v === 'object' ? v : {};
  var o = {};
  TDT_LOAI[loai].forEach(function (k) {
    var t = s(v[k]).replace(',', '.');
    if (t === '') return;
    var n = Number(t);
    if (!isFinite(n) || Math.abs(n) > 1e9) throw loi('SO', 'Số không hợp lệ: ' + k + ' · 数值无效');
    o[k] = String(n);
  });
  return o;
}
function luuTocDoTruc(p, op) {
  var ds = docBang('TocDoTruc');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, tocDoTruc: sachTDT(t) }; }
  var ten = catChu(p.ten, 60), loai = s(p.loai).toUpperCase();
  if (!ten) throw loi('TRONG', 'Thiếu tên trục · 缺少轴名称');
  if (!TDT_LOAI[loai]) throw loi('SO', 'Kiểu công thức không hợp lệ · 公式类型无效');
  var cu = s(p.id) ? ds.filter(function (x) { return x.id === s(p.id) && !x.xoa; })[0] : null;
  if (s(p.id) && !cu) throw loi('KHONG_THAY', 'Không thấy trục · 找不到轴');
  var cv = cu ? { id: cu.chuyen } : timChuyenPLC(p.chuyen);
  var x = { id: cu ? cu.id : op ? maTuOp('VT', op) : idMoi('VT', dsIdCo(ds)), chuyen: cv.id, ten: ten, loai: loai,
    thongSo: JSON.stringify(thongSoTDT(loai, p.thongSo)), nhan: catChu(p.nhan, 20), thuTu: soHuu(p.thuTu, cu ? cu.thuTu : 0),
    capNhat: thoiGianStr(), opId: op || '', xoa: 0 };
  var sau = sachTDT(x);
  if (cu) {
    suaDong('TocDoTruc', cu._r, thanhDong('TocDoTruc', x));
    ghiNhatKy('sua', 'TocDoTruc', x.id, sachTDT(cu), sau);
  } else {
    themNhieu('TocDoTruc', [thanhDong('TocDoTruc', x)]);
    ghiNhatKy('tao', 'TocDoTruc', x.id, null, sau);
  }
  return { tocDoTruc: sau };
}
function xoaTocDoTruc(p) {
  var ds = docBang('TocDoTruc'), x = ds.filter(function (t) { return t.id === s(p.id); })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy trục · 找不到轴');
  if (x.xoa) return { id: x.id, dup: true };
  var truoc = sachTDT(x);
  x.xoa = 1; x.capNhat = thoiGianStr();
  suaDong('TocDoTruc', x._r, thanhDong('TocDoTruc', x));
  ghiNhatKy('xoa', 'TocDoTruc', x.id, truoc, null);
  return { id: x.id };
}

// ===================== v1.52 Thông số HMI theo chuyền + sản phẩm =====================
// Ghi lại đúng các màn trên HMI của máy khi chạy một sản phẩm, để đổi sang sản phẩm đó thì tra lại được.
// DuLieu = { tocDo, hmi, man: [màn] }. Hai kiểu màn:
//   servo: { loai: 'servo', ten, vi, doan: [{ ten, vi, kenh, truc: [{ so, ten, vi, bat, vc, kd }] }] }
//          kenh = chiều dài kênh 通道长度 (mm); vc = vi chỉnh 微调; bat = 1 bật / 0 tắt; kd = 1 trục không có ô chiều dài (cam, dao…).
//          Ô 长度显示 trên máy = kenh + vc nên không lưu, app tự tính.
//   bang:  { loai: 'bang', ten, vi, cot: [{ ten, vi }], dong: [{ ten, vi, v: [ô theo cột] }], cong: [{ ten, vi, bat }] } (nút bật/tắt dưới bảng)
// Ô số để dạng chữ đúng như gõ ("8.00"); ô trống = chưa ghi (khác 0). Repo không chứa tên trục hay số của máy thật.
var HMI_GH = { man: 20, doan: 30, truc: 80, cot: 12, dong: 80, cong: 20, json: 45000 };
function sachHMI(x) { var o = congKhai(x); o.duLieu = docJson(x.duLieu, { man: [] }); o.dichTay = docJson(x.dichTay, {}); return o; }
function soHMI(v, ten) {
  var t = s(v).replace(',', '.');
  if (t === '') return '';
  var n = Number(t);
  if (!isFinite(n) || Math.abs(n) > 1e9) throw loi('SO', 'Số không hợp lệ · 数值无效: ' + ten + ' "' + s(v) + '"');
  return t;
}
function dsHMI(v, n) { return (Array.isArray(v) ? v : []).slice(0, n).map(function (x) { return x && typeof x === 'object' ? x : {}; }); }
function sachDuLieuHMI(d) {
  d = d && typeof d === 'object' ? d : {};
  var o = { tocDo: soHMI(d.tocDo, 'Tốc độ chuẩn'), hmi: catChu(d.hmi, 30), man: [] };
  dsHMI(d.man, HMI_GH.man).forEach(function (m, i) {
    var x = { loai: m.loai === 'bang' ? 'bang' : 'servo', ten: catChu(m.ten, 60), vi: catChu(m.vi, 80) }, tenM = x.ten || x.vi;
    if (!tenM) throw loi('TRONG', 'Màn thứ ' + (i + 1) + ' chưa có tên · 第' + (i + 1) + '个画面缺少名称');
    if (x.loai === 'servo') {
      x.doan = dsHMI(m.doan, HMI_GH.doan).map(function (g, j) {
        var y = { ten: catChu(g.ten, 60), vi: catChu(g.vi, 80) }, tenG = y.ten || y.vi;
        if (!tenG) throw loi('TRONG', tenM + ': đoạn thứ ' + (j + 1) + ' chưa có tên · 缺少段名称');
        y.kenh = soHMI(g.kenh, tenG + ' 通道长度');
        y.truc = dsHMI(g.truc, HMI_GH.truc).map(function (t) {
          var kd = t.kd ? 1 : 0, z = { so: catChu(t.so, 12), ten: catChu(t.ten, 60), vi: catChu(t.vi, 80), bat: t.bat ? 1 : 0, vc: '', kd: kd };
          if (!kd) z.vc = soHMI(t.vc, tenG + ' ' + (z.so || z.ten) + ' 微调');
          return z;
        }).filter(function (t) { return t.so || t.ten || t.vi; });
        return y;
      });
    } else {
      x.cot = dsHMI(m.cot, HMI_GH.cot).map(function (c) { return { ten: catChu(c.ten, 40), vi: catChu(c.vi, 60) }; });
      var n = x.cot.length;
      x.dong = dsHMI(m.dong, HMI_GH.dong).map(function (r) {
        var v = Array.isArray(r.v) ? r.v : [], a = [];
        for (var k = 0; k < n; k++) a.push(catChu(v[k], 20));
        return { ten: catChu(r.ten, 60), vi: catChu(r.vi, 80), v: a };
      }).filter(function (r) { return r.ten || r.vi || r.v.join(''); });
      x.cong = dsHMI(m.cong, HMI_GH.cong).map(function (c) { return { ten: catChu(c.ten, 40), vi: catChu(c.vi, 60), bat: c.bat ? 1 : 0 }; })
        .filter(function (c) { return c.ten || c.vi; });
    }
    o.man.push(x);
  });
  if (!o.man.length && !o.tocDo) throw loi('TRONG', 'Chưa có thông số nào · 没有参数');
  return o;
}
function luuThongSoHMI(p, op) {
  var ds = docBang('ThongSoHMI');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, thongSoHMI: sachHMI(t) }; }
  var cv = timChuyenPLC(p.chuyen), sp = null, tenSP = catChu(p.tenSP, 120);
  if (s(p.sanPham)) {
    sp = docBang('SanPhamPLC').filter(function (x) { return x.id === s(p.sanPham); })[0];
    if (!sp) throw loi('KHONG_THAY', 'Không thấy sản phẩm · 找不到产品');
    tenSP = sp.ten;
  }
  if (!tenSP) throw loi('TRONG', 'Thiếu tên sản phẩm · 缺少产品名称');
  var dl = JSON.stringify(sachDuLieuHMI(p.duLieu));
  if (dl.length > HMI_GH.json) throw loi('DAI', 'Bảng thông số quá dài · 参数表太长');
  var x = { id: op ? maTuOp('HM', op) : idMoi('HM', dsIdCo(ds)), chuyen: cv.id, sanPham: sp ? sp.id : '', tenSP: tenSP, duLieu: dl,
    ghiChu: catNhieuDong(p.ghiChu, 1000) };
  var dichTay = {};
  apDich(x, null, p, 'ghiChu', 'ghiChuDich', dichTay);
  x.dichTay = Object.keys(dichTay).length ? JSON.stringify(dichTay) : '';
  x.lucTao = thoiGianStr(); x.opId = op || ''; x.xoa = 0;
  themNhieu('ThongSoHMI', [thanhDong('ThongSoHMI', x)]);
  var sau = sachHMI(x);
  ghiNhatKy('tao', 'ThongSoHMI', x.id, null, sau);
  return { thongSoHMI: sau };
}
// Xoá một lần lưu nhầm: chỉ đánh dấu Xoa = 1; lần lưu trước đó tự thành thông số hiện tại
function xoaThongSoHMI(p) {
  var ds = docBang('ThongSoHMI'), x = ds.filter(function (t) { return t.id === s(p.id); })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy lần lưu thông số · 找不到参数记录');
  if (x.xoa) return { id: x.id, dup: true };
  var truoc = sachHMI(x);
  x.xoa = 1;
  suaDong('ThongSoHMI', x._r, thanhDong('ThongSoHMI', x));
  ghiNhatKy('xoa', 'ThongSoHMI', x.id, truoc, null);
  return { id: x.id };
}

// ===================== v1.48 Thiết bị có chương trình theo máy: PLC · HMI · màn TV · điều khiển chuyển động =====================
// Danh sách máy theo app Bảo dưỡng: MaMay = mã chuyền (VKY01 — thân dây chuyền) hoặc mã máy (O01001 máy đóng gói…).
// TenMay, Chuyen chép lại lúc lưu để app vẫn hiện đúng khi chưa nối app Bảo dưỡng. Mỗi dòng ThietBiCT là MỘT thiết bị.
// MẬT KHẨU không nằm ở ThietBiCT mà ở trang riêng MatKhauCT (ẩn). Bộ dữ liệu app tải về máy không có mật khẩu:
// bấm "Hiện" thì app mới hỏi máy chủ (ctMk); lần xem được ghi nhật ký nhưng không ghi giá trị. Nhật ký sửa chỉ ghi
// "đổi mật khẩu đọc / ghi", không ghi chữ cũ / mới. Repo công khai: không có mật khẩu thật nào trong code hay dữ liệu mẫu.
// KiemDoc / KiemGhi (đối chiếu từng mật khẩu): '' chưa kiểm · dung · sai · khong (máy không đặt mật khẩu).
// Đổi mật khẩu thì trạng thái về '' (chưa kiểm), trừ khi gửi kèm trạng thái mới.
var TB_LOAI = ['PLC', 'HMI', 'TV', 'CD', 'KHAC'];
var TB_KIEM = ['', 'dung', 'sai', 'khong'];
var TB_MK_TOI_DA = 64;
var TB_TRUONG = [['maMay', 30], ['tenMay', 120], ['chuyen', 12], ['ten', 60], ['hang', 40], ['model', 60], ['phanMem', 60], ['diaChiIP', 60],
  ['taiKhoan', 60], ['banCT', 120]];
function sachTB(x) { return congKhai(x); }
function khoaTB(x) { return (s(x.maMay) || s(x.tenMay)).toUpperCase() + '|' + s(x.ten).toUpperCase().replace(/\s+/g, ' '); }
function trangMk() {
  var sh = trang('MatKhauCT');
  try { if (sh.isSheetHidden && !sh.isSheetHidden()) sh.hideSheet(); } catch (e) { /* trang duy nhất đang hiện thì không ẩn được — bỏ qua */ }
  return sh;
}
function mapMatKhau() {
  var co = {}, o = {}, mk = docMk();
  docBang('ThietBiCT').forEach(function (x) { if (!x.xoa) co[x.id] = 1; });
  Object.keys(mk).forEach(function (id) { if (co[id] && (s(mk[id].mkDoc) || s(mk[id].mkGhi))) o[id] = { mkDoc: s(mk[id].mkDoc), mkGhi: s(mk[id].mkGhi) }; });
  return o;
}
function docMk() { trangMk(); var o = {}; docBang('MatKhauCT').forEach(function (x) { o[x.id] = x; }); return o; }
function chuanKiem(v) {
  var t = boDau(v);
  if (!t) return '';
  if (/^(dung|ok|dat|x|v|co|xanh|yes|true|1|✓|✔|正确|对)$/.test(t)) return 'dung';
  if (/^(sai|ng|no|false|0|✗|✘|错|错误)$/.test(t)) return 'sai';
  if (/^(khong|khong co|khong dat|none|无|没有|-)$/.test(t)) return 'khong';
  if (TB_KIEM.indexOf(t) >= 0) return t;
  return null;
}
// Bỏ dấu tiếng Việt, chữ thường (để nhận "Đúng", "dung", "OK"…)
function boDau(v) { return s(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim(); }
function ngayHopLe(v) {
  v = s(v).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return '';
  var mai = Utilities.formatDate(new Date(bayGio().getTime() + 86400000), TZ, 'yyyy-MM-dd');
  return v >= '2000-01-01' && v <= mai ? v : '';
}
function homNay() { return Utilities.formatDate(bayGio(), TZ, 'yyyy-MM-dd'); }
// Gán các trường thường từ p vào x. moi = true: trường không gửi thì để trống. Trả về danh sách lỗi (rỗng = hợp lệ).
function ganTB(x, p, moi) {
  TB_TRUONG.forEach(function (t) { if (moi || p[t[0]] !== undefined) x[t[0]] = catChu(p[t[0]], t[1]); });
  if (moi || p.maMay !== undefined) x.maMay = s(x.maMay).toUpperCase();
  if (moi || p.chuyen !== undefined) x.chuyen = s(x.chuyen) ? maChuyenCmms(x.chuyen) : '';
  // v1.49.1: IP gõ bằng dấu phẩy (bàn phím số tiếng Việt) hoặc nhập từ Excel kiểu "192,168,0,10" → dấu chấm
  if (moi || p.diaChiIP !== undefined) x.diaChiIP = s(x.diaChiIP).replace(/(\d)\s*[,，。]\s*(?=\d)/g, '$1.');
  if (moi || p.cachXuLy !== undefined) x.cachXuLy = catNhieuDong(p.cachXuLy, 500);
  if (moi || p.ghiChu !== undefined) x.ghiChu = catNhieuDong(p.ghiChu, 1000);
  if (moi || p.loai !== undefined) x.loai = s(p.loai).toUpperCase() || 'PLC';
  if (p.thuTu !== undefined) x.thuTu = soHuu(p.thuTu, 0);
  if (TB_LOAI.indexOf(x.loai) < 0) throw loi('SO', 'Loại thiết bị không hợp lệ · 设备类型无效');
  if (!s(x.ten)) throw loi('TRONG', 'Thiếu tên thiết bị (vd PLC 1, HMI) · 缺少设备名称');
  if (!s(x.maMay) && !s(x.tenMay)) throw loi('TRONG', 'Chọn máy (theo app Bảo dưỡng) hoặc ghi tên máy · 请选择设备');
}
// Đổi mật khẩu trong bộ nhớ: m = dòng MatKhauCT (tạo mới nếu chưa có). Trả về ['doc'] / ['ghi'] những cái đã đổi.
function ganMk(x, m, p, chiKhiCo) {
  var doi = [];
  [['Doc', 'mkDoc'], ['Ghi', 'mkGhi']].forEach(function (k) {
    var v = p[k[1]];
    if (v === undefined || v === null) return;
    v = String(v).trim();   // ô Sheet bỏ khoảng trắng hai đầu khi đọc, nên cắt luôn lúc lưu
    if (chiKhiCo && v === '') return;
    if (v.length > TB_MK_TOI_DA) throw loi('SO', 'Mật khẩu dài quá ' + TB_MK_TOI_DA + ' ký tự · 密码过长');
    if (/[\r\n\t]/.test(v)) throw loi('SO', 'Mật khẩu không được xuống dòng · 密码不能换行');
    if (v === s(m[k[1]])) return;
    m[k[1]] = v; x['coMk' + k[0]] = v ? 1 : 0; x['kiem' + k[0]] = '';
    doi.push(k[0].toLowerCase());
  });
  return doi;
}
function ganKiem(x, p, u, chiKhiCo) {
  var doi = false;
  [['kiemDoc'], ['kiemGhi']].forEach(function (k) {
    var v = p[k[0]];
    if (v === undefined || v === null || (chiKhiCo && s(v) === '')) return;
    var t = chuanKiem(v);
    if (t === null) throw loi('SO', 'Trạng thái đối chiếu không hợp lệ: ' + catChu(v, 20) + ' · 核对状态无效');
    if (t !== s(x[k[0]])) { x[k[0]] = t; doi = true; }
  });
  if (doi) {
    x.ngayKiem = ngayHopLe(p.ngayKiem) || homNay();
    x.nguoiKiem = catChu(p.nguoiKiem, 40) || catChu((u && u.ten) || '', 40);
  }
  return doi;
}
function tbMoi(id) {
  return { id: id, maMay: '', tenMay: '', chuyen: '', loai: 'PLC', ten: '', hang: '', model: '', phanMem: '', diaChiIP: '', taiKhoan: '',
    coMkDoc: 0, coMkGhi: 0, kiemDoc: '', kiemGhi: '', ngayKiem: '', nguoiKiem: '', cachXuLy: '', banCT: '', ghiChu: '', thuTu: 0, capNhat: '', opId: '', xoa: 0 };
}
function chepTB(x) { var o = {}; Object.keys(x).forEach(function (k) { o[k] = x[k]; }); return o; }
function ghiMk(m, moi) {
  m.capNhat = thoiGianStr();
  if (moi) themNhieu('MatKhauCT', [thanhDong('MatKhauCT', m)]); else suaDong('MatKhauCT', m._r, thanhDong('MatKhauCT', m));
}
function luuThietBi(p, op, u) {
  var ds = docBang('ThietBiCT');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, thietBi: sachTB(t) }; }
  var cu = s(p.id) ? ds.filter(function (x) { return x.id === s(p.id) && !x.xoa; })[0] : null;
  if (s(p.id) && !cu) throw loi('KHONG_THAY', 'Không thấy thiết bị · 找不到设备');
  var x = cu ? chepTB(cu) : tbMoi(op ? maTuOp('TB', op) : idMoi('TB', dsIdCo(ds)));
  ganTB(x, p, !cu);
  var k = khoaTB(x);
  if (ds.some(function (y) { return !y.xoa && y.id !== x.id && khoaTB(y) === k; })) throw loi('TRUNG', 'Máy này đã có thiết bị tên "' + x.ten + '" · 该设备已有同名项');
  var mks = docMk(), m = mks[x.id], mMoi = !m;
  if (!m) m = { id: x.id, mkDoc: '', mkGhi: '', capNhat: '' };
  var doiMk = ganMk(x, m, p, false);
  ganKiem(x, p, u, false);
  x.capNhat = thoiGianStr(); if (!cu) x.opId = op || '';
  if (doiMk.length) ghiMk(m, mMoi);
  var sau = sachTB(x);
  if (cu) { suaDong('ThietBiCT', cu._r, thanhDong('ThietBiCT', x)); ghiNhatKy('sua', 'ThietBiCT', x.id, sachTB(cu), doiMk.length ? Object.assign({ doiMatKhau: doiMk }, sau) : sau); }
  else { themNhieu('ThietBiCT', [thanhDong('ThietBiCT', x)]); ghiNhatKy('tao', 'ThietBiCT', x.id, null, doiMk.length ? Object.assign({ doiMatKhau: doiMk }, sau) : sau); }
  var mo = {}; mo[x.id] = { mkDoc: s(m.mkDoc), mkGhi: s(m.mkGhi) };
  return { thietBi: sau, matKhau: mo };
}
// Đánh dấu đối chiếu nhanh (Đúng / Sai / Không đặt) cho mật khẩu đọc hoặc ghi
function kiemThietBi(p, u) {
  var ds = docBang('ThietBiCT'), x = ds.filter(function (t) { return t.id === s(p.id) && !t.xoa; })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy thiết bị · 找不到设备');
  if (p.kiemDoc === undefined && p.kiemGhi === undefined) throw loi('TRONG', 'Chọn kết quả đối chiếu · 请选择核对结果');
  var truoc = sachTB(x), y = chepTB(x);
  if (!ganKiem(y, p, u, false)) return { thietBi: truoc, dup: true };
  y.capNhat = thoiGianStr();
  suaDong('ThietBiCT', x._r, thanhDong('ThietBiCT', y));
  ghiNhatKy('kiem', 'ThietBiCT', y.id, truoc, sachTB(y));
  return { thietBi: sachTB(y) };
}
function xoaThietBi(p) {
  var ds = docBang('ThietBiCT'), x = ds.filter(function (t) { return t.id === s(p.id); })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy thiết bị · 找不到设备');
  if (x.xoa) return { id: x.id, dup: true };
  var truoc = sachTB(x);
  x.xoa = 1; x.capNhat = thoiGianStr();
  suaDong('ThietBiCT', x._r, thanhDong('ThietBiCT', x));
  ghiNhatKy('xoa', 'ThietBiCT', x.id, truoc, null);
  return { id: x.id };
}
// Xem mật khẩu của một thiết bị (chỉ khi bấm Hiện). Nhật ký ghi lần xem, không ghi giá trị.
function xemMatKhau(p) {
  var x = docBang('ThietBiCT').filter(function (t) { return t.id === s(p.id) && !t.xoa; })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy thiết bị · 找不到设备');
  var m = docMk()[x.id] || {};
  ghiNhatKy('xem', 'MatKhauCT', x.id, null, { xemMatKhau: 1 });
  return { id: x.id, mkDoc: s(m.mkDoc) === '' ? '' : String(m.mkDoc), mkGhi: s(m.mkGhi) === '' ? '' : String(m.mkGhi) };
}
// Ghi lại cả trang một lần (nhập nhiều dòng): ds là các dòng đã đọc (có _r), sửa trong bộ nhớ rồi ghi đè vùng dữ liệu
function ghiLaiTrang(ten, ds) {
  if (!ds.length) return;
  var sh = trang(ten), n = sh.getLastRow() - 1; if (n < 1) return;
  var cu = sh.getRange(2, 1, n, BANG[ten].length).getValues(), dd = dinhDang(ten);
  ds.forEach(function (x) { if (x._r >= 2 && x._r - 2 < n) cu[x._r - 2] = thanhDong(ten, x); });
  sh.getRange(2, 1, n, BANG[ten].length).setNumberFormats(cu.map(function () { return dd; })).setValues(cu);
}
// Tạo nhiều thiết bị một lần (khung theo danh sách máy của app Bảo dưỡng). Trùng máy + tên thì bỏ qua.
function taoKhungThietBi(p, op) {
  var ds = docBang('ThietBiCT');
  if (op && ds.some(function (x) { return s(x.opId).indexOf(op + ':') === 0; })) return { dup: true, thietBi: ds.filter(function (x) { return !x.xoa; }).map(sachTB) };
  var vao = Array.isArray(p.ds) ? p.ds : [];
  if (!vao.length) throw loi('TRONG', 'Chưa chọn máy nào · 未选择设备');
  if (vao.length > 400) throw loi('SO', 'Tối đa 400 thiết bị mỗi lần · 每次最多400项');
  var co = {}, daCo = dsIdCo(ds), them = [], bo = 0, bay = thoiGianStr();
  ds.forEach(function (x) { if (!x.xoa) co[khoaTB(x)] = 1; });
  vao.forEach(function (r, i) {
    var x = tbMoi(idMoi('TB', daCo));
    ganTB(x, r || {}, true);
    var k = khoaTB(x); if (co[k]) { bo++; return; }
    co[k] = 1; x.thuTu = soHuu(r.thuTu, i + 1); x.capNhat = bay; x.opId = op ? op + ':' + i : '';
    them.push(x);
  });
  themNhieu('ThietBiCT', them.map(function (x) { return thanhDong('ThietBiCT', x); }));
  if (them.length) ghiNhatKy('tao', 'ThietBiCT', 'khung', null, { soThietBi: them.length, ma: them.map(function (x) { return x.id; }).join(',').slice(0, 3000) });
  return { them: them.length, bo: bo, thietBi: ds.filter(function (x) { return !x.xoa; }).concat(them).map(sachTB) };
}
// Nhập từ Excel (bảng do app xuất ra hoặc bảng của người dùng chép vào đúng cột). Ô trống = giữ nguyên;
// mật khẩu trống = giữ nguyên. Khớp theo Mã thiết bị (cột ID), không có thì theo Mã máy (hoặc Tên máy) + Tên thiết bị.
function nhapThietBi(p, u) {
  var rows = Array.isArray(p.rows) ? p.rows : [];
  if (!rows.length) throw loi('TRONG', 'File không có dòng nào · 文件没有数据');
  if (rows.length > 600) throw loi('SO', 'Tối đa 600 dòng mỗi lần · 每次最多600行');
  var ds = docBang('ThietBiCT'), mks = docMk(), daCo = dsIdCo(ds), theoId = {}, theoKhoa = {}, bay = thoiGianStr();
  ds.forEach(function (x) { if (!x.xoa) { theoId[x.id] = x; theoKhoa[khoaTB(x)] = x; } });
  var sua = {}, them = [], mkSua = {}, mkThem = [], loiDs = [], nSua = 0, nThem = 0, nMk = 0, nKiem = 0, ghi = [];
  rows.forEach(function (r, i) {
    r = r || {};
    try {
      var g = {}; Object.keys(r).forEach(function (k) { if (s(r[k]) !== '' || k === 'mkDoc' || k === 'mkGhi') g[k] = r[k]; });
      if (g.loai !== undefined) { var lo = s(g.loai).toUpperCase(); g.loai = LOAI_TU[boDau(lo)] || lo; }
      var cu = (s(g.id) && theoId[s(g.id)]) || null;
      if (!cu) { var tam = tbMoi(''); ['maMay', 'tenMay', 'ten'].forEach(function (k) { tam[k] = catChu(g[k], 120); }); tam.maMay = s(tam.maMay).toUpperCase(); cu = theoKhoa[khoaTB(tam)] || null; }
      var x = cu ? (sua[cu.id] || chepTB(cu)) : tbMoi(idMoi('TB', daCo));
      delete g.id;
      ganTB(x, g, !cu);
      if (!cu) { var k = khoaTB(x); if (theoKhoa[k]) throw loi('TRUNG', 'trùng dòng trên · 与上方重复'); theoKhoa[k] = x; }
      var m = mks[x.id], mMoi = !m; if (!m) m = { id: x.id, mkDoc: '', mkGhi: '', capNhat: '' };
      var doi = ganMk(x, m, g, true);
      if (ganKiem(x, g, u, true)) nKiem++;
      x.capNhat = bay;
      if (doi.length) { nMk += doi.length; m.capNhat = bay; if (mMoi) { mks[x.id] = m; mkThem.push(m); } else mkSua[x.id] = m; }
      if (cu) { if (!sua[cu.id]) nSua++; sua[cu.id] = x; } else { them.push(x); nThem++; }
      ghi.push(x.id + (doi.length ? '(mk:' + doi.join('+') + ')' : ''));
    } catch (e) { loiDs.push({ dong: i + 2, ly: String((e && e.message) || e) }); }
  });
  if (loiDs.length) return { loi: loiDs };   // có dòng lỗi thì không ghi gì, sửa file rồi nhập lại
  ghiLaiTrang('ThietBiCT', Object.keys(sua).map(function (k) { return sua[k]; }));
  themNhieu('ThietBiCT', them.map(function (x) { return thanhDong('ThietBiCT', x); }));
  ghiLaiTrang('MatKhauCT', Object.keys(mkSua).map(function (k) { return mkSua[k]; }));
  themNhieu('MatKhauCT', mkThem.map(function (m) { return thanhDong('MatKhauCT', m); }));
  ghiNhatKy('nhap', 'ThietBiCT', 'excel', null, { them: nThem, sua: nSua, doiMatKhau: nMk, doiChieu: nKiem, ma: ghi.join(',').slice(0, 3000) });
  return { them: nThem, sua: nSua, soMatKhau: nMk, doiChieu: nKiem, matKhau: mapMatKhau(), thietBi: docBang('ThietBiCT').filter(function (x) { return !x.xoa; }).map(sachTB) };
}
var LOAI_TU = { 'plc': 'PLC', 'hmi': 'HMI', 'man hinh': 'HMI', 'man hinh cam ung': 'HMI', '触摸屏': 'HMI', 'tv': 'TV', 'man tv': 'TV', 'man hinh tv': 'TV', '电视屏': 'TV',
  'cd': 'CD', 'dieu khien chuyen dong': 'CD', 'motion': 'CD', '运动控制': 'CD', 'khac': 'KHAC', 'other': 'KHAC', '其他': 'KHAC' };

// ----- Lịch sử sửa chương trình: mỗi lần sửa một dòng (ai, ngày, lý do, sửa gì, bản trước → bản sau) -----
function sachSuaCT(x) { var o = congKhai(x); o.dichTay = docJson(x.dichTay, {}); return o; }
function luuSuaCT(p, op, u) {
  var ds = docBang('SuaCT');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, suaCT: sachSuaCT(t) }; }
  var cu = s(p.id) ? ds.filter(function (x) { return x.id === s(p.id) && !x.xoa; })[0] : null;
  if (s(p.id) && !cu) throw loi('KHONG_THAY', 'Không thấy lần sửa · 找不到修改记录');
  var dsTB = docBang('ThietBiCT'), tb = dsTB.filter(function (x) { return x.id === s(p.thietBi || (cu && cu.thietBi)) && !x.xoa; })[0];
  if (!tb) throw loi('KHONG_THAY', 'Chọn thiết bị đã sửa · 请选择修改的设备');
  var ngay = ngayHopLe(p.ngay);
  if (!ngay) throw loi('SO', 'Ngày sửa không hợp lệ · 修改日期无效');
  var x = cu ? chepTB(cu) : { id: op ? maTuOp('SC', op) : idMoi('SC', dsIdCo(ds)), lucTao: thoiGianStr(), opId: op || '', xoa: 0 };
  x.thietBi = tb.id; x.maMay = tb.maMay; x.tenMay = tb.tenMay; x.chuyen = tb.chuyen; x.tenTB = tb.ten;
  x.ngay = ngay; x.nguoi = catChu(p.nguoi, 60) || catChu((u && u.ten) || '', 60);
  x.lyDo = catNhieuDong(p.lyDo, 1000); x.noiDung = catNhieuDong(p.noiDung, 2000);
  x.banTruoc = catChu(p.banTruoc, 120); x.banSau = catChu(p.banSau, 120); x.ghiChu = catNhieuDong(p.ghiChu, 1000);
  x.saoLuu = catChu(p.saoLuu, 200);
  if (!x.noiDung) throw loi('TRONG', 'Ghi đã sửa gì trong chương trình · 请填写修改内容');
  var dichTay = cu ? docJson(cu.dichTay, {}) : {};
  apDich(x, cu, p, 'lyDo', 'lyDoDich', dichTay);
  apDich(x, cu, p, 'noiDung', 'noiDungDich', dichTay);
  x.dichTay = Object.keys(dichTay).length ? JSON.stringify(dichTay) : '';
  x.capNhat = thoiGianStr();
  var sau = sachSuaCT(x), tbSau = null;
  if (cu) { suaDong('SuaCT', cu._r, thanhDong('SuaCT', x)); ghiNhatKy('sua', 'SuaCT', x.id, sachSuaCT(cu), sau); }
  else { themNhieu('SuaCT', [thanhDong('SuaCT', x)]); ghiNhatKy('tao', 'SuaCT', x.id, null, sau); }
  // Bản sau của lần sửa MỚI NHẤT của thiết bị là bản chương trình hiện tại
  if (x.banSau && x.banSau !== s(tb.banCT)) {
    var moiNhat = ds.filter(function (y) { return !y.xoa && y.thietBi === tb.id && y.id !== x.id; }).every(function (y) { return String(y.ngay + y.lucTao) <= String(x.ngay + x.lucTao); });
    if (moiNhat) {
      var y = chepTB(tb); y.banCT = x.banSau; y.capNhat = thoiGianStr();
      suaDong('ThietBiCT', tb._r, thanhDong('ThietBiCT', y));
      ghiNhatKy('sua', 'ThietBiCT', y.id, sachTB(tb), sachTB(y));
      tbSau = sachTB(y);
    }
  }
  return tbSau ? { suaCT: sau, thietBi: tbSau } : { suaCT: sau };
}
function xoaSuaCT(p) {
  var ds = docBang('SuaCT'), x = ds.filter(function (t) { return t.id === s(p.id); })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy lần sửa · 找不到修改记录');
  if (x.xoa) return { id: x.id, dup: true };
  var truoc = sachSuaCT(x);
  x.xoa = 1; x.capNhat = thoiGianStr();
  suaDong('SuaCT', x._r, thanhDong('SuaCT', x));
  ghiNhatKy('xoa', 'SuaCT', x.id, truoc, null);
  return { id: x.id };
}
// Bản HTML do app dựng (bảng lịch sử sửa) → PDF bằng bộ chuyển của Google. Chỉ đọc, không ghi gì.
function taoPdf(p) {
  var html = String(p.html || '');
  if (!html) throw loi('TRONG', 'Không có nội dung để xuất · 没有可导出的内容');
  if (html.length > 1500000) throw loi('SO', 'Nội dung quá dài, lọc bớt rồi xuất lại · 内容过长');
  var ten = catChu(p.ten, 80).replace(/[\\/:*?"<>|]+/g, '-') || 'Lich-su-sua-chuong-trinh';
  if (!/\.pdf$/i.test(ten)) ten += '.pdf';
  var pdf = Utilities.newBlob(html, 'text/html', 'ban-in.html').getAs('application/pdf');
  return { ten: ten, b64: Utilities.base64Encode(pdf.getBytes()) };
}
// Danh sách máy theo app Bảo dưỡng: trang Chuyen (thân dây chuyền, ViTri = xưởng) + trang May. Giữ 10 phút cho đỡ chậm.
function dsMayCmms(p) {
  var id = cmmsId();
  if (!id) return { lienKet: false, chuyen: [], may: [] };
  var cache = CacheService.getScriptCache();
  if (!(p && p.moi)) { var c = cache.get('CMMS_MAY2'); if (c) { try { return JSON.parse(c); } catch (e) { /* đọc lại */ } } }
  var kq;
  try {
    var ss = moCmms(id), ch = bangCmms(ss, 'Chuyen', ['Ma', 'Ten']), m = bangCmms(ss, 'May', ['Ma', 'Ten']);
    var o = function (b, r, k) { return b.h[k] === undefined ? '' : boNhay(tgStr(r[b.h[k]])); };
    var chuyen = ch.rows.filter(function (r) { return s(o(ch, r, 'Ma')) && (ch.h.HoatDong === undefined || s(o(ch, r, 'HoatDong')) === '' || hd(o(ch, r, 'HoatDong'))); })
      .map(function (r) { return { ma: s(o(ch, r, 'Ma')).toUpperCase(), ten: catChu(o(ch, r, 'Ten'), 160), tenZh: catChu(o(ch, r, 'TenZh'), 160), maHT: catChu(o(ch, r, 'MaHT'), 40), viTri: catChu(o(ch, r, 'ViTri'), 60) }; });
    var may = m.rows.filter(function (r) { return s(o(m, r, 'Ma')) && !(m.h.Xoa !== undefined && s(o(m, r, 'Xoa')) && hd(o(m, r, 'Xoa'))); })
      .map(function (r) { return { ma: s(o(m, r, 'Ma')).toUpperCase(), ten: catChu(o(m, r, 'Ten'), 160), tenPhu: catChu(o(m, r, 'TenPhu'), 160), nhom: catChu(o(m, r, 'Nhom'), 60),
        chuyen: s(o(m, r, 'Chuyen')) ? maChuyenCmms(o(m, r, 'Chuyen')) : '', maHT: catChu(o(m, r, 'MaHT'), 40), hoatDong: m.h.HoatDong === undefined || s(o(m, r, 'HoatDong')) === '' || hd(o(m, r, 'HoatDong')) ? 1 : 0 }; });
    kq = { lienKet: true, chuyen: chuyen, may: may, luc: thoiGianStr() };
  } catch (e) { return { lienKet: true, loi: String((e && e.message) || e), chuyen: [], may: [] }; }
  try { cache.put('CMMS_MAY2', JSON.stringify(kq), 600); } catch (e) { /* quá lớn thì thôi */ }
  return kq;
}

// ===================== Bảng chương trình PLC theo chuyền =====================
var NHOM_PLC = ['Chương trình PLC', 'PLC程序'];
// Chuyền sản xuất có bảng chương trình PLC, theo thứ tự người dùng đưa
var CHUYEN_PLC_MAU = ['01', '02', '03', '04', '09', '10', '15', '21', '23', '06', '08', '12', '17', '18', '16', '13'];
function sachCPLC(x) { return { id: x.id, ma: x.ma, ghiChu: x.ghiChu, thuTu: x.thuTu }; }
function taoChuyenPLC() {
  var bay = thoiGianStr();
  themNhieu('ChuyenPLC', CHUYEN_PLC_MAU.map(function (m, i) {
    return thanhDong('ChuyenPLC', { id: 'PL' + m, ma: m, ghiChu: '', thuTu: i + 1, hoatDong: 1, capNhat: bay, opId: '' });
  }));
  return docBang('ChuyenPLC');
}
// Nâng cấp từ v1.2.0: bảng chương trình đã tải lên được gắn với chuyền MÁY IN (CV06…).
// Chuyển sang chuyền PLC cùng mã (tạo thêm nếu thiếu) để người dùng khỏi tải lại file.
function doiBangMayCu(dsPLC) {
  var bm = docBang('BangMay'), coPLC = dsIdCo(dsPLC), cvIn = null;
  bm.forEach(function (x) {
    if (coPLC[x.chuyen]) return;
    cvIn = cvIn || docBang('Chuyen');
    var c = cvIn.filter(function (v) { return v.id === x.chuyen; })[0];
    if (!c) return;
    var dich = dsPLC.filter(function (v) { return v.ma === c.ma; })[0];
    if (!dich) {
      dich = { id: 'PL' + c.ma.replace(/[^0-9A-Za-z]/g, ''), ma: c.ma, ghiChu: '', thuTu: dsPLC.length + 1, hoatDong: 1, capNhat: thoiGianStr(), opId: '' };
      if (coPLC[dich.id]) dich.id = idMoi('PL', coPLC);
      themNhieu('ChuyenPLC', [thanhDong('ChuyenPLC', dich)]); dsPLC.push(dich); coPLC[dich.id] = 1;
    }
    var truoc = congKhai(x);
    x.chuyen = dich.id; x.capNhat = thoiGianStr();
    suaDong('BangMay', x._r, thanhDong('BangMay', x));
    ghiNhatKy('nang_cap', 'BangMay', x.id, truoc, congKhai(x));
  });
  return dsPLC;
}
// Địa chỉ PLC viết hoa, bỏ dấu cách: "m 570" và "M570" là một
function chuanDiaChi(v) { return s(v).toUpperCase().replace(/\s+/g, '').slice(0, 40); }
function sachGCP(x) { var o = congKhai(x); o.dichTay = docJson(x.dichTay, {}); return o; }
function luuGhiChuPLC(p, op) {
  var ds = docBang('GhiChuPLC');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, ghiChuPLC: sachGCP(t) }; }
  var cv = timChuyenPLC(p.chuyen), dc = chuanDiaChi(p.diaChi), nd = catNhieuDong(p.noiDung, 1000);
  if (!dc) throw loi('TRONG', 'Nhập địa chỉ · 请输入地址');
  if (!nd) throw loi('TRONG', 'Nhập nội dung ghi chú · 请输入备注内容');
  var x = { id: op ? maTuOp('GP', op) : idMoi('GP', dsIdCo(ds)), chuyen: cv.id, diaChi: dc, noiDung: nd };
  var dichTay = {};
  apDich(x, null, p, 'noiDung', 'noiDungDich', dichTay);
  x.dichTay = Object.keys(dichTay).length ? JSON.stringify(dichTay) : '';
  x.lucTao = thoiGianStr(); x.opId = op || ''; x.xoa = 0;
  themNhieu('GhiChuPLC', [thanhDong('GhiChuPLC', x)]);
  var sau = sachGCP(x);
  ghiNhatKy('tao', 'GhiChuPLC', x.id, null, sau);
  return { ghiChuPLC: sau };
}
// Xoá một lần ghi nhầm: chỉ đánh dấu, lần ghi trước đó tự thành ghi chú hiện tại
function xoaGhiChuPLC(p) {
  var ds = docBang('GhiChuPLC'), x = ds.filter(function (t) { return t.id === s(p.id); })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy ghi chú · 找不到备注');
  if (x.xoa) return { id: x.id, dup: true };
  var truoc = sachGCP(x);
  x.xoa = 1;
  suaDong('GhiChuPLC', x._r, thanhDong('GhiChuPLC', x));
  ghiNhatKy('xoa', 'GhiChuPLC', x.id, truoc, null);
  return { id: x.id };
}
function timChuyenPLC(id) {
  var cv = docBang('ChuyenPLC').filter(function (c) { return c.id === s(id) && c.hoatDong; })[0];
  if (!cv) throw loi('KHONG_THAY', 'Không thấy chuyền · 找不到产线');
  return cv;
}
function luuChuyenPLC(p, op) {
  var ds = docBang('ChuyenPLC');
  if (op) { var t = ds.filter(function (x) { return x.opId === op; })[0]; if (t) return { dup: true, chuyenPLC: sachCPLC(t) }; }
  var ma = catChu(p.ma, 20);
  if (!ma) throw loi('TRONG', 'Nhập mã chuyền · 请输入产线编号');
  var cu = s(p.id) ? ds.filter(function (x) { return x.id === s(p.id); })[0] : null;
  if (s(p.id) && !cu) throw loi('KHONG_THAY', 'Không thấy chuyền · 找不到产线');
  var trung = ds.filter(function (x) { return x.hoatDong && x.ma.toLowerCase() === ma.toLowerCase() && (!cu || x.id !== cu.id); })[0];
  if (trung) throw loi('TRUNG', 'Đã có chuyền ' + ma + ' · 产线已存在');
  var truoc = cu ? congKhai(cu) : null;
  var x = cu || { id: op ? maTuOp('PL', op) : idMoi('PL', dsIdCo(ds)), thuTu: ds.length + 1 };
  x.ma = ma; x.ghiChu = catChu(p.ghiChu, 200);
  x.hoatDong = p.hoatDong === undefined ? 1 : (hd(p.hoatDong) ? 1 : 0);
  if (!x.hoatDong && docBang('BangMay').some(function (b) { return !b.xoa && b.chuyen === x.id; })) throw loi('CON_BANG', 'Chuyền còn bảng chương trình, gỡ bảng trước · 产线仍有程序表');
  x.capNhat = thoiGianStr(); x.opId = op || x.opId || '';
  if (cu) suaDong('ChuyenPLC', cu._r, thanhDong('ChuyenPLC', x)); else themNhieu('ChuyenPLC', [thanhDong('ChuyenPLC', x)]);
  ghiNhatKy(cu ? 'sua' : 'tao', 'ChuyenPLC', x.id, truoc, x);
  return { chuyenPLC: sachCPLC(x) };
}
// Nhóm tài liệu riêng cho bảng chương trình; bản cũ chưa có thì tạo thêm (không đụng nhóm người dùng đã đặt)
function nhomPLC() {
  var ds = docBang('NhomTL'), x = ds.filter(function (n) { return n.ten === NHOM_PLC[0]; })[0];
  if (x) {
    if (!x.hoatDong) { x.hoatDong = 1; x.capNhat = thoiGianStr(); suaDong('NhomTL', x._r, thanhDong('NhomTL', x)); }
    return x.id;
  }
  var id = idMoi('NH', dsIdCo(ds));
  themNhieu('NhomTL', [thanhDong('NhomTL', { id: id, ten: NHOM_PLC[0], tenZh: NHOM_PLC[1], thuTu: ds.length + 1, hoatDong: 1, capNhat: thoiGianStr(), opId: '' })]);
  return id;
}
function taiBangMay(p, op) {
  var ds = docBang('BangMay');
  if (op) {
    var t = ds.filter(function (x) { return x.opId === op; })[0];
    if (t) return { dup: true, bangMay: congKhai(t) };
  }
  var cv = timChuyenPLC(p.chuyen);
  var cu = ds.filter(function (x) { return !x.xoa && x.chuyen === cv.id; })[0];
  // Tải lại cho chuyền đã có bảng → phiên bản mới của cùng tài liệu (bản cũ vẫn xem lại được ở mục Tài liệu)
  var tl = taiLenTL({ maTL: cu ? cu.maTL : '', ten: 'Bảng chương trình ' + cv.ma, tenDich: cv.ma + '号线PLC程序表', nhom: nhomPLC(),
    tenTep: p.tenTep, mime: p.mime, b64: p.b64, the: ['PLC', cv.ma] }, op).taiLieu;
  var x = cu || { id: op ? maTuOp('BM', op) : idMoi('BM', dsIdCo(ds)), chuyen: cv.id, maTL: tl.maTL };
  x.capNhat = thoiGianStr(); x.opId = op || x.opId || ''; x.xoa = 0;
  if (cu) suaDong('BangMay', cu._r, thanhDong('BangMay', x)); else themNhieu('BangMay', [thanhDong('BangMay', x)]);
  ghiNhatKy(cu ? 'sua' : 'tao', 'BangMay', x.id, cu ? congKhai(cu) : null, x);
  return { bangMay: congKhai(x), taiLieu: tl };
}
function xoaBangMay(p) {
  var ds = docBang('BangMay'), x = ds.filter(function (b) { return b.id === s(p.id); })[0];
  if (!x) throw loi('KHONG_THAY', 'Không thấy bảng chương trình · 找不到程序表');
  if (x.xoa) return { id: x.id, dup: true };
  var truoc = congKhai(x);
  x.xoa = 1; x.capNhat = thoiGianStr();
  suaDong('BangMay', x._r, thanhDong('BangMay', x));
  ghiNhatKy('xoa', 'BangMay', x.id, truoc, null);
  return { id: x.id };
}
// Dịch một dòng khi người dùng bấm (bảng chương trình hàng chục nghìn dòng, dịch sẵn hết sẽ vượt hạn mức Google Dịch).
// Chữ Trung → tiếng Việt, chữ Việt → tiếng Trung (dichChu tự nhận ra).
function dichMotDong(p) {
  var t = catNhieuDong(p.text, 2000);
  if (!t) throw loi('TRONG', 'Không có chữ để dịch · 没有可翻译的内容');
  var d = dichChu(t);
  if (!d) throw loi('DICH', 'Google Dịch đang lỗi hoặc hết hạn mức hôm nay, thử lại sau · 翻译暂不可用');
  return { dich: d };
}

// ===================== Cài đặt =====================
// Chạy tay một lần sau khi dán mã. Chạy lại không tạo trùng.
function caiDatBanDau() {
  Object.keys(BANG).forEach(trang);
  if (!docBang('NguoiDung').length) {
    themNhieu('NguoiDung', [thanhDong('NguoiDung', { id: 'U001', ten: 'Chủ app', pinHash: bamPin('111111'), hoatDong: 1, ngayTao: thoiGianStr() })]);
  }
  if (!docBang('NhomTL').length) taoNhomMau();
  if (!docBang('CauHinhMay').length) taoCauHinhMau();
  if (!docBang('Chuyen').length) taoChuyenMau();
  if (!docBang('ChuyenPLC').length) taoChuyenPLC();
  return 'Đã cài đặt. PIN mặc định 111111 — đổi ngay trong app.';
}
// Thử Google Dịch (chạy tay trong Apps Script để cấp quyền dịch)
function thuDich() { return [dichChu('Kiểm tra áp suất meniscus'), dichChu('更换墨水过滤器')]; }
