# Tạo file Excel THỬ giống bố cục bảng mật khẩu của người dùng (chỉ dữ liệu TEST, không có mật khẩu thật)
import openpyxl
from openpyxl.styles import PatternFill
from openpyxl.styles.colors import Color
wb = openpyxl.Workbook()
ws = wb.active; ws.title = 'Chuyền sản xuất'
ws['A3'] = 'TEST 越南工厂主机密码'
ws.append([])
ws['A5'] = '序号'; ws['B5'] = '机台号 Chuyền Sản xuất'; ws['C5'] = '类别'; ws['D5'] = 'Chuyền sản xuất'; ws['I5'] = 'Máy đóng gói'
ws.merge_cells('D5:H5'); ws.merge_cells('I5:L5')
for c, v in zip('DEFGHIJKL', ['处理方式', 'Mật khẩu đọc chương trình', 'Mật khẩu ghi chương trình', 'Địa chỉ IP', 'Ghi chú', 'Máy số 1', 'Máy số 2', 'Địa chỉ IP', 'Ghi chú']):
    ws[c + '6'] = v
xanh = PatternFill('solid', fgColor='FF92D050')
xanh_theme = PatternFill('solid', fgColor=Color(theme=9, tint=0.6))  # accent6 (xanh lá ở theme Office) nhạt
vang = PatternFill('solid', fgColor='FFFFFF00')
r = 7
for cv in ['VKY06', 'VKYC04']:
    start = r
    for i, loai in enumerate(['触摸屏', '电视屏', '运动控制', 'PLC 1', 'PLC 2', 'PLC 3']):
        ws.cell(r, 1, float(r - 6)); ws.cell(r, 3, loai); ws.cell(r, 4, '读取再修改')
        if loai in ('触摸屏', '运动控制'):
            ws.cell(r, 5, 'TEST-d%d' % r).fill = xanh; ws.cell(r, 6, 'TEST-g%d' % r).fill = xanh_theme if cv == 'VKY06' else vang
        if loai == '电视屏':
            ws.cell(r, 5, '/'); ws.cell(r, 6, '/')
        if loai == 'PLC 1':
            ws.cell(r, 6, 'TEST-p%d' % r); ws.cell(r, 7, '192.168.0.%d' % r)
        if loai == '触摸屏' and cv == 'VKY06':
            ws.cell(r, 9, 'TEST-dg1').fill = xanh; ws.cell(r, 10, 'TEST-dg2'); ws.cell(r, 11, '192.168.9.9')
        r += 1
    ws.cell(start, 2, cv); ws.merge_cells(start_row=start, start_column=2, end_row=r - 1, end_column=2)
w2 = wb.create_sheet('Mật khẩu khác')
w2['A1'] = 'TEST VKY13 包装机'
w2.append(['机台', 'HMI 账号', 'HMI 密码', 'PLC 密码', '运动控制密码'])
w2.append(['1#包装机', 'TEST-user', 'TEST-h1', 'TEST-plc1', 'TEST-m1'])
w2.append(['2#包装机', 'TEST-user', 'TEST-h2', '/', ''])
wb.save('TEST-mat-khau.xlsx')
print('ok')
