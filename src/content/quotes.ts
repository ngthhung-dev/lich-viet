// Kho ca dao, tục ngữ, thành ngữ và thơ cổ (văn học dân gian và tác phẩm đã thuộc phạm vi công cộng).
// Mỗi ngày hiện một câu, chọn theo ngày nên cả nhà xem cùng ngày sẽ thấy cùng một câu.

export type QuoteKind = 'Ca dao' | 'Tục ngữ' | 'Thành ngữ' | 'Thơ';

export interface Quote {
  kind: QuoteKind;
  text: string;
  author?: string;
  /** Giải thích ngắn ý nghĩa. */
  note?: string;
}

export const QUOTES: Quote[] = [
  // ----- Gia đình, công cha nghĩa mẹ -----
  { kind: 'Ca dao', text: 'Công cha như núi Thái Sơn,\nNghĩa mẹ như nước trong nguồn chảy ra.\nMột lòng thờ mẹ kính cha,\nCho tròn chữ hiếu mới là đạo con.', note: 'Công ơn cha mẹ lớn lao như núi cao, nước nguồn; làm con phải giữ trọn chữ hiếu.' },
  { kind: 'Ca dao', text: 'Ơn cha nặng lắm ai ơi,\nNghĩa mẹ bằng trời chín tháng cưu mang.' },
  { kind: 'Ca dao', text: 'Anh em như thể tay chân,\nRách lành đùm bọc, dở hay đỡ đần.', note: 'Anh em ruột thịt phải thương yêu, che chở cho nhau.' },
  { kind: 'Ca dao', text: 'Con người có tổ có tông,\nNhư cây có cội, như sông có nguồn.', note: 'Nhắc nhở nhớ về cội nguồn, tổ tiên.' },
  { kind: 'Ca dao', text: 'Chim có tổ, người có tông.' },
  { kind: 'Ca dao', text: 'Đi khắp thế gian không ai tốt bằng mẹ,\nGánh nặng cuộc đời không ai khổ bằng cha.' },
  { kind: 'Ca dao', text: 'Mẹ già như chuối ba hương,\nNhư xôi nếp mật, như đường mía lau.' },
  { kind: 'Ca dao', text: 'Thuận vợ thuận chồng, tát biển Đông cũng cạn.', note: 'Vợ chồng đồng lòng thì việc khó mấy cũng làm được.' },
  { kind: 'Tục ngữ', text: 'Con có cha như nhà có nóc.' },
  { kind: 'Tục ngữ', text: 'Cá không ăn muối cá ươn,\nCon cãi cha mẹ trăm đường con hư.' },
  { kind: 'Tục ngữ', text: 'Một giọt máu đào hơn ao nước lã.', note: 'Tình ruột thịt quý hơn người dưng.' },
  { kind: 'Ca dao', text: 'Chiều chiều ra đứng ngõ sau,\nTrông về quê mẹ ruột đau chín chiều.' },
  { kind: 'Ca dao', text: 'Ai về nhắn với nậu nguồn,\nMít non gửi xuống, cá chuồn gửi lên.' },

  // ----- Thầy cô, học hành -----
  { kind: 'Tục ngữ', text: 'Không thầy đố mày làm nên.', note: 'Đề cao vai trò của người thầy.' },
  { kind: 'Tục ngữ', text: 'Muốn sang thì bắc cầu kiều,\nMuốn con hay chữ thì yêu lấy thầy.' },
  { kind: 'Tục ngữ', text: 'Học thầy không tày học bạn.', note: 'Học hỏi từ bạn bè cũng quan trọng không kém học thầy.' },
  { kind: 'Tục ngữ', text: 'Học ăn, học nói, học gói, học mở.', note: 'Phải học từ những điều nhỏ nhất trong cách ăn nói, cư xử.' },
  { kind: 'Tục ngữ', text: 'Đi một ngày đàng, học một sàng khôn.', note: 'Đi nhiều nơi thì mở mang hiểu biết.' },
  { kind: 'Tục ngữ', text: 'Có công mài sắt, có ngày nên kim.', note: 'Kiên trì thì việc khó mấy cũng thành.' },
  { kind: 'Tục ngữ', text: 'Tiên học lễ, hậu học văn.', note: 'Học lễ nghĩa, đạo đức trước rồi mới học chữ.' },
  { kind: 'Tục ngữ', text: 'Một chữ là thầy, nửa chữ cũng là thầy.' },
  { kind: 'Ca dao', text: 'Ai ơi chớ bỏ ruộng hoang,\nBao nhiêu tấc đất tấc vàng bấy nhiêu.' },

  // ----- Lao động, cần kiệm -----
  { kind: 'Tục ngữ', text: 'Tấc đất tấc vàng.', note: 'Đất đai quý như vàng, cần trân trọng.' },
  { kind: 'Tục ngữ', text: 'Năng nhặt chặt bị.', note: 'Chăm chỉ góp nhặt từng chút sẽ thành nhiều.' },
  { kind: 'Tục ngữ', text: 'Kiến tha lâu cũng đầy tổ.' },
  { kind: 'Tục ngữ', text: 'Ăn có nhai, nói có nghĩ.', note: 'Nói năng phải suy nghĩ cẩn thận như ăn phải nhai kỹ.' },
  { kind: 'Ca dao', text: 'Cày đồng đang buổi ban trưa,\nMồ hôi thánh thót như mưa ruộng cày.\nAi ơi bưng bát cơm đầy,\nDẻo thơm một hạt đắng cay muôn phần.', note: 'Trân trọng công sức người làm ra hạt gạo.' },
  { kind: 'Ca dao', text: 'Người ta đi cấy lấy công,\nTôi nay đi cấy còn trông nhiều bề.\nTrông trời, trông đất, trông mây,\nTrông mưa, trông nắng, trông ngày, trông đêm.' },
  { kind: 'Tục ngữ', text: 'Nhất nước, nhì phân, tam cần, tứ giống.', note: 'Kinh nghiệm trồng lúa: quan trọng nhất là nước, rồi đến phân, sự chăm chỉ và giống.' },
  { kind: 'Tục ngữ', text: 'Ăn cây nào rào cây ấy.' },
  { kind: 'Tục ngữ', text: 'Tay làm hàm nhai, tay quai miệng trễ.', note: 'Có làm thì mới có ăn.' },
  { kind: 'Tục ngữ', text: 'Siêng làm thì có, siêng học thì hay.' },
  { kind: 'Tục ngữ', text: 'Của bền tại người.', note: 'Đồ vật bền hay không là do người biết giữ gìn.' },
  { kind: 'Tục ngữ', text: 'Ăn phải dành, có phải kiệm.' },
  { kind: 'Tục ngữ', text: 'Buôn có bạn, bán có phường.' },

  // ----- Đạo lý, cách sống -----
  { kind: 'Tục ngữ', text: 'Uống nước nhớ nguồn.', note: 'Hưởng thành quả thì nhớ đến người đã tạo ra nó.' },
  { kind: 'Tục ngữ', text: 'Ăn quả nhớ kẻ trồng cây.' },
  { kind: 'Tục ngữ', text: 'Lá lành đùm lá rách.', note: 'Người khá giả giúp đỡ người khó khăn.' },
  { kind: 'Ca dao', text: 'Nhiễu điều phủ lấy giá gương,\nNgười trong một nước phải thương nhau cùng.' },
  { kind: 'Ca dao', text: 'Bầu ơi thương lấy bí cùng,\nTuy rằng khác giống nhưng chung một giàn.', note: 'Người cùng quê hương, đất nước phải đoàn kết, thương yêu nhau.' },
  { kind: 'Tục ngữ', text: 'Một cây làm chẳng nên non,\nBa cây chụm lại nên hòn núi cao.', note: 'Đoàn kết tạo nên sức mạnh.' },
  { kind: 'Tục ngữ', text: 'Tốt gỗ hơn tốt nước sơn.', note: 'Phẩm chất bên trong quan trọng hơn vẻ ngoài.' },
  { kind: 'Tục ngữ', text: 'Đói cho sạch, rách cho thơm.', note: 'Dù nghèo khó vẫn giữ phẩm giá trong sạch.' },
  { kind: 'Tục ngữ', text: 'Gần mực thì đen, gần đèn thì sáng.', note: 'Môi trường, bạn bè ảnh hưởng lớn đến con người.' },
  { kind: 'Tục ngữ', text: 'Lời nói chẳng mất tiền mua,\nLựa lời mà nói cho vừa lòng nhau.' },
  { kind: 'Tục ngữ', text: 'Uốn lưỡi bảy lần trước khi nói.' },
  { kind: 'Tục ngữ', text: 'Một điều nhịn, chín điều lành.' },
  { kind: 'Tục ngữ', text: 'Thương người như thể thương thân.' },
  { kind: 'Tục ngữ', text: 'Ở hiền gặp lành.' },
  { kind: 'Tục ngữ', text: 'Gieo gió gặt bão.', note: 'Làm điều xấu sẽ nhận hậu quả lớn hơn.' },
  { kind: 'Tục ngữ', text: 'Ăn ngay nói thật, mọi tật mọi lành.' },
  { kind: 'Tục ngữ', text: 'Cây ngay không sợ chết đứng.', note: 'Người ngay thẳng thì không sợ bị vu oan.' },
  { kind: 'Tục ngữ', text: 'Nước chảy đá mòn.', note: 'Kiên trì bền bỉ thì việc khó cũng xong.' },
  { kind: 'Tục ngữ', text: 'Thất bại là mẹ thành công.' },
  { kind: 'Tục ngữ', text: 'Chớ thấy sóng cả mà ngã tay chèo.', note: 'Đừng nản lòng trước khó khăn.' },
  { kind: 'Tục ngữ', text: 'Đường đi hay tối, nói dối hay cùng.' },
  { kind: 'Tục ngữ', text: 'Người sống đống vàng.', note: 'Con người quý hơn mọi của cải.' },
  { kind: 'Tục ngữ', text: 'Một mặt người bằng mười mặt của.' },
  { kind: 'Tục ngữ', text: 'Bán anh em xa, mua láng giềng gần.', note: 'Hàng xóm gần gũi giúp nhau lúc cần.' },
  { kind: 'Tục ngữ', text: 'Tốt danh hơn lành áo.' },
  { kind: 'Tục ngữ', text: 'Giấy rách phải giữ lấy lề.', note: 'Dù khó khăn vẫn giữ nề nếp, gia phong.' },
  { kind: 'Tục ngữ', text: 'Một con ngựa đau, cả tàu bỏ cỏ.', note: 'Tinh thần đồng cảm, chia sẻ khi người khác gặp nạn.' },
  { kind: 'Tục ngữ', text: 'Chị ngã em nâng.' },
  { kind: 'Tục ngữ', text: 'Mất lòng trước, được lòng sau.', note: 'Nói thật lúc đầu có thể mất lòng nhưng về sau được tin.' },
  { kind: 'Tục ngữ', text: 'Biết thì thưa thốt, không biết thì dựa cột mà nghe.' },
  { kind: 'Tục ngữ', text: 'Ăn trông nồi, ngồi trông hướng.', note: 'Ăn ở phải biết ý tứ, phép tắc.' },
  { kind: 'Tục ngữ', text: 'Cẩn tắc vô áy náy.', note: 'Cẩn thận thì không phải ân hận.' },
  { kind: 'Tục ngữ', text: 'Sai một li, đi một dặm.' },
  { kind: 'Tục ngữ', text: 'Muốn ăn thì lăn vào bếp.' },
  { kind: 'Tục ngữ', text: 'Có chí thì nên.' },
  { kind: 'Tục ngữ', text: 'Lửa thử vàng, gian nan thử sức.' },
  { kind: 'Tục ngữ', text: 'Trăm hay không bằng tay quen.', note: 'Thực hành nhiều mới thành thạo.' },
  { kind: 'Tục ngữ', text: 'Ăn cỗ đi trước, lội nước theo sau.' },

  // ----- Thời tiết, kinh nghiệm dân gian -----
  { kind: 'Tục ngữ', text: 'Chuồn chuồn bay thấp thì mưa,\nBay cao thì nắng, bay vừa thì râm.' },
  { kind: 'Tục ngữ', text: 'Mống đông vồng tây, chẳng mưa dây cũng bão giật.' },
  { kind: 'Tục ngữ', text: 'Tháng bảy kiến bò, chỉ lo lại lụt.' },
  { kind: 'Tục ngữ', text: 'Đêm tháng năm chưa nằm đã sáng,\nNgày tháng mười chưa cười đã tối.', note: 'Tháng năm âm lịch đêm ngắn, tháng mười ngày ngắn.' },
  { kind: 'Tục ngữ', text: 'Ráng mỡ gà, có nhà thì giữ.', note: 'Trời có ráng vàng như mỡ gà là dấu hiệu sắp có bão.' },
  { kind: 'Tục ngữ', text: 'Trăng quầng thì hạn, trăng tán thì mưa.' },
  { kind: 'Tục ngữ', text: 'Được mùa lúa, úa mùa cau.' },
  { kind: 'Tục ngữ', text: 'Tháng Giêng là tháng ăn chơi,\nTháng Hai trồng đậu, trồng khoai, trồng cà.' },
  { kind: 'Ca dao', text: 'Tháng Chạp là tháng trồng khoai,\nTháng Giêng trồng đậu, tháng Hai trồng cà.' },
  { kind: 'Tục ngữ', text: 'Ăn cơm mới, nói chuyện cũ.' },
  { kind: 'Tục ngữ', text: 'Tháng Tám nắng rám trái bòng.' },

  // ----- Lễ Tết, phong tục -----
  { kind: 'Ca dao', text: 'Tháng Giêng ăn Tết ở nhà,\nTháng Hai cờ bạc, tháng Ba hội hè,\nTháng Tư đong đậu nấu chè,\nĂn Tết Đoan Ngọ trở về tháng Năm.', note: 'Bài ca dao kể việc từng tháng trong năm của người xưa.' },
  { kind: 'Ca dao', text: 'Dù ai đi ngược về xuôi,\nNhớ ngày Giỗ Tổ mùng Mười tháng Ba.', note: 'Nhắc người Việt nhớ ngày Giỗ Tổ Hùng Vương.' },
  { kind: 'Ca dao', text: 'Thịt mỡ, dưa hành, câu đối đỏ,\nCây nêu, tràng pháo, bánh chưng xanh.', note: 'Những hình ảnh quen thuộc của ngày Tết cổ truyền.' },
  { kind: 'Tục ngữ', text: 'Mùng Một Tết cha, mùng Hai Tết mẹ, mùng Ba Tết thầy.' },
  { kind: 'Ca dao', text: 'Tháng Sáu buôn nhãn bán trâm,\nTháng Bảy ngày rằm xá tội vong nhân,\nTháng Tám chơi đèn kéo quân,\nTrở về tháng Chín chung chân buôn hồng.' },
  { kind: 'Tục ngữ', text: 'Lễ Phật quanh năm không bằng rằm tháng Giêng.' },
  { kind: 'Ca dao', text: 'Ai ơi mồng Chín tháng Tư,\nKhông đi hội Gióng cũng hư mất đời.', note: 'Nói về hội Gióng (Phù Đổng, Hà Nội) mùng 9 tháng 4 âm lịch.' },

  // ----- Quê hương, đất nước -----
  { kind: 'Ca dao', text: 'Đường vô xứ Nghệ quanh quanh,\nNon xanh nước biếc như tranh họa đồ.' },
  { kind: 'Ca dao', text: 'Gió đưa cành trúc la đà,\nTiếng chuông Trấn Vũ, canh gà Thọ Xương.' },
  { kind: 'Ca dao', text: 'Rủ nhau xem cảnh Kiếm Hồ,\nXem cầu Thê Húc, xem chùa Ngọc Sơn.' },
  { kind: 'Ca dao', text: 'Đồng Đăng có phố Kỳ Lừa,\nCó nàng Tô Thị, có chùa Tam Thanh.' },
  { kind: 'Ca dao', text: 'Đứng bên ni đồng, ngó bên tê đồng, mênh mông bát ngát,\nĐứng bên tê đồng, ngó bên ni đồng, bát ngát mênh mông.' },
  { kind: 'Ca dao', text: 'Ai ơi đứng lại mà trông,\nKìa núi Thành Lạng, kìa sông Tam Cờ.' },
  { kind: 'Ca dao', text: 'Làng ta phong cảnh hữu tình,\nDân cư giang khúc như hình con long.' },
  { kind: 'Ca dao', text: 'Đồng Tháp Mười cò bay thẳng cánh,\nNước Tháp Mười lóng lánh cá tôm.' },
  { kind: 'Ca dao', text: 'Anh đi anh nhớ quê nhà,\nNhớ canh rau muống, nhớ cà dầm tương.' },
  { kind: 'Ca dao', text: 'Bắc thang lên hỏi ông trời,\nMang tiền cho gái có đòi được không.' },

  // ----- Tình yêu, tình nghĩa -----
  { kind: 'Ca dao', text: 'Thương nhau tam tứ núi cũng trèo,\nNgũ lục sông cũng lội, thất bát cửu thập đèo cũng qua.' },
  { kind: 'Ca dao', text: 'Muối ba năm muối đang còn mặn,\nGừng chín tháng gừng hãy còn cay.\nĐôi ta tình nặng nghĩa dày,\nCó xa nhau đi nữa cũng ba vạn sáu ngàn ngày mới xa.', note: 'Tình nghĩa vợ chồng bền chặt, son sắt.' },
  { kind: 'Ca dao', text: 'Trèo lên cây bưởi hái hoa,\nBước xuống vườn cà hái nụ tầm xuân.' },
  { kind: 'Ca dao', text: 'Ước gì sông rộng một gang,\nBắc cầu dải yếm cho chàng sang chơi.' },
  { kind: 'Ca dao', text: 'Qua đình ngả nón trông đình,\nĐình bao nhiêu ngói thương mình bấy nhiêu.' },

  // ----- Thành ngữ -----
  { kind: 'Thành ngữ', text: 'Chân cứng đá mềm.', note: 'Lời chúc vượt qua mọi khó khăn trên đường đi.' },
  { kind: 'Thành ngữ', text: 'Lá rụng về cội.', note: 'Đi đâu rồi cũng nhớ về quê hương, cội nguồn.' },
  { kind: 'Thành ngữ', text: 'Ôn cố tri tân.', note: 'Ôn lại cái cũ để hiểu cái mới.' },
  { kind: 'Thành ngữ', text: 'Đồng cam cộng khổ.', note: 'Cùng nhau chia sẻ ngọt bùi và gian khổ.' },
  { kind: 'Thành ngữ', text: 'Mưa thuận gió hòa.', note: 'Lời chúc thời tiết thuận lợi, mùa màng tốt tươi.' },
  { kind: 'Thành ngữ', text: 'An khang thịnh vượng.' },
  { kind: 'Thành ngữ', text: 'Vạn sự như ý.' },
  { kind: 'Thành ngữ', text: 'Tre già măng mọc.', note: 'Thế hệ trước qua đi thì thế hệ sau tiếp nối.' },
  { kind: 'Thành ngữ', text: 'Kính lão đắc thọ.', note: 'Kính trọng người già thì được sống lâu.' },
  { kind: 'Thành ngữ', text: 'Nhập gia tùy tục.' },
  { kind: 'Thành ngữ', text: 'Có đi có lại mới toại lòng nhau.' },

  // ----- Thơ cổ (đã thuộc phạm vi công cộng) -----
  { kind: 'Thơ', text: 'Trăm năm trong cõi người ta,\nChữ tài chữ mệnh khéo là ghét nhau.', author: 'Nguyễn Du, Truyện Kiều' },
  { kind: 'Thơ', text: 'Ngày xuân con én đưa thoi,\nThiều quang chín chục đã ngoài sáu mươi.\nCỏ non xanh tận chân trời,\nCành lê trắng điểm một vài bông hoa.', author: 'Nguyễn Du, Truyện Kiều' },
  { kind: 'Thơ', text: 'Thiện căn ở tại lòng ta,\nChữ tâm kia mới bằng ba chữ tài.', author: 'Nguyễn Du, Truyện Kiều' },
  { kind: 'Thơ', text: 'Sông núi nước Nam vua Nam ở,\nRành rành định phận tại sách trời.', author: 'Nam quốc sơn hà (bản dịch)' },
  { kind: 'Thơ', text: 'Việc nhân nghĩa cốt ở yên dân,\nQuân điếu phạt trước lo trừ bạo.', author: 'Nguyễn Trãi, Bình Ngô đại cáo (bản dịch)' },
  { kind: 'Thơ', text: 'Ao thu lạnh lẽo nước trong veo,\nMột chiếc thuyền câu bé tẻo teo.', author: 'Nguyễn Khuyến, Thu điếu' },
  { kind: 'Thơ', text: 'Bước tới Đèo Ngang bóng xế tà,\nCỏ cây chen đá, lá chen hoa.', author: 'Bà Huyện Thanh Quan, Qua Đèo Ngang' },
  { kind: 'Thơ', text: 'Thân em vừa trắng lại vừa tròn,\nBảy nổi ba chìm với nước non.', author: 'Hồ Xuân Hương, Bánh trôi nước' },
  { kind: 'Thơ', text: 'Một mai, một cuốc, một cần câu,\nThơ thẩn dầu ai vui thú nào.', author: 'Nguyễn Bỉnh Khiêm, Nhàn' },
  { kind: 'Thơ', text: 'Năm gian nhà cỏ thấp le te,\nNgõ tối đêm sâu đóm lập lòe.', author: 'Nguyễn Khuyến, Thu ẩm' },
];

/** Câu của ngày (cố định theo ngày). */
export function quoteOfDay(jd: number, offset = 0): Quote {
  const n = QUOTES.length;
  // Bước nhảy nguyên tố cùng nhau với n để các ngày liền nhau không trùng chủ đề.
  const i = (((jd * 37 + offset) % n) + n) % n;
  return QUOTES[i];
}
