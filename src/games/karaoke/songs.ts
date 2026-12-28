/** Bài hát cho Karaoke: giai điệu đã hết bản quyền (dân ca, giai điệu cổ), lời dân gian hoặc lời viết riêng cho trò chơi. Nốt: [midi, số phách, chữ]. */
export interface Song { id: string; title: string; note: string; bpm: number; notes: [number, number, string][] }
const C4 = 60, D4 = 62, E4 = 64, F4 = 65, G4 = 67, A4 = 69, B3 = 59, G3 = 55, A3 = 57, C5 = 72

export const SONGS: Song[] = [
  { id: 'buomvang', title: 'Kìa Con Bướm Vàng', note: 'Đồng dao, lời dân gian', bpm: 100, notes: [
    [C4, 1, 'Kìa'], [D4, 1, 'con'], [E4, 1, 'bướm'], [C4, 1, 'vàng,'], [C4, 1, 'kìa'], [D4, 1, 'con'], [E4, 1, 'bướm'], [C4, 1, 'vàng.'],
    [E4, 1, 'Xòe'], [F4, 1, 'đôi'], [G4, 2, 'cánh,'], [E4, 1, 'xòe'], [F4, 1, 'đôi'], [G4, 2, 'cánh.'],
    [G4, 0.5, 'Tung'], [A4, 0.5, 'cánh'], [G4, 0.5, 'bay'], [F4, 0.5, 'lên'], [E4, 1, 'trời,'], [C4, 1, ''],
    [G4, 0.5, 'tung'], [A4, 0.5, 'cánh'], [G4, 0.5, 'bay'], [F4, 0.5, 'lên'], [E4, 1, 'trời.'], [C4, 1, ''],
    [C4, 1, 'Em'], [G3, 1, 'ngồi'], [C4, 2, 'xem,'], [C4, 1, 'em'], [G3, 1, 'ngồi'], [C4, 2, 'xem.'],
  ] },
  { id: 'saolaplanh', title: 'Sao Lấp Lánh', note: 'Giai điệu cổ châu Âu, lời viết riêng', bpm: 96, notes: [
    [C4, 1, 'Lấp'], [C4, 1, 'lánh'], [G4, 1, 'lấp'], [G4, 1, 'lánh'], [A4, 1, 'ngôi'], [A4, 1, 'sao'], [G4, 2, ''],
    [F4, 1, 'Trên'], [F4, 1, 'cao'], [E4, 1, 'em'], [E4, 1, 'ngắm'], [D4, 1, 'biết'], [D4, 1, 'bao'], [C4, 2, ''],
    [G4, 1, 'Như'], [G4, 1, 'viên'], [F4, 1, 'kim'], [F4, 1, 'cương'], [E4, 1, 'trên'], [E4, 1, 'trời'], [D4, 2, ''],
    [G4, 1, 'Đêm'], [G4, 1, 'đêm'], [F4, 1, 'soi'], [F4, 1, 'sáng'], [E4, 1, 'muôn'], [E4, 1, 'nơi'], [D4, 2, ''],
    [C4, 1, 'Lấp'], [C4, 1, 'lánh'], [G4, 1, 'lấp'], [G4, 1, 'lánh'], [A4, 1, 'ngôi'], [A4, 1, 'sao'], [G4, 2, ''],
    [F4, 1, 'Trên'], [F4, 1, 'cao'], [E4, 1, 'em'], [E4, 1, 'ngắm'], [D4, 1, 'biết'], [D4, 1, 'bao'], [C4, 2, ''],
  ] },
  { id: 'sinhnhat', title: 'Mừng Sinh Nhật', note: 'Giai điệu đã hết bản quyền, lời viết riêng', bpm: 92, notes: [
    [G3, 0.75, 'Chúc'], [G3, 0.25, 'mừng'], [A3, 1, 'sinh'], [G3, 1, 'nhật'], [C4, 1, 'của'], [B3, 2, 'bạn,'],
    [G3, 0.75, 'chúc'], [G3, 0.25, 'mừng'], [A3, 1, 'sinh'], [G3, 1, 'nhật'], [D4, 1, 'của'], [C4, 2, 'bạn.'],
    [G3, 0.75, 'Chúc'], [G3, 0.25, 'mừng'], [G4, 1, 'sinh'], [E4, 1, 'nhật'], [C4, 1, 'bạn'], [B3, 1, 'thân'], [A3, 2, 'yêu,'],
    [F4, 0.75, 'chúc'], [F4, 0.25, 'mừng'], [E4, 1, 'sinh'], [C4, 1, 'nhật'], [D4, 1, 'của'], [C4, 2, 'bạn!'],
  ] },
]
export const HIGH = C5
