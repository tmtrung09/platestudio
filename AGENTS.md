# Quy tắc hệ thống và phát triển Plate Studio

## Mục đích và cách duy trì file

- `AGENTS.md` là bộ quy tắc của hệ thống và cách phát triển hệ thống theo yêu cầu
  người dùng. Không dùng file làm nhật ký trao đổi/công việc hoặc báo cáo tiến độ;
  không ghi ngày giao việc, diễn biến triển khai, commit, kết quả QA từng lượt hay
  trạng thái một sự cố cụ thể.
- Chuyển yêu cầu bằng ngôn ngữ tự nhiên thành quy tắc chuyên nghiệp: rõ phạm vi,
  hành vi bắt buộc và điều kiện kiểm chứng. Giữ đúng ý nghĩa; không tự thêm nghiệp
  vụ, mở rộng phạm vi hoặc biến ví dụ/dữ liệu một lần giao việc thành quy tắc chung.
- Xem xét mỗi yêu cầu để nhận diện quy tắc mới hoặc quy tắc cần sửa. Chỉ cập nhật
  khi có nội dung như vậy, không ghi mọi câu hỏi/câu trả lời/thao tác. Đề xuất chưa
  được người dùng chấp thuận không phải quy tắc của hệ thống.
- Thêm quy tắc bằng gạch đầu dòng trong nhóm chức năng phù hợp. Gộp nội dung trùng;
  yêu cầu mới thay thế yêu cầu cũ thì sửa quy tắc cũ, không chồng các phiên bản hoặc
  kể lại quá trình thay đổi. Giữ các quy tắc khác còn hiệu lực.
- Cập nhật quy tắc và kiểm thử hồi quy liên quan trong cùng lượt thay đổi, trước
  kiểm tra/bàn giao. Thay đổi chỉ liên quan tài liệu không cần tạo tính năng hoặc
  chạy QA ứng dụng chỉ để ghi một quy tắc.
- Người dùng không phải nhắc lại các quy tắc đã thống nhất khi yêu cầu tính năng
  hoặc màn hình mới. Áp dụng ngay từ thiết kế trong phạm vi tương ứng.

## Hợp đồng UX dùng chung

### Nhận diện, tìm kiếm và chọn dữ liệu

- Trong Điều phối xưởng và mọi luồng liên thông, luôn hiển thị danh sách chọn
  bằng ảnh cho model, biến thể, part và file 3MF. Hiện ảnh cả trước và sau khi
  chọn, kể cả trong hộp thoại. Ưu tiên ảnh riêng của biến thể, dùng ảnh model
  nếu thiếu. File chuẩn dùng ảnh plate thật. Không thay thư viện bằng ô chọn
  chỉ có tên. Kiểm tra các bộ chọn bằng ảnh trên desktop và điện thoại.

- Bộ chọn model/sản phẩm/part/biến thể có nhiều mục phải có tìm kiếm ngay trong
  nơi chọn, không dùng dropdown chỉ có tên để duyệt thư viện. Dùng tìm kiếm chung
  hỗ trợ tiếng Việt có/không dấu theo tên và thuộc tính liên quan như biến thể,
  part, danh mục; có số kết quả và trạng thái không tìm thấy.
- Mục có ảnh phải có thumbnail trong kết quả và phần đã chọn. Ảnh thiếu/lỗi dùng
  fallback cùng kích thước, giữ tên/nhãn/thao tác. Không tạo ảnh giả thay dữ liệu
  thật; lazy-load, giới hạn kết quả với thư viện lớn và có đường xem tiếp.
- Hiển thị đủ tên model và biến thể để phân biệt. Model không biến thể vẫn chọn
  được; không tự chọn model đầu tiên hoặc biến thể thay người dùng.
- Cùng loại công việc dùng chung danh sách/tìm kiếm/sắp xếp. Ưu tiên danh mục,
  bộ lọc/nhãn thay vì tách tab/màn hình chỉ vì thêm thuộc tính. Việc tách phải có
  lý do về luồng công việc.
- Chọn màu nhựa trong nhập tay, khay máy, đối chiếu/khai báo mẻ, AI và đổi màu theo
  đơn dùng bộ chọn chung dạng lưới ô màu: ô màu lớn kèm tên/hãng/mã và dấu chọn,
  giữ màu gốc/chưa chỉ định thành lựa chọn riêng. Tìm không dấu theo tên/hãng/chất liệu/mã, số
  kết quả và trạng thái không khớp. Giữ chưa chỉ định, không tự chọn; hỗ trợ bàn
  phím bốn hướng/Escape/chạm 44px. Menu không bị vùng cuộn cắt hoặc làm mất nháp/focus/ảnh.
  Native select còn lại có color-scheme và nền/chữ option theo theme, không trắng
  trên trắng. Kiểm thử: `tools/filament-picker-qa.mjs`.
- Các thư viện Đơn, Plate, Project, Màu nhựa và Model có tìm kiếm không dấu cạnh
  tiêu đề trên desktop, xuống hàng an toàn trên mobile, lọc theo thuộc tính người
  dùng nhìn thấy; không chỉ đồng bộ CSS mà thiếu tìm kiếm dữ liệu.

### Tương tác, trạng thái và bảo toàn dữ liệu

- Gõ/chọn/thêm dòng/đổi số lượng không dựng lại toàn bộ dialog. Giữ nội dung đang
  nhập, truy vấn, focus/caret, cuộn và ảnh đã tải; chỉ cập nhật vùng thay đổi.
- Số lượng có giới hạn hợp lệ và thao tác chạm thuận tiện; dùng − / nhập / + khi
  chỉnh lặp lại. Nút chính/control cảm ứng có vùng bấm tối thiểu 44×44px; icon/ô
  đánh dấu có thể nhỏ hơn vùng bấm để không lấn ảnh hoặc nội dung.
- Form dài có vùng cuộn rõ, nút lưu/đóng luôn tiếp cận được, không che nội dung/
  bàn phím hoặc tràn ngang. Kiểm tra Tab/Enter/Escape/focus/hover/active; control
  ghép chỉ có một vòng focus, không viền chồng viền.
- Lưu/thêm/upload có phản hồi thật: đang xử lý, thành công, thất bại, thử lại.
  File lên Storage chưa có nghĩa bản ghi nghiệp vụ đã lưu. Chỉ báo lưu cloud sau
  xác nhận server; lỗi phụ không xóa kết quả đã lưu.
- Tạo đơn và phân bổ Plate chỉ báo đã lưu trên thiết bị sau khi đơn, Plate,
  part và hàng chờ đồng bộ cần thiết đã được ghi. Lỗi ghi toàn bộ hoặc một phần
  giữ giỏ hàng và nháp, không để bản ghi dang dở hoặc gửi thông báo tạo đơn.
  Xác nhận lặp và thử lại không tạo thêm đơn. Guard: `tools/order-production-qa.mjs`.
- Thao tác nội bộ không làm mất thay đổi chưa lưu; rời form giữ nháp hoặc cảnh
  báo bỏ thay đổi. Xóa có xác nhận/khả năng phục hồi phù hợp; không xóa model
  nguồn khi chỉ xóa sản phẩm ghép hoặc gỡ nhãn.
- Kiểm tra tạo → sửa → lưu → tải lại → đọc cloud. Tách thời điểm nghiệp vụ khỏi
  upload/sync; cạnh tranh giữa thiết bị không ghi đè hoặc dọn nhầm dữ liệu đang dùng.
- Chọn nhiều desktop theo Windows: Ctrl + click bật/tắt từng mục, Shift + click
  chọn dải từ mục neo, Ctrl + Shift + click cộng dải. Dải theo thứ tự hiển thị sau
  lọc/sắp xếp; phím bổ trợ không đồng thời mở chi tiết.
- Trong chọn nhiều thư viện, Esc hủy chọn, Delete mở xóa có xác nhận, trừ khi nhập
  liệu/ở dialog. Có hành động hàng loạt cho trạng thái hợp lệ, gồm “Bỏ qua”; không
  áp dụng lên mục hoàn tất, phản hồi số lượng đã đổi. Cảm ứng có nút/chế độ chọn
  nhiều riêng, không phụ thuộc bàn phím.
- Thanh số mục chọn/thao tác hàng loạt ghim trong vùng cuộn, luôn thấy khi lướt;
  có nền/độ nổi tách nội dung, không che header an toàn. Mobile bọc nút, không tràn
  ngang; hướng dẫn phím tắt không chiếm dòng riêng.

### Mật độ thông tin, control và icon

- Giao diện điện thoại được thiết kế từ luồng thao tác mobile, có lớp trình bày
  riêng với desktop; không lấy thu nhỏ hoặc xếp lại màn hình desktop làm thiết kế
  mobile. Hai lớp dùng chung dữ liệu, định danh, quyền, nghiệp vụ, lưu/đồng bộ và
  nhận diện; không nhân đôi hệ thống xử lý. Kiểm tra từng luồng thực trên điện
  thoại, gồm bàn phím, vùng an toàn, cuộn, nút chính và nháp, cùng hồi quy desktop.
- Phạm vi mobile bao phủ toàn bộ hệ thống: điều hướng, mọi trang chức năng,
  biểu mẫu tạo/sửa, chi tiết, bộ chọn, camera, thông báo, tài khoản và các trang
  custom/khách hàng. Không coi chuyển riêng một trang hoặc vá CSS vài màn là
  hoàn tất. Kiểm kê đường vào và quyền của từng luồng; cách trình bày có thể
  khác theo công việc nhưng phải giữ cùng nhận diện, trạng thái và thao tác.

- Xanh lá của màn đăng nhập là màu chủ đạo và điểm nhấn nhận diện, không phủ
  xanh toàn bộ nền, thẻ và control. Trang làm việc phối nền trung tính với
  phân cấp bề mặt sáng/tối; màu trạng thái và điểm nhấn phụ phải phân biệt
  rõ theo ngữ cảnh. Giữ màu nhựa và ảnh thật; kiểm tra tương phản và mobile.
  Guard: `tools/forest-theme-qa.mjs`.

- Nút, ô nhập/bộ chọn, thẻ, panel, thanh công cụ, menu và hộp thoại trên toàn
  Plate Studio phân biệt bằng các lớp màu nền, không dùng border hoặc bóng inset
  làm đường bao thường trực. Mục đang chọn có nền nhấn và nhãn/dấu chọn phù hợp;
  lỗi và disabled vẫn nhận diện được. Giữ focus bàn phím rõ, một vòng cho control
  ghép, chế độ tương phản cao, màu dữ liệu/ảnh thật và đồ họa trạng thái; icon phụ
  vẫn không có nền. Áp dụng cả Tạo đơn custom và trang khách, hai theme và mobile.
  Guard: `tools/surface-qa.mjs` và các QA họ thành phần liên quan.

- Giao diện toàn hệ thống gọn: tiêu đề, khoảng cách trang, thẻ, thống kê và điều
  hướng nhất quán trên desktop/mobile, light/dark. Không zoom/transform:scale toàn
  trang; giữ tỷ lệ ảnh, vùng cuộn, dữ liệu và hành vi lưu/sync. Ô nhập mobile giữ
  chữ 16px để tránh Safari tự zoom. Guard: `tools/density-qa.mjs`.
- Không lặp tên trang/nhãn nhóm/số lượng/thao tác đã rõ ở vị trí kế cận. Bỏ phần
  dư thừa phải quét cả họ header/toolbar, giữ điểm nhận diện và hành động chính.
  Tiêu đề gồm tên và mô tả ngắn, không liệt kê lại menu/thẻ/bộ lọc.
- Nhãn stepper/nút/chip/nhóm ngắn. Chỉ giữ mô tả làm rõ hệ quả quan trọng như ảnh
  hưởng tồn, khả năng hoàn tác, quyền hoặc điều kiện thao tác.
- Hàng chờ/trạng thái nền phụ nằm gọn trong toolbar/chip cạnh luồng liên quan,
  có số lượng/trạng thái thật/một hành động chính; không tự chiếm cả hàng ngang.
- Control cùng toolbar có cùng chiều cao/bán kính/vùng chạm; không trộn kích thước
  mặc định của select, button, menu ba chấm, tìm kiếm và chip.
- Trên mobile, tiêu đề mục thu gọn có khoảng đệm ngang; nút tác vụ Trang chủ
  phân biệt rõ với nền thẻ. Thẻ Bao bì xếp số đã sẵn sàng cạnh minh họa với
  khoảng cách rõ giữa số và nhãn. Thanh Báo cáo mẻ giữ ô sắp xếp vừa nội dung
  và đặt hành động Gemini cùng hàng khi đủ chỗ. Guard: `tools/mobile-layout-qa.mjs`.
- Nội dung nút hành động phải căn giữa theo cả hai chiều, kể cả nút có chiều rộng
  tối thiểu, giãn rộng hoặc nhãn xuống dòng. Nút có icon và chữ căn giữa cả cụm;
  không chèn khoảng trắng để căn chữ. Chỉ căn trái khi nút là dòng danh sách/menu
  có chủ đích, bằng override rõ ràng. Kiểm thử vị trí nội dung thực ở trạng thái
  thường, hover, active, focus và disabled trên mobile/desktop, light/dark.
- Tạo đơn trên điện thoại dùng thanh tìm kiếm và bộ lọc danh mục thu gọn
  để ưu tiên danh sách sản phẩm. Bỏ tiêu đề phụ và tab đánh số. Nút “Thanh toán”
  mở bước xem lại đơn, có đường về danh sách sản phẩm và giữ nguyên nháp.
  Guard: `tools/mobile-workspace-qa.mjs`.
- Bộ đếm số lượng − / số / + trong form Tạo đơn, gồm thẻ chọn model và giỏ
  hàng, có nền liền mạch; nhãn số không có ô nền sáng riêng. Giữ căn giữa,
  tương phản, vùng chạm và hành vi tăng/giảm ở cả hai theme. Guard:
  `tools/order-stepper-qa.mjs`.
- Không dùng emoji hệ thống cho icon thao tác/trạng thái mới. Khi sửa họ giao diện,
  thay emoji còn thấy của chính họ bằng SVG từ primitive icon chung để nét/kích
  thước/màu đồng nhất.
- Nút phụ chỉ có icon (sửa/đóng/làm mới/bỏ mục/sao chép/chuyển trang, tháng, thứ tự)
  dùng `.btn-icon-only`: SVG căn giữa, không nền/viền/vòng sáng/bóng hoặc dịch chuyển
  của nút có chữ trong mọi theme và hover/active. Giữ vùng bấm 44×44px, tên truy
  cập, focus và disabled. Không tự chuyển nút có chữ, nút chính, stepper, nút chụp
  hoặc điều hướng riêng chỉ vì chứa icon. Guard: `tools/icon-actions-qa.mjs`.
- Thẻ tóm tắt không lặp mọi tên model thành nhiều chip. Dùng thumbnail stack, số
  model/sản phẩm, xem chi tiết; chỉ hiện từng tên khi mở chi tiết hoặc cần ra quyết định.
- Mỗi trang chức năng có thẻ thông tin đầu trang theo cùng ngôn ngữ thiết kế,
  với đồ họa động riêng phù hợp công việc của trang. Tận dụng thẻ sẵn có, không
  chồng thêm tiêu đề/mô tả trùng. Đồ họa không che chữ/control, không giả số liệu
  nghiệp vụ; hỗ trợ light/dark, mobile và reduced-motion.
- Hướng dẫn và Bố cục là công cụ phụ, đặt ngoài thẻ thông tin trong vùng tùy
  chọn trang có mức nhấn thấp; thẻ ưu tiên nội dung và hành động chính.
- Thiết kế thẻ thông tin phải có demo đủ các trang để người dùng duyệt trước
  khi áp dụng vào giao diện chính; demo ghi rõ minh họa và không ghi dữ liệu xưởng.

### Tìm kiếm, ảnh và thời gian

- Tìm kiếm chung kế thừa Tiến độ in: SVG nhỏ, cao tối thiểu 42px, nền gọn, focus
  rõ. Đặt cạnh tiêu đề/toolbar khi an toàn, không tự thêm hàng.
- Tìm kiếm trong vùng làm việc lớn nghỉ ở dạng gọn, bung khi focus/nhập; không
  đẩy nội dung, mất truy vấn/focus hoặc che control. Toàn bộ vỏ gọn tối thiểu
  44×44px và bấm được; click vỏ/icon focus input, không để input rộng 0 làm mất tương tác.
- Lưới ảnh dùng tỷ lệ khung thống nhất, canh giữa bằng object-fit phù hợp, không
  viền/nền sáng gây đứt đoạn ở dark mode; áp dụng ảnh dọc/ngang/thiếu/lỗi.
- Ảnh trong thư viện báo cáo mẻ phủ sát mép thẻ, không nhận khoảng đệm của thẻ
  thông tin chung; điện thoại xếp hai ảnh mỗi hàng. Thông tin và thao tác chính
  nằm ở chân thẻ, không chồng các nút lên ảnh. Bỏ qua/Xoá nằm trong menu phụ có
  vùng chạm 44px, đóng bằng Escape/bấm ngoài và trả focus; Xoá giữ xác nhận và
  khả năng khôi phục. Nhãn trạng thái dùng nền phẳng, không viền/đổ sáng.
  Header mobile dành chiều cao thực cho logo, công cụ và vùng an toàn; nội dung
  và thanh chọn nhiều không nằm sau các nút cố định khi cuộn. Giữ trạng thái, chọn nhiều,
  thao tác 44px, ảnh thiếu/lỗi và thứ tự dữ liệu. Guard: `tools/batch-gallery-qa.mjs`.
- Hàng công việc theo model, kể cả nhóm plate/màu, có thumbnail thật khi có dữ
  liệu; ảnh lỗi giữ khung fallback, tên và bố cục.
- Công việc theo khoảng ngày ưu tiên lịch trực quan chọn khoảng, phân biệt ngày
  có/thiếu dữ liệu; không chỉ dùng hai ô ngày rời nếu lịch truyền được trạng thái.
- Lịch chọn ngày dùng khung có giới hạn chiều rộng gọn, co theo vùng chứa trên
  mobile; không kéo giãn theo toàn hàng của trang. Ô ngày có chiều cao ổn định,
  không dùng aspect-ratio vuông khiến chiều cao tăng theo chiều rộng màn hình.
  Giữ đủ tuần, chọn khoảng, dấu có/thiếu dữ liệu và thao tác tháng/đóng; không
  cắt hàng cuối hoặc thay đổi dữ liệu báo cáo để thu gọn. Áp dụng chung cho lịch
  Bán hàng, lịch sử bán và bù ngày. Guard: `tools/sales-calendar-qa.mjs`.
- Lịch chọn khoảng trên Bán hàng mở thành pop-up neo ngay nút “Khoảng ngày”,
  không thêm hàng hoặc đẩy bố cục trang. Canh trong viewport, đổi hướng khi
  thiếu chỗ và cuộn bên trong trên màn hình thấp; không bị vùng cuộn cắt.
  Có nút đóng, Esc/click ngoài và trả focus phù hợp. Mở/đổi tháng/đóng không
  dựng lại dữ liệu trang, không đổi kỳ đã áp dụng hoặc mất nháp chọn khoảng.
- Lọc lịch sử nêu rõ khoảng xem, có đường về toàn bộ dữ liệu, không làm rỗng/xóa
  nguồn khi đổi tag. Tháng/ngày đồng bộ để tránh giao nhau rỗng; khoảng tùy chọn
  chọn trên lịch. Tuần bắt đầu thứ Hai, 7/30 ngày gồm hôm nay. Biểu đồ cuộn tới mọi
  ngày, mở đoạn mới nhất, tôn trọng reduced-motion.
- Thư viện báo cáo mẻ không có lọc/timeline theo ngày. Giữ tìm kiếm/trạng thái/
  sắp xếp; không khôi phục ngày từ localStorage hoặc gửi điều kiện ngày lên cloud.
  Chỉ khôi phục khi người dùng yêu cầu thiết kế mới và đã kiểm thử lại.
- Phân trang thư viện báo cáo mẻ dùng nút số để chọn trực tiếp, đánh dấu trang
  hiện tại, rút gọn dải dài bằng dấu ba chấm và giữ bộ chọn số báo cáo mỗi trang.
  Nút số hỗ trợ bàn phím, vùng chạm 44×44px và xuống hàng an toàn trên mobile.
- Album ảnh gửi người ngoài dùng địa chỉ độc lập với trang chính, chỉ tải ảnh
  từ thiết bị và xem ảnh. Người có link đầy đủ được mở album mà không cần tài
  khoản hoặc đăng nhập. Chỉ hiện ảnh tải qua link và ảnh báo cáo mẻ được chủ
  xưởng chọn chia sẻ. Không mở camera, điều hướng tới trang chính hoặc trả dữ
  liệu báo cáo mẻ ngoài ảnh. Chủ xưởng có thể bỏ chia sẻ từng ảnh, đổi hoặc tắt
  link. Kiểm tra quyền theo link và xưởng ở server cho mọi thao tác ảnh. Guard:
  `tools/photo-album-qa.mjs`.
- Album ảnh xếp ảnh từ mới đến cũ theo mốc chụp có sẵn của báo cáo mẻ hoặc
  metadata ảnh gốc khi tải trực tiếp. Ảnh thiếu mốc hợp lệ nằm cuối. Phân trang
  và thứ tự khi trùng mốc không dựa vào lúc tải hoặc lúc thêm vào album. Guard:
  `tools/photo-album-order-qa.ts`.

## Khởi động, đồng bộ và camera

- Link đặt lại mật khẩu từ email mở form nhập và xác nhận mật khẩu mới cho mọi
  tài khoản. Dùng phiên khôi phục riêng, chỉ vào xưởng qua luồng đăng nhập thông
  thường; link hết hạn hoặc đã dùng hướng dẫn yêu cầu email mới. Lỗi lưu giữ
  nội dung để thử lại; chỉ báo đã đổi sau xác nhận server. Guard:
  `tools/password-recovery-qa.mjs`.
- Trong Phân quyền, admin được cấp quyền đặt mật khẩu cho thành viên của đúng
  xưởng được cấp trên Supabase. Server xác minh phiên, quyền admin theo xưởng và
  thành viên theo UUID mỗi lần lưu. Chặn tài khoản admin và tài khoản ngoài xưởng.
  Form hiện danh tính và yêu cầu xác nhận mật khẩu mới; giữ nháp khi lỗi, xóa
  khi đóng, chỉ báo thành công sau xác nhận Auth. Không lưu hoặc ghi log mật khẩu.
  Guard: `tools/staff-password-admin-api-qa.mjs`, `tools/staff-password-admin-ui-qa.mjs`.
- Phân quyền mở bằng danh sách tài khoản gọn, có tìm không dấu theo tên, email,
  vai trò và lọc theo trạng thái thành viên. Một lần chỉ bung chi tiết một tài
  khoản. Nhóm quyền theo nghiệp vụ; tìm/lọc và đổi vai trò giữ ô đang nhập.
  Giữ thao tác đặt mật khẩu trên đúng thẻ thành viên đủ quyền.

- Màn đăng nhập dùng nền xanh lá liền mạch giữa phần nhận diện và form; lời chào
  dùng kiểu chữ nhẹ, có đoạn nhấn nghiêng và diễn đạt đúng việc đăng nhập/tạo tài
  khoản. Điện thoại bỏ mô tả khẩu hiệu và dòng tên không gian làm việc; đồ họa máy
  in ở góc trên bên phải, không che logo, lời chào hoặc form. Giữ một tiêu đề chính,
  các thao tác tài khoản và vùng chạm/căn giữa. Guard: `tools/login-layout-qa.mjs`.

- Lời mời tạo lối tắt platedio có demo để duyệt trước khi tích hợp vào ứng dụng
  chính; hướng dẫn phù hợp thiết bị/trình duyệt và phân biệt thao tác mô phỏng
  với việc tạo lối tắt thật.
- Khi hỗ trợ cài đặt trực tiếp, nút thêm platedio mở hộp xác nhận của trình duyệt
  sau thao tác người dùng; thiết bị khác có hướng dẫn phù hợp. Không tự thêm
  hoặc báo đã cài trước xác nhận thực. Lời mời nhường loading, form và camera;
  có cách bỏ qua và không nhắc khi đang mở từ lối tắt.

- Khi mở trang mà giao diện chưa sẵn sàng, hiển thị màn hình loading có đồ họa
  động; đặt tên `platedio` bên dưới với chữ đậm, nét mạnh và in nghiêng. Thiết kế
  phải có demo và được người dùng duyệt trước khi tích hợp vào ứng dụng chính.
- Loading có hiệu ứng khi xuất hiện và rời màn hình. Cụm logo góc trên bên trái
  đồng bộ nhận diện `platedio`; sau khi loading rời và nội dung trang xuất hiện,
  cụm logo xuất hiện bằng hiệu ứng sượt ngang. Demo bao gồm toàn bộ trình tự này.
- Local-first: reload dựng từ cache gần nhất rồi sync thay đổi ở nền, không chặn
  thao tác để tải lại toàn bộ dữ liệu đã biết. Cache có version/migration/độ mới;
  server là nguồn xác nhận cuối cùng.
- Bấm biểu tượng đồng bộ để xem các tác vụ đang chạy và số thay đổi còn chờ xác
  nhận trong xưởng hiện tại. Danh sách cập nhật theo tác vụ thật, hỗ trợ bàn phím
  và đóng bằng Escape hoặc bấm ra ngoài.
- Trên cảm ứng, kéo xuống ở đầu vùng nội dung chính và thả sau khi qua ngưỡng để
  làm mới dữ liệu. Hiệu ứng bám theo lực kéo, báo lúc có thể thả và tôn trọng chế
  độ giảm chuyển động. Không bắt cử chỉ trong form, dialog hoặc vùng quẹt riêng.
  Guard: `tools/cloud-activity-qa.mjs`.
- Khởi động chỉ đánh dấu workspace sẵn sàng sau các bước bắt buộc; lỗi phải hạ
  trạng thái để cùng tài khoản thử lại được. Danh bạ quyền, chuyển ảnh cũ và việc
  bảo trì phụ không chặn hoặc đưa giao diện đã mở về đăng nhập. Tác vụ nền chỉ
  chạy sau khi phiên mở xong; kết quả phiên cũ không áp dụng sang tài khoản/xưởng
  mới. Giữ nháp/hàng chờ và quyền server. Guard: `tools/cloud-startup-qa.mjs`.
- Chỉ xoá model trên cloud theo danh sách đã xác nhận trong đúng xưởng. Cache thiếu,
  rỗng hoặc lỗi phải tải lại sau khi xử lý hàng chờ. Chặn lệnh xoá trực tiếp từ
  tab cũ và giữ model đã được thiết bị khác sửa. Guard: `tools/cloud-sync-qa.mjs`.
- Realtime không ghi đè mù local. Bản ghi có ID ổn định, revision/mốc server, cập
  nhật có điều kiện, tombstone và idempotency key. Offline lưu outbox bền vững,
  retry an toàn, có trạng thái chờ/lỗi/xung đột.
- RPC/trigger trả xung đột nghiệp vụ bằng SQLSTATE `PT409`, không tự phát
  `40001` vì PostgREST có thể retry giao dịch vô hạn. Giữ kiểm tra revision,
  quyền, receipt và nguyên tử; client nhận cả `PT409` lẫn mã cũ, giữ nháp/hàng
  chờ và dừng tự gửi lại để đối chiếu. Lỗi serialization thật không bị đổi mã.
  Guard: `tools/business-conflict-sql-qa.mjs` và QA lưu dữ liệu từng nghiệp vụ.
- Cache, nháp và hàng chờ nghiệp vụ gắn với tài khoản và xưởng. Khi chuyển phiên,
  chỉ tải dữ liệu của phạm vi tương ứng. Hàng chờ cũ thiếu định danh được giữ trên
  máy để đối chiếu, không tự gửi vào phiên mới.
- Chỉ ghi yêu cầu xoá theo ID được chọn trong thao tác nghiệp vụ của đúng xưởng.
  Thiếu bản ghi trên máy, cache rỗng hoặc trang báo cáo tải một phần không được
  tạo lệnh xoá. Giữ mốc đối chiếu để tải lại sau khi gửi hết hàng chờ. Máy chủ
  chặn lệnh xoá suy ra từ phiên bản cũ. Guard: `tools/production-sync-qa.mjs`,
  `tools/batch-upload-qa.mjs`.
- Đồng bộ đơn thường, Plate và part áp dụng cùng giao dịch, kiểm tra revision và
  dùng lại request ID khi thử lại. Sửa các trường độc lập của đơn giữ cả hai thay
  đổi. Sửa cùng trường giữ bản trên máy để người dùng đối chiếu. Bản cũ không
  phục hồi đơn đã xóa. Guard: `tools/production-sync-qa.mjs`.
- Camera là fast path độc lập, mở trực tiếp không đợi thư viện/lịch sử/ảnh. Chụp
  liên tiếp, lưu blob/metadata tối thiểu vào local ngay; nén/thumbnail/upload/liên
  kết chạy nền bằng queue bền vững. Không mất ảnh khi reload/mất mạng/đóng app.
- Camera có công tắc tùy chọn mở ngay khi vào web, mặc định tắt, lưu theo thiết
  bị + xưởng + tài khoản. Chỉ tự mở khi có quyền, trước tải dữ liệu cloud phụ;
  tắt được trong camera, không mở lại sau khi người dùng đóng trong cùng phiên.
  Có giới thiệu lần đầu gọn, không lấy focus hoặc che nút chụp/đóng; lỗi lưu tùy
  chọn giữ trạng thái cũ và phản hồi rõ. Guard: `tools/camera-startup-qa.mjs`.
- Tách “đã lưu trên máy”, “đang tải”, “đã lên Storage”, “đã gắn bản ghi”. Không đợi
  upload mới cho chụp tiếp; retry/resume chống trùng, chỉ dọn local sau xác nhận
  đầy đủ. Worker tối ưu theo chính sách đã thống nhất, không tự giảm chất lượng gốc.
- Tải delta/cursor/field cần dùng, tránh request tuần tự, phân trang thư viện lớn,
  cache thumbnail/lazy-load. Cache/preload app shell và camera khi mạng yếu; dữ
  liệu nền không tranh ưu tiên upload ảnh chờ.
- Service worker network-first online, cache fallback offline; PWA có shortcut
  `?capture=1`. Reload dùng RPC manifest so revision/số bản ghi, chỉ tải collection
  đổi và fallback REST an toàn khi migration chưa có.
- Blob camera lưu IndexedDB theo workspace + user trước upload, giữ reportId/
  image hash khi resume. Cho đóng camera sau lưu local bền vững, không cảnh báo
  rời trang cho ảnh IndexedDB đã giữ.
- Mỗi lần mở web tự quét/upload nền ảnh chưa được server xác nhận, không đòi mở
  camera hoặc bấm “Thử lại”. Retry backoff, đánh thức khi online/quay lại tab; nút
  thử lại là dự phòng. Tương thích queue cũ, không đổi ID/blob hoặc dọn sớm.
- Nhiều thiết bị cùng không upload được phải kiểm tra đường tải chung: Edge
  Function, token staff, Storage, ghi batch_reports. Không yêu cầu chụp lại/xóa dữ
  liệu trình duyệt; giữ local để retry sau khi dịch vụ được sửa.
- Upload upsert:true vào plate-media có đủ SELECT/INSERT/UPDATE giới hạn bucket
  và thư mục auth.uid(). Xác minh cả link staff qua Edge Function và tài khoản
  upload trực tiếp, migration live, ảnh cũ tự retry; không kết luận sửa xong chỉ
  bằng client hoặc tạo được bản ghi khi file vẫn lỗi.
- Âm chụp tùy chọn, không chặn camera/âm local mặc định khi metadata cloud chậm.
  Nạp mặc định độc lập, đổi âm riêng sau tải xong. QA mô phỏng cloud chậm/không
  phản hồi và chờ buffer bất đồng bộ.
- Thay đổi hiệu năng đo trước/sau, có guard cho thời gian tương tác từ cache, mở
  camera, chụp tới lần tiếp, sync/upload mạng chậm; thử offline → reload → online,
  hai thiết bị cùng sửa, retry/xóa.

## Không gian Sản xuất

### Liên thông Điều phối xưởng

- Lịch toàn xưởng gồm đơn tạo từ hai web và mẻ lẻ. Chỉ chủ xưởng được gửi
  lệnh quản lý từ Plate Studio. Chặn lệnh cũ, lặp hoặc nhầm mẻ, chờ máy chính
  xác nhận. Tải G-code phải kiểm tra quyền, máy và đúng lượt còn trong lịch.
- Chỉ nhập kho bộ đủ plate đã kiểm đạt, theo đúng model và biến thể. Tách
  hàng lỗi, hàng đã xuất và số đang chờ QC. Không tự ghi tồn KiotViet.
  Mỗi bộ đã xếp hoặc đã có trong kho chỉ bù một nhu cầu tương ứng.
  Khi đổi workspace, tài khoản hay mất đồng bộ, không dùng tồn cũ để trừ.

- Chỉ chủ xưởng duyệt lịch sau khi kiểm tra vật liệu và phiên bản lịch. Chờ máy
  chính xác nhận trước khi hiển thị đã duyệt. Yêu cầu cũ hoặc trùng không đặt
  thêm lượt. Đơn thử không được duyệt. Chỉ báo xong khi đúng phiên in đã kết
  thúc. Tiến độ in tách biệt với kiểm tra chất lượng và nhập thành phẩm.

- Chủ xưởng liên kết model và biến thể với một file trong thư viện model chuẩn.
  Tên file xác định liên kết. Mỗi yêu cầu chốt phiên bản nội dung để không dùng
  nhầm bản sửa. File đổi tên hoặc mất cần chọn lại.
- Người có quyền xếp plate có thể yêu cầu tính phương án cho nguyên bộ.
  Một file đủ một thành phẩm. Từ Cần in chỉ tính phần chưa xếp đủ bộ, giữ
  luồng chọn part nếu thiếu lẻ. Phương án không tự đặt lịch, trừ tồn hay tính đạt.
- Đồng bộ danh mục, yêu cầu và kết quả theo workspace. Giữ file, G-code và
  thông tin xác thực máy điều phối tại xưởng. Gửi lại cùng mã không tạo mẻ thứ hai.

### Điều hướng và nhu cầu in

- Hợp nhất Tiến độ in, Plate in, Nhắc part thiếu, Cần in lại trong Sản xuất:
  Cần in / Plate & máy / Tiến độ; không phân mảnh cùng công việc ở nhiều nơi.
- Cần in dùng danh sách/tìm kiếm chung, ghi nguồn theo đơn/ngoài đơn/QC/đối chiếu/
  bù hàng. Đơn chưa bắt đầu xuất hiện, đơn hủy không đề xuất. Mẻ in chờ đối chiếu
  không cộng vào nhu cầu mới.
- QC của pitem là lý do của thiếu đã có, không cộng trùng. SKU có gợi ý theo bán/
  tồn chỉ một hàng, người dùng chọn chính sách, không cộng hai mức. QC thiếu ID
  part/mất pitem giữ hàng cần kiểm tra, không đoán part.
- Làm mới gộp cập nhật xưởng và index bán khi có quyền KiotViet. Giữ ID model/
  biến thể/part/màu, tham chiếu pitem/đơn, chỉ xếp lượng chưa trong kế hoạch. Giữ
  quyền đọc từng nguồn/ghi riêng và đường xem tiếp.
- Plate & máy giữ thư viện plate, Lịch máy/Khay nhựa. Tiến độ có đơn/model/plate/
  ngoài đơn. Route cũ mở đúng góc nhìn; Back/Forward/reload giữ scope đơn/dự án,
  tìm kiếm và bộ lọc.

### Tiến độ in

- Trên điện thoại, đầu trang Tiến độ gọn, ba mục Sản xuất chia đều hàng khi
  có đủ quyền và vùng chạm tối thiểu 44px. Tách bộ lọc khỏi tổng tiến độ bằng
  khoảng cách rõ. Phần trăm và số part của đơn đi cùng thanh tiến độ để đọc
  trong một lượt nhìn. Kiểm tra ảnh render ở viewport 426×668, sáng và tối,
  cùng các màn hình hẹp và góc xem hiện có. Guard: `tools/progress-qa.mjs`.

- Tiến độ là trang native trong Sản xuất, dùng header/toolbar/theme và vùng cuộn
  `.pg-content` chung. Không mount legacy, sidebar/drawer hoặc navigation mobile
  riêng, không chồng CSS vá layout.
- Giữ bốn góc xem, handler part/QC/gia công/giao, liên kết đơn/dự án. Đổi giao
  diện không chuyển/xóa dữ liệu.
- Tìm không dấu theo đơn/model/biến thể/part/màu, có số kết quả/bỏ lọc. Stepper
  part thống nhất, vùng bấm 44px, thẻ mở bàn phím. Giữ focus/cuộn/ảnh/fallback;
  URL giữ góc xem/truy vấn/trạng thái/scope.
- Guard mọi góc xem, mobile/tablet/desktop/landscape, hai theme; không tràn ngang,
  khoảng trắng viewport, cuộn lồng hoặc đổi hình học trang kế cận.

- Một dòng báo cáo mẻ khi đối chiếu vào nhiều đơn chỉ phân bổ trong số part
  thực tế của dòng đó. Không cộng vượt số còn thiếu của từng đơn hoặc đối chiếu
  chéo biến thể/màu đã biết. Guard: `tools/order-production-qa.mjs`.

### Gia công bằng thẻ quẹt

- Chế độ quẹt là không gian tập trung riêng, ẩn logo/header, sidebar, menu dưới,
  camera, công cụ trang chung và lời mời cài ứng dụng. Thẻ part và thao tác quẹt
  là nội dung chính;
  bộ lọc, tìm kiếm, hàng tiếp theo và hướng dẫn chỉ mở khi cần. Giữ trạng thái
  lưu, hoàn tác và lối về danh sách; thoát khôi phục điều hướng/focus/cuộn, không
  mất hàng chờ. Kiểm tra mobile/desktop, hai theme, màn thấp và bàn phím.
- Thẻ có thao tác đổi trạng thái là một part trong một đơn, hiển thị model,
  màu và số lượng. Trạng
  thái ghi riêng từng part; model chỉ hoàn tất khi tất cả part cần thiết đạt
  đủ số lượng hoàn tất. Không đổi trạng thái cả model từ một part đơn lẻ.
- Mặc định hiển thị tất cả nguồn và trạng thái có trong danh sách Gia công,
  gồm chưa giao xưởng, chờ in, ngoài đơn, hoàn tất/lỗi và dữ liệu cũ cần đối chiếu.
  Thẻ chưa đủ điều kiện nêu rõ lý do và mở đúng bước trong danh sách; không tự
  bàn giao, gán ID hoặc chuyển trạng thái cả model từ một part. Không có lượt
  quẹt chờ gửi không đồng nghĩa dữ liệu nguồn đã tải đủ hoặc đã được cloud xác nhận.
- Hướng quẹt hiện nhãn và chỉ cho phép chuyển trạng thái hợp lệ theo bước hiện
  tại: QC có đạt/báo lỗi; đang gia công có hoàn tất/chờ vật tư. Có nút bấm tương
  đương để thao tác không phụ thuộc cử chỉ.
- Toàn bộ thẻ nhận cử chỉ quẹt, gồm ảnh, tiêu đề, trạng thái, màu và ghi chú;
  loại trừ ô nhập/nút số lượng để chỉnh số không đổi trạng thái hoặc chuyển thẻ.
- Tiến độ trên thẻ quẹt phân biệt số đã in/còn thiếu của part đang xem và tiến độ
  in đủ các loại part trong model; mở được danh sách từng part và số lượng nguồn.
  Part chưa phân bổ hoặc số lượng chưa rõ phải nêu rõ, không suy thành 0 hoặc
  hoàn tất. Phân bổ nhiều plate/màu cộng theo ID part, không sửa trạng thái hay
  chuyển nguồn chỉ để thay cách hiển thị.
- Mặc định xử lý toàn bộ số lượng còn lại, cho chỉnh trước khi quẹt. Khi xử lý
  một phần, phần chưa xử lý giữ trạng thái cũ và xuống cuối chồng thẻ.

### Sắp plate và file in

- Plate có thể gồm model/part và mục nhập tay cho đồ mới/decor/việc khác, không
  bắt tạo model giả/ghép nhầm thư viện. Nhập tay có tên/số lượng/ghi chú/màu tùy
  chọn/file từ thiết bị.
- File là chỉ định đầu vào, không tự slice/phân tích/gửi lệnh máy. Giữ gốc trong
  IndexedDB trước thêm/lưu; upload riêng tư theo xưởng, trạng thái thật/retry/tự
  tiếp tục khi có mạng/mở lại. Không đặt blob trong settings hoặc xóa file lịch
  sử khi chỉ gỡ tham chiếu.
- Nhận 3MF, STL, OBJ, G-code, BGCODE, STEP/STP, ZIP, tối đa 50 MB/file; lỗi/quota
  không báo thành công.
- Giữ nháp/file qua đóng/mở/reload, DOM/focus khi thêm model/tải nền. Plate đổi
  ở phiên khác giữ nháp/chặn ghi đè mù. Mục cùng tên có ID riêng, không tự gộp;
  tên không phải định danh.
- Đối chiếu giữ tên/ghi chú/file/kết quả đạt/lỗi/chưa in nhập tay; không tự cộng
  tồn/tiến độ đơn/model hoặc suy model từ tên file. Guard:
  `tools/plate-manual-qa.mjs`, `tools/plate-files-sql-qa.mjs` và QA plate.

### Máy in và lịch sử mẻ

- Tích hợp web kế thừa flow PrintPeek; demo ghi rõ minh họa, chỉ triển khai phương
  án được duyệt. Demo/giả lập không chứng minh hoạt động máy thật/quyền điều khiển;
  không tự mua/cấp dịch vụ hosting mới.
- Hỗ trợ đội máy 2 A1, 2 P1S, 1 P2S, 1 H2S qua Bambu Cloud độc lập, không LAN,
  không bắt buộc Bambu Connect/PrintPeek Windows. Giữ biệt danh/tiến độ/layer/
  thời gian; phân biệt error/warning/thông tin, Việt hóa kèm mã gốc.
- Theo dõi trong Sản xuất / Plate & máy qua trang native `printer-monitor`, có
  trạng thái ghi nhận và lịch sử mẻ. Dùng Supabase hiện có theo phiên web, không tự cấp
  hosting 24/7 hoặc cam kết miễn phí ngoài hạn mức tài khoản.
- Chủ xưởng bật/tắt theo dõi máy in cho cả xưởng trong Hệ thống → Cài đặt hệ
  thống trên desktop/mobile. Giữ lựa chọn trên server, mặc định bật cho
  xưởng hiện có. Chỉ báo đã đổi sau xác nhận server; khi tắt, chặn lượt thu mới
  và lượt ghi đang dở, giữ kết nối Bambu và lịch sử đã lưu.
- Chỉ thu định kỳ khi web mở và workspace sẵn sàng. Giãn lượt kiểm tra theo
  giờ hoàn thành ước tính từ Bambu, với khoảng cách tối thiểu 5 phút trên mỗi
  xưởng, kể cả nhiều tab/thiết bị. Mỗi lượt ngắn gộp dữ liệu và sự kiện thành
  một lần ghi; đóng luồng sau lượt thu và đọc đủ cursor sự kiện. Khoảng trống
  không được suy thành thời điểm bắt đầu/kết thúc hoặc sự kiện đã bỏ lỡ.
- Đối chiếu phần trăm thực tế với tiến độ tuyến tính từ phần trăm và thời gian
  còn lại ở lượt trước của cùng mẻ đang in. Chỉ hiện khi có hai mốc đủ dữ liệu;
  ghi rõ đây là ước tính và giữ giờ ghi nhận thực tế. Guards:
  `tools/printer-polling-qa.mjs`, `tools/printer-sql-qa.mjs`, `tools/printer-api-qa.ts`.
- Web chỉ ghim bảng trong web, không hứa overlay đè ứng dụng Windows. Phân biệt
  bộ thu/lưu dữ liệu, thông báo trong web, push ngoài web; không coi là cùng khả
  năng hoặc tự thêm dịch vụ để đổi phạm vi theo dõi.
- Token Bambu chỉ ở server, mã hóa, không đọc bằng quyền web; kiểm tra workspace/
  quyền, không log mật khẩu/token/email/mã xác nhận. Chỉ chủ xưởng kết nối/ngắt;
  đọc theo quyền Tiến độ hoặc Plate, ghép model theo quyền Plate.
- Kết nối chấp nhận thành công có code:null; ưu tiên username MQTT trong token,
  preference chỉ fallback. Xác minh MQTT trước thay phiên cũ. Lỗi nêu bước gửi mã/
  xác nhận mã/đọc định danh/đọc máy và HTTP/mã an toàn, không gộp thành mã email sai
  hoặc lộ dữ liệu nhạy cảm. Giữ form/dữ liệu để thử lại, không đòi xóa dữ liệu web.
- Ảnh đúng dòng máy, thumbnail đúng mẻ. Lịch sử giữ tổng thời gian in, bắt đầu/
  kết thúc, máy/model; tách giờ thực/ước tính/lần đầu quan sát, tạm dừng/khoảng
  thiếu dữ liệu. In xong không tự là QC đạt hoặc cộng tồn.
- Ghép ảnh/mẻ bằng ID, không chỉ tên/mẻ gần nhất; thiếu ảnh/chưa ghép hiện rõ,
  không đoán hoặc dùng ảnh demo làm thật. Ghép model/biến thể/số lượng bằng bộ
  chọn tìm kiếm/ảnh, giữ nháp khi lưu lỗi, kiểm tra revision. Telemetry không
  ghi đè ghép; ngắt tài khoản không xóa lịch sử.
- Hai máy mỗi hàng trên desktop/mobile; màn hình hẹp dùng thẻ gọn, không ép chữ
  cạnh ảnh. Giữ ảnh/trạng thái/chỉ số/thao tác. Thẻ cùng hàng cao bằng nhau, căn
  trên, cụm ảnh/khoảng cách ổn định; tự tăng theo tên/mẻ dài/lỗi mở, không cắt
  thông tin hoặc đặt chiều cao cứng.
- Click thẻ/tên mở chi tiết máy; lịch sử mở chi tiết mẻ. Có ảnh lớn/trạng thái/
  layer/nhiệt độ/mốc và thời gian đã theo dõi/model ghép/diễn biến/lỗi/cảnh báo.
  Đọc đúng ID, thiếu/lỗi có trạng thái/retry. Desktop rộng đặt bên phải, màn nhỏ
  trên lưới; nhận diện chọn, bàn phím/chạm, đóng/Escape trả focus. Không thêm quyền
  điều khiển qua chi tiết; chức năng điều khiển chưa được xác thực trên máy thật
  không được trình bày như đã hoạt động.
- Chi tiết mở/đóng co giãn mượt: desktop thu/giãn danh sách nhường chỗ bên phải,
  màn nhỏ bung/thu trên lưới, vẫn hai máy mỗi hàng. Không scale trang/dựng lại
  DOM/ảnh/mất cuộn/chạy lại hiệu ứng theo telemetry. Bấm nhanh không kẹt; thu bỏ
  khỏi Tab ngay. Reduced-motion tức thời, mất quyền/đổi xưởng ẩn ngay. Đổi máy/
  mẻ không giữ nhầm ảnh/model.
- Lưu sự kiện chuyển trạng thái thật: bắt đầu/tạm dừng/tiếp tục/hoàn thành/thất bại/
  mất và nối lại; chống trùng telemetry/reconnect/nhiều tab. Warning không biến
  đang in thành lỗi; error không bỏ qua bằng nút warning.
- Bỏ qua warning theo máy + mã, có hiện lại, giữ qua reload/lịch sử, không gửi
  lệnh xóa lỗi. Delta thiếu HMS không chứng minh hết cảnh báo; chỉ báo tái phát
  khi nguồn xác nhận mã đã biến mất rồi xuất hiện lại. Mã chưa hiểu giữ mã/nội
  dung gốc, không đoán nguyên nhân/an toàn.
- API máy in và giọng đọc dùng client xác thực server không lưu hoặc tự làm mới
  phiên giữa các yêu cầu. Kiểm thử API phải hoàn tất mà không để timer chạy.
- Guard: `tools/printer-core-qa.mjs`, `tools/printer-sql-qa.mjs`,
  `tools/printer-ui-qa.mjs`, `tools/printer-motion-probe.mjs`,
  `tools/printer-api-qa.ts`. API QA dùng Deno/dữ liệu cô lập; phân biệt deploy/live
  QA, không báo hoàn tất máy thật chỉ từ demo.

## Thông báo

- Trước mỗi lần đọc thông báo máy bằng Enya, phát tiếng hiệu ngắn kiểu thông báo
  sân bay rồi ngắt nhẹ trước giọng nói; không phát chồng hai phần hoặc phát trước
  khi câu đọc đã sẵn sàng. Nghe thử gồm cùng trình tự. Tiếng hiệu không đánh dấu
  đã đọc; đóng/hủy/đổi trạng thái/mất quyền/rời trang phải dừng cả tiếng hiệu,
  khoảng chờ và giọng đọc, không để câu cũ phát muộn.

- Giọng đọc thông báo máy dùng giọng AI Enya đã duyệt; dùng âm thanh tạo sẵn/lưu
  lại, không tự chuyển sang giọng hệ thống khi tải lỗi. Khóa dịch vụ ở server,
  xác thực đăng nhập và quyền xưởng trước đọc/tạo, chỉ tạo từ trạng thái máy đã
  đối chiếu, giới hạn chi phí và chống tạo trùng. Mẫu nghe thử ghi rõ minh họa.
- Giọng đọc máy dùng tiếng Việt, có bật/tắt và nghe thử theo thiết bị + xưởng +
  người dùng; thiếu giọng hoặc bị trình duyệt chặn phải phản hồi rõ, không báo
  đã đọc khi chưa phát. Chỉ tự đọc pop-up còn hợp lệ của in xong hoặc máy dừng
  vì lỗi; đọc tên máy và trạng thái/nguyên nhân đã xác định, không suy nguyên
  nhân từ mã chưa hiểu. Theo hàng chờ và khóa trình bày chung, không đọc chồng
  hoặc tự lặp cùng lần chuyển trạng thái qua reload/nhiều tab. Đóng thông báo,
  máy in tiếp/đổi mẻ, mất quyền/đổi xưởng hoặc rời trang thì dừng giọng. Khi tab
  chuyển xuống nền, thông báo máy hợp lệ vẫn phát nếu trình duyệt cho phép và
  trang còn chạy; không lấy focus. Bản nghe thử dừng khi ẩn tab. Giữ xác nhận,
  lịch sử, dữ liệu và âm chụp. Guard: `tools/printer-voice-qa.mjs`.

- Thông báo máy có đồ họa riêng theo loại trạng thái và dòng máy thực tế (A1,
  P1S, P2S, H2S), mô tả được trạng thái bằng hình dáng/chi tiết, không chỉ đổi
  màu hoặc icon chung. Sự cố đã xác định có hoạt ảnh mô tả đúng tình huống cụ
  thể như không kéo/rút được nhựa, hết nhựa hoặc rối cuộn; không chỉ rung icon
  lỗi chung. Chỉ chọn cảnh theo mã/nội dung lỗi đã đối chiếu; chưa rõ nguyên
  nhân thì giữ cảnh chưa xác định, không tự suy thành hết nhựa/kẹt/tắc.
  Lỗi ở bộ phận nào thì phóng to và tập trung vào bộ phận đó; tắc đầu phun
  chỉ mô tả đầu phun/đường nhựa bên trong, hết hoặc rối nhựa tập trung vào cuộn,
  kéo/rút thất bại tập trung vào bộ kéo. Không mặc định bày cả cuộn, bộ kéo và
  đầu phun; chỉ giữ ngữ cảnh tối thiểu cần để hiểu đúng sự cố.
  Đồ họa lấy ảnh linh kiện thực tế làm tham chiếu hình dáng, tỷ lệ và vật liệu
  đúng dòng máy; lớp cắt bên trong và diễn biến lỗi phải ghi rõ là minh họa,
  không trình bày như ảnh chụp trực tiếp hoặc bản vẽ kỹ thuật đã xác minh.
  Chữ thông báo, đồ họa và chuyển động được thiết kế thành một bố cục thống
  nhất; tiêu đề/cụm từ chính tham gia vào nhịp diễn tả sự cố, không chia thành
  một khối minh họa và một khối chữ rời. Giữ phân cấp rõ, chữ luôn đọc được,
  chuyển động có điểm nhấn và khoảng nghỉ, không rung/nhấp nháy chữ liên tục.
  Hoạt ảnh chạy khi thông báo đang hiển thị, chuyển động
  phù hợp trạng thái; không mô tả đầu in đang chạy khi máy đã dừng hoặc mất
  tín hiệu. Hỗ trợ reduced-motion. Có demo để người dùng duyệt trước khi tích
  hợp; giữ điều kiện hiện pop-up, nội dung, xác nhận và dữ liệu thông báo hiện có.

- Pop-up thường/toast ở góc trên bên phải, bảng thông báo thả gọn, đơn giản, không
  border, dùng SVG; không chồng nhau/bảng thả. Hover/focus tạm dừng tự đóng; không
  sửa/xóa dữ liệu camera/nghiệp vụ để đổi giao diện.
- X chỉ hiện khi hover trên thiết bị có hover, vẫn hiện khi focus bàn phím và
  có cách đóng rõ trên thiết bị không hover; vùng đóng 44px.
- Bảng thả không mở dialog giữa màn hình, ghi đè form hoặc tự đánh dấu đã đọc
  khi mở. Giữ người nhận/quyền/lịch sử/âm thanh/trạng thái đúng khi xem, đọc hết,
  Escape, click ngoài và tải nền.
- Chỉ ngắt luồng bằng pop-up máy khi dữ liệu hiện tại xác nhận đúng mẻ đã in
  xong hoặc máy thực sự dừng vì lỗi: PAUSE có mã error, FAILED, hoặc mẻ dừng có
  error. Tạm dừng thủ công/warning đơn thuần/bắt đầu/tiếp tục/kết nối chỉ lưu
  trong bảng thông báo và trạng thái máy, không bật popup/âm thanh. Không suy
  máy dừng chỉ từ một mã lỗi, warning hoặc mất kết nối.
- Trước khi hiện và khi nhận cập nhật, đối chiếu máy + ID mẻ + lần chuyển trạng
  thái. Máy đã in tiếp, đổi mẻ, lỗi hết hoặc sự kiện bị thay thế thì bỏ popup/
  hàng chờ cũ, kể cả qua reload/nhiều tab; vẫn giữ lịch sử. Cache cũ/chưa kết nối/
  chưa có telemetry mới không đủ để bật popup. Gom mã lỗi cùng một lần dừng
  thành một thông báo; lần dừng mới sau khi in tiếp vẫn được thông báo.
- Pop-up còn hợp lệ không tự hết giờ. “Đã biết”, “Xem máy” và Esc đóng/xác nhận
  thông báo đang hiện, không gửi lệnh, bỏ qua mã error hoặc tác động form/chọn
  nhiều phía sau. Click ngoài/vuốt/đọc hết bảng không xác nhận. Lưu việc đóng
  theo workspace + người dùng để không hiện lại; nếu không lưu được, Esc vẫn
  đóng trong phiên và phản hồi rõ giới hạn qua reload.
- Pop-up máy cần xác nhận xếp hàng/chống trùng ID/bền qua reload theo workspace
  + người dùng trên thiết bị. Chờ form/dialog/camera, không ghi đè nháp/focus.
  Hiện trạng thái/thời điểm/xem đúng máy; xác nhận tách khỏi đã đọc, không xóa
  lỗi/gửi lệnh/tự QC/cộng tồn.
- Header chừa chỗ cho chuông, không ép tên trang thành cột hẹp trên mobile.
  Thanh ghim đo mốc vị trí thực, không giả định chiều cao header.
- Hành động phụ pop-up đặt dưới nội dung, không chia ba cột ép tên/mô tả thành
  từng chữ. Đóng 44px góc trên, chữ đọc được, không tràn ngang.
- Guard: `tools/notifications-qa.mjs`, `tools/printer-alert-art-qa.mjs`,
  `tools/printer-alerts-probe.mjs` từ printer
  UI QA; bao phủ quyền/workspace/queue/reload/form/các cách đóng/bàn phím/chạm/
  mobile/desktop/hai theme.

## Đơn custom tại cửa hàng

- Chăm sóc sau mua nằm trong link theo dõi riêng của đơn: khách đánh giá riêng
  trải nghiệm mua hàng và chất lượng sản phẩm; yêu cầu bảo hành chọn sản phẩm,
  bộ phận hỏng, mô tả và ảnh. Đánh giá không là điều kiện để được bảo hành.
  Cửa hàng nhận thông báo, xem xét và duyệt trước khi xếp in thay thế; không
  tự chấp nhận từ mô tả/ảnh. Phần thay thế giữ liên kết đơn và đúng part nguồn,
  không sửa lịch sử hay cộng lại số lượng của đơn mua. Khách theo dõi tiến độ
  bảo hành riêng và biết khi sẵn sàng đến nhận. Không tự đặt thời hạn, mức phí
  hoặc điều kiện chấp nhận bảo hành khi người dùng chưa chốt.
  Chỉ báo sẵn sàng sau in/QC và cửa hàng nhận đủ phần thay thế; xác nhận khách
  nhận là bước riêng. Retry giữ request ID/ảnh/nháp, chỉ báo thành công sau ACK
  server. Quyền/token/ảnh phải giới hạn đúng đơn và xưởng; QA dữ liệu cô lập ở
  `tools/customer-care-sql-qa.mjs`, `tools/customer-care-api-qa.ts` và QA giao diện
  `tools/customer-care-ui-qa.mjs`. Thông báo Zalo tách khỏi tiến độ bảo hành;
  thiếu cấu hình/lỗi gửi không làm mất phiếu, mất ACK không tự gửi lại mù.

- Form tiếp nhận custom có một header gọn, ưu tiên sản phẩm và thông tin cần
  nhập; header trang tạo/xem đơn custom không có nút đăng xuất. Không lặp thẻ
  “Đơn custom mới”/khẩu hiệu/tổng tiền bên cạnh hoặc dưới
  form. Đối chiếu đầy đủ ở bước Xem lại đơn. Mobile có bộ chọn sản phẩm rộng
  bằng vùng yêu cầu cả khi thu gọn; thanh nút theo bước chừa vùng cuộn theo
  chiều cao thực và visual viewport, không che ô nhập khi mở bàn phím. Lỗi
  nhập liệu nằm cạnh trường liên quan, không mang thông báo lỗi của bước trước
  sang bước mới. Giữ nháp, focus, ảnh, ba bước và bố cục hai cột desktop.
- Trang Đơn hàng có mục Đơn custom trong cùng thư viện, dùng chung tìm kiếm,
  bộ lọc và nguồn đơn; không nhân đôi bản ghi hoặc thêm vòng tải dữ liệu riêng.
  Dashboard có khu vực đơn custom hiển thị sẵn theo quyền quản lý đơn, nêu số
  chưa hoàn tất/quá hẹn/hẹn hôm nay và mở đúng đơn hoặc danh sách đã lọc. Ngày
  hẹn tính theo ngày địa phương; đơn huỷ/hoàn thành hoặc đã xác nhận khách nhận
  hàng không báo quá hẹn. Mốc khách nhận lấy từ receipt server, đồng bộ nguyên
  tử vào đơn chung, không cho client tự ghi/xoá mốc. Giữ mục lọc khi tải lại và
  Back/Forward, trạng thái cache/offline và giao diện mobile/desktop hai theme.
  Guard: `tools/custom-order-overview-qa.mjs` và QA SQL đơn custom.
- Nhân viên cửa hàng đăng nhập Plate Studio với nhóm quyền riêng để tạo đơn custom
  và xem tất cả đơn custom của cửa hàng; sau khi tạo chỉ xem tiến độ. Hỗ trợ điện
  thoại và máy tính tại quầy. Luồng và trang đăng nhập mới phải có demo để duyệt
  trước khi tích hợp; demo dùng dữ liệu minh họa, không ghi dữ liệu xưởng.
- Đường vào Đơn custom phải có trong sidebar desktop (nhóm Vận hành) và Menu
  điện thoại, tìm được trong Menu. Giữ sau khi dựng lại điều hướng; hiển thị
  theo quyền chủ xưởng/quản lý đơn/tạo hoặc xem custom và ẩn ngay khi mất quyền
  hay đăng xuất. Guard: `tools/custom-orders-navigation-qa.mjs`.
- Bước sản phẩm của đơn custom trên màn hình rộng đặt thư viện model bên trái,
  màu và yêu cầu bên phải, cùng hàng; hai cột rộng tương đương, thư viện có vùng
  xem ảnh và cuộn đủ lớn. Sidebar desktop thu gọn/mở rộng được, nhớ tùy chọn
  theo tài khoản/xưởng trên thiết bị, không dựng lại form hay mất nháp. Giữ thư viện mở khi thêm model. Màn hẹp
  thu gọn thư viện sau khi thêm và đưa dòng yêu cầu vừa thêm vào vùng nhìn.
  Tìm/thêm/đổi kích thước màn hình không dựng lại dòng đang nhập hoặc mất màu/
  ảnh/số lượng/nháp. Danh sách có vùng cuộn giới hạn, nút sang bước khách luôn
  tiếp cận được; tải lại/quay lại giữ dữ liệu. Guard: custom-orders UI QA.
- Chọn sản phẩm từ model đã nhập, tìm theo tên hoặc mã KiotViet và giữ định danh
  model/biến thể. Ghi số lượng, yêu cầu custom tự do và ảnh tham khảo theo từng
  dòng; mô tả yêu cầu là tùy chọn ở cả client và server. Thanh bước căn đều số
  và nhãn, cùng chiều cao ở mọi trạng thái. Không áp quy luật màu/ký tự/kích thước
  từ một ví dụ sản phẩm cụ thể.
- Part của đơn custom chưa chỉnh màu mặc định giữ màu gốc theo biến thể đã chọn,
  kế thừa màu part khi biến thể không ghi đè; giữ đủ màu gốc nếu có nhiều màu và
  giữ chưa chỉ định nếu nguồn chưa có màu. Chỉ đổi part được nhân viên chọn,
  có lựa chọn trở về màu gốc; không đổi model nguồn. Bộ chọn màu chung tìm được
  tên màu tiếng Việt có/không dấu, kể cả tên màu tiếng Anh tương ứng trong thư viện.
  Giữ lựa chọn theo ID part khi nhập/quay lại/tải lại. Lưu snapshot tên/màu đã
  chốt và colorChoices ghi đè vào đơn, kiểm tra lại model/biến thể/part/màu ở
  server trước ACK; công việc sản xuất dùng đúng màu đã chốt. Guard: custom-orders SQL/UI QA.
- Khi chọn model “bàn phím tên” trong Tạo đơn custom, minh họa xuất hiện ngay
  trong dòng sản phẩm, không mở trang riêng. Có ba vùng màu: khay bàn phím,
  nút bàn phím, ký tự. Model giữ hai part nguồn “khay”/“Khay bàn phím” và “nút+ký tự”; hai màu
  nút/chữ thuộc cùng part in chung, không tạo part giả hoặc cộng đôi số lượng.
  Chiều dài khay và số nút minh họa thay đổi theo tên nhập. Với các biến thể
  “Khay N chữ”, bỏ hộp chọn khay; sau khi nhập tên, chọn đúng ID biến thể theo
  số ký tự và kiểm chứng lại ở server. Thiếu/trùng biến thể phù hợp phải báo rõ,
  không đoán khay hoặc tự chọn biến thể đầu tiên. Giữ hai part in chung và định
  mức nguồn, không cộng thêm part theo số ký tự; sản phẩm khác giữ bộ chọn biến thể.
    Tên nhập mặc định chuyển thành chữ in hoa, giữ dấu tiếng Việt; ô nhập, hình
  minh họa, bước xác nhận và yêu cầu sản xuất dùng cùng ký tự. Giữ caret/focus
  khi gõ/dán, chỉ chuyển hoa sau khi bộ gõ hoàn tất composition.
  Gắn bằng ID model/part đã đối chiếu ở server; lưu ký tự và snapshot ba vùng
  màu qua nháp/quay lại/reload/ACK, đưa đủ thông tin vào yêu cầu sản xuất.
  Dùng hình học 3MF và ảnh thật để dựng góc nhìn cố định, giữ tỷ lệ khay/nút/chữ;
  đổi màu không đổi hình học, không dùng kéo xiên 2D làm méo sản phẩm. Minh họa
  có độ nổi, cạnh bo, vân nhựa và bóng tiếp xúc theo ảnh thật; không dùng các
  mảng màu phẳng làm bản minh họa hoàn thiện. Đổi màu giữ ánh sáng/độ bóng.
  Ký tự thiếu trong bộ mẫu phải nêu rõ cách minh họa thay thế. Giữ bộ chọn màu chung,
  không tự gán vai trò cho dãy màu gốc chưa có ánh xạ. Nhập bảng màu R3D,
  TINMORRY, CAILAB vào thư viện theo hãng/dòng/mã hoặc tên đã đối chiếu, không
  tự tạo số lượng tồn hay cuộn nhựa. Màu đã có giữ ID, HEX và liên kết; chỉ bổ
  sung tên Việt và nguồn, không ghép theo HEX hoặc đoán tên gần giống. Nhập lại
  không tạo trùng; sửa/lưu/tải lại giữ thông tin nguồn. Giữ hãng/dòng/mã/nguồn; phân biệt
  swatch web, bảng nhà phân phối và màu lấy mẫu từ ảnh, không gọi là màu đo thực tế.
- Nhân viên nhập giá, tiền cọc và ngày hẹn theo thỏa thuận. Lưu tên, số điện thoại/
  Zalo, hình thức nhận và địa chỉ khi giao hàng; có bước đối chiếu với khách trước
  khi xác nhận. Đơn đi vào luồng đơn/sản xuất chung, có nhận diện custom và được
  ưu tiên hơn đơn thường.
- Tạo đơn thành công hiện QR chứa link theo dõi riêng dành cho khách, mở lại từ
  chi tiết đơn được. Trang khách có tổng tiền/đã cọc/còn lại, ngày hẹn, yêu cầu đã
  chốt và các mốc Đã nhận đơn / Đang thực hiện / Kiểm tra hoàn thiện / Sẵn sàng
  nhận hoặc giao / Hoàn tất, lấy từ tiến độ thực tế. Đồ họa thiết kế riêng theo
  giai đoạn, hỗ trợ mobile/light/dark/reduced-motion và được duyệt trong demo.
  Link chỉ mở dữ liệu dành cho khách của đúng đơn, không cấp quyền xưởng; liên
  hệ cửa hàng qua https://www.facebook.com/banhmi.176huynhcuong.
- Danh sách đơn custom giữ các trang đã mở khi cập nhật nền; phản hồi cũ không
  làm mất đơn vừa được server xác nhận. Cache đơn đã nhận tách khỏi nháp/hàng
  chờ theo xưởng + tài khoản; ngoại tuyến hoặc lỗi đọc giữ bản trước và nêu rõ
  chưa cập nhật, không báo danh sách rỗng hay lưu cloud từ cache. Lỗi ảnh tham
  khảo không làm mất xác nhận đơn. Guard: `tools/custom-orders-persistence-qa.mjs`.
- Gửi đơn custom bị máy chủ từ chối phải trở về nháp có thể chỉnh sửa, giữ dòng,
  ảnh, mô tả, ký tự, màu và thông tin khách. Model đổi phiên bản có thao tác cập
  nhật ngay trên dòng, giữ ID và lựa chọn còn hợp lệ; biến thể/part bị gỡ phải
  được đối chiếu rõ trước gửi lại. Không bỏ kiểm tra revision ở server. Mất phản
  hồi chưa rõ kết quả phải giữ mã yêu cầu cũ để đối chiếu, không tạo đơn mới thay thế.

- Đơn custom cho phép chủ xưởng/tài khoản có quyền quản lý đơn xóa mọi đơn;
  người tạo còn quyền truy cập được xóa đơn do chính mình tạo, đối chiếu bằng
  ID tài khoản trong receipt, không dựa tên hiển thị. Nút xóa nằm trong chi tiết,
  có xác nhận và phản hồi máy chủ; từ chối phải giữ đơn để đối chiếu/thử lại.
  RPC kiểm tra quyền, phiên bản đơn và tiến độ; máy chủ lưu bản phục hồi riêng tư rồi
  gỡ đơn/part phân bổ nguyên tử; giữ ảnh, báo cáo mẻ, model, màu và receipt chống
  trùng. Tombstone chặn phiên cũ đẩy lại đơn/part; cache theo tài khoản/xưởng phải
  nhận xóa và không phục hồi bản cũ khi lưu nháp, tải lại hoặc thử lại yêu cầu.

## KiotViet, bán hàng và tồn kho

- Trang Bán hàng dùng khoảng ngày trên lịch/lọc nhanh làm kỳ thống kê duy nhất;
  không có dropdown chọn file báo cáo. Tổng bán, doanh thu, SKU, nhóm hàng,
  sản phẩm bán nhiều, số liệu model/AI và gợi ý in bù cùng khoảng. Biểu đồ/lịch
  sử mở báo cáo riêng mà không đổi kỳ tổng. Giữ báo cáo gốc; không cộng trùng
  kỳ giao nhau hoặc phân bổ báo cáo nhiều ngày vào ngày cuối. Chi tiết chưa đủ,
  kỳ không thể tách hoặc ngoài biên phải nêu rõ, không coi là 0 hay số liệu đầy đủ.
- Đồng bộ giữ danh mục/báo cáo bán/ghép SKU/sổ đối chiếu và đường nhập file/Chrome/
  bù ngày. Trạng thái thật, không coi chưa kết nối/thiếu dữ liệu là thành công;
  giữ focus/caret/ảnh khi tìm hoặc tải nền.
- Khi nhập file danh mục sản phẩm, hiển thị hoạt ảnh riêng trong lúc xử lý.
  Giai đoạn bám theo thao tác thực tế. Phân biệt lỗi tải bộ đọc Excel, mất kết
  nối, hết thời gian chờ, phiên hết hạn, thiếu quyền, dịch vụ lưu không khả dụng
  và lỗi ghi do server xác nhận, theo tín hiệu đã có. Diễn tả từng lỗi bằng
  chuyển động và thay đổi của cảnh xử lý. Giữ cảnh cận lỗi đủ để nhận ra sự cố
  trước khi hiện nhãn “Xử lý thất bại” giữa khung; dành vùng riêng cho chữ và chi tiết lỗi
  để chúng không che nhau. Cảnh báo nháy nhẹ rồi đứng yên để đọc; chế độ giảm
  chuyển động hiển thị tĩnh. Khi chưa biết kết quả, hiển thị chưa xác nhận
  lưu; chỉ báo lưu cloud sau xác nhận server. Không tự gửi lại lần ghi chưa
  xác nhận nếu server chưa chống trùng. Duyệt demo dùng dữ liệu mẫu trước khi
  tích hợp; kiểm tra điện thoại, hai theme và chế độ giảm chuyển động.
  Guard: `tools/kiot-catalog-import-qa.mjs`.
- Ghép/gỡ ghép/bỏ qua SKU lưu bền nội dung thao tác theo xưởng + người dùng trước
  khi chuyển mục; cache đầy hoặc lỗi kho local giữ nháp và báo lỗi. Tự phục hồi
  hàng chờ qua reload/online, gửi lại cùng request ID; chỉ xác nhận lưu cloud sau
  ACK server. Ghi theo SKU có revision và tombstone, không để snapshot danh mục
  từ phiên cũ ghi đè ghép mới. Xung đột giữ bản chờ để người dùng đối chiếu.
  Guard: `tools/kiot-mapping-qa.mjs`, `tools/kiot-mapping-sql-qa.mjs`.
- Nút Ghép SKU tại thông tin model chưa ghép mở hộp tìm SKU ngay trên trang Model,
  giữ model, ảnh và vị trí đang xem; không chuyển sang trang Đồng bộ KiotViet.
  Tìm không dấu theo mã/tên/nhóm, có ảnh, số kết quả và trạng thái rỗng; chọn SKU
  và biến thể rõ ràng rồi bấm Ghép. Không ghi đè công thức SKU đã ghép; dùng chung
  cơ chế lưu bền, quyền, revision và trạng thái đồng bộ hiện có. Đóng/Escape trả
  focus; lỗi lưu giữ lựa chọn. Guard: `tools/model-sku-picker-qa.mjs`.
- Rà soát gồm nhập file/Chrome/bù ngày/cache/archive/sync/lịch sử/lọc/biểu đồ/in
  lại. Phân biệt lỗi tái hiện với live chưa xác minh; dữ liệu QA cô lập, không
  sửa/xóa live để thử. QA giao diện không chứng minh dữ liệu bán an toàn.
- Chênh lệch số bán giữa trang Bán hàng/model không tự chứng minh mất báo cáo;
  đối chiếu nguồn/kỳ trước kết luận. Bảng model/tóm tắt Kiot/metrics AI dùng kỳ
  đang chọn ở Bán hàng, fallback cùng lọc ngày, ghi rõ kỳ; xem nhanh 30 ngày ghi
  kỳ riêng.
- Chi tiết dựa salesImports/archive; cache chỉ dùng khi revision khớp. Chưa tải/
  lỗi là chưa biết, không là 0, có retry hữu hạn. AI chờ đủ chi tiết/quyền, kết
  quả khác báo cáo/revision không là kỳ hiện tại. Chỉ cập nhật vùng Kiot, giữ
  ảnh/cuộn, không mở lại model đã đóng/đổi; giữ nguồn/ledger.
- Báo cáo/ledger lưu/xóa nguyên tử, kiểm tra revision, retry cùng request ID.
  Bản chưa xác nhận lưu bền trước gửi; không cắt lịch sử/compact chi tiết chưa
  archive. Tải đủ trang, không báo cloud thành công/xác nhận ngày bridge khi lỗi.
  File nhiều ngày không gán ngày cuối.
- Cache KiotViet chỉ thu gọn hoặc loại chi tiết có revision đã được cloud xác
  nhận; không xóa báo cáo legacy, bản phục hồi, hàng chờ hay file gốc để giải
  phóng chỗ. Khi localStorage đầy, bản nhập mới có đường lưu bền dự phòng theo
  workspace + người dùng, giữ request ID qua reload; chỉ dọn sau xác nhận server.
  Khôi phục hàng chờ khi mở web độc lập với kết nối Chrome/tải cloud ban đầu;
  không đổi workspace hoặc người dùng sở hữu bản nhập khi tiếp tục gửi.
- Đồng bộ Chrome phải phân biệt lỗi kết nối, đọc file, kiểm tra kỳ, lưu local,
  lưu cloud và xác nhận bridge. Hiện lý do thật, không gộp thành mất kết nối.
  File đã tải hoặc bản nhập đang chờ phải được dùng lại khi thử lưu, không bắt
  xuất lại báo cáo; chưa lưu cloud không được xác nhận ngày hoặc tiến hàng bù.
- Service worker sao chép response trước khi trả cho trình duyệt, giữ tác vụ
  cache bằng waitUntil và xử lý lỗi mạng/cache nền; lỗi cache không làm hỏng
  phản hồi đang dùng hoặc tạo promise rejection không được xử lý.
- Ngày chỉ hoàn tất khi có chi tiết hoặc metadata xác nhận SKU/số lượng/doanh
  thu lớn hơn 0; rỗng hiện riêng, có đường bù ngày.
- Nhập Chrome đối chiếu kỳ file với ngày job; sai thì dừng/giữ báo cáo cũ, không
  gắn ngày khác. Bù chỉ thay cùng ngày sau parse dòng hợp lệ và lưu xong. Không
  tự lấy lại/ghi đè ngày có doanh số hợp lệ; thiếu/rỗng chạy lại, không cộng lặp tồn.
- Parser nhận header KiotViet theo tiền tố/biến thể như “Mã hàng hóa”, “Tên hàng
  hóa”, không phụ thuộc một cách viết; loại tổng, chỉ lưu SKU có lượng bán hợp
  lệ. In bù đủ thành phần/hệ số, không tự chọn model thay thế.
- QA gồm ngày thiếu/rỗng/hợp lệ, file sai kỳ/rỗng, reload, archive/cache lệch
  revision, tải nền/lỗi/retry/zero thật/bảng model/tóm tắt/AI, hai theme và mobile/
  desktop. Guard model: `tools/model-sales-qa.mjs`.

### Tín hiệu bán và tồn trên model

- Thẻ model xem nhanh bán/tồn Kiot/tồn xưởng khi hover, có bàn phím/chạm tương
  đương, không thay đổi chọn/drag/mở model.
- Ngưỡng tồn ít/bán chạy linh động theo dữ liệu bán thực tế, không số cố định.
  Nêu kỳ/nguồn/độ phủ/tiêu chí; báo cáo thiếu/chưa tải, SKU chưa ghép hoặc ghép
  thay thế không biến thành 0/tín hiệu chắc chắn. Không cộng trùng báo cáo giao nhau.
- Tồn Kiot là snapshot riêng; tồn xưởng là thành phẩm sẵn giao sau gửi/QC và tồn
  đầu kỳ đã kiểm, không phải tổng part in. SKU nhiều model/biến thể giữ hệ số,
  không đoán thay thế hoặc sửa nguồn.
- Hiệu ứng gọn có nhãn/SVG, không chỉ màu/nhấp nháy liên tục, tôn trọng reduced-
  motion. Bảng không bị card/viewport cắt, Escape đóng, đọc được khi hover bảng,
  không che navigation mobile.
- Guard phép tính/hệ số, thiếu dữ liệu/quyền, giao/QC, nhiều model, hai theme,
  hover/focus/chạm/cạnh viewport/cuộn/tải nền không dựng lại lưới.

## Quy trình kiểm tra và bàn giao

- Đọc file, tìm component tương tự/regression test trước thiết kế; kế thừa hành
  vi, không chỉ CSS. Tự kiểm tra nhận diện/tìm/thao tác lặp/focus/cuộn/dữ liệu/
  lưu/quay lại/xóa/lỗi ảnh/mất mạng.
- Lỗi UI thuộc họ thành phần, không chỉ điểm trong ảnh. Xác định selector/token/
  breakpoint/theme/trạng thái; rg quét mọi instance/override, sửa primitive/token/
  component chung, chỉ vá cục bộ khi chứng minh đặc thù.
- Màu/contrast: kiểm tra hard-coded color sau override, ưu tiên token. Layout:
  safe area/fixed/floating/overflow/z-index/breakpoint. Chậm/mất dữ liệu: lần
  lifecycle/storage/sync, thử reload/đổi thiết bị/cạnh tranh. Ảnh lỗi: quét mọi
  render/fallback/lazy-load cùng loại.
- Dữ liệu đại diện hàng trăm mục/tên dài/có và không biến thể/ảnh thật, thiếu,
  lỗi/rỗng/không khớp/nhiều dòng/thao tác lặp. Kiểm tra mobile/desktop, light/dark,
  trạng thái liên quan, focus/hover/active/vùng chạm.
- Thêm assertion tái hiện lớp lỗi, thất bại trước bản vá hoặc điều kiện chấp
  nhận cụ thể. Xem render/screenshot thực tế; test pass không thay đánh giá UI.
  Ưu tiên test mục tiêu và xem ảnh render đại diện của phần thay đổi.
- Kiểm tra theo phạm vi ảnh hưởng, không mặc định chạy toàn bộ sau mỗi sửa đổi.
  Sửa giao diện cục bộ: kiểm tra component/luồng liên quan trên mobile/desktop,
  hai theme và một lượt thao tác chính; thay đổi lưu/đồng bộ/quyền phải kiểm tra
  hồi quy dữ liệu tương ứng. Chạy `npm run qa:all` khi thay đổi nền tảng dùng
  chung có ảnh hưởng rộng hoặc chưa xác định được phạm vi, không vì sửa tài liệu.
- Tái sử dụng kết quả đạt khi mã, phụ thuộc, cấu hình và môi trường liên quan
  không đổi. Ghi phạm vi, phiên bản/hash đầu vào và bằng chứng kiểm tra; chỉ
  chạy lại nhóm bị vô hiệu bởi diff mới. Không coi toàn bộ kết quả cũ mất hiệu
  lực vì một chỉnh sửa cục bộ; cũng không dùng quy tắc thiết kế thay bằng chứng
  cho hành vi lưu dữ liệu, quyền hoặc tương tác mới.
- Áp dụng sẵn quy tắc giao diện đã được chốt, không dựng lại demo hoặc xin duyệt
  lại cùng một quyết định. Gộp các chỉnh sửa trước một lượt kiểm tra mục tiêu;
  chỉ mở rộng khi có lỗi hoặc rủi ro cụ thể chưa được kiểm chứng. Báo cáo ngắn
  kết quả và ngoại lệ, lưu log/ảnh chi tiết ngoài hội thoại. Mọi bản phát hành
  qua `git diff --check`; không phát hành khi còn failure chưa được giải quyết.
- Không thiết kế lại toàn ứng dụng ngoài phạm vi; chỉ hỏi khi thiếu nghiệp vụ/
  phạm vi/quyền. Tư vấn Cài đặt/khả năng mới không cấp quyền triển khai; phân biệt
  tính năng có sẵn và đề xuất.
- Yêu cầu sửa ứng dụng Plate Studio mặc định gồm phát hành: sau khi kiểm tra
  đạt, tự đẩy phần thay đổi lên GitHub và xác nhận bản mới đang phục vụ trên web,
  không chờ nhắc lại. Yêu cầu demo hoặc duyệt trước thì chờ duyệt trước khi
  phát hành. Nếu kiểm tra phát hiện lỗi chặn phát hành, báo rõ lỗi đó.
- Phát hành cần bằng chứng QA còn hiệu lực cho diff cuối, migration cần thiết đã áp dụng, staged diff
  chỉ gồm phần được giao, push theo quyền đã cấp, xác nhận revision/asset đang
  phục vụ. Không gộp thay đổi song song không liên quan hoặc báo xong khi web/
  server còn bản cũ.
- Lỗi runner không là QA pass hoặc bằng chứng người dùng/máy bị khóa. Với
  CreateProcessWithLogonW 1909, kiểm tra runner/tài khoản sandbox, thử lại trước;
  chỉ đề nghị đăng nhập lại/khởi động lại Codex nếu lỗi kéo dài sau kiểm tra.
- Bàn giao ngắn: thay đổi chính/nơi áp dụng/phạm vi quét/kết quả kiểm tra/giới hạn
  còn lại. Không ghi báo cáo bàn giao hoặc lịch sử phát hành vào `AGENTS.md`.
