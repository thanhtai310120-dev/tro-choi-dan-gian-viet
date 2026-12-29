import type { GameId } from './core/types'
export interface Field { key: string; label: string; min?: number; max?: number; step?: number; unit?: string; hint?: string; options?: { v: string; t: string }[] }
const CAI: Field = { key: 'cai', label: 'Ai làm cái', options: [{ v: 'may', t: 'Máy làm cái' }, { v: 'toi', t: 'Tôi làm cái' }, { v: 'xoay', t: 'Lần lượt' }], hint: 'Tôi làm cái: bạn (hoặc chủ bàn) ăn hay đền cho mọi nhà con. Lần lượt: mỗi ván đổi một người làm cái.' }
export interface Meta { id: GameId; title: string; blurb: string; color: string; seats: [number, number]; fields: Field[]; rules: string[] }
export const META: Record<GameId, Meta> = {
  tienlen: {
    id: 'tienlen', title: 'Tiến Lên', blurb: 'Bài lá miền Nam, 2 đến 4 người. Ai hết bài trước thì về nhất.', color: '#1D6E4E', seats: [2, 4],
    fields: [{ key: 'bet', label: 'Mỗi bậc thắng thua', min: 1, max: 1_000_000_000_000, step: 5, unit: 'xu' }, { key: 'turnSec', label: 'Thời gian mỗi lượt', min: 10, max: 90, step: 5, unit: 'giây' }],
    rules: [
      'Mỗi người 13 lá. Lá lớn dần từ 3 tới A rồi 2 (heo). Cùng số thì so chất: bích nhỏ nhất, rồi chuồn, rô, cơ.',
      'Ván đầu, ai cầm lá nhỏ nhất (thường là 3 bích) đi trước và phải đánh lá đó. Ván sau, người về nhất đi trước.',
      'Đánh lá lẻ, đôi, sám (ba lá), tứ quý, sảnh (3 lá liền trở lên, không có heo) hoặc đôi thông (3 đôi liền trở lên). Người sau phải đánh cùng kiểu, cùng số lá và lớn hơn, hoặc bỏ lượt.',
      'Chặt heo: 3 đôi thông hoặc tứ quý chặt được một heo; 4 đôi thông hoặc tứ quý chặt được đôi heo.',
      'Bỏ lượt thì phải chờ vòng sau. Ai cũng bỏ thì người đánh sau cùng được ra bài mới.',
      'Xu: 4 người thì nhất +3, nhì +1, ba −1, bét −3 bậc; 3 người: +2, 0, −2; 2 người: +2, −2.',
    ],
  },
  xidach: {
    id: 'xidach', title: 'Xì Dzách', blurb: 'Rút bài sao cho gần 21 nút nhất, đấu với nhà cái. 1 đến 10 người.', color: '#7B2CBF', seats: [1, 10],
    fields: [CAI, { key: 'bet', label: 'Mức cược gợi ý', min: 1, max: 1_000_000_000_000, step: 5, unit: 'xu', hint: 'Mỗi ván, nhà con tự chọn cược bao nhiêu tùy ý' }, { key: 'betSec', label: 'Thời gian đặt cược', min: 5, max: 60, step: 1, unit: 'giây' }, { key: 'turnSec', label: 'Thời gian mỗi lượt', min: 10, max: 90, step: 5, unit: 'giây' }],
    rules: [
      'Chọn máy làm cái, bạn làm cái, hoặc lần lượt mỗi người làm cái một ván. Đầu ván mỗi nhà con tự chọn tiền cược (gõ số hoặc bấm nhanh), không quá số xu đang có.',
      'Mỗi nhà con được chia 2 lá, lần lượt rút thêm hoặc dằn (dừng). Nhà cái rút sau cùng, phải đủ 15 nút mới được dằn. Tối đa 5 lá. Bạn luôn tự bấm Dằn, kể cả khi đã quắc: không ai dằn hộ và người khác không biết bạn quắc cho tới lúc lật bài.',
      'Lá 2 đến 10 tính theo số, J Q K là 10 nút. A: khi có 2 lá thì là 10 hoặc 11, từ 3 lá trở lên thì là 1 hoặc 10 (tự chọn cách có lợi nhất).',
      'Phải đủ 16 nút mới được dằn. Quá 21 nút là quắc (thua), nhưng nếu nhà cái cũng quắc thì hòa.',
      'Bài đặc biệt: Xì bàn (2 lá A) lớn nhất, ăn được cả Xì dách và Ngũ linh, ăn gấp 3. Xì dách (A với 10, J, Q hoặc K) và Ngũ linh (5 lá không quá 21) ngang nhau: gặp nhau thì hòa, ăn bài thường gấp 2. Nhà cái có bài này thì người chơi đền theo đúng mức đó.',
      'Còn lại so nút với nhà cái: hơn thì ăn tiền cược, kém thì mất, bằng thì hòa. Máy làm cái thì rút tới khi đủ 17 nút. Người làm cái ăn hay đền cho từng nhà con.',
      'Hết xu thì được lì xì lại 1.000 xu. Xu chỉ để chơi vui, không đổi ra tiền.',
    ],
  },
  baicao: {
    id: 'baicao', title: 'Bài Cào', blurb: 'Ba lá, so nút với nhà cái. Ba tiên là lớn nhất. 1 đến 10 người.', color: '#B9500A', seats: [1, 10],
    fields: [CAI, { key: 'bet', label: 'Mức cược gợi ý', min: 1, max: 1_000_000_000_000, step: 5, unit: 'xu', hint: 'Mỗi ván, nhà con tự chọn cược bao nhiêu tùy ý' }, { key: 'betSec', label: 'Thời gian đặt cược', min: 5, max: 60, step: 1, unit: 'giây' }],
    rules: [
      'Chọn máy làm cái, bạn làm cái, hoặc lần lượt mỗi người làm cái một ván. Đầu ván mỗi nhà con tự chọn tiền cược bao nhiêu tùy ý rồi bấm chốt.',
      'Mỗi người và nhà cái nhận 3 lá. Bạn có thể nặn từng lá cho hồi hộp rồi lật bài.',
      'A là 1 nút, 2 đến 9 theo số, 10 J Q K là 10. Cộng 3 lá, lấy số lẻ hàng đơn vị: 9 nút là cao nhất, 0 nút (bù) là thấp nhất.',
      'Ba tiên (cả 3 lá đều là J, Q, K) lớn hơn mọi bài, ăn gấp 3. Bị nhà cái ba tiên thì mất gấp 3.',
      'Hơn nút nhà cái thì ăn tiền cược, kém thì mất, bằng thì hòa.',
    ],
  },
  baucua: {
    id: 'baucua', title: 'Bầu Cua Tôm Cá', blurb: 'Đặt xu lên linh vật, lắc ba hột và chờ mở đĩa. 1 đến 10 người.', color: '#C8102E', seats: [1, 10],
    fields: [CAI, { key: 'betSec', label: 'Thời gian đặt cược', min: 5, max: 60, step: 1, unit: 'giây' }],
    rules: [
      'Chọn máy làm cái, bạn làm cái (bạn ăn hay đền cho mọi người), hoặc lần lượt.',
      'Sáu linh vật: Nai, Bầu, Gà, Cá, Cua, Tôm. Chọn mệnh giá xu (hoặc gõ số tùy ý) rồi chạm vào linh vật để đặt, chạm nhiều lần để đặt thêm. Đặt được nhiều ô cùng lúc.',
      'Hết giờ hoặc mọi người đều chốt thì nhà cái lắc 3 hột.',
      'Mỗi hột ra đúng linh vật bạn đặt thì bạn ăn bằng số tiền đặt ở ô đó (ra 2 hột ăn gấp 2, 3 hột ăn gấp 3). Ô không ra thì mất tiền đặt ô đó.',
      'Không đặt quá số xu đang có. Hết xu thì được lì xì lại 1.000 xu.',
    ],
  },
  oanquan: {
    id: 'oanquan', title: 'Ô Ăn Quan', blurb: 'Rải sỏi, ăn ô trống, giành quan. Hai người đấu trí.', color: '#8A5A2B', seats: [2, 2],
    fields: [{ key: 'bet', label: 'Xu thắng thua mỗi ván', min: 1, max: 1_000_000_000_000, step: 5, unit: 'xu' }, { key: 'turnSec', label: 'Thời gian mỗi lượt', min: 10, max: 90, step: 5, unit: 'giây' }],
    rules: [
      'Bàn có 10 ô dân (mỗi bên 5 ô, mỗi ô 5 sỏi) và 2 ô quan ở hai đầu, mỗi ô quan có 1 quan. Sỏi tính 1 điểm, quan tính 10 điểm.',
      'Tới lượt, chọn một ô dân bên mình còn sỏi, chọn hướng rồi rải mỗi ô một viên (rải cả vào ô quan).',
      'Rải hết mà ô kế tiếp còn sỏi thì bốc ô đó rải tiếp. Ô kế tiếp là ô quan còn quân thì mất lượt.',
      'Ô kế tiếp trống mà ô sau đó có sỏi thì ăn hết ô đó. Cứ cách một ô trống lại có ô có sỏi thì ăn tiếp. Gặp hai ô trống liền thì hết lượt.',
      'Tới lượt mà 5 ô dân bên mình đều trống thì lấy 5 điểm đã ăn rải lại, mỗi ô một viên. Không đủ 5 thì ván kết thúc.',
      'Hết cả hai quan thì ván kết thúc, sỏi còn bên nào thuộc về bên đó. Ai nhiều điểm hơn thì thắng.',
    ],
  },
  cangua: {
    id: 'cangua', title: 'Cờ Cá Ngựa', blurb: 'Gieo xúc xắc, xuất ngựa, đá ngựa đối thủ, về chuồng trước. 2 đến 4 người.', color: '#2160C4', seats: [2, 4],
    fields: [{ key: 'horses', label: 'Số ngựa mỗi người', min: 1, max: 4, step: 1, unit: 'con', hint: '2 con cho ván nhanh, 4 con là luật đầy đủ' }, { key: 'bet', label: 'Xu thắng thua mỗi ván', min: 1, max: 1_000_000_000_000, step: 5, unit: 'xu' }, { key: 'turnSec', label: 'Thời gian mỗi lượt', min: 5, max: 60, step: 5, unit: 'giây' }],
    rules: [
      'Mỗi người một màu, ngựa bắt đầu trong chuồng. Gieo được 6 hoặc 1 mới được xuất ngựa ra ô xuất phát cùng màu.',
      'Ngựa đi theo chiều kim đồng hồ đúng số nút xúc xắc. Không được nhảy qua ngựa khác (kể cả ngựa của mình).',
      'Đáp đúng ô có ngựa đối thủ thì đá ngựa đó về chuồng. Không được đáp lên ngựa của mình.',
      'Gieo được 6 thì được gieo thêm lượt nữa.',
      'Đi hết một vòng tới ô trước ô xuất phát thì lên chuồng đích (6 bậc), phải đi vừa đủ, không vượt quá bậc 6.',
      'Ai đưa hết ngựa lên chuồng đích trước thì thắng, mỗi người còn lại trả xu cho người thắng.',
    ],
  },
  noitu: {
    id: 'noitu', title: 'Nối Từ', blurb: 'Nối từ ghép 2 tiếng thật nhanh, bí là mất tim. 2 đến 8 người, có máy chơi cùng.', color: '#B5367A', seats: [2, 8],
    fields: [{ key: 'lives', label: 'Số tim mỗi người', min: 1, max: 5, step: 1, unit: 'tim' }, { key: 'turnSec', label: 'Thời gian mỗi lượt', min: 6, max: 30, step: 2, unit: 'giây' },
      { key: 'level', label: 'Máy chơi', options: [{ v: 'de', t: 'Dễ' }, { v: 'vua', t: 'Vừa' }, { v: 'kho', t: 'Khó' }] }, { key: 'bet', label: 'Xu thắng thua mỗi ván', min: 0, max: 1_000_000_000_000, step: 5, unit: 'xu' }],
    rules: [
      'Máy đưa ra một từ ghép 2 tiếng, ví dụ “quê nhà”. Người tới lượt phải nối một từ bắt đầu bằng tiếng cuối, ví dụ “nhà cửa”, rồi người sau nối “cửa sổ”…',
      'Từ phải có nghĩa (có trong từ điển tiếng Việt) và chưa ai dùng trong ván. Chỉ cần gõ tiếng thứ hai, tiếng đầu đã điền sẵn.',
      'Hết giờ, nối sai, nối từ đã dùng hoặc bấm Chịu thì mất 1 tim. Hết tim thì bị loại.',
      'Người còn lại cuối cùng thắng, mỗi người thua trả xu cho người thắng.',
      'Thiếu người thì thêm máy chơi cùng, chọn máy dễ, vừa hoặc khó.',
    ],
  },
  masoi: {
    id: 'masoi', title: 'Ma Sói', blurb: 'Vai bí mật, Sói cắn ban đêm, cả làng bỏ phiếu ban ngày. 5 đến 12 người, máy chơi cùng cho đủ vai.', color: '#2a2a6a', seats: [5, 12],
    fields: [{ key: 'nightSec', label: 'Thời gian ban đêm', min: 15, max: 90, step: 5, unit: 'giây' }, { key: 'daySec', label: 'Thời gian bàn bạc', min: 20, max: 180, step: 5, unit: 'giây' },
      { key: 'voteSec', label: 'Thời gian bỏ phiếu', min: 10, max: 60, step: 5, unit: 'giây' }, { key: 'bet', label: 'Xu thắng thua mỗi ván', min: 0, max: 1_000_000_000_000, step: 5, unit: 'xu' }],
    rules: [
      'Mỗi người nhận một vai bí mật: Sói 🐺, Tiên Tri 🔮, Bảo Vệ 🛡️, Phù Thủy 🧪 hoặc Dân Làng 🧑‍🌾. 5–6 người có 1 Sói, 7–9 người 2 Sói, 10–12 người 3 Sói.',
      'Ban đêm: bầy Sói chọn 1 người để cắn (Sói thấy nhau và nói riêng được). Tiên Tri soi 1 người xem có phải Sói. Bảo Vệ che 1 người (không che cùng người 2 đêm liền). Phù Thủy có 1 bình cứu người bị cắn và 1 bình độc.',
      'Trời sáng: biết ai đã chết và lộ vai người đó. Cả làng bàn bạc (gõ chữ, hoặc nói bằng giọng khi chơi trong phòng trò chuyện) rồi bỏ phiếu treo cổ người bị nghi nhất. Hoà phiếu thì không treo ai.',
      'Dân Làng thắng khi hết Sói. Sói thắng khi số Sói bằng hoặc nhiều hơn số người còn lại.',
      'Thiếu người thì máy vào cho đủ: máy cũng có vai, biết nói, nghi ngờ và bỏ phiếu. Bên thua trả xu, bên thắng chia nhau.',
    ],
  },
  typhu: {
    id: 'typhu', title: 'Cờ Tỷ Phú', blurb: 'Đổ xúc xắc đi quanh các tỉnh thành, mua đất, thu tiền thuê, xây nhà. 2 đến 4 người, có máy.', color: '#2a6ad0', seats: [2, 4],
    fields: [{ key: 'rounds', label: 'Số vòng mỗi người', min: 5, max: 30, step: 1, unit: 'vòng' }, { key: 'bet', label: 'Xu thắng thua mỗi ván', min: 0, max: 1_000_000_000_000, step: 5, unit: 'xu' }],
    rules: [
      'Mỗi người có 15.000 tiền ván (tiền ảo trong ván, không phải xu). Đi qua ô Bắt đầu nhận 2.000.',
      'Dừng ở ô đất chưa ai mua thì được mua. Dừng ở đất của người khác thì trả tiền thuê. Có đủ bộ cùng màu thì tiền thuê gấp đôi và được xây nhà (tối đa 3 nhà, thuê tăng mạnh).',
      'Ô Cơ hội rút thẻ may rủi. Ô Thuế nộp 1.000. Ô Vào tù: về ô Thăm tù và mất 1 lượt.',
      'Hết tiền là phá sản, đất trả về ngân hàng. Hết số vòng, ai nhiều tài sản nhất (tiền + đất + nhà) là Tỷ Phú.',
      'Người thắng nhận xu cược từ mỗi người thua. Thiếu người thì thêm máy.',
    ],
  },
}
export const GAME_ORDER: GameId[] = ['masoi', 'noitu', 'typhu', 'tienlen', 'xidach', 'baicao', 'baucua', 'oanquan', 'cangua']
