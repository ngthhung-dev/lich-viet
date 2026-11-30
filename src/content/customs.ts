// Ý nghĩa, phong tục, lễ vật và văn khấn tham khảo cho các ngày lễ, mùng 1, ngày rằm và ngày giỗ.
// Văn khấn soạn theo lối văn khấn cổ truyền thường dùng; mỗi vùng, mỗi nhà có thể khác.

export interface Prayer {
  title: string;
  text: string;
}

export interface DayGuide {
  title: string;
  about: string[];
  customs?: string[];
  offerings?: string[];
  prayers?: Prayer[];
}

const NAM_MO = 'Nam mô A Di Đà Phật! (3 lần)';
const TIN_CHU = 'Tín chủ (chúng) con là: …\nNgụ tại: …';

/** Ghép bài khấn theo khung văn khấn cổ truyền. */
function khan(opts: { kinhLay: string[]; dip: string; moi?: string; xin: string }): string {
  return [
    NAM_MO,
    '',
    ...opts.kinhLay.map((l) => `– ${l}`),
    '',
    TIN_CHU,
    '',
    `Hôm nay là ngày … tháng … năm …, ${opts.dip}`,
    `Tín chủ con thành tâm sửa biện hương hoa, lễ vật, trà quả, thắp nén tâm hương dâng lên trước án${opts.moi ? `, kính mời ${opts.moi}` : ''}.`,
    '',
    opts.xin,
    '',
    'Chúng con lễ bạc tâm thành, trước án kính lễ, cúi xin chứng giám.',
    '',
    NAM_MO,
  ].join('\n');
}

const LAY_PHAT = 'Con lạy chín phương Trời, mười phương chư Phật, chư Phật mười phương.';
const LAY_THAN = 'Con kính lạy Hoàng thiên Hậu thổ chư vị Tôn thần.';
const LAY_THO = 'Con kính lạy ngài Bản cảnh Thành hoàng, ngài Bản xứ Thổ địa, ngài Bản gia Táo quân cùng chư vị Tôn thần cai quản trong xứ này.';
const LAY_TO = 'Con kính lạy các cụ Tổ khảo, Tổ tỷ, Hiển khảo, Hiển tỷ, chư vị Hương linh nội ngoại họ … (họ nhà mình).';
const XIN_BINH_AN = 'Cúi xin chư vị Tôn thần, các cụ Tổ tiên thương xót con cháu, phù hộ độ trì cho toàn gia chúng con được bình an, mạnh khỏe, công việc hanh thông, gia đạo hưng long, mọi sự tốt lành.';

const THAN_VA_TO = [LAY_PHAT, LAY_THAN, LAY_THO, LAY_TO];

export const MUNG1_RAM: DayGuide = {
  title: 'Cúng mùng 1 và ngày rằm',
  about: [
    'Theo tục lệ người Việt, mùng 1 (ngày Sóc) và ngày rằm 15 (ngày Vọng) hằng tháng âm lịch là hai ngày cúng lễ thường kỳ: thắp hương bàn thờ Phật, thần linh, Thổ công và gia tiên để tỏ lòng thành kính, cầu bình an cho gia đình.',
    'Nhiều gia đình kiêng cãi vã, ăn chay hoặc làm việc thiện trong hai ngày này.',
  ],
  offerings: [
    'Hương, hoa tươi, đèn hoặc nến, nước sạch, trầu cau.',
    'Đĩa hoa quả, xôi chè hoặc mâm cơm (mặn hoặc chay tùy nhà).',
    'Thường cúng vào buổi sáng; nếu bận có thể cúng tối hôm trước (30 hoặc 14 âm).',
  ],
  prayers: [
    {
      title: 'Văn khấn thần linh, gia tiên ngày mùng 1 và ngày rằm',
      text: khan({
        kinhLay: THAN_VA_TO,
        dip: 'nhân ngày Sóc (mùng 1) / ngày Vọng (rằm),',
        moi: 'chư vị Tôn thần và các cụ Tổ tiên về chứng giám, thụ hưởng lễ vật',
        xin: XIN_BINH_AN,
      }),
    },
  ],
};

export const GIO: DayGuide = {
  title: 'Cúng ngày giỗ',
  about: [
    'Ngày giỗ là ngày tưởng nhớ người đã khuất, tính theo ngày mất âm lịch. Giỗ đầu (năm thứ nhất) và giỗ hết (năm thứ hai) là tang lễ; từ năm thứ ba trở đi gọi là giỗ thường (cát kỵ).',
    'Hôm trước ngày giỗ thường làm lễ tiên thường (cáo giỗ), báo với thần linh, gia tiên và mời hương linh người mất về hưởng giỗ.',
  ],
  offerings: [
    'Hương, hoa, đèn nến, trầu cau, rượu, nước.',
    'Mâm cỗ mặn hoặc chay theo món người mất lúc sinh thời ưa thích; xôi, gà luộc, canh, các món xào, nem.',
    'Có thể thêm vàng mã tùy phong tục gia đình.',
  ],
  prayers: [
    {
      title: 'Văn khấn ngày giỗ thường (cát kỵ)',
      text: khan({
        kinhLay: [...THAN_VA_TO, 'Con kính lạy hương linh … (tên người mất), mất ngày … tháng … năm … (âm lịch).'],
        dip: 'chính ngày giỗ của … (cụ, ông, bà, cha, mẹ…),',
        moi: 'hương linh … về chứng giám, thụ hưởng lễ vật; kính mời các vị Tổ tiên nội ngoại cùng về hâm hưởng',
        xin: 'Thương nhớ người đã khuất, con cháu thành tâm tưởng niệm. Cúi xin hương linh phù hộ cho con cháu được bình an, mạnh khỏe, gia đình hòa thuận, làm ăn thuận lợi.',
      }),
    },
  ],
};

export const HOLIDAY_GUIDES: Record<string, DayGuide> = {
  giaothua: {
    title: 'Giao thừa',
    about: [
      'Giao thừa là thời khắc chuyển giao giữa năm cũ và năm mới, vào giờ Tý (khoảng 23 giờ đêm 30 hoặc 29 tháng Chạp đến 1 giờ sáng mùng 1 Tết).',
      'Theo tín ngưỡng dân gian, mỗi năm có một vị Hành khiển cai quản việc nhân gian. Lễ Giao thừa là để tiễn quan Hành khiển năm cũ, đón quan Hành khiển năm mới, cầu một năm bình an, may mắn.',
    ],
    customs: [
      'Cúng hai lễ: lễ ngoài trời (sân, hiên) cúng các vị thần, và lễ trong nhà cúng thần linh, gia tiên.',
      'Sau Giao thừa có tục xông đất (người đầu tiên vào nhà), hái lộc đầu năm, chúc Tết.',
    ],
    offerings: [
      'Lễ ngoài trời: hương, hoa, đèn nến, trầu cau, rượu, nước; gà luộc hoặc mâm cỗ (bánh chưng, xôi, giò…), mũ áo, vàng mã.',
      'Lễ trong nhà: mâm ngũ quả, bánh chưng, xôi, gà, hương hoa, đèn nến.',
    ],
    prayers: [
      {
        title: 'Văn khấn Giao thừa ngoài trời',
        text: [
          NAM_MO,
          '',
          '– Con lạy chín phương Trời, mười phương chư Phật, chư Phật mười phương.',
          '– Con kính lạy Đức Đương niên Hành khiển, Đức Đương cảnh Thành hoàng chư vị Tôn thần.',
          '– Con kính lạy các ngài Cựu niên Đương cai Hành khiển và các ngài Tân niên Đương cai Hành khiển.',
          '– Con kính lạy các ngài Bản cảnh Thành hoàng, Bản xứ Thổ địa, Bản gia Táo quân cùng chư vị Tôn thần.',
          '',
          'Nay phút Giao thừa năm cũ đã qua, đón mừng năm mới … (năm can chi) đã tới.',
          TIN_CHU,
          '',
          'Tín chủ con thành tâm sửa biện hương hoa, lễ vật, kim ngân trà quả, thắp nén tâm hương, ngoài trời kính dâng.',
          'Thành tâm kính tiễn ngài Cựu niên Hành khiển, kính đón ngài Tân niên Hành khiển. Cúi xin các ngài giáng lâm chứng giám lòng thành, phù hộ cho toàn gia chúng con năm mới được an khang thịnh vượng, vạn sự tốt lành, sức khỏe dồi dào.',
          '',
          'Chúng con lễ bạc tâm thành, trước án kính lễ, cúi xin chứng giám.',
          '',
          NAM_MO,
        ].join('\n'),
      },
      {
        title: 'Văn khấn Giao thừa trong nhà',
        text: khan({
          kinhLay: THAN_VA_TO,
          dip: 'là phút Giao thừa, năm cũ đã qua, năm mới … (năm can chi) vừa đến,',
          moi: 'chư vị Tôn thần, các cụ Tổ tiên về đón năm mới cùng con cháu',
          xin: 'Cúi xin chư vị Tôn thần, các cụ Tổ tiên phù hộ độ trì cho toàn gia chúng con năm mới bình an, mạnh khỏe, làm ăn phát đạt, gia đình hòa thuận, vạn sự như ý.',
        }),
      },
    ],
  },

  l0101: {
    title: 'Tết Nguyên Đán',
    about: [
      'Tết Nguyên Đán (Tết Cả, Tết Ta) là lễ lớn nhất trong năm của người Việt, mở đầu năm mới âm lịch. "Nguyên" là khởi đầu, "Đán" là buổi sớm: buổi sáng đầu tiên của năm.',
      'Tết là dịp đoàn viên gia đình, tưởng nhớ tổ tiên, cầu chúc một năm mới may mắn, an lành.',
    ],
    customs: [
      'Mùng 1 Tết cha (thăm họ nội), mùng 2 Tết mẹ (họ ngoại), mùng 3 Tết thầy.',
      'Xông đất, chúc Tết, mừng tuổi (lì xì) cho trẻ nhỏ và người già, đi lễ chùa, hái lộc đầu xuân.',
      'Kiêng quét nhà, cãi vã, nói điều xui trong những ngày đầu năm theo quan niệm dân gian.',
    ],
    offerings: [
      'Mâm ngũ quả (miền Bắc thường có chuối, bưởi, phật thủ…; miền Nam có mãng cầu, dừa, đu đủ, xoài: "cầu vừa đủ xài").',
      'Bánh chưng hoặc bánh tét, xôi gấc, gà luộc, giò, dưa hành, canh măng…',
      'Hương, hoa (đào, mai, cúc), đèn nến, rượu, trà.',
    ],
    prayers: [
      {
        title: 'Văn khấn gia tiên sáng mùng 1 Tết',
        text: khan({
          kinhLay: THAN_VA_TO,
          dip: 'nhân ngày đầu xuân năm mới … (năm can chi),',
          moi: 'các cụ Tổ tiên về ăn Tết cùng con cháu',
          xin: 'Cúi xin các cụ Tổ tiên phù hộ cho con cháu năm mới được mạnh khỏe, bình an, học hành tấn tới, làm ăn thịnh vượng, gia đình đầm ấm, vạn sự cát tường.',
        }),
      },
    ],
  },

  l0201: {
    title: 'Mùng 2 Tết',
    about: ['Theo câu "mùng Một Tết cha, mùng Hai Tết mẹ", ngày mùng 2 Tết con cháu thường về thăm, chúc Tết bên ngoại. Gia đình vẫn thắp hương gia tiên sáng mùng 2 như ngày mùng 1.'],
  },

  l0301: {
    title: 'Mùng 3 Tết',
    about: [
      'Mùng 3 Tết là ngày Tết thầy: học trò đến chúc Tết thầy cô.',
      'Nhiều gia đình làm lễ hóa vàng (tạ năm) vào mùng 3 hoặc mùng 4 để tiễn tổ tiên trở về, kết thúc những ngày cúng Tết.',
    ],
    offerings: ['Mâm cơm cúng gia tiên, hương hoa, vàng mã để hóa sau khi cúng.'],
    prayers: [
      {
        title: 'Văn khấn lễ hóa vàng (tạ năm)',
        text: khan({
          kinhLay: THAN_VA_TO,
          dip: 'nhân dịp lễ hóa vàng, tiễn các cụ Tổ tiên sau những ngày Tết,',
          moi: 'các cụ Tổ tiên thụ hưởng lễ vật',
          xin: 'Nay lễ Tết đã hoàn, con cháu xin hóa vàng tiễn các cụ. Cúi xin các cụ phù hộ cho con cháu cả năm bình an, mạnh khỏe, công việc thuận lợi.',
        }),
      },
    ],
  },

  l1501: {
    title: 'Rằm tháng Giêng (Tết Nguyên Tiêu)',
    about: [
      'Rằm tháng Giêng là ngày trăng tròn đầu tiên của năm mới, còn gọi là Tết Nguyên Tiêu hay Tết Thượng Nguyên.',
      'Dân gian có câu "Lễ Phật quanh năm không bằng rằm tháng Giêng": đây là dịp đi lễ chùa, cầu an cho cả năm.',
    ],
    customs: ['Đi lễ chùa, cúng gia tiên và thần linh tại nhà, phóng sinh, làm việc thiện; ở nhiều nơi có ngày thơ Việt Nam vào dịp này.'],
    offerings: ['Hương, hoa, đèn nến, trầu cau, hoa quả; mâm cỗ chay hoặc mặn (xôi, chè, gà luộc, giò…).'],
    prayers: [
      {
        title: 'Văn khấn rằm tháng Giêng',
        text: khan({
          kinhLay: THAN_VA_TO,
          dip: 'nhân ngày rằm tháng Giêng (Tết Thượng Nguyên),',
          moi: 'chư vị Tôn thần và các cụ Tổ tiên về chứng giám',
          xin: 'Cúi xin chư vị Tôn thần, các cụ Tổ tiên phù hộ cho toàn gia chúng con cả năm được bình an, sức khỏe dồi dào, công việc hanh thông, tài lộc vượng tiến.',
        }),
      },
    ],
  },

  l0303: {
    title: 'Tết Hàn thực',
    about: [
      'Tết Hàn thực (ăn đồ lạnh) vào mùng 3 tháng 3 âm lịch, gốc tích từ Trung Quốc tưởng nhớ Giới Tử Thôi.',
      'Ở Việt Nam, ngày này gắn với bánh trôi, bánh chay; nhiều nơi còn gắn với tưởng nhớ các vua Hùng và tổ tiên.',
    ],
    offerings: ['Bánh trôi, bánh chay, hương hoa, nước, hoa quả.'],
    prayers: [
      {
        title: 'Văn khấn Tết Hàn thực',
        text: khan({
          kinhLay: THAN_VA_TO,
          dip: 'nhân Tết Hàn thực mùng 3 tháng 3,',
          moi: 'các cụ Tổ tiên về thụ hưởng',
          xin: XIN_BINH_AN,
        }),
      },
    ],
  },

  l1003: {
    title: 'Giỗ Tổ Hùng Vương',
    about: [
      'Giỗ Tổ Hùng Vương (mùng 10 tháng 3 âm lịch) là ngày tưởng nhớ các vua Hùng đã có công dựng nước Văn Lang, cội nguồn của dân tộc Việt Nam.',
      'Tín ngưỡng thờ cúng Hùng Vương được UNESCO ghi danh là Di sản văn hóa phi vật thể đại diện của nhân loại (2012). Đây là ngày nghỉ lễ chính thức.',
    ],
    customs: ['Lễ hội Đền Hùng (Phú Thọ) với lễ dâng hương; các gia đình có thể thắp hương tưởng nhớ Quốc tổ tại nhà.'],
    offerings: ['Bánh chưng, bánh giầy (tích Lang Liêu), hương, hoa, hoa quả.'],
    prayers: [
      {
        title: 'Văn khấn dâng hương tưởng niệm Quốc tổ (tại gia)',
        text: khan({
          kinhLay: [LAY_PHAT, 'Con kính lạy Quốc tổ Hùng Vương và các vua Hùng có công dựng nước.', LAY_THO, LAY_TO],
          dip: 'là ngày Giỗ Tổ Hùng Vương mùng 10 tháng 3,',
          moi: 'tưởng nhớ công đức các vua Hùng',
          xin: 'Con cháu nước Việt muôn đời ghi nhớ công ơn dựng nước. Cúi xin Quốc tổ phù hộ cho đất nước thái bình, gia đình chúng con bình an, hạnh phúc.',
        }),
      },
    ],
  },

  l1504: {
    title: 'Lễ Phật Đản',
    about: ['Lễ Phật Đản (rằm tháng 4 âm lịch) kỷ niệm ngày Đức Phật Thích Ca Mâu Ni đản sinh, là đại lễ của Phật giáo.'],
    customs: ['Đi chùa lễ Phật, tắm Phật, rước đèn, phóng sinh, ăn chay, làm việc thiện.'],
    offerings: ['Lễ chay: hương, hoa tươi, đèn, hoa quả, oản, xôi chè (không dùng đồ mặn khi cúng Phật).'],
    prayers: [
      {
        title: 'Văn khấn cúng Phật tại gia ngày Phật Đản',
        text: [
          NAM_MO,
          '',
          '– Con kính lạy Đức Phật Thích Ca Mâu Ni, chư Phật mười phương, chư Bồ Tát.',
          '',
          TIN_CHU,
          '',
          'Hôm nay là ngày rằm tháng Tư, ngày Đức Phật đản sinh, con thành tâm dâng hương hoa, phẩm vật, nguyện noi theo lời Phật dạy: sống thiện lành, từ bi, hỷ xả.',
          'Cúi xin chư Phật từ bi gia hộ cho gia đình con được bình an, thân tâm an lạc, trí tuệ sáng suốt.',
          '',
          NAM_MO,
        ].join('\n'),
      },
    ],
  },

  l0505: {
    title: 'Tết Đoan Ngọ',
    about: [
      'Tết Đoan Ngọ (mùng 5 tháng 5 âm lịch) còn gọi là Tết diệt sâu bọ. Đây là lúc giao mùa, sâu bệnh và dịch bệnh dễ phát sinh.',
      'Dân gian ăn rượu nếp, hoa quả chua (mận, vải, dưa hấu) vào sáng sớm với ý nghĩa "giết sâu bọ" trong người.',
    ],
    customs: ['Ăn rượu nếp, bánh tro (miền Nam), hái lá thuốc vào giờ Ngọ, nhuộm móng tay cho trẻ.'],
    offerings: ['Rượu nếp, bánh tro hoặc bánh ú, hoa quả (mận, vải, dưa hấu…), hương hoa, có thể thêm mâm cơm.'],
    prayers: [
      {
        title: 'Văn khấn Tết Đoan Ngọ',
        text: khan({
          kinhLay: THAN_VA_TO,
          dip: 'nhân Tết Đoan Ngọ mùng 5 tháng 5,',
          moi: 'chư vị Tôn thần và các cụ Tổ tiên về chứng giám',
          xin: 'Cúi xin chư vị Tôn thần, các cụ Tổ tiên phù hộ cho toàn gia chúng con tránh được bệnh tật, tai ương, mạnh khỏe bình an, mọi việc hanh thông.',
        }),
      },
    ],
  },

  l1507: {
    title: 'Lễ Vu Lan, Rằm tháng Bảy',
    about: [
      'Theo Phật giáo, lễ Vu Lan bắt nguồn từ tích Bồ Tát Mục Kiền Liên cứu mẹ, là mùa báo hiếu cha mẹ, ông bà. Người còn mẹ cài bông hồng đỏ, người mất mẹ cài bông hồng trắng.',
      'Dân gian coi rằm tháng Bảy cũng là ngày xá tội vong nhân: cúng cô hồn, bố thí cho các vong linh không nơi nương tựa.',
    ],
    customs: ['Đi chùa dự lễ Vu Lan, cúng gia tiên, cúng chúng sinh (cô hồn) ngoài trời vào buổi chiều, làm việc thiện.'],
    offerings: [
      'Gia tiên: mâm cơm mặn hoặc chay, hương hoa, đèn nến, hoa quả.',
      'Cúng chúng sinh (ngoài trời): cháo trắng loãng, bỏng ngô, gạo, muối, khoai lang luộc, bánh kẹo, nước, quần áo giấy, vàng mã.',
    ],
    prayers: [
      {
        title: 'Văn khấn gia tiên rằm tháng Bảy',
        text: khan({
          kinhLay: THAN_VA_TO,
          dip: 'nhân ngày rằm tháng Bảy, tiết Trung Nguyên, mùa Vu Lan báo hiếu,',
          moi: 'các cụ Tổ tiên về thụ hưởng',
          xin: 'Con cháu ghi nhớ công ơn sinh thành dưỡng dục. Cúi xin các cụ phù hộ cho toàn gia chúng con được bình an, mạnh khỏe, mọi việc tốt lành.',
        }),
      },
      {
        title: 'Văn khấn cúng chúng sinh (cô hồn)',
        text: [
          NAM_MO,
          '',
          '– Con lạy chín phương Trời, mười phương chư Phật, chư Phật mười phương.',
          '– Con lạy Đức Phật Di Đà, Đức Bồ Tát Quan Thế Âm, Đức Địa Tạng Vương Bồ Tát.',
          '',
          TIN_CHU,
          '',
          'Hôm nay là ngày rằm tháng Bảy, tiết Trung Nguyên, ngày xá tội vong nhân, tín chủ con thành tâm sửa biện hương hoa, phẩm vật, cháo gạo, kính cẩn cúng dâng.',
          'Nghĩ đến các vong linh cô hồn không nơi nương tựa, không người thờ cúng, nhân dịp này kính mời về đây thụ hưởng lễ vật, nghe kinh Phật mà sớm được siêu thoát.',
          'Cúi xin chư Phật, chư Bồ Tát chứng minh, phù hộ cho gia đình chúng con được bình an.',
          '',
          NAM_MO,
        ].join('\n'),
      },
    ],
  },

  l1508: {
    title: 'Tết Trung thu',
    about: [
      'Tết Trung thu (rằm tháng 8 âm lịch) là lúc trăng tròn và sáng nhất năm, gắn với tích chú Cuội, chị Hằng.',
      'Ngày nay Trung thu là Tết của trẻ em: rước đèn, phá cỗ, múa lân; cũng là dịp gia đình sum họp, tặng nhau bánh trung thu.',
    ],
    customs: ['Rước đèn ông sao, đèn kéo quân, phá cỗ trông trăng, múa lân, làm mâm cỗ bày hình con vật bằng hoa quả.'],
    offerings: ['Bánh nướng, bánh dẻo, hoa quả (bưởi, hồng, na, chuối…), hương hoa, có thể cúng mâm cơm gia tiên.'],
    prayers: [
      {
        title: 'Văn khấn rằm tháng Tám',
        text: khan({
          kinhLay: THAN_VA_TO,
          dip: 'nhân ngày rằm tháng Tám, Tết Trung thu,',
          moi: 'chư vị Tôn thần và các cụ Tổ tiên về chứng giám',
          xin: XIN_BINH_AN,
        }),
      },
    ],
  },

  l0909: {
    title: 'Tết Trùng Cửu',
    about: ['Tết Trùng Cửu (mùng 9 tháng 9 âm lịch, hai số 9 trùng nhau) là ngày lên cao, ngắm hoa cúc, uống rượu cúc để cầu sức khỏe, trường thọ. Ở Việt Nam ngày này ít phổ biến, chủ yếu còn trong sách vở và ở một số vùng.'],
  },

  l1010: {
    title: 'Tết Thường Tân (Tết cơm mới)',
    about: ['Tết Thường Tân (mùng 10 tháng 10 âm lịch) là lễ mừng vụ lúa mới. Gia đình nấu cơm gạo mới, làm cốm, bánh để dâng cúng tổ tiên, tạ ơn trời đất cho mùa màng bội thu.'],
    offerings: ['Cơm gạo mới, xôi, cốm, hương hoa, hoa quả.'],
    prayers: [
      {
        title: 'Văn khấn Tết cơm mới',
        text: khan({
          kinhLay: THAN_VA_TO,
          dip: 'nhân Tết Thường Tân, mừng vụ lúa mới,',
          moi: 'chư vị Tôn thần và các cụ Tổ tiên thụ hưởng cơm mới',
          xin: 'Cúi xin chư vị Tôn thần, các cụ Tổ tiên phù hộ cho mùa màng tươi tốt, gia đình no ấm, bình an.',
        }),
      },
    ],
  },

  l2312: {
    title: 'Ông Công ông Táo về trời',
    about: [
      'Ngày 23 tháng Chạp, theo tín ngưỡng dân gian, Táo quân (vua Bếp) cưỡi cá chép về trời báo cáo với Ngọc Hoàng mọi việc trong nhà suốt một năm.',
      'Đây cũng là ngày bắt đầu không khí chuẩn bị Tết: dọn dẹp nhà cửa, lau dọn bàn thờ.',
    ],
    customs: ['Cúng trước 12 giờ trưa ngày 23 tháng Chạp; sau đó thả cá chép ra sông, hồ (nên thả nơi nước sạch, không ném cả túi nilon) và hóa vàng mã.'],
    offerings: ['Mũ ông Công, áo, hia (hoặc bộ đồ Táo quân bằng giấy), cá chép sống (hoặc cá giấy), hương hoa, mâm cỗ (gà luộc, xôi, giò, canh…), hoa quả, trầu cau, rượu.'],
    prayers: [
      {
        title: 'Văn khấn ông Công ông Táo',
        text: [
          NAM_MO,
          '',
          '– Con lạy chín phương Trời, mười phương chư Phật, chư Phật mười phương.',
          '– Con kính lạy ngài Đông Trù Tư mệnh Táo phủ Thần quân.',
          '',
          TIN_CHU,
          '',
          'Hôm nay là ngày 23 tháng Chạp năm …, tín chủ con thành tâm sửa biện hương hoa, phẩm vật, xiêm hài áo mũ, kính dâng lên Tôn thần.',
          'Thần quân chứng giám mọi việc trong nhà một năm qua; nay ngày tiễn Thần về trời, cúi xin Thần quân bỏ qua những điều lầm lỗi, tâu trình những điều tốt đẹp, phù hộ cho toàn gia chúng con năm mới bình an, mạnh khỏe, làm ăn phát đạt.',
          '',
          'Chúng con lễ bạc tâm thành, trước án kính lễ, cúi xin chứng giám.',
          '',
          NAM_MO,
        ].join('\n'),
      },
    ],
  },

  // ----- Ngày lễ dương lịch -----
  s0101: {
    title: 'Tết Dương lịch',
    about: ['Tết Dương lịch (1/1) mở đầu năm mới theo lịch quốc tế, là ngày nghỉ lễ chính thức ở Việt Nam. Không có nghi lễ cúng bắt buộc; nhiều gia đình thắp hương gia tiên, đi chơi, đón năm mới cùng bạn bè.'],
  },
  s1402: {
    title: 'Lễ Tình nhân (Valentine)',
    about: ['Ngày 14/2 gắn với tích Thánh Valentine, là dịp các cặp đôi tặng hoa, sô-cô-la, bày tỏ tình cảm. Ở Việt Nam đây là ngày vui, không phải ngày nghỉ.'],
  },
  s0803: {
    title: 'Ngày Quốc tế Phụ nữ',
    about: ['Ngày 8/3 tôn vinh phụ nữ trên toàn thế giới, gắn với phong trào đấu tranh đòi quyền bình đẳng của nữ công nhân. Ở Việt Nam là dịp tặng hoa, quà cho mẹ, vợ, chị em, đồng nghiệp nữ.'],
  },
  s3004: {
    title: 'Ngày Giải phóng miền Nam, thống nhất đất nước',
    about: ['Ngày 30/4/1975 kết thúc cuộc kháng chiến, thống nhất đất nước. Đây là ngày nghỉ lễ chính thức, thường liền với 1/5 thành kỳ nghỉ dài.'],
  },
  s0105: {
    title: 'Ngày Quốc tế Lao động',
    about: ['Ngày 1/5 tôn vinh người lao động, bắt nguồn từ phong trào đấu tranh đòi ngày làm 8 giờ. Là ngày nghỉ lễ chính thức ở Việt Nam.'],
  },
  s0106: {
    title: 'Ngày Quốc tế Thiếu nhi',
    about: ['Ngày 1/6 dành cho trẻ em, nhắc nhở quyền được bảo vệ, chăm sóc và giáo dục. Là dịp tặng quà, vui chơi cùng con trẻ.'],
  },
  s2806: {
    title: 'Ngày Gia đình Việt Nam',
    about: ['Ngày 28/6 tôn vinh giá trị gia đình Việt Nam, khuyến khích các thành viên dành thời gian cho nhau, giữ gìn nếp nhà.'],
  },
  s2707: {
    title: 'Ngày Thương binh - Liệt sĩ',
    about: ['Ngày 27/7 tri ân các thương binh, liệt sĩ và người có công với đất nước. Nhiều gia đình thắp hương tưởng nhớ, đi viếng nghĩa trang liệt sĩ, thăm hỏi gia đình chính sách.'],
  },
  s0209: {
    title: 'Ngày Quốc khánh',
    about: ['Ngày 2/9/1945 Chủ tịch Hồ Chí Minh đọc Tuyên ngôn Độc lập, khai sinh nước Việt Nam Dân chủ Cộng hòa. Người lao động được nghỉ 2 ngày (2/9 và một ngày liền kề).'],
  },
  s2010: {
    title: 'Ngày Phụ nữ Việt Nam',
    about: ['Ngày 20/10 kỷ niệm ngày thành lập Hội Liên hiệp Phụ nữ Việt Nam (1930), tôn vinh phụ nữ Việt Nam. Là dịp tặng hoa, quà, lời chúc cho mẹ, vợ, chị em.'],
  },
  s2011: {
    title: 'Ngày Nhà giáo Việt Nam',
    about: ['Ngày 20/11 tri ân thầy cô giáo, thể hiện truyền thống "tôn sư trọng đạo". Học trò thăm hỏi, tặng hoa, gửi lời cảm ơn thầy cô.'],
  },
  s2411: {
    title: 'Ngày Văn hóa Việt Nam',
    about: [
      'Ngày 24/11 hằng năm là Ngày Văn hóa Việt Nam (Nghị quyết 28/2026/QH16); người lao động được nghỉ làm việc, hưởng nguyên lương.',
      'Ngày 24/11/1946 là ngày khai mạc Hội nghị Văn hóa toàn quốc lần thứ nhất. Đây là dịp tôn vinh, giữ gìn và lan tỏa các giá trị văn hóa Việt Nam.',
    ],
  },
  s2212: {
    title: 'Ngày thành lập Quân đội Nhân dân Việt Nam',
    about: ['Ngày 22/12/1944 thành lập Đội Việt Nam Tuyên truyền Giải phóng quân, tiền thân của Quân đội Nhân dân Việt Nam; cũng là Ngày hội Quốc phòng toàn dân.'],
  },
  s2412: {
    title: 'Đêm Giáng sinh',
    about: ['Đêm 24/12 là đêm vọng lễ Giáng sinh, mừng Chúa Giê-su ra đời. Người Công giáo dự lễ nửa đêm; nhiều người đi chơi, ngắm trang trí Noel.'],
  },
};

/** Hướng dẫn cho một ngày lễ (theo id), hoặc undefined. */
export function guideFor(id: string): DayGuide | undefined {
  return HOLIDAY_GUIDES[id];
}
